import { Injectable, Optional } from "@nestjs/common";
import { PrismaClient, Role } from "@prisma/client";
import { PrismaService } from "../../lib/prisma.service";
import { prisma as defaultPrisma } from "../../lib/prisma";
import { AccessTokenPayload } from "../../utils/jwt";
import { AppError } from "../../utils/errors";
import { AuthService } from "../auth/auth.service";
import { ManualPaymentsService } from "../manual-payments/manual-payments.service";
import { MANUAL_GATEWAYS } from "../manual-payments/manual-payment.policy";
import {
  answerCallbackQuery,
  appendToMessageText,
  callTelegramApi,
  sendReceiptPhoto,
} from "../notifications/telegram-notification.service";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOGIN_START_RE = /^\/start login_([A-Za-z0-9_-]{16,64})$/;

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
    private readonly authService: AuthService,
    @Optional() prismaService?: PrismaService,
    @Optional() customPrisma?: PrismaClient
  ) {
    this.prisma = customPrisma || prismaService?.client || defaultPrisma;
    this.botToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
    this.adminChatId = (process.env.TELEGRAM_CHAT_ID || "").trim();
  }

  async handleUpdate(update: any): Promise<void> {
    if (!this.botToken) return;

    const message = update?.message;
    const loginMatch = typeof message?.text === "string" ? LOGIN_START_RE.exec(message.text) : null;
    if (loginMatch) {
      await this.handleLoginStart(message, loginMatch[1]);
      return;
    }

    const cq = update?.callback_query;
    if (!cq?.id) return; // Остальное нас интересует только в виде нажатий кнопок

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

  /** Подтверждает вход по диплинку: /start login_<token>, присланный после перехода по ссылке t.me/<bot>?start=login_<token>. */
  private async handleLoginStart(message: any, token: string): Promise<void> {
    const chatId = String(message.chat?.id ?? "");
    const from = message.from || {};
    if (!chatId || !from.id) return;

    const confirmed = await this.authService.confirmTelegramDeepLinkLogin(token, BigInt(from.id), {
      telegramUsername: typeof from.username === "string" ? from.username.toLowerCase() : null,
      telegramFirstName: typeof from.first_name === "string" ? from.first_name : null,
      telegramLastName: typeof from.last_name === "string" ? from.last_name : null,
      telegramPhotoUrl: null,
    });

    const text = confirmed
      ? "✅ Вход подтверждён. Вернитесь на вкладку сайта — она сама войдёт в аккаунт."
      : "Эта ссылка для входа уже использована или устарела. Вернитесь на сайт и попробуйте снова.";
    await callTelegramApi(this.botToken, "sendMessage", { chat_id: chatId, text });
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
