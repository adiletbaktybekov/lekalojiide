import { Injectable, Optional } from "@nestjs/common";
import { AuditAction, OrderStatus, PaymentStatus, Prisma, PrismaClient, Role } from "@prisma/client";
import * as crypto from "node:crypto";
import { PrismaService } from "../../lib/prisma.service";
import { prisma as defaultPrisma } from "../../lib/prisma";
import { AccessTokenPayload } from "../../utils/jwt";
import { BadRequestError, ForbiddenError, NotFoundError } from "../../utils/errors";
import { grantPurchaseEntitlements } from "../orders/grant-purchase-entitlements";
import { OrdersService } from "../orders/orders.service";
import { IMailService, createMailService } from "../auth/mail.service";
import {
  ITelegramNotificationService,
  createTelegramNotificationService,
} from "../notifications/telegram-notification.service";
import {
  MANUAL_GATEWAYS,
  ManualMethodId,
  ManualMethodPublicView,
  StoredManualMethods,
  buildManualMethods,
  calculatePayable,
  isManualTransferGateway,
  parseStoredManualMethods,
} from "./manual-payment.policy";

const CONFIG_ID = "manual-payment-methods";
const TX_OPTIONS = { maxWait: 15000, timeout: 25000 };

/** То, что видит любой посетитель: без реквизитов, счёта и QR. */
export interface ManualMethodListItem {
  id: ManualMethodId;
  name: string;
  audience: "KG" | "INTERNATIONAL";
  currency: string | null;
  limitations: string[];
}

export interface ManualPaymentState {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  totalAmount: number;
  currency: string;
  payable: { amount: number; currency: string; kgsPerUnit: number | null } | null;
  method: ManualMethodPublicView | null;
  /** Способ был выбран, но владелец его отключил: реквизиты больше не показываем. */
  methodDisabled: boolean;
  paymentPurpose: string;
  customerNotifiedAt: string | null;
  rejectionReason: string | null;
  availableMethods: ManualMethodListItem[];
}

export interface AdminActionResult {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  idempotent: boolean;
  /** true — почтовый сервис принял письмо к отправке; это не гарантия доставки. */
  emailAccepted: boolean;
}

type Payload = Record<string, unknown>;

function payloadOf(value: unknown): Payload {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Payload) : {};
}

@Injectable()
export class ManualPaymentsService {
  private readonly prisma: PrismaClient;
  private readonly mailService: IMailService;
  private readonly ordersService: OrdersService;
  private readonly telegramService: ITelegramNotificationService;

  constructor(
    @Optional() prismaService?: PrismaService,
    @Optional() customPrisma?: PrismaClient,
    @Optional() mailService?: IMailService,
    @Optional() ordersService?: OrdersService,
    @Optional() telegramService?: ITelegramNotificationService
  ) {
    this.prisma = customPrisma || prismaService?.client || defaultPrisma;
    this.mailService = mailService || createMailService();
    this.ordersService = ordersService || new OrdersService(prismaService, this.prisma, this.mailService);
    this.telegramService = telegramService || createTelegramNotificationService();
  }

  // ---------------------------------------------------------------- настройки

  async listPublicMethods(): Promise<ManualMethodListItem[]> {
    return this.toListItems(buildManualMethods(await this.readStored()));
  }

  async getAdminConfig(): Promise<{ stored: StoredManualMethods; methods: ManualMethodPublicView[] }> {
    const stored = await this.readStored();
    return { stored, methods: buildManualMethods(stored) };
  }

