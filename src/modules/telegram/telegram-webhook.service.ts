import { Injectable, Optional } from "@nestjs/common";
import { PrismaClient, Role } from "@prisma/client";
import { PrismaService } from "../../lib/prisma.service";
import { prisma as defaultPrisma } from "../../lib/prisma";
import { AccessTokenPayload } from "../../utils/jwt";
import { AppError } from "../../utils/errors";
import { ManualPaymentsService } from "../manual-payments/manual-payments.service";
import { MANUAL_GATEWAYS } from "../manual-payments/manual-payment.policy";
import {
  answerCallbackQuery,
  appendToMessageText,
  sendReceiptPhoto,
} from "../notifications/telegram-notification.service";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function payloadOf(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/**
 * Обрабатывает callback-нажатия инлайн-кнопок Telegram-уведомлений об оплате:
 * «Показать чек» и «Подтвердить и отправить выкройку». Вызывается из вебхука,
 * поэтому не доверяет ничему, кроме предварительно проверенного секрета вебхука
 * (проверка — в контроллере) и совпадения chat_id с настроенным TELEGRAM_CHAT_ID.
 */
@Injectable()
export class TelegramWebhookService {
  private readonly prisma: PrismaClient;
  private readonly botToken: string;
  private readonly adminChatId: string;

  constructor(
    private readonly manualPayments: ManualPaymentsService,
    @Optional() prismaService?: PrismaService,
    @Optional() customPrisma?: PrismaClient
  ) {
    this.prisma = customPrisma || prismaService?.client || defaultPrisma;
    this.botToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
    this.adminChatId = (process.env.TELEGRAM_CHAT_ID || "").trim();
  }

  async handleUpdate(update: any): Promise<void> {
    const cq = update?.callback_query;
    if (!cq?.id) return; // Нас интересуют только нажатия кнопок

    if (!this.botToken) return;

    const chatId = String(cq.message?.chat?.id ?? "");
    if (!this.adminChatId || chatId !== this.adminChatId) {
      // Чужой чат (бот не настроен на него) — не раскрываем ничего, просто гасим "часики".
      await answerCallbackQuery(this.botToken, cq.id, "Недоступно", true);
      return;
    }

    const [action, orderId] = String(cq.data || "").split(":");
    if (!orderId || !UUID_RE.test(orderId)) {
      await answerCallbackQuery(this.botToken, cq.id, "Некорректный запрос", true);
      return;
    }

    if (action === "receipt") {
      await this.handleShowReceipt(cq.id, chatId, orderId);
      return;
    }
    if (action === "confirm") {
      await this.handleConfirmPayment(cq.id, chatId, cq.message?.message_id, orderId, cq.message?.text || "");
      return;
    }
    await answerCallbackQuery(this.botToken, cq.id, "Неизвестное действие", true);
  }

  private async handleShowReceipt(callbackQueryId: string, chatId: string, orderId: string): Promise<void> {
    const payment = await this.prisma.payment.findFirst({
      where: { orderId, paymentGateway: { in: [...MANUAL_GATEWAYS] } },
      orderBy: { createdAt: "desc" },
    });
    const payload = payloadOf(payment?.gatewayPayload);
    const receiptImageData = typeof payload.receiptImageData === "string" ? payload.receiptImageData : "";
    if (!receiptImageData) {
      await answerCallbackQuery(this.botToken, callbackQueryId, "Чек не найден", true);
      return;
    }
    const sent = await sendReceiptPhoto(this.botToken, chatId, receiptImageData, "Чек по заказу");
    await answerCallbackQuery(
      this.botToken,
      callbackQueryId,
      sent ? "Чек отправлен" : "Не удалось отправить чек",
      !sent
    );
  }

  private async handleConfirmPayment(
    callbackQueryId: string,
    chatId: string,
    messageId: number | undefined,
    orderId: string,
    originalText: string
  ): Promise<void> {
    const admin = await this.prisma.user.findFirst({
      where: { role: Role.ADMIN, isActive: true },
      orderBy: { createdAt: "asc" },
    });
    if (!admin) {
      await answerCallbackQuery(this.botToken, callbackQueryId, "Админ-аккаунт не найден", true);
      return;
    }
    const actor: AccessTokenPayload = {
      sub: admin.id,
      email: admin.email,
      role: Role.ADMIN,
      sessionId: "telegram-bot",
    };

    try {
      const result = await this.manualPayments.confirm(actor, orderId, {
        evidenceType: "BANK_CREDIT",
        bankReference: "",
      });
      const note = result.idempotent
        ? "ℹ️ Уже было подтверждено ранее."
        : "✅ Оплата подтверждена, выкройка отправлена покупателю.";
      await answerCallbackQuery(this.botToken, callbackQueryId, result.idempotent ? "Уже подтверждено" : "Подтверждено!");
      if (messageId) {
        await appendToMessageText(this.botToken, chatId, messageId, originalText, note);
      }
    } catch (err: any) {
      // Кнопки намеренно оставляем на месте: ошибка может быть временной
      // (например, сбой БД), и администратор должен иметь возможность повторить попытку.
      const message = err instanceof AppError ? err.message : "Не удалось подтвердить оплату";
      await answerCallbackQuery(this.botToken, callbackQueryId, message, true);
    }
  }
}
