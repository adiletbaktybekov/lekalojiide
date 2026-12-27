import { z } from "zod";
import { Role, User } from "@prisma/client";

/**
 * Приводит телефон к каноническому виду (только "+" и цифры), чтобы
 * "+996 707 900 627" и "+996707900627" считались одним и тем же номером.
 */
export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return (hasPlus ? "+" : "") + digits;
}

export const UpdateProfileDtoSchema = z.object({
  firstName: z.string().trim().max(100, { message: "Имя не может превышать 100 символов" }).optional().nullable(),
  lastName: z.string().trim().max(100, { message: "Фамилия не может превышать 100 символов" }).optional().nullable(),
  phone: z
    .string()
    .trim()
    .max(50, { message: "Телефон не может превышать 50 символов" })
    .transform((v) => (v ? normalizePhone(v) : v))
    .optional()
    .nullable(),
});

export type UpdateProfileDto = z.infer<typeof UpdateProfileDtoSchema>;

/**
 * Публичное представление пользователя без утечки passwordHash
 */
export interface SafeUser {
  id: string;
  telegramUsername: string | null;
  telegramFirstName: string | null;
  telegramLastName: string | null;
  telegramPhotoUrl: string | null;
  role: Role;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  isActive: boolean;
  createdAt: Date;
}

/**
 * Санитизация пользователя: исключение конфиденциальных полей (telegramId, passwordHash)
 */
export function sanitizeUser(user: User): SafeUser {
  return {
    id: user.id,
    telegramUsername: user.telegramUsername,
    telegramFirstName: user.telegramFirstName,
    telegramLastName: user.telegramLastName,
    telegramPhotoUrl: user.telegramPhotoUrl,
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}