  async saveAdminConfig(
    actor: AccessTokenPayload,
    input: StoredManualMethods
  ): Promise<{ stored: StoredManualMethods; methods: ManualMethodPublicView[] }> {
    this.assertAdmin(actor);
    const before = await this.readStored();
    const next = parseStoredManualMethods(input);
    // В журнал пишем только то, что способы вообще поменялись (и сколько их), а не сами реквизиты.
    const changedFields = (["qrMethods", "cardMethods"] as const).filter(
      (group) => JSON.stringify(before[group] || []) !== JSON.stringify(next[group] || [])
    );

    await this.prisma.$transaction(async (tx) => {
      const data = JSON.parse(JSON.stringify(next)) as Prisma.InputJsonValue;
      await tx.homepageConfig.upsert({
        where: { id: CONFIG_ID },
        create: { id: CONFIG_ID, data },
        update: { data },
      });
      // В журнал пишем только имена изменённых полей: сами реквизиты в логи не попадают.
      await this.audit(tx, actor, "ManualPaymentConfig", null, {
        event: "CONFIG_UPDATED",
        changedFields,
        qrMethodsCount: next.qrMethods?.length ?? 0,
        qrMethodsEnabled: (next.qrMethods || []).filter((m) => m.enabled).length,
        cardMethodsCount: next.cardMethods?.length ?? 0,
        cardMethodsEnabled: (next.cardMethods || []).filter((m) => m.enabled).length,
      });
    }, TX_OPTIONS);

    return { stored: next, methods: buildManualMethods(next) };
  }

  // ---------------------------------------------------------------- покупатель

  async getState(user: AccessTokenPayload, orderId: string): Promise<ManualPaymentState> {
    const order = await this.loadOwnOrder(user, orderId);
    return this.toState(order, buildManualMethods(await this.readStored()));
  }

