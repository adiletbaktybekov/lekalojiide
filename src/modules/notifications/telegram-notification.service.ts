/**
 * Уведомления о заказах и оплатах в Telegram администратора.
 * Намеренно best-effort: сбой отправки никогда не должен срывать оформление заказа
 * или подтверждение оплаты.
 */
export interface NewOrderNotificationData {
  orderNumber: string;
  totalAmount: number;
  currency: string;
  customerName: string;
  customerTelegram: string | null;
  customerPhone: string | null;
  items: Array<{ title: string; size: string; format: string }>;
}

export interface PaymentReportedNotificationData {
  orderId: string;
  orderNumber: string;
  payableAmount: number;
  payableCurrency: string;
  totalAmount: number;
  currency: string;
  customerName: string;
  customerTelegram: string | null;
  senderName: string | null;
  hasReceipt: boolean;
}

export interface ITelegramNotificationService {
  notifyNewOrder(order: NewOrderNotificationData): Promise<void>;
  notifyPaymentReported(data: PaymentReportedNotificationData): Promise<void>;
}

export function buildNewOrderMessage(order: NewOrderNotificationData): string {
  const itemsText = order.items.length
    ? order.items.map((it) => `• ${it.title} (${it.size}, ${it.format})`).join("\n")
    : "—";
  const phoneLine = order.customerPhone ? `\nТелефон: ${order.customerPhone}` : "";
  const telegramLine = order.customerTelegram ? `\nTelegram: @${order.customerTelegram}` : "";
  return (
    `🛍 Новый заказ ${order.orderNumber}\n` +
    `Сумма: ${order.totalAmount} ${order.currency}\n` +
    `Покупатель: ${order.customerName}${phoneLine}${telegramLine}\n\n` +
    `Товары (${order.items.length}):\n${itemsText}`
  );
}

export function buildPaymentReportedMessage(data: PaymentReportedNotificationData): string {
  const senderLine = data.senderName ? `\nОтправитель перевода: ${data.senderName}` : "";
  const receiptLine = data.hasReceipt ? "\nЧек прикреплён — нажмите «Показать чек»." : "\nЧек не прикреплён.";
  const telegramSuffix = data.customerTelegram ? ` (@${data.customerTelegram})` : "";
  return (
    `💳 Покупатель сообщил о переводе — заказ ${data.orderNumber}\n` +
    `К оплате: ${data.payableAmount} ${data.payableCurrency} (заказ на ${data.totalAmount} ${data.currency})\n` +
    `Покупатель: ${data.customerName}${telegramSuffix}${senderLine}${receiptLine}\n\n` +
    `Проверьте зачисление в банке перед подтверждением — скриншот/чек это не доказывает.`
  );
}

/** Callback-данные инлайн-кнопок. Короче 64 байт — лимит Telegram Bot API. */
export const TELEGRAM_CALLBACK = {
  showReceipt: (orderId: string) => `receipt:${orderId}`,
  confirmPayment: (orderId: string) => `confirm:${orderId}`,
};

/**
 * Низкоуровневый вызов Telegram Bot API. Используется как сервисом уведомлений,
 * так и обработчиком вебхука (callback-кнопок) — чтобы не дублировать fetch-логику.
 */
export async function callTelegramApi(
  botToken: string,
  method: string,
  body: Record<string, unknown> | FormData,
  timeoutMs = 10000
): Promise<any> {
  const url = `https://api.telegram.org/bot${botToken}/${method}`;
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: isForm ? undefined : { "Content-Type": "application/json" },
      body: isForm ? (body as FormData) : JSON.stringify(body),
      signal: controller.signal,
    });
    const json: any = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      console.error(`[TELEGRAM] ${method} failed (HTTP ${res.status}): ${JSON.stringify(json).slice(0, 300)}`);
    }
    return json;
  } catch (err: any) {
    console.error(`[TELEGRAM] ${method} threw: ${err?.message || err}`);
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

/** Отправляет чек (data:image/...;base64,...) как фото в чат. Возвращает false, если data-URL некорректен. */
export async function sendReceiptPhoto(
  botToken: string,
  chatId: string,
  dataUrl: string,
  caption?: string
): Promise<boolean> {
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) return false;
  const buffer = Buffer.from(match[2], "base64");
  const ext = match[1] === "jpeg" ? "jpg" : match[1];
  const form = new FormData();
  form.append("chat_id", chatId);
  if (caption) form.append("caption", caption);
  form.append("photo", new Blob([buffer], { type: `image/${match[1]}` }), `receipt.${ext}`);
  const result = await callTelegramApi(botToken, "sendPhoto", form);
  return Boolean(result?.ok);
}

