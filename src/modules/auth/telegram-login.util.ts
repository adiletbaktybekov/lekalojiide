import * as crypto from "node:crypto";
import { z } from "zod";
import { callTelegramApi } from "../notifications/telegram-notification.service";

/**
 * Данные, которые присылает Telegram Login Widget после авторизации пользователя.
 * См. https://core.telegram.org/widgets/login
 */
export const TelegramAuthDtoSchema = z.object({
  id: z.number().int().positive(),
  first_name: z.string().trim().max(100).optional(),
  last_name: z.string().trim().max(100).optional(),
  username: z
    .string()
    .trim()
    .max(64)
    .regex(/^[A-Za-z0-9_]{1,64}$/, { message: "Некорректный формат Telegram username" })
    .optional(),
  photo_url: z.string().trim().url().optional(),
  auth_date: z.number().int().positive(),
  hash: z.string().trim().min(32).max(128),
});

export type TelegramAuthDto = z.infer<typeof TelegramAuthDtoSchema>;

/** Данные Telegram-виджета действительны не дольше суток — старые нельзя использовать повторно. */
const MAX_AUTH_AGE_SECONDS = 24 * 60 * 60;

/**
 * Проверка подлинности данных Telegram Login Widget: HMAC-SHA256 от
 * отсортированных полей с секретом SHA256(bot_token).
 * https://core.telegram.org/widgets/login#checking-authorization
 */
export function verifyTelegramAuth(data: TelegramAuthDto, botToken: string): boolean {
  if (!botToken) return false;

  const { hash, ...fields } = data;
  const checkString = Object.keys(fields)
    .sort()
    .filter((key) => (fields as Record<string, unknown>)[key] !== undefined)
    .map((key) => `${key}=${(fields as Record<string, unknown>)[key]}`)
    .join("\n");

  const secretKey = crypto.createHash("sha256").update(botToken).digest();
  const computedHash = crypto.createHmac("sha256", secretKey).update(checkString).digest("hex");

  const expected = Buffer.from(computedHash, "hex");
  const received = Buffer.from(hash.toLowerCase(), "hex");
  if (expected.length !== received.length) return false;

  return crypto.timingSafeEqual(expected, received);
}

export function isTelegramAuthFresh(authDateSeconds: number): boolean {
  const ageSeconds = Math.floor(Date.now() / 1000) - authDateSeconds;
  return ageSeconds >= 0 && ageSeconds <= MAX_AUTH_AGE_SECONDS;
}

let cachedBotUsername: { value: string | null; fetchedAt: number } | null = null;
const BOT_USERNAME_CACHE_MS = 10 * 60 * 1000;

/**
 * Username бота для встраивания Telegram Login Widget на фронтенде.
 * Запрашивается через Bot API (getMe) и коротко кэшируется в памяти —
 * сам username не секрет, но нет смысла дёргать Telegram на каждый визит.
 */
export async function fetchTelegramBotUsername(botToken: string): Promise<string | null> {
  if (cachedBotUsername && Date.now() - cachedBotUsername.fetchedAt < BOT_USERNAME_CACHE_MS) {
    return cachedBotUsername.value;
  }
  const result = await callTelegramApi(botToken, "getMe", {});
  const username = result?.ok && typeof result.result?.username === "string" ? result.result.username : null;
  cachedBotUsername = { value: username, fetchedAt: Date.now() };
  return username;
}