  async assignMethod(
    user: AccessTokenPayload,
    orderId: string,
    methodId: ManualMethodId
  ): Promise<ManualPaymentState> {
    const methods = buildManualMethods(await this.readStored());
    const method = methods.find((item) => item.id === methodId);
    if (!method?.available) {
      throw new BadRequestError("PAYMENT_METHOD_UNAVAILABLE", "Этот способ оплаты сейчас недоступен. Выберите другой.");
    }
    await this.loadOwnOrder(user, orderId);

    const created = await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, orderId);
      const order = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: { payments: { orderBy: { createdAt: "desc" } } },
      });
      if (order.status === OrderStatus.PAID || order.payments.some((p) => p.status === PaymentStatus.SUCCEEDED)) {
        throw new BadRequestError("ORDER_ALREADY_PAID", "Заказ уже оплачен");
      }
      if (order.status !== OrderStatus.PENDING && order.status !== OrderStatus.PENDING_PAYMENT) {
        throw new BadRequestError("ORDER_CLOSED", "Этот заказ закрыт, оплатить его нельзя");
      }
      if (order.currency !== "KGS") {
        throw new BadRequestError("CURRENCY_MISMATCH", "Ручной перевод доступен только для заказов в KGS");
      }

      const active = order.payments.find(
        (p) => isManualTransferGateway(p.paymentGateway) && p.status === PaymentStatus.PENDING
      );
      // Сравниваем по methodId (конкретный банк/карта), а не по рельсу: на одном рельсе
      // может быть несколько разных способов, и переключение между ними — не повторный клик.
      if (
        active &&
        payloadOf(active.gatewayPayload).methodId === method.id &&
        order.status === OrderStatus.PENDING_PAYMENT
      ) {
        return false; // повторный клик: ничего не создаём
      }
      if (active && payloadOf(active.gatewayPayload).customerNotifiedAt) {
        throw new BadRequestError(
          "TRANSFER_ALREADY_REPORTED",
          "Вы уже сообщили о переводе. Дождитесь проверки или напишите нам, чтобы сменить способ оплаты."
        );
      }

      await tx.payment.updateMany({
        where: {
          orderId: order.id,
          status: PaymentStatus.PENDING,
          paymentGateway: { in: [...MANUAL_GATEWAYS] },
        },
        data: { status: PaymentStatus.CANCELED },
      });

      const total = Number(order.totalAmount);
      const payable = calculatePayable(total, method);
      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          paymentGateway: method.gateway,
          idempotencyKey: `manual_${order.id.slice(0, 8)}_${crypto.randomBytes(8).toString("hex")}`,
          amount: order.totalAmount,
          currency: order.currency,
          status: PaymentStatus.PENDING,
          gatewayPayload: {
            methodId: method.id,
            // Курс и сумма фиксируются в момент выбора: смена курса не меняет выданный счёт.
            payableAmount: payable.amount,
            payableCurrency: payable.currency,
            kgsPerUnit: payable.kgsPerUnit,
            assignedAt: new Date().toISOString(),
          },
        },
      });
      await tx.order.update({ where: { id: order.id }, data: { status: OrderStatus.PENDING_PAYMENT } });
      await this.audit(tx, user, "ManualPayment", order.id, {
        event: "METHOD_SELECTED",
        from: order.status,
        to: OrderStatus.PENDING_PAYMENT,
        paymentId: payment.id,
        gateway: method.gateway,
      });
      return true;
    }, TX_OPTIONS);

    const order = await this.loadOwnOrder(user, orderId);
    const state = this.toState(order, methods);
    if (created && state.payable) {
      const { payable } = state;
      await this.tryMail("AWAITING_PAYMENT", () =>
        this.mailService.sendAwaitingPaymentEmail?.(
          order.customerEmail,
          order.orderNumber,
          `${payable.amount} ${payable.currency}`,
          method.name,
          this.orderUrl(order.id)
        )
      );
    }
    return state;
  }

  /** Покупатель сообщает, что отправил перевод. Это подсказка администратору, а не подтверждение оплаты. */
  async notifyTransfer(
    user: AccessTokenPayload,
    orderId: string,
    senderName: string,
    receiptImageData?: string
  ): Promise<ManualPaymentState> {
    await this.loadOwnOrder(user, orderId);
    const first = await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, orderId);
      const payment = await tx.payment.findFirst({
        where: {
          orderId,
          status: PaymentStatus.PENDING,
          paymentGateway: { in: [...MANUAL_GATEWAYS] },
          order: { status: OrderStatus.PENDING_PAYMENT },
        },
        orderBy: { createdAt: "desc" },
      });
      if (!payment) {
        throw new BadRequestError("PAYMENT_NOT_AWAITING", "Заказ сейчас не ожидает перевод");
      }
      const payload = payloadOf(payment.gatewayPayload);
      if (payload.customerNotifiedAt) return false;
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          gatewayPayload: {
            ...payload,
            customerNotifiedAt: new Date().toISOString(),
            senderName: senderName || null,
            receiptImageData: receiptImageData || null,
          } as Prisma.InputJsonValue,
        },
      });
      await this.audit(tx, user, "ManualPayment", orderId, {
        event: "CUSTOMER_REPORTED_TRANSFER",
        paymentId: payment.id,
        hasReceipt: Boolean(receiptImageData),
      });
      return true;
    }, TX_OPTIONS);

    const order = await this.loadOwnOrder(user, orderId);
    if (first) {
      await this.tryMail("ADMIN_TRANSFER_REPORTED", () =>
        this.mailService.sendAdminAlertEmail?.(
          `Проверьте перевод по заказу ${order.orderNumber}`,
          `Покупатель сообщил о переводе по заказу ${order.orderNumber}.\nСначала проверьте зачисление в банке, затем подтвердите оплату:\n${this.frontendBase()}/admin/orders/${order.id}`
        )
      );

      const reportedPayment = order.payments.find(
        (p) => isManualTransferGateway(p.paymentGateway) && p.status === PaymentStatus.PENDING
      );
      const reportedPayload = payloadOf(reportedPayment?.gatewayPayload);
      try {
        await this.telegramService.notifyPaymentReported({
          orderId: order.id,
          orderNumber: order.orderNumber,
          payableAmount: Number(reportedPayload.payableAmount ?? order.totalAmount),
          payableCurrency: String(reportedPayload.payableCurrency ?? order.currency),
          totalAmount: Number(order.totalAmount),
          currency: order.currency,
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          senderName: (reportedPayload.senderName as string) || null,
          hasReceipt: Boolean(reportedPayload.receiptImageData),
        });
      } catch (telegramErr: any) {
        console.warn(
          "[MANUAL_PAYMENTS] Telegram payment-reported notification skipped/failed:",
          telegramErr?.message || telegramErr
        );
      }
    }
    return this.toState(order, buildManualMethods(await this.readStored()));
  }

  // ---------------------------------------------------------------- администратор

  async listPending(actor: AccessTokenPayload) {
    this.assertStaff(actor);
    const orders = await this.prisma.order.findMany({
      where: {
        status: OrderStatus.PENDING_PAYMENT,
        payments: { some: { paymentGateway: { in: [...MANUAL_GATEWAYS] }, status: PaymentStatus.PENDING } },
      },
      orderBy: { createdAt: "asc" },
      take: 200,
      include: {
        items: { select: { productSnapshot: true } },
        payments: {
          where: { paymentGateway: { in: [...MANUAL_GATEWAYS] }, status: PaymentStatus.PENDING },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    return orders.map((order) => {
      const payment = order.payments[0];
      const payload = payloadOf(payment?.gatewayPayload);
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        customerEmail: order.customerEmail,
        customerName: order.customerName,
        items: order.items.map((item) => String(payloadOf(item.productSnapshot).title || "Выкройка")),
        totalAmount: Number(order.totalAmount),
        currency: order.currency,
        payableAmount: Number(payload.payableAmount ?? order.totalAmount),
        payableCurrency: String(payload.payableCurrency ?? order.currency),
        gateway: payment?.paymentGateway || null,
        customerNotifiedAt: (payload.customerNotifiedAt as string) || null,
        senderName: (payload.senderName as string) || null,
        hasReceipt: Boolean(payload.receiptImageData),
        createdAt: order.createdAt.toISOString(),
      };
    });
  }

  async confirm(
    actor: AccessTokenPayload,
    orderId: string,
    input: { evidenceType: string; bankReference?: string }
  ): Promise<AdminActionResult> {
    this.assertAdmin(actor);
    if (input.evidenceType !== "BANK_CREDIT") {
      throw new BadRequestError(
        "SCREENSHOT_NOT_PROOF",
        "Скриншот или квитанция не подтверждают поступление денег. Подтвердить можно только фактическое зачисление в банке."
      );
    }
    const reference = (input.bankReference || "").trim().slice(0, 120);

    const result = await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, orderId);
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          payments: { orderBy: { createdAt: "desc" } },
          items: { include: { variant: { include: { size: true } } } },
        },
      });
      if (!order) throw new NotFoundError("ORDER_NOT_FOUND", "Заказ не найден");

      const manual = order.payments.filter((item) => isManualTransferGateway(item.paymentGateway));
      if (manual.length === 0) {
        throw new BadRequestError(
          "NOT_MANUAL_ORDER",
          "У заказа нет ручного перевода. Подтверждать эквайринговый платёж этим действием нельзя."
        );
      }
      if (order.status === OrderStatus.PAID && manual.some((p) => p.status === PaymentStatus.SUCCEEDED)) {
        return { order, idempotent: true };
      }
      const payment = manual.find((p) => p.status === PaymentStatus.PENDING);
      if (!payment || order.status !== OrderStatus.PENDING_PAYMENT) {
        throw new BadRequestError("PAYMENT_NOT_AWAITING", "Заказ не ожидает подтверждения перевода.");
      }
      if (!order.userId) {
        throw new BadRequestError(
          "ORDER_WITHOUT_ACCOUNT",
          "Заказ не привязан к аккаунту покупателя, поэтому файлы некому выдать."
        );
      }

      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.SUCCEEDED,
          gatewayPayload: {
            ...payloadOf(payment.gatewayPayload),
            evidenceType: "BANK_CREDIT",
            bankReference: reference || null,
            confirmedAt: new Date().toISOString(),
            confirmedBy: actor.sub,
          } as Prisma.InputJsonValue,
        },
      });
      await tx.order.update({ where: { id: order.id }, data: { status: OrderStatus.PAID } });
      await grantPurchaseEntitlements(tx, order);
      const granted = await tx.purchaseEntitlement.count({ where: { orderItem: { orderId: order.id } } });
      if (granted === 0) {
        // Откатываем всё: нельзя отметить заказ оплаченным и не выдать покупателю ни одного файла.
        throw new BadRequestError("NOTHING_TO_GRANT", "В заказе нет активных файлов для выдачи. Проверьте товар и повторите.");
      }
      await this.audit(tx, actor, "ManualPayment", order.id, {
        event: "PAYMENT_CONFIRMED",
        from: OrderStatus.PENDING_PAYMENT,
        to: OrderStatus.PAID,
        paymentId: payment.id,
        gateway: payment.paymentGateway,
        evidenceType: "BANK_CREDIT",
        bankReference: reference || null,
        filesGranted: granted,
      });
      return { order, idempotent: false };
    }, TX_OPTIONS);

    const emailAccepted = result.idempotent ? false : await this.sendPaidEmails(result.order);
    return {
      orderId: result.order.id,
      orderNumber: result.order.orderNumber,
      status: OrderStatus.PAID,
      idempotent: result.idempotent,
      emailAccepted,
    };
  }

  /** Перевод не найден в банке: попытка закрывается, покупатель может выбрать способ оплаты заново. */
  async reject(actor: AccessTokenPayload, orderId: string, reason: string): Promise<AdminActionResult> {
    this.assertAdmin(actor);
    const order = await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, orderId);
      const found = await tx.order.findUnique({
        where: { id: orderId },
        include: { payments: { orderBy: { createdAt: "desc" } } },
      });
      if (!found) throw new NotFoundError("ORDER_NOT_FOUND", "Заказ не найден");
      const payment = found.payments.find(
        (p) => isManualTransferGateway(p.paymentGateway) && p.status === PaymentStatus.PENDING
      );
      if (!payment || found.status !== OrderStatus.PENDING_PAYMENT) {
        throw new BadRequestError("PAYMENT_NOT_AWAITING", "Заказ не ожидает подтверждения перевода.");
      }
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.FAILED,
          gatewayPayload: {
            ...payloadOf(payment.gatewayPayload),
            rejectedAt: new Date().toISOString(),
            rejectedBy: actor.sub,
            rejectionReason: reason,
          } as Prisma.InputJsonValue,
        },
      });
      await tx.order.update({ where: { id: found.id }, data: { status: OrderStatus.PENDING } });
      await this.audit(tx, actor, "ManualPayment", found.id, {
        event: "PAYMENT_REJECTED",
        from: OrderStatus.PENDING_PAYMENT,
        to: OrderStatus.PENDING,
        paymentId: payment.id,
        gateway: payment.paymentGateway,
        reason,
      });
      return found;
    }, TX_OPTIONS);

    const emailAccepted = await this.tryMail("PAYMENT_REJECTED", () =>
      this.mailService.sendPaymentRejectedEmail?.(
        order.customerEmail,
        order.orderNumber,
        reason,
        this.orderUrl(order.id)
      )
    );
    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: OrderStatus.PENDING,
      idempotent: false,
      emailAccepted,
    };
  }

  // ---------------------------------------------------------------- внутреннее

  private async sendPaidEmails(order: {
    id: string;
    customerEmail: string;
    orderNumber: string;
    items: Array<{ productSnapshot: unknown }>;
  }): Promise<boolean> {
    const libraryUrl = `${this.frontendBase()}/cabinet/library`;
    const paid = await this.tryMail("PAYMENT_SUCCESS", () =>
      this.mailService.sendPaymentSuccessEmail(order.customerEmail, order.orderNumber, libraryUrl)
    );

    // PDF вкладываем прямо в письмо — покупателю не нужно заходить в кабинет,
    // чтобы увидеть файл сразу после подтверждения оплаты.
    let attachments: Array<{ filename: string; content: string }> = [];
    try {
      attachments = await this.ordersService.getOrderPatternFileAttachments(order.id);
    } catch {
      // Письмо всё равно уйдёт со ссылкой на кабинет, просто без вложения.
    }

    const delivery = await this.tryMail("DIGITAL_DELIVERY", () =>
      this.mailService.sendDigitalDeliveryEmail(
        order.customerEmail,
        order.orderNumber,
        order.items.map((item) => {
          const snapshot = payloadOf(item.productSnapshot);
          const size = payloadOf(snapshot.size);
          return {
            title: String(snapshot.title || "Цифровая выкройка"),
            size: String(size.label || size.code || "—"),
            downloadUrl: libraryUrl,
          };
        }),
        attachments
      )
    );
    return paid && delivery;
  }

  /** Сбой почты не должен отменять уже зафиксированную в БД операцию. */
  private async tryMail(template: string, send: () => Promise<void> | undefined): Promise<boolean> {
    try {
      const pending = send();
      if (!pending) return false;
      await pending;
      return true;
    } catch (err: any) {
      console.warn(`[MANUAL_PAYMENTS] Email ${template} not accepted: ${err?.code || err?.message || "unknown"}`);
      return false;
    }
  }

  private frontendBase(): string {
    return (process.env.FRONTEND_URL || "https://lekalojiide.vercel.app").replace(/\/+$/, "");
  }

  private orderUrl(orderId: string): string {
    return `${this.frontendBase()}/cabinet/orders/${orderId}`;
  }

  private async lockOrder(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId}::uuid FOR UPDATE`;
  }

  private async loadOwnOrder(user: AccessTokenPayload, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: { orderBy: { createdAt: "desc" } } },
    });
    // Чужой и несуществующий заказ неотличимы: не раскрываем, что такой заказ есть.
    if (!order || order.userId !== user.sub) {
      throw new NotFoundError("ORDER_NOT_FOUND", "Заказ не найден");
    }
    return order;
  }

  private toListItems(methods: ManualMethodPublicView[]): ManualMethodListItem[] {
    return methods
      .filter((m) => m.available)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(({ id, name, audience, currency, limitations }) => ({ id, name, audience, currency, limitations }));
  }

  private toState(
    order: {
      id: string;
      orderNumber: string;
      status: OrderStatus;
      totalAmount: Prisma.Decimal;
      currency: string;
      payments: Array<{ paymentGateway: string; status: PaymentStatus; gatewayPayload: unknown }>;
    },
    methods: ManualMethodPublicView[]
  ): ManualPaymentState {
    const manual = order.payments.filter((p) => isManualTransferGateway(p.paymentGateway));
    const active =
      order.status === OrderStatus.PENDING_PAYMENT
        ? manual.find((p) => p.status === PaymentStatus.PENDING)
        : undefined;
    const payload = payloadOf(active?.gatewayPayload);
    // По methodId, а не по рельсу: на одном рельсе может быть несколько способов (разные банки/карты).
    const configured = active ? methods.find((m) => m.id === String(payload.methodId || "")) : undefined;
    const method = configured?.available ? configured : null;
    const lastFailed = order.status === OrderStatus.PENDING && manual[0]?.status === PaymentStatus.FAILED ? manual[0] : null;
    const open = order.status === OrderStatus.PENDING || order.status === OrderStatus.PENDING_PAYMENT;

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      totalAmount: Number(order.totalAmount),
      currency: order.currency,
      payable: active
        ? {
            amount: Number(payload.payableAmount ?? order.totalAmount),
            currency: String(payload.payableCurrency ?? order.currency),
            kgsPerUnit: typeof payload.kgsPerUnit === "number" ? payload.kgsPerUnit : null,
          }
        : null,
      method,
      methodDisabled: Boolean(active && !method),
      paymentPurpose: `Заказ ${order.orderNumber}`,
      customerNotifiedAt: (payload.customerNotifiedAt as string) || null,
      rejectionReason: lastFailed ? String(payloadOf(lastFailed.gatewayPayload).rejectionReason || "") || null : null,
      availableMethods: open ? this.toListItems(methods) : [],
    };
  }

  private async readStored(): Promise<StoredManualMethods> {
    const row = await this.prisma.homepageConfig.findUnique({ where: { id: CONFIG_ID } });
    return parseStoredManualMethods(row?.data);
  }

  private assertAdmin(actor: AccessTokenPayload) {
    if (actor.role !== Role.ADMIN) {
      throw new ForbiddenError(
        "INSUFFICIENT_PERMISSIONS",
        "Подтверждать оплату и менять реквизиты может только администратор"
      );
    }
  }

  private assertStaff(actor: AccessTokenPayload) {
    if (actor.role !== Role.ADMIN && actor.role !== Role.CONTENT_MANAGER) {
      throw new ForbiddenError("INSUFFICIENT_PERMISSIONS", "Список оплат доступен только персоналу");
    }
  }

  private async audit(
    tx: Prisma.TransactionClient,
    actor: AccessTokenPayload,
    entityType: string,
    entityId: string | null,
    changesDiff: Prisma.InputJsonValue
  ) {
    await tx.auditLog.create({
      data: { actorId: actor.sub, actorRole: actor.role, action: AuditAction.UPDATE, entityType, entityId, changesDiff },
    });
  }
}