export async function answerCallbackQuery(
  botToken: string,
  callbackQueryId: string,
  text?: string,
  showAlert = false
): Promise<void> {
  await callTelegramApi(botToken, "answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text: text?.slice(0, 200),
    show_alert: showAlert,
  });
}

export async function editMessageReplyMarkup(
  botToken: string,
  chatId: string,
  messageId: number,
  inlineKeyboard: Array<Array<{ text: string; callback_data: string }>>
): Promise<void> {
  await callTelegramApi(botToken, "editMessageReplyMarkup", {
    chat_id: chatId,
    message_id: messageId,
    reply_markup: { inline_keyboard: inlineKeyboard },
  });
}

/**
 * Дописывает итог обработки в конец сообщения и убирает инлайн-кнопки —
 * чтобы по уже обработанному уведомлению нельзя было случайно нажать повторно.
 */
export async function appendToMessageText(
  botToken: string,
  chatId: string,
  messageId: number,
  originalText: string,
  suffix: string
): Promise<void> {
  await callTelegramApi(botToken, "editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text: `${originalText}\n\n${suffix}`,
    reply_markup: { inline_keyboard: [] },
  });
}

/**
 * Используется, когда TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID не заданы — просто
 * логирует, что уведомление было бы отправлено. Безопасный no-op по умолчанию.
 */
export class ConsoleTelegramNotificationService implements ITelegramNotificationService {
  async notifyNewOrder(order: NewOrderNotificationData): Promise<void> {
    console.log(
      `[TELEGRAM] (не настроен: TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID отсутствуют) Новый заказ ${order.orderNumber} на ${order.totalAmount} ${order.currency}`
    );
  }

  async notifyPaymentReported(data: PaymentReportedNotificationData): Promise<void> {
    console.log(
      `[TELEGRAM] (не настроен: TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID отсутствуют) Чек по заказу ${data.orderNumber}`
    );
  }
}

/**
 * Отправляет сообщения о заказах и оплатах в Telegram через Bot API.
 * TELEGRAM_CHAT_ID может быть числовым ID (включая отрицательный для каналов/групп,
 * например -1001234567890) либо публичным @username канала.
 */
export class TelegramNotificationService implements ITelegramNotificationService {
  private readonly botToken: string;
  private readonly chatId: string;

  constructor(options?: { botToken?: string; chatId?: string }) {
    this.botToken = (options?.botToken ?? process.env.TELEGRAM_BOT_TOKEN ?? "").trim();
    this.chatId = (options?.chatId ?? process.env.TELEGRAM_CHAT_ID ?? "").trim();
  }

  async notifyNewOrder(order: NewOrderNotificationData): Promise<void> {
    if (!this.botToken || !this.chatId) {
      console.warn("[TELEGRAM] Пропущено: TELEGRAM_BOT_TOKEN или TELEGRAM_CHAT_ID не заданы");
      return;
    }
    const text = buildNewOrderMessage(order);
    const result = await callTelegramApi(this.botToken, "sendMessage", { chat_id: this.chatId, text });
    if (result?.ok) {
      console.log(`[TELEGRAM] Уведомление о заказе ${order.orderNumber} отправлено`);
    }
  }

  async notifyPaymentReported(data: PaymentReportedNotificationData): Promise<void> {
    if (!this.botToken || !this.chatId) {
      console.warn("[TELEGRAM] Пропущено: TELEGRAM_BOT_TOKEN или TELEGRAM_CHAT_ID не заданы");
      return;
    }
    const text = buildPaymentReportedMessage(data);
    const inline_keyboard: Array<Array<{ text: string; callback_data: string }>> = [];
    if (data.hasReceipt) {
      inline_keyboard.push([{ text: "📄 Показать чек", callback_data: TELEGRAM_CALLBACK.showReceipt(data.orderId) }]);
    }
    inline_keyboard.push([
      { text: "✅ Подтвердить и отправить выкройку", callback_data: TELEGRAM_CALLBACK.confirmPayment(data.orderId) },
    ]);
    const result = await callTelegramApi(this.botToken, "sendMessage", {
      chat_id: this.chatId,
      text,
      reply_markup: { inline_keyboard },
    });
    if (result?.ok) {
      console.log(`[TELEGRAM] Уведомление о переводе по заказу ${data.orderNumber} отправлено`);
    }
  }
}

export function createTelegramNotificationService(): ITelegramNotificationService {
  const botToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || "").trim();
  if (botToken && chatId) {
    return new TelegramNotificationService({ botToken, chatId });
  }
  return new ConsoleTelegramNotificationService();
}
