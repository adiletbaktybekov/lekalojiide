import { Body, Controller, Get, Header, HttpCode, HttpStatus, Param, Post, Put, Req } from "@nestjs/common";
import { FastifyRequest } from "fastify";
import { Role } from "@prisma/client";
import { z } from "zod";
import { extractAuthUser, checkRolePermissions } from "../auth/auth.guard";
import { isAllowedOrigin } from "../../config/http.config";
import { ForbiddenError, NotFoundError, UnprocessableEntityError } from "../../utils/errors";
import { InMemoryRateLimiter } from "../../utils/rate-limiter";
import { ManualPaymentsService } from "./manual-payments.service";
import {
  AssignMethodSchema,
  ConfirmPaymentSchema,
  ManualPaymentConfigSchema,
  NotifyTransferSchema,
  ReasonSchema,
} from "./manual-payments.dto";

const ok = <T>(data: T) => ({ success: true, data, meta: { timestamp: new Date().toISOString() } });

function parse<S extends z.ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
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

function orderIdOf(value: string): string {
  if (!z.string().uuid().safeParse(value).success) {
    throw new NotFoundError("ORDER_NOT_FOUND", "Заказ не найден");
  }
  return value;
}

@Controller()
export class ManualPaymentsController {
  /** Не более 20 изменений оплаты в минуту на пользователя: защита от спама письмами. */
  private readonly limiter = new InMemoryRateLimiter(
    60 * 1000,
    20,
    10_000,
    "RATE_LIMIT_EXCEEDED",
    "Слишком много запросов. Подождите минуту и повторите."
  );

  constructor(private readonly manualPayments: ManualPaymentsService) {}

  @Get("manual-payments/methods")
  @HttpCode(HttpStatus.OK)
  async listMethods() {
    return ok(await this.manualPayments.listPublicMethods());
  }

  @Get("orders/:orderId/manual-payment")
  @Header("Cache-Control", "private, no-store")
  @HttpCode(HttpStatus.OK)
  async state(@Param("orderId") orderId: string, @Req() req: FastifyRequest) {
    const user = extractAuthUser(req.headers.authorization);
    return ok(await this.manualPayments.getState(user, orderIdOf(orderId)));
  }

  @Post("orders/:orderId/manual-payment")
  @Header("Cache-Control", "private, no-store")
  @HttpCode(HttpStatus.OK)
  async assign(@Param("orderId") orderId: string, @Body() body: unknown, @Req() req: FastifyRequest) {
    const user = this.mutate(req);
    const { methodId } = parse(AssignMethodSchema, body);
    return ok(await this.manualPayments.assignMethod(user, orderIdOf(orderId), methodId));
  }

  @Post("orders/:orderId/manual-payment/notify")
  @Header("Cache-Control", "private, no-store")
  @HttpCode(HttpStatus.OK)
  async notify(@Param("orderId") orderId: string, @Body() body: unknown, @Req() req: FastifyRequest) {
    const user = this.mutate(req);
    const { senderName, receiptImageData } = parse(NotifyTransferSchema, body);
    return ok(await this.manualPayments.notifyTransfer(user, orderIdOf(orderId), senderName, receiptImageData));
  }

  @Get("admin/manual-payments")
  @Header("Cache-Control", "private, no-store")
  @HttpCode(HttpStatus.OK)
  async adminList(@Req() req: FastifyRequest) {
    const user = extractAuthUser(req.headers.authorization);
    checkRolePermissions(user.role, [Role.ADMIN, Role.CONTENT_MANAGER]);
    return ok(await this.manualPayments.listPending(user));
  }

  @Get("admin/manual-payments/config")
  @Header("Cache-Control", "private, no-store")
  @HttpCode(HttpStatus.OK)
  async adminConfig(@Req() req: FastifyRequest) {
    const user = extractAuthUser(req.headers.authorization);
    checkRolePermissions(user.role, [Role.ADMIN]);
    return ok(await this.manualPayments.getAdminConfig());
  }

  @Put("admin/manual-payments/config")
  @Header("Cache-Control", "private, no-store")
  @HttpCode(HttpStatus.OK)
  async saveConfig(@Body() body: unknown, @Req() req: FastifyRequest) {
    const user = this.mutateAsAdmin(req);
    return ok(await this.manualPayments.saveAdminConfig(user, parse(ManualPaymentConfigSchema, body)));
  }

  @Post("admin/manual-payments/:orderId/confirm")
  @HttpCode(HttpStatus.OK)
  async confirm(@Param("orderId") orderId: string, @Body() body: unknown, @Req() req: FastifyRequest) {
    const user = this.mutateAsAdmin(req);
    return ok(await this.manualPayments.confirm(user, orderIdOf(orderId), parse(ConfirmPaymentSchema, body)));
  }

  @Post("admin/manual-payments/:orderId/reject")
  @HttpCode(HttpStatus.OK)
  async reject(@Param("orderId") orderId: string, @Body() body: unknown, @Req() req: FastifyRequest) {
    const user = this.mutateAsAdmin(req);
    return ok(await this.manualPayments.reject(user, orderIdOf(orderId), parse(ReasonSchema, body).reason));
  }

  private mutate(req: FastifyRequest) {
    const origin = req.headers.origin;
    if (origin && !isAllowedOrigin(origin)) {
      throw new ForbiddenError("CSRF_FORBIDDEN", `Запрос с источника '${origin}' заблокирован политикой CORS/CSRF`);
    }
    const user = extractAuthUser(req.headers.authorization);
    this.limiter.check(user.sub);
    this.limiter.increment(user.sub);
    return user;
  }

  private mutateAsAdmin(req: FastifyRequest) {
    const user = this.mutate(req);
    checkRolePermissions(user.role, [Role.ADMIN]);
    return user;
  }
}
