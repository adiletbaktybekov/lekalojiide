import { Injectable, Optional } from "@nestjs/common";
import { AuditAction, EntitlementStatus, OrderStatus, PaymentStatus, Prisma, PrismaClient, Role } from "@prisma/client";
import { PrismaService } from "../../lib/prisma.service";
import { prisma as defaultPrisma } from "../../lib/prisma";
import { AccessTokenPayload } from "../../utils/jwt";
import { BadRequestError, ForbiddenError, NotFoundError } from "../../utils/errors";
import { IMailService, createMailService } from "../auth/mail.service";

const TX_OPTIONS = { maxWait: 15000, timeout: 25000 };
const CANCELLABLE: OrderStatus[] = [OrderStatus.PENDING, OrderStatus.PENDING_PAYMENT];

/**
 * Действия администратора над заказом: отмена, доступ к файлам, повтор писем, история.
 * Каждое изменение пишется в audit_logs в той же транзакции.
 */
@Injectable()
export class OrderAdminActionsService {
  private readonly prisma: PrismaClient;
  private readonly mailService: IMailService;

  constructor(
    @Optional() prismaService?: PrismaService,
    @Optional() customPrisma?: PrismaClient,
    @Optional() mailService?: IMailService
  ) {
    this.prisma = customPrisma || prismaService?.client || defaultPrisma;
    this.mailService = mailService || createMailService();
  }

  async cancel(actor: AccessTokenPayload, orderId: string, reason: string) {
    this.assertAdmin(actor);
    const order = await this.prisma.$transaction(async (tx) => {
      const found = await this.lockAndLoad(tx, orderId);
      if (!CANCELLABLE.includes(found.status)) {
        throw new BadRequestError(
          "ORDER_NOT_CANCELLABLE",
          "Отменить можно только неоплаченный заказ. Для оплаченного закройте доступ к файлам и верните деньги через банк."
        );
      }
      await tx.payment.updateMany({
        where: { orderId, status: PaymentStatus.PENDING },
        data: { status: PaymentStatus.CANCELED },
      });
      await tx.order.update({ where: { id: orderId }, data: { status: OrderStatus.CANCELLED } });
      await this.audit(tx, actor, orderId, {
        event: "ORDER_CANCELLED",
        from: found.status,
        to: OrderStatus.CANCELLED,
        reason,
      });
      return found;
    }, TX_OPTIONS);

    const emailAccepted = await this.tryMail("ORDER_CANCELLED", () =>
      this.mailService.sendOrderCancelledEmail?.(order.customerEmail, order.orderNumber, reason)
    );
    return { orderId, orderNumber: order.orderNumber, status: OrderStatus.CANCELLED, emailAccepted };
  }

  async setAccess(actor: AccessTokenPayload, orderId: string, action: "revoke" | "restore", reason: string) {
    this.assertAdmin(actor);
    return this.prisma.$transaction(async (tx) => {
      const order = await this.lockAndLoad(tx, orderId);
      if (action === "restore" && order.status !== OrderStatus.PAID && order.status !== OrderStatus.PARTIALLY_REFUNDED) {
        throw new BadRequestError("ORDER_NOT_PAID", "Открыть файлы можно только по оплаченному заказу.");
      }
      const from = action === "revoke" ? EntitlementStatus.ACTIVE : EntitlementStatus.REVOKED;
      const to = action === "revoke" ? EntitlementStatus.REVOKED : EntitlementStatus.ACTIVE;
      const { count } = await tx.purchaseEntitlement.updateMany({
        where: { orderItem: { orderId }, status: from },
        data: { status: to },
      });
      if (count > 0) {
        await this.audit(tx, actor, orderId, {
          event: action === "revoke" ? "ACCESS_REVOKED" : "ACCESS_RESTORED",
          files: count,
          reason,
        });
      }
      return { orderId, action, changed: count };
    }, TX_OPTIONS);
  }

  /**
   * Полное удаление заказа. Разрешено только для брошенных/неоплаченных
   * заказов (PENDING, PENDING_PAYMENT, CANCELLED) — они не являются
   * реальными сделками. Оплаченные/возвращённые заказы (PAID,
   * PARTIALLY_REFUNDED, REFUNDED) и заказы с действующими правами на
   * скачивание удалить нельзя — это стёрло бы историю покупок и доступ
   * покупателя к уже оплаченным файлам.
   */
  async deleteOrder(actor: AccessTokenPayload, orderId: string) {
    this.assertAdmin(actor);
    return this.prisma.$transaction(async (tx) => {
      const order = await this.lockAndLoad(tx, orderId);

      const REAL_TRANSACTION: OrderStatus[] = [
        OrderStatus.PAID,
        OrderStatus.PARTIALLY_REFUNDED,
        OrderStatus.REFUNDED,
      ];
      if (REAL_TRANSACTION.includes(order.status)) {
        throw new BadRequestError(
          "ORDER_HAS_PAYMENT",
          "Нельзя удалить оплаченный заказ — по нему есть история оплаты и доступ покупателя к файлам. Отмените доступ вместо удаления."
        );
      }

      const entitlementCount = await tx.purchaseEntitlement.count({
        where: { orderItem: { orderId } },
      });
      if (entitlementCount > 0) {
        throw new BadRequestError(
          "ORDER_HAS_ENTITLEMENTS",
          "Нельзя удалить заказ — по нему уже выданы права на скачивание файлов."
        );
      }

      const orderItems = await tx.orderItem.findMany({ where: { orderId }, select: { id: true } });
      const orderItemIds = orderItems.map((i) => i.id);
      const payments = await tx.payment.findMany({ where: { orderId }, select: { id: true } });
      const paymentIds = payments.map((p) => p.id);

      await tx.paymentWebhookEvent.deleteMany({ where: { paymentId: { in: paymentIds } } });
      await tx.refundItem.deleteMany({ where: { orderItemId: { in: orderItemIds } } });
      await tx.refund.deleteMany({ where: { orderId } });
      await tx.payment.deleteMany({ where: { orderId } });
      await tx.orderItem.deleteMany({ where: { orderId } });

      await this.audit(tx, actor, orderId, {
        event: "ORDER_DELETED",
        orderNumber: order.orderNumber,
        status: order.status,
      });

      await tx.order.delete({ where: { id: orderId } });

      return { orderId, orderNumber: order.orderNumber };
    }, TX_OPTIONS);
  }

