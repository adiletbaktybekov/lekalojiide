import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Req,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { FastifyRequest } from "fastify";
import { z } from "zod";
import { Role } from "@prisma/client";
import { OrdersService } from "./orders.service";
import { OrderAdminActionsService } from "./order-admin-actions.service";
import { AdminReasonSchema, OrderAccessSchema, OrderQuerySchema } from "./orders.dto";
import { extractAuthUser, checkRolePermissions } from "../auth/auth.guard";
import { UnprocessableEntityError, ForbiddenError, NotFoundError } from "../../utils/errors";
import { isAllowedOrigin } from "../../config/http.config";

/** Некорректный UUID — это 404, а не ошибка базы данных. */
const ORDER_ID = {
  transform(value: string): string {
    if (!z.string().uuid().safeParse(value).success) {
      throw new NotFoundError("ORDER_NOT_FOUND", "Заказ не найден");
    }
    return value;
  },
};

@Controller("admin/orders")
export class OrdersAdminController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly actions: OrderAdminActionsService
  ) {}

  /**
   * Проверка прав администратора / контент-менеджера
   */
  private authenticateAdmin(req: FastifyRequest) {
    const origin = req.headers["origin"] as string | undefined;
    if (origin && !isAllowedOrigin(origin)) {
      throw new ForbiddenError(
        "CSRF_FORBIDDEN",
        `Запрос с источника '${origin}' заблокирован политикой CORS/CSRF`
      );
    }
    const user = extractAuthUser(req.headers.authorization);
    checkRolePermissions(user.role, [Role.ADMIN, Role.CONTENT_MANAGER]);
    return user;
  }

  /**
   * GET /api/v1/admin/orders
   * Просмотр списка всех заказов с фильтрацией по статусу, email и пагинацией
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  async getAdminOrders(@Req() req: FastifyRequest) {
    this.authenticateAdmin(req);

    const parseRes = OrderQuerySchema.safeParse(req.query);
    if (!parseRes.success) {
      throw new UnprocessableEntityError(
        "VALIDATION_ERROR",
        "Некорректные параметры фильтрации заказов",
        parseRes.error.format()
      );
    }

    const data = await this.ordersService.getAdminOrders(parseRes.data);
    return {
      success: true,
      data,
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * GET /api/v1/admin/orders/:id
   * Детальный просмотр любого заказа с позициями, снимками и данными покупателя
   */
  @Get(":id")
  @HttpCode(HttpStatus.OK)
  async getAdminOrderById(@Param("id") orderId: string, @Req() req: FastifyRequest) {
    this.authenticateAdmin(req);

    const data = await this.ordersService.getAdminOrderById(orderId);
    return {
      success: true,
      data,
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * GET /api/v1/admin/orders/:id/pattern-files
   * Файлы PDF-выкройки, купленные в этом заказе — для ручной отправки
   * покупателю в WhatsApp/Telegram после подтверждения оплаты.
   */
  @Get(":id/pattern-files")
  @HttpCode(HttpStatus.OK)
  async getOrderPatternFiles(@Param("id") orderId: string, @Req() req: FastifyRequest) {
    this.authenticateAdmin(req);
    const data = await this.ordersService.getOrderPatternFiles(orderId);
    return {
      success: true,
      data,
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /** GET /api/v1/admin/orders/:id/history — журнал действий и состояние доступа к файлам */
  @Get(":id/history")
  @HttpCode(HttpStatus.OK)
  async getHistory(@Param("id", ORDER_ID) orderId: string, @Req() req: FastifyRequest) {
    const user = this.authenticateAdmin(req);
    return this.ok(await this.actions.history(user, orderId));
  }

  /** POST /api/v1/admin/orders/:id/cancel — отмена неоплаченного заказа (только ADMIN) */
  @Post(":id/cancel")
  @HttpCode(HttpStatus.OK)
  async cancel(@Param("id", ORDER_ID) orderId: string, @Body() body: unknown, @Req() req: FastifyRequest) {
    const user = this.authenticateAdmin(req);
    const { reason } = this.parse(AdminReasonSchema, body);
    return this.ok(await this.actions.cancel(user, orderId, reason));
  }

  /** POST /api/v1/admin/orders/:id/access — закрыть или вернуть доступ к PDF (только ADMIN) */
  @Post(":id/access")
  @HttpCode(HttpStatus.OK)
  async access(@Param("id", ORDER_ID) orderId: string, @Body() body: unknown, @Req() req: FastifyRequest) {
    const user = this.authenticateAdmin(req);
    const { action, reason } = this.parse(OrderAccessSchema, body);
    return this.ok(await this.actions.setAccess(user, orderId, action, reason));
  }

  /** DELETE /api/v1/admin/orders/:id — удалить брошенный/неоплаченный заказ (только ADMIN) */
  @Delete(":id")
  @HttpCode(HttpStatus.OK)
  async remove(@Param("id", ORDER_ID) orderId: string, @Req() req: FastifyRequest) {
    const user = this.authenticateAdmin(req);
    return this.ok(await this.actions.deleteOrder(user, orderId));
  }

  /** POST /api/v1/admin/orders/:id/resend-notification — повторить письмо по текущему статусу (только ADMIN) */
  @Post(":id/resend-notification")
  @HttpCode(HttpStatus.OK)
  async resend(@Param("id", ORDER_ID) orderId: string, @Req() req: FastifyRequest) {
    const user = this.authenticateAdmin(req);
    return this.ok(await this.actions.resendNotification(user, orderId));
  }

  private ok<T>(data: T) {
    return { success: true, data, meta: { timestamp: new Date().toISOString() } };
  }

  private parse<S extends z.ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
    const result = schema.safeParse(body ?? {});
    if (!result.success) {
      throw new UnprocessableEntityError(
        "VALIDATION_ERROR",
        result.error.issues[0]?.message || "Проверьте заполнение полей",
        result.error.format()
      );
    }
    return result.data;
  }
}
