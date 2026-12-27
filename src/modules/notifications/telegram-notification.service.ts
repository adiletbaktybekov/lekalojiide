/**
 * Уведомления о новых заказах в Telegram-канал администратора.
 * Намеренно best-effort: сбой отправки никогда не должен срывать оформление заказа.
 */
export interface NewOrderNotificationData {
  orderNumber: string;
  totalAmount: number;
  currency: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  items: Array<{ title: string; size: string; format: string }>;
}

export interface ITelegramNotificationService {
  notifyNewOrder(order: NewOrderNotificationData): Promise<void>;
}

export function buildNewOrderMessage(order: NewOrderNotificationData): string {
  const itemsText = order.items.length
    ? order.items.map((it) => `• ${it.title} (${it.size}, ${it.format})`).join("\n")
    : "—";
  const phoneLine = order.customerPhone ? `\nТелефон: ${order.customerPhone}` : "";
  return (
    `🛍 Новый заказ ${order.orderNumber}\n` +
    `Сумма: ${order.totalAmount} ${order.currency}\n` +
    `Покупатель: ${order.customerName}${phoneLine}\n` +
    `Email: ${order.customerEmail}\n\n` +
    `Товары (${order.items.length}):\n${itemsText}`
  );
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
}

/**
 * Отправляет сообщение о новом заказе в Telegram-канал через Bot API.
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
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(`https://api.telegram.org/bot${this.botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: this.chatId, text }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        console.error(`[TELEGRAM] Ошибка отправки (HTTP ${res.status}): ${errText.slice(0, 300)}`);
        return;
      }
      console.log(`[TELEGRAM] Уведомление о заказе ${order.orderNumber} отправлено`);
    } catch (err: any) {
      console.error(`[TELEGRAM] Не удалось отправить уведомление: ${err?.message || err}`);
    } finally {
      clearTimeout(timeoutId);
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