  async resendNotification(actor: AccessTokenPayload, orderId: string) {
    this.assertAdmin(actor);
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: { select: { productSnapshot: true } } },
    });
    if (!order) throw new NotFoundError("ORDER_NOT_FOUND", "Заказ не найден");

    const base = (process.env.FRONTEND_URL || "https://lekalojiide.vercel.app").replace(/\/+$/, "");
    const { customerEmail: to, orderNumber } = order;
    let template: string;
    let send: () => Promise<void> | undefined;

    switch (order.status) {
      case OrderStatus.PENDING:
      case OrderStatus.PENDING_PAYMENT:
        template = "AWAITING_PAYMENT";
        send = () =>
          this.mailService.sendAwaitingPaymentEmail?.(
            to,
            orderNumber,
            `${Number(order.totalAmount)} ${order.currency}`,
            null,
            `${base}/cabinet/orders/${order.id}`
          );
        break;
      case OrderStatus.PAID:
      case OrderStatus.PARTIALLY_REFUNDED:
        template = "PAYMENT_SUCCESS";
        send = () => this.mailService.sendPaymentSuccessEmail(to, orderNumber, `${base}/cabinet/library`);
        break;
      case OrderStatus.CANCELLED:
        template = "ORDER_CANCELLED";
        send = () => this.mailService.sendOrderCancelledEmail?.(to, orderNumber);
        break;
      default:
        throw new BadRequestError("NOTHING_TO_SEND", "Для этого статуса нет письма покупателю.");
    }

    const emailAccepted = await this.tryMail(template, send);
    await this.audit(this.prisma, actor, orderId, { event: "NOTIFICATION_RESENT", template, emailAccepted });
    return { orderId, template, emailAccepted };
  }

  async history(actor: AccessTokenPayload, orderId: string) {
    this.assertStaff(actor);
    const [order, logs, entitlements] = await Promise.all([
      this.prisma.order.findUnique({ where: { id: orderId }, select: { createdAt: true } }),
      this.prisma.auditLog.findMany({
        where: { entityId: orderId, entityType: { in: ["ManualPayment", "Order"] } },
        orderBy: { createdAt: "desc" },
        take: 200,
        include: { actor: { select: { email: true } } },
      }),
      this.prisma.purchaseEntitlement.groupBy({
        by: ["status"],
        where: { orderItem: { orderId } },
        _count: { _all: true },
      }),
    ]);
    if (!order) throw new NotFoundError("ORDER_NOT_FOUND", "Заказ не найден");
    const countOf = (status: EntitlementStatus) => entitlements.find((e) => e.status === status)?._count._all ?? 0;
    return {
      access: { active: countOf(EntitlementStatus.ACTIVE), revoked: countOf(EntitlementStatus.REVOKED) },
      events: logs.map((log) => ({
        id: log.id,
        at: log.createdAt.toISOString(),
        actorEmail: log.actor?.email || null,
        actorRole: log.actorRole,
        details: log.changesDiff,
      })),
      createdAt: order.createdAt.toISOString(),
    };
  }

  private async lockAndLoad(tx: Prisma.TransactionClient, orderId: string) {
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId}::uuid FOR UPDATE`;
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundError("ORDER_NOT_FOUND", "Заказ не найден");
    return order;
  }

  private async audit(
    db: Prisma.TransactionClient | PrismaClient,
    actor: AccessTokenPayload,
    entityId: string,
    changesDiff: Prisma.InputJsonValue
  ) {
    await db.auditLog.create({
      data: {
        actorId: actor.sub,
        actorRole: actor.role,
        action: AuditAction.UPDATE,
        entityType: "Order",
        entityId,
        changesDiff,
      },
    });
  }

  private async tryMail(template: string, send: () => Promise<void> | undefined): Promise<boolean> {
    try {
      const pending = send();
      if (!pending) return false;
      await pending;
      return true;
    } catch (err: any) {
      console.warn(`[ORDERS] Email ${template} not accepted: ${err?.code || err?.message || "unknown"}`);
      return false;
    }
  }

  private assertAdmin(actor: AccessTokenPayload) {
    if (actor.role !== Role.ADMIN) {
      throw new ForbiddenError("INSUFFICIENT_PERMISSIONS", "Это действие доступно только администратору");
    }
  }

  private assertStaff(actor: AccessTokenPayload) {
    if (actor.role !== Role.ADMIN && actor.role !== Role.CONTENT_MANAGER) {
      throw new ForbiddenError("INSUFFICIENT_PERMISSIONS", "История заказа доступна только персоналу");
    }
  }
}
