import {
  Controller,
  Get,
  Post,
  Delete,
  Patch,
  Param,
  Body,
  Query,
  Req,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { Request } from "express";
import { Role, PrismaClient, AuditAction, Prisma } from "@prisma/client";
import { extractAuthUser, checkRolePermissions } from "./auth.guard";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableEntityError,
} from "../../utils/errors";
import { isAllowedOrigin } from "../../config/http.config";
import { PrismaService } from "../../lib/prisma.service";
import { hashPassword } from "../../utils/crypto";
import { normalizePhone } from "./auth.dto";
import { z } from "zod";

const UserQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  role: z.nativeEnum(Role).optional(),
  isActive: z.enum(["true", "false"]).optional(),
});

const UpdateRoleSchema = z.object({
  role: z.nativeEnum(Role),
});

const UpdateStatusSchema = z.object({
  isActive: z.boolean(),
});

const PASSWORD_SCHEMA = z
  .string()
  .min(8, { message: "Пароль должен содержать не менее 8 символов" })
  .max(100, { message: "Пароль не должен превышать 100 символов" })
  .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: "Пароль должен содержать как минимум одну заглавную букву, одну строчную букву и одну цифру",
  });

/** Создание нового сотрудника доступно только для ролей персонала — не для CUSTOMER
 *  (покупатели регистрируются сами). Пароль задаёт администратор и сообщает его
 *  сотруднику лично — письма с паролем не отправляются. */
const CreateStaffSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email({ message: "Некорректный формат email" })
    .max(255),
  phone: z
    .string()
    .trim()
    .min(6, { message: "Укажите номер телефона" })
    .max(50)
    .regex(/^[+\d][\d\s()-]{5,}$/, { message: "Некорректный формат номера телефона" })
    .transform(normalizePhone),
  password: PASSWORD_SCHEMA,
  firstName: z.string().trim().max(100).optional().default(""),
  lastName: z.string().trim().max(100).optional().default(""),
  role: z.nativeEnum(Role).refine((r) => r !== Role.CUSTOMER, {
    message: "Через добавление сотрудника можно назначить только роль CONTENT_MANAGER или ADMIN",
  }),
});

const ResetPasswordSchema = z.object({
  newPassword: PASSWORD_SCHEMA,
});

/**
 * Административный HTTP-контроллер управления пользователями.
 * Доступ строго ограничен ролью ADMIN.
 */
@Controller("admin/users")
export class UsersAdminController {
  private prisma: PrismaClient;

  constructor(prismaService: PrismaService) {
    this.prisma = prismaService.client;
  }

  private authenticateAdmin(req: Request) {
    const origin = req.headers["origin"] as string | undefined;
    if (origin && !isAllowedOrigin(origin)) {
      throw new ForbiddenError(
        "CSRF_FORBIDDEN",
        `Запрос с источника '${origin}' заблокирован политикой CORS/CSRF`
      );
    }
    const user = extractAuthUser(req.headers.authorization);
    checkRolePermissions(user.role, [Role.ADMIN]);
    return user;
  }

