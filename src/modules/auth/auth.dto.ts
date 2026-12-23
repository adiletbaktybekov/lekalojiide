import { z } from "zod";
import { Role, User } from "@prisma/client";

/**
 * Приводит телефон к каноническому виду (только "+" и цифры), чтобы
 * "+996 707 900 627" и "+996707900627" считались одним и тем же номером
 * при регистрации, входе и поиске уникальности в БД.
 */
export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return (hasPlus ? "+" : "") + digits;
}

export const RegisterDtoSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email({ message: "Некорректный формат email" })
    .max(255),
  phone: z
    .string()
    .trim()
    .min(6, { message: "Укажите номер телефона" })
    .max(50)
    .regex(/^[+\d][\d\s()-]{5,}$/, { message: "Некорректный формат номера телефона" })
    .transform(normalizePhone),
  password: z
    .string()
    .min(8, { message: "Пароль должен содержать не менее 8 символов" })
    .max(100, { message: "Пароль не должен превышать 100 символов" })
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
      message: "Пароль должен содержать как минимум одну заглавную букву, одну строчную букву и одну цифру",
    }),
  firstName: z.string().trim().max(100).optional(),
  lastName: z.string().trim().max(100).optional(),
});

export type RegisterDto = z.infer<typeof RegisterDtoSchema>;

/**
 * Вход по номеру телефона (покупатели) или email (админы/контент-менеджеры —
 * у них может не быть телефона в системе). Один идентификатор, тип
 * определяется по формату: содержит "@" -> email, иначе -> телефон.
 */
export const LoginDtoSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, { message: "Укажите телефон или email" })
    .max(255),
  password: z.string().min(1, { message: "Введите пароль" }),
});

export type LoginDto = z.infer<typeof LoginDtoSchema>;

export const ForgotPasswordDtoSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email({ message: "Некорректный формат email" })
    .max(255),
});

export type ForgotPasswordDto = z.infer<typeof ForgotPasswordDtoSchema>;

export const ResetPasswordDtoSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(32, { message: "Некорректный формат токена восстановления" })
      .max(128),
    password: z
      .string()
      .min(8, { message: "Пароль должен содержать не менее 8 символов" })
      .max(100, { message: "Пароль не должен превышать 100 символов" })
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
        message:
          "Пароль должен содержать как минимум одну заглавную букву, одну строчную букву и одну цифру",
      })
      .optional(),
    newPassword: z
      .string()
      .min(8, { message: "Пароль должен содержать не менее 8 символов" })
      .max(100, { message: "Пароль не должен превышать 100 символов" })
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
        message:
          "Пароль должен содержать как минимум одну заглавную букву, одну строчную букву и одну цифру",
      })
      .optional(),
  })
  .refine((data) => Boolean(data.password || data.newPassword), {
    message: "Необходимо указать новый пароль",
    path: ["password"],
  });

export type ResetPasswordDto = z.infer<typeof ResetPasswordDtoSchema>;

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
  email: string;
  role: Role;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  isEmailVerified: boolean;
  isActive: boolean;
  createdAt: Date;
}

/**
 * Санитизация пользователя: исключение конфиденциальных полей
 */
export function sanitizeUser(user: User): SafeUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    isEmailVerified: user.isEmailVerified,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}
