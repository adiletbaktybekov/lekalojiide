import { z } from "zod";

const MAX_QR_BYTES = 400 * 1024;
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const MAX_METHODS = 20;

/**
 * Защита от случайной публикации секретов карты: CVV/CVC, PIN, срок действия.
 * Для входящего перевода эти данные не нужны никогда.
 */
export function containsCardSecret(text: string): boolean {
  return (
    /\b(cvv2?|cvc2?|pin)\b/i.test(text) ||
    /(^|[^а-яё])(пин|пин-?код|срок действия|код на обороте)([^а-яё]|$)/i.test(text) ||
    /(^|\D)(0[1-9]|1[0-2])\s*\/\s*(\d{2}|20\d{2})(\D|$)/.test(text)
  );
}

/** Проверка, что data-URL действительно содержит PNG/JPEG/WebP (по сигнатуре, а не по заголовку). */
export function isValidQrImageData(dataUrl: string, maxBytes: number = MAX_QR_BYTES): boolean {
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) return false;
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length < 64 || bytes.length > maxBytes) return false;
  if (match[1] === "png") return bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
  if (match[1] === "jpeg") return bytes.subarray(0, 3).toString("hex") === "ffd8ff";
  return bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP";
}

/** То же самое, но для чеков об оплате, загружаемых покупателем (до 5 МБ — это фото, а не значок). */
export function isValidReceiptImageData(dataUrl: string): boolean {
  return isValidQrImageData(dataUrl, MAX_RECEIPT_BYTES);
}

const safeText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { message: `Не более ${max} символов` })
    .refine((v) => !containsCardSecret(v), {
      message: "Уберите CVV, PIN и срок действия карты: для перевода они не нужны и публиковать их опасно",
    });

const methodIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[A-Za-z0-9_-]+$/, { message: "Недопустимый идентификатор способа оплаты" });

const QrMethodSchema = z
  .object({
    id: methodIdSchema,
    enabled: z.boolean().optional().default(false),
    bankName: safeText(120).optional().default(""),
    recipientName: safeText(160).optional().default(""),
    accountNumber: safeText(64).optional().default(""),
    qrImageUrl: z
      .string()
      .trim()
      .max(1000)
      .refine((v) => v === "" || /^https:\/\//i.test(v), { message: "Ссылка на QR должна начинаться с https://" })
      .optional()
      .default(""),
    qrImageData: z
      .string()
      .max(600_000, { message: "Изображение QR слишком большое (до 400 КБ)" })
      .refine((v) => v === "" || isValidQrImageData(v), {
        message: "QR должен быть изображением PNG, JPG или WebP до 400 КБ",
      })
      .optional()
      .default(""),
    paymentPurposeSupported: z.boolean().optional().default(false),
  })
  .strict();

const CardMethodSchema = z
  .object({
    id: methodIdSchema,
    enabled: z.boolean().optional().default(false),
    bankName: safeText(120).optional().default(""),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .refine((v) => v === "" || /^[A-Z]{3}$/.test(v), { message: "Валюта — трёхбуквенный код, например USD" })
      .optional()
      .default(""),
    kgsPerUnit: z.number().positive().max(100_000).nullish().transform((v) => v ?? undefined),
    publicDetails: safeText(1000).optional().default(""),
    internationalTransferConfirmed: z.boolean().optional().default(false),
  })
  .strict();

export const ManualPaymentConfigSchema = z.object({
  qrMethods: z.array(QrMethodSchema).max(MAX_METHODS, { message: `Не более ${MAX_METHODS} способов` }).optional().default([]),
  cardMethods: z.array(CardMethodSchema).max(MAX_METHODS, { message: `Не более ${MAX_METHODS} способов` }).optional().default([]),
});

export const AssignMethodSchema = z.object({
  methodId: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^(qr|card):[A-Za-z0-9_-]+$/, { message: "Некорректный способ оплаты" }),
});

export const NotifyTransferSchema = z.object({
  senderName: z.string().trim().max(120).optional().default(""),
  receiptImageData: z
    .string()
    .max(7_000_000, { message: "Чек слишком большой (до 5 МБ)" })
    .refine((v) => v === "" || isValidReceiptImageData(v), {
      message: "Чек должен быть изображением PNG, JPG или WebP до 5 МБ",
    })
    .optional()
    .default(""),
});

export const ConfirmPaymentSchema = z.object({
  evidenceType: z.string().max(40),
  bankReference: z.string().trim().max(120).optional().default(""),
});

export const ReasonSchema = z.object({
  reason: z.string().trim().min(3, { message: "Укажите причину (минимум 3 символа)" }).max(500),
});
