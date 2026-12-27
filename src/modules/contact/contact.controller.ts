import { Body, Controller, HttpCode, HttpStatus, Optional, Post, Req } from "@nestjs/common";
import { Request } from "express";
import * as crypto from "node:crypto";
import { z } from "zod";
import { isAllowedOrigin } from "../../config/http.config";
import { ForbiddenError, UnprocessableEntityError } from "../../utils/errors";
import { InMemoryRateLimiter } from "../../utils/rate-limiter";

export const ContactFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Укажите имя (минимум 2 символа)")
    .max(120, "Имя слишком длинное (максимум 120 символов)"),
  contact: z
    .string()
    .trim()
    .min(5, "Укажите телефон или Telegram для связи")
    .max(120, "Слишком длинное значение"),
  topic: z.enum(["order", "pattern", "payment", "technical", "other"], {
    message: "Выберите корректную тему обращения",
  }),
  orderNumber: z
    .string()
    .trim()
    .max(64, "Номер заказа слишком длинный")
    .optional()
    .or(z.literal("")),
  message: z
    .string()
    .trim()
    .min(10, "Опишите вопрос подробнее (минимум 10 символов)")
    .max(2000, "Сообщение слишком длинное (максимум 2000 символов)"),
  acceptedPrivacy: z.literal(true, {
    message: "Необходимо согласие на обработку персональных данных",
  }),
  // Honeypot-поле для защиты от спам-ботов (должно оставаться пустым)
  website: z.string().max(255).optional().or(z.literal("")),
});

export type ContactFormDto = z.infer<typeof ContactFormSchema>;

export interface ContactSubmissionResult {
  referenceId: string;
  receivedAt: string;
  message: string;
}

@Controller("contact")
export class ContactController {
  private readonly rateLimiter: InMemoryRateLimiter;

  constructor(@Optional() rateLimiter?: InMemoryRateLimiter) {
    this.rateLimiter =
      rateLimiter ||
      new InMemoryRateLimiter(
        15 * 60 * 1000, // 15 минут
        5,              // максимум 5 обращений с одного IP за 15 минут
        10_000,
        "CONTACT_RATE_LIMITED",
        "Слишком много обращений за короткое время. Повторите попытку через несколько минут."
      );
  }

  /**
   * POST /api/v1/contact
   * Приём обращений через форму обратной связи с валидацией, защитой от спама (honeypot) и rate limiting.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async submitContact(@Body() body: unknown, @Req() req: Request) {
    const origin = (req.headers["origin"] || req.headers["referer"]) as string | undefined;
    if (origin && !isAllowedOrigin(origin)) {
      throw new ForbiddenError("CSRF_VIOLATION", "Запрос отклонен политикой CORS/CSRF");
    }

    const clientIp =
      (req.headers["x-forwarded-for"] as string | undefined)?.split(",")[0]?.trim() ||
      req.ip ||
      "unknown";
    const rateKey = `contact:${clientIp}`;
    this.rateLimiter.check(rateKey);

    const parsed = ContactFormSchema.safeParse(body);
    if (!parsed.success) {
      this.rateLimiter.increment(rateKey);
      throw new UnprocessableEntityError(
        "VALIDATION_ERROR",
        "Проверьте корректность заполнения формы обратной связи",
        parsed.error.format()
      );
    }

    const data = parsed.data;
    this.rateLimiter.increment(rateKey);

    // Honeypot anti-spam: если скрытое поле заполнено ботом, не логируем как реальное обращение
    if (data.website && data.website.trim().length > 0) {
      return {
        success: true,
        data: {
          referenceId: "LZ-SPAM-IGNORED",
          receivedAt: new Date().toISOString(),
          message: "Обращение принято.",
        },
        meta: { timestamp: new Date().toISOString() },
      };
    }

    const referenceId = `LZ-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const receivedAt = new Date().toISOString();

    // Логируем только обезличенные метаданные (без PII: без контакта, имени и текста сообщения)
    console.log(
      `[ContactController] Inquiry received: ref=${referenceId}, topic=${data.topic}, hasOrder=${Boolean(data.orderNumber)}`
    );

    const result: ContactSubmissionResult = {
      referenceId,
      receivedAt,
      message:
        "Ваше обращение принято. Служба поддержки свяжется с вами по указанному контакту в рабочее время.",
    };

    return {
      success: true,
      data: result,
      meta: { timestamp: receivedAt },
    };
  }
}