  /** Сбой записи в журнал действий не должен срывать само административное действие. */
  private async audit(
    actor: { sub: string; role: Role },
    entityId: string,
    action: AuditAction,
    changesDiff: Record<string, unknown>
  ) {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: actor.sub,
          actorRole: actor.role,
          action,
          entityType: "User",
          entityId,
          changesDiff: changesDiff as Prisma.InputJsonValue,
        },
      });
    } catch (err: any) {
      console.warn("[USERS_ADMIN] Audit log entry skipped/failed:", err?.message || err);
    }
  }

  /**
   * POST /api/v1/admin/users
   * Создание нового сотрудника (CONTENT_MANAGER или ADMIN) администратором.
   * Пароль задаёт сам администратор и сообщает его сотруднику лично —
   * письма с паролем не отправляются.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createStaff(@Body() body: unknown, @Req() req: Request) {
    const actor = this.authenticateAdmin(req);

    const parseRes = CreateStaffSchema.safeParse(body);
    if (!parseRes.success) {
      throw new UnprocessableEntityError(
        "VALIDATION_ERROR",
        parseRes.error.issues[0]?.message || "Проверьте заполнение полей",
        parseRes.error.format()
      );
    }
    const dto = parseRes.data;

    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { phone: dto.phone }] },
      select: { email: true, phone: true },
    });
    if (existing) {
      throw new ConflictError(
        "USER_ALREADY_EXISTS",
        existing.email === dto.email
          ? "Пользователь с таким email уже существует"
          : "Пользователь с таким номером телефона уже существует"
      );
    }

    const passwordHash = await hashPassword(dto.password);
    const created = await this.prisma.user.create({
      data: {
        email: dto.email,
        phone: dto.phone,
        passwordHash,
        firstName: dto.firstName || null,
        lastName: dto.lastName || null,
        role: dto.role,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        role: true,
        firstName: true,
        lastName: true,
        phone: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await this.audit(actor, created.id, AuditAction.CREATE, {
      event: "STAFF_CREATED",
      email: created.email,
      role: created.role,
    });

    return {
      success: true,
      data: created,
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * GET /api/v1/admin/users
   * Список пользователей с пагинацией и поиском
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  async getUsers(@Req() req: Request) {
    this.authenticateAdmin(req);

    const parseRes = UserQuerySchema.safeParse(req.query);
    if (!parseRes.success) {
      throw new UnprocessableEntityError(
        "VALIDATION_ERROR",
        "Некорректные параметры запроса списка пользователей",
        parseRes.error.format()
      );
    }

    const { page, limit, search, role, isActive } = parseRes.data;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (role) {
      where.role = role;
    }

    if (isActive !== undefined) {
      where.isActive = isActive === "true";
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { email: { contains: q, mode: "insensitive" } },
        { firstName: { contains: q, mode: "insensitive" } },
        { lastName: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
      ];
    }

    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          email: true,
          role: true,
          firstName: true,
          lastName: true,
          phone: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              orders: true,
              entitlements: true,
            },
          },
        },
      }),
    ]);

    return {
      success: true,
      data: {
        users,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * GET /api/v1/admin/users/:id
   * Детальная информация о пользователе
   */
  @Get(":id")
  @HttpCode(HttpStatus.OK)
  async getUserById(@Param("id") id: string, @Req() req: Request) {
    this.authenticateAdmin(req);

    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        role: true,
        firstName: true,
        lastName: true,
        phone: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            orders: true,
            entitlements: true,
            sessions: true,
          },
        },
        orders: {
          take: 5,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            orderNumber: true,
            totalAmount: true,
            currency: true,
            status: true,
            createdAt: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundError("USER_NOT_FOUND", "Пользователь не найден");
    }

    return {
      success: true,
      data: user,
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * PATCH /api/v1/admin/users/:id/role
   * Назначение роли пользователю (CUSTOMER, CONTENT_MANAGER, ADMIN)
   */
  @Patch(":id/role")
  @HttpCode(HttpStatus.OK)
  async updateUserRole(
    @Param("id") id: string,
    @Body() body: unknown,
    @Req() req: Request
  ) {
    const currentAdmin = this.authenticateAdmin(req);

    const parseRes = UpdateRoleSchema.safeParse(body);
    if (!parseRes.success) {
      throw new UnprocessableEntityError(
        "VALIDATION_ERROR",
        "Некорректная роль пользователя",
        parseRes.error.format()
      );
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!targetUser) {
      throw new NotFoundError("USER_NOT_FOUND", "Пользователь не найден");
    }

    // Защита: администратор не может понизить сам себя, если он единственный
    if (currentAdmin.sub === id && parseRes.data.role !== Role.ADMIN) {
      const adminCount = await this.prisma.user.count({
        where: { role: Role.ADMIN, isActive: true },
      });
      if (adminCount <= 1) {
        throw new ForbiddenError(
          "CANNOT_DEMOTE_SOLE_ADMIN",
          "Нельзя понизить роль единственного администратора системы"
        );
      }
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { role: parseRes.data.role },
      select: {
        id: true,
        email: true,
        role: true,
        firstName: true,
        lastName: true,
        isActive: true,
        updatedAt: true,
      },
    });

    await this.audit(currentAdmin, id, AuditAction.UPDATE, {
      event: "ROLE_CHANGED",
      from: targetUser.role,
      to: updated.role,
    });

    return {
      success: true,
      data: updated,
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * PATCH /api/v1/admin/users/:id/status
   * Блокировка или активация аккаунта пользователя
   */
  @Patch(":id/status")
  @HttpCode(HttpStatus.OK)
  async updateUserStatus(
    @Param("id") id: string,
    @Body() body: unknown,
    @Req() req: Request
  ) {
    const currentAdmin = this.authenticateAdmin(req);

    const parseRes = UpdateStatusSchema.safeParse(body);
    if (!parseRes.success) {
      throw new UnprocessableEntityError(
        "VALIDATION_ERROR",
        "Некорректный статус активности",
        parseRes.error.format()
      );
    }

    if (currentAdmin.sub === id && !parseRes.data.isActive) {
      throw new ForbiddenError(
        "CANNOT_DEACTIVATE_SELF",
        "Администратор не может заблокировать собственный аккаунт"
      );
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!targetUser) {
      throw new NotFoundError("USER_NOT_FOUND", "Пользователь не найден");
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { isActive: parseRes.data.isActive },
      select: {
        id: true,
        email: true,
        role: true,
        firstName: true,
        lastName: true,
        isActive: true,
        updatedAt: true,
      },
    });

    await this.audit(currentAdmin, id, AuditAction.UPDATE, {
      event: parseRes.data.isActive ? "ACCOUNT_ACTIVATED" : "ACCOUNT_DEACTIVATED",
    });

    return {
      success: true,
      data: updated,
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * PATCH /api/v1/admin/users/:id/password
   * Администратор напрямую задаёт новый пароль пользователю (напоминание/смена
   * пароля — без email, поэтому самостоятельный сброс через письмо недоступен).
   * Новый пароль нужно сообщить пользователю лично.
   */
  @Patch(":id/password")
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Param("id") id: string,
    @Body() body: unknown,
    @Req() req: Request
  ) {
    const currentAdmin = this.authenticateAdmin(req);

    const parseRes = ResetPasswordSchema.safeParse(body);
    if (!parseRes.success) {
      throw new UnprocessableEntityError(
        "VALIDATION_ERROR",
        parseRes.error.issues[0]?.message || "Проверьте пароль",
        parseRes.error.format()
      );
    }

    const targetUser = await this.prisma.user.findUnique({ where: { id } });
    if (!targetUser) {
      throw new NotFoundError("USER_NOT_FOUND", "Пользователь не найден");
    }

    const passwordHash = await hashPassword(parseRes.data.newPassword);
    await this.prisma.user.update({ where: { id }, data: { passwordHash } });

    await this.audit(currentAdmin, id, AuditAction.UPDATE, {
      event: "PASSWORD_RESET_BY_ADMIN",
    });

    return {
      success: true,
      data: { id },
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * DELETE /api/v1/admin/users/:id
   * Полное удаление аккаунта. Безопасно для сотрудников без истории действий;
   * если у пользователя уже есть связанные записи (заказы, выданные файлы,
   * журнал действий и т.п.), удаление будет отклонено базой данных — в этом
   * случае администратору предлагается деактивировать аккаунт вместо удаления.
   */
  @Delete(":id")
  @HttpCode(HttpStatus.OK)
  async deleteUser(@Param("id") id: string, @Req() req: Request) {
    const currentAdmin = this.authenticateAdmin(req);

    if (currentAdmin.sub === id) {
      throw new ForbiddenError(
        "CANNOT_DELETE_SELF",
        "Нельзя удалить собственный аккаунт администратора"
      );
    }

    const targetUser = await this.prisma.user.findUnique({ where: { id } });
    if (!targetUser) {
      throw new NotFoundError("USER_NOT_FOUND", "Пользователь не найден");
    }

    if (targetUser.role === Role.ADMIN) {
      const adminCount = await this.prisma.user.count({
        where: { role: Role.ADMIN, isActive: true },
      });
      if (adminCount <= 1) {
        throw new ForbiddenError(
          "CANNOT_DELETE_SOLE_ADMIN",
          "Нельзя удалить единственного администратора системы"
        );
      }
    }

    try {
      await this.prisma.user.delete({ where: { id } });
    } catch (err: any) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
        throw new ForbiddenError(
          "USER_HAS_RELATED_RECORDS",
          "Нельзя удалить аккаунт: с ним уже связаны заказы, выданные файлы или записи в журнале действий. Деактивируйте доступ вместо удаления."
        );
      }
      throw err;
    }

    await this.audit(currentAdmin, id, AuditAction.DELETE, {
      event: "USER_DELETED",
      email: targetUser.email,
      role: targetUser.role,
    });

    return {
      success: true,
      data: { id },
      meta: { timestamp: new Date().toISOString() },
    };
  }
}
