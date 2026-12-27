import { Body, Controller, Headers, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { ForbiddenError } from "../../utils/errors";
import { TelegramWebhookService } from "./telegram-webhook.service";

/**
 * Принимает обновления от Telegram (нажатия инлайн-кнопок «Показать чек» /
 * «Подтвердить и отправить выкройку»). Единственная защита — секретный токен
 * вебхука (заголовок X-Telegram-Bot-Api-Secret-Token, см. setWebhook), который
 * знают только Telegram и наш сервер: это не пользовательский эндпоинт,
 * обычная авторизация по Bearer-токену здесь неприменима.
 */
@Controller("telegram")
export class TelegramWebhookController {
  constructor(private readonly webhookService: TelegramWebhookService) {}

  @Post("webhook")
  @HttpCode(HttpStatus.OK)
  async webhook(
    @Body() update: unknown,
    @Headers("x-telegram-bot-api-secret-token") secretToken?: string
  ): Promise<{ ok: true }> {
    const expected = (process.env.TELEGRAM_WEBHOOK_SECRET || "").trim();
    if (!expected || secretToken !== expected) {
      throw new ForbiddenError("TELEGRAM_WEBHOOK_FORBIDDEN", "Неверный секрет вебхука");
    }

    // Отвечаем 200 сразу после фактической обработки: Telegram ретраит медленные/ошибочные вебхуки,
    // а наши операции (подтверждение оплаты) не должны выполняться повторно без необходимости.
    try {
      await this.webhookService.handleUpdate(update);
    } catch (err: any) {
      console.error("[TELEGRAM_WEBHOOK] Unhandled error:", err?.message || err);
    }
    return { ok: true };
  }
}
