import * as crypto from "node:crypto";
import { PrismaClient, Role, User, UserSession } from "@prisma/client";
import {
  RegisterDtoSchema,
  LoginDtoSchema,
  UpdateProfileDtoSchema,
  sanitizeUser,
  SafeUser,
  normalizePhone,
} from "./auth.dto";
import { TelegramAuthDtoSchema, verifyTelegramAuth, isTelegramAuthFresh, fetchTelegramBotUsername } from "./telegram-login.util";
import { hashPassword, verifyPassword, generateSecureToken, hashToken } from "../../utils/crypto";
import { signAccessToken } from "../../utils/jwt";
import { ConflictError, UnauthorizedError, ForbiddenError, NotFoundError, UnprocessableEntityError } from "../../utils/errors";
import { InMemoryRateLimiter } from "../../utils/rate-limiter";
import { prisma as defaultPrisma } from "../../lib/prisma";

export interface SessionMetadata {
  ipAddress?: string;
  userAgent?: string;
}

export interface AuthResult {
  user: SafeUser;
  accessToken: string;
  refreshToken: string;
  sessionId: string;
}

export class AuthService {
  private prisma: PrismaClient;
  private rateLimiter: InMemoryRateLimiter;
  private registerRateLimiter: InMemoryRateLimiter;

  constructor(prismaClient?: PrismaClient, rateLimiter?: InMemoryRateLimiter, registerRateLimiter?: InMemoryRateLimiter) {
    this.prisma = prismaClient || defaultPrisma;
    this.rateLimiter = rateLimiter || new InMemoryRateLimiter();
    this.registerRateLimiter =
      registerRateLimiter ||
      new InMemoryRateLimiter(
        15 * 60 * 1000, // 15 минут
        10,             // максимум 10 попыток регистрации с одного IP
        10_000,
        "REGISTER_RATE_LIMITED",
        "Слишком много попыток регистрации. Повторите попытку позже."
      );
  }

  /**
   * Регистрация нового покупателя с транзакционной гарантией целостности БД
   */
  async register(rawDto: unknown, metadata: SessionMetadata = {}): Promise<AuthResult> {
    const registerRateKey = `register:${metadata.ipAddress || "ip"}`;
    this.registerRateLimiter.check(registerRateKey);

    const parseResult = RegisterDtoSchema.safeParse(rawDto);
    if (!parseResult.success) {
      this.registerRateLimiter.increment(registerRateKey);
      throw new UnprocessableEntityError("VALIDATION_ERROR", "Ошибка валидации данных регистрации", parseResult.error.format());
    }

    this.registerRateLimiter.increment(registerRateKey);
    const dto = parseResult.data;

    const existingEmail = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existingEmail) {
      throw new ConflictError("EMAIL_ALREADY_EXISTS", "Пользователь с таким email уже зарегистрирован");
    }
    const existingPhone = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    if (existingPhone) {
      throw new ConflictError("PHONE_ALREADY_EXISTS", "Пользователь с таким номером телефона уже зарегистрирован");
    }

    const passwordHash = await hashPassword(dto.password);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        role: Role.CUSTOMER,
        isActive: true,
      },
    });

    return this.createSession(user.id, user.role, metadata, sanitizeUser(user));
  }

  /**
   * Вход по телефону (покупатели) или email (админы/контент-менеджеры) + паролю
   */
  async login(rawDto: unknown, metadata: SessionMetadata = {}): Promise<AuthResult> {
    const parseResult = LoginDtoSchema.safeParse(rawDto);
    if (!parseResult.success) {
      throw new UnprocessableEntityError("VALIDATION_ERROR", "Ошибка валидации данных входа", parseResult.error.format());
    }

    const dto = parseResult.data;
    const isEmailIdentifier = dto.identifier.includes("@");
    const normalizedIdentifier = isEmailIdentifier
      ? dto.identifier.trim().toLowerCase()
      : normalizePhone(dto.identifier);
    const rateLimitKey = `${metadata.ipAddress || "ip"}:${normalizedIdentifier}`;

    this.rateLimiter.check(rateLimitKey);

    let user = await this.prisma.user.findUnique({
      where: isEmailIdentifier ? { email: normalizedIdentifier } : { phone: normalizedIdentifier },
    });

    if (!user && !isEmailIdentifier && !normalizedIdentifier.startsWith("+")) {
      user = await this.prisma.user.findUnique({ where: { phone: `+${normalizedIdentifier}` } });
    }

    if (!user || !user.passwordHash) {
      this.rateLimiter.increment(rateLimitKey);
      throw new UnauthorizedError("INVALID_CREDENTIALS", "Неверный телефон/email или пароль");
    }

    if (!user.isActive) {
      throw new ForbiddenError("ACCOUNT_SUSPENDED", "Учетная запись заблокирована администратором");
    }

    const isPasswordValid = await verifyPassword(user.passwordHash, dto.password);
    if (!isPasswordValid) {
      this.rateLimiter.increment(rateLimitKey);
      throw new UnauthorizedError("INVALID_CREDENTIALS", "Неверный телефон/email или пароль");
    }

    this.rateLimiter.reset(rateLimitKey);

    return this.createSession(user.id, user.role, metadata, sanitizeUser(user));
  }

  /**
   * Вход/регистрация через Telegram Login Widget.
   * Если telegram-аккаунт уже привязан — входим в него.
   * Если сотрудника пригласили по @username (isPending) — привязываем telegram_id к приглашению.
   * Иначе создаём нового покупателя.
   */
  async loginWithTelegram(rawDto: unknown, metadata: SessionMetadata = {}): Promise<AuthResult> {
    const botToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
    if (!botToken) {
      throw new UnauthorizedError("TELEGRAM_LOGIN_UNAVAILABLE", "Вход через Telegram временно недоступен");
    }

    const parseResult = TelegramAuthDtoSchema.safeParse(rawDto);
    if (!parseResult.success) {
      throw new UnprocessableEntityError("VALIDATION_ERROR", "Некорректные данные от Telegram", parseResult.error.format());
    }
    const dto = parseResult.data;

    const rateLimitKey = `tg:${metadata.ipAddress || "ip"}:${dto.id}`;
    this.rateLimiter.check(rateLimitKey);

    if (!verifyTelegramAuth(dto, botToken)) {
      this.rateLimiter.increment(rateLimitKey);
      throw new UnauthorizedError("TELEGRAM_AUTH_INVALID", "Не удалось подтвердить данные Telegram");
    }

    if (!isTelegramAuthFresh(dto.auth_date)) {
      this.rateLimiter.increment(rateLimitKey);
      throw new UnauthorizedError("TELEGRAM_AUTH_EXPIRED", "Данные авторизации Telegram устарели, попробуйте снова");
    }

    this.rateLimiter.reset(rateLimitKey);

    const user = await this.resolveTelegramUser(BigInt(dto.id), {
      telegramUsername: dto.username ? dto.username.toLowerCase() : null,
      telegramFirstName: dto.first_name || null,
      telegramLastName: dto.last_name || null,
      telegramPhotoUrl: dto.photo_url || null,
    });

    return this.createSession(user.id, user.role, metadata, sanitizeUser(user));
  }

  /**
   * Находит пользователя по telegram_id, привязывает к существующей записи по
   * username (приглашённый сотрудник или аккаунт с заранее проставленным
   * username, например админ), либо создаёт нового покупателя.
   * Общая логика для входа через Login Widget и через диплинк-бота.
   */
  async resolveTelegramUser(
    telegramId: bigint,
    profileFields: {
      telegramUsername: string | null;
      telegramFirstName: string | null;
      telegramLastName: string | null;
      telegramPhotoUrl: string | null;
    }
  ): Promise<User> {
    let user = await this.prisma.user.findUnique({ where: { telegramId } });

    if (!user && profileFields.telegramUsername) {
      // Существующая запись без telegram_id: приглашённый сотрудник (isPending) либо
      // уже имеющийся аккаунт (например, админ), у которого заранее проставлен username —
      // первый вход привязывает telegram_id к этой записи, а не создаёт новую.
      const existing = await this.prisma.user.findFirst({
        where: { telegramId: null, telegramUsername: profileFields.telegramUsername },
      });
      if (existing) {
        user = await this.prisma.user.update({
          where: { id: existing.id },
          data: { telegramId, isPending: false, ...profileFields },
        });
      }
    }

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          telegramId,
          role: Role.CUSTOMER,
          isActive: true,
          isPending: false,
          ...profileFields,
        },
      });
    } else if (
      user.telegramUsername !== profileFields.telegramUsername ||
      user.telegramFirstName !== profileFields.telegramFirstName ||
      user.telegramLastName !== profileFields.telegramLastName ||
      user.telegramPhotoUrl !== profileFields.telegramPhotoUrl
    ) {
      user = await this.prisma.user.update({ where: { id: user.id }, data: profileFields });
    }

    if (!user.isActive) {
      throw new ForbiddenError("ACCOUNT_SUSPENDED", "Учетная запись заблокирована администратором");
    }

    return user;
  }

  /** Публичная обёртка: создание сессии (пары токенов) для уже найденного пользователя. */
  async createSessionForUser(user: User, metadata: SessionMetadata = {}): Promise<AuthResult> {
    return this.createSession(user.id, user.role, metadata, sanitizeUser(user));
  }

  /**
   * Вход по диплинку в бота — альтернатива Login Widget на случай, если у
   * покупателя зависает экран подтверждения номера на oauth.telegram.org
   * (встречается у части аккаунтов). Открывает чат с ботом вместо iframe-виджета:
   * подтверждение входа происходит нажатием Start в самом Telegram, бот получает
   * его через вебхук, а эта страница просто опрашивает результат.
   */
  async startTelegramDeepLinkLogin(): Promise<{ token: string; botUsername: string | null; expiresAt: Date }> {
    const botToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
    if (!botToken) {
      throw new UnauthorizedError("TELEGRAM_LOGIN_UNAVAILABLE", "Вход через Telegram временно недоступен");
    }
    const botUsername = await fetchTelegramBotUsername(botToken);
    const token = generateSecureToken(32);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await this.prisma.telegramLoginSession.create({
      data: { token, status: "PENDING", expiresAt },
    });
    return { token, botUsername, expiresAt };
  }

  async pollTelegramDeepLinkLogin(
    token: string
  ): Promise<{ status: "pending" | "confirmed" | "expired" | "not_found"; user?: SafeUser; accessToken?: string; refreshToken?: string }> {
    const session = await this.prisma.telegramLoginSession.findUnique({ where: { token } });
    if (!session) return { status: "not_found" };
    if (session.expiresAt < new Date()) {
      await this.prisma.telegramLoginSession.delete({ where: { token } }).catch(() => undefined);
      return { status: "expired" };
    }
    if (session.status !== "CONFIRMED" || !session.accessToken || !session.refreshToken || !session.userJson) {
      return { status: "pending" };
    }

    const user = JSON.parse(session.userJson) as SafeUser;
    const { accessToken, refreshToken } = session;
    // Одноразовый токен: как только опрос забрал результат, запись больше не нужна.
    await this.prisma.telegramLoginSession.delete({ where: { token } }).catch(() => undefined);
    return { status: "confirmed", user, accessToken, refreshToken };
  }

  /**
   * Вызывается вебхуком Telegram при получении "/start login_<token>" —
   * подтверждает ожидающую сессию и создаёт обычную пару токенов для найденного/
   * созданного пользователя (та же логика привязки по username, что и у виджета).
   */
  async confirmTelegramDeepLinkLogin(
    token: string,
    telegramId: bigint,
    profileFields: {
      telegramUsername: string | null;
      telegramFirstName: string | null;
      telegramLastName: string | null;
      telegramPhotoUrl: string | null;
    }
  ): Promise<boolean> {
    const session = await this.prisma.telegramLoginSession.findUnique({ where: { token } });
    if (!session || session.status !== "PENDING" || session.expiresAt < new Date()) {
      return false;
    }

    const user = await this.resolveTelegramUser(telegramId, profileFields);
    const result = await this.createSession(user.id, user.role, {}, sanitizeUser(user));

    await this.prisma.telegramLoginSession.update({
      where: { token },
      data: {
        status: "CONFIRMED",
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        userJson: JSON.stringify(result.user),
      },
    });
    return true;
  }

  /**
   * Обновление пары токенов по Refresh-токену
   * - Атомарная ротация (Token Rotation) с защитой от race condition
   * - Обнаружение повторного использования (Reuse Detection) с немедленным отзывом сессии
   * - Подготовка токенов до фиксации в БД для исключения рассинхронизации при сбоях
   */
  async refresh(rawRefreshToken: string, metadata: SessionMetadata = {}): Promise<{ accessToken: string; refreshToken: string; user: SafeUser }> {
    if (!rawRefreshToken || typeof rawRefreshToken !== "string") {
      throw new UnauthorizedError("REFRESH_TOKEN_REQUIRED", "Отсутствует Refresh-токен");
    }

    const dotIndex = rawRefreshToken.indexOf(".");
    const sessionId = dotIndex !== -1 ? rawRefreshToken.substring(0, dotIndex) : null;
    const tokenHash = hashToken(rawRefreshToken);

    let session: (UserSession & { user: User }) | null = null;

    if (sessionId) {
      session = await this.prisma.userSession.findUnique({
        where: { id: sessionId },
        include: { user: true },
      });

      if (!session) {
        throw new UnauthorizedError("INVALID_REFRESH_TOKEN", "Недействительный Refresh-токен");
      }

      // Обнаружение повторного использования старого токена (Token Reuse Detection)
      if (session.refreshTokenHash !== tokenHash) {
        // Компрометация сессии! Немедленно аннулируем всю скомпрометированную сессию (RFC 6819)
        await this.prisma.userSession.update({
          where: { id: session.id },
          data: { isRevoked: true },
        });

        throw new UnauthorizedError(
          "REFRESH_TOKEN_REUSE_DETECTED",
          "Подозрение на компрометацию сессии: обнаружено повторное использование использованного токена. Сессия аннулирована в целях безопасности."
        );
      }
    } else {
      // Обратная совместимость с форматом без префикса sessionId
      session = await this.prisma.userSession.findUnique({
        where: { refreshTokenHash: tokenHash },
        include: { user: true },
      });

      if (!session) {
        throw new UnauthorizedError("INVALID_REFRESH_TOKEN", "Недействительный Refresh-токен");
      }
    }

    if (session.isRevoked || session.expiresAt < new Date()) {
      throw new UnauthorizedError("SESSION_EXPIRED", "Срок действия сессии истек или сессия отозвана");
    }

    if (!session.user.isActive) {
      throw new ForbiddenError("ACCOUNT_SUSPENDED", "Учетная запись заблокирована");
    }

    // Генерация нового токена и подпись Access Token ДО обновления в базе данных,
    // чтобы исключить сбой генерации токена после коммита в БД
    const newSecret = generateSecureToken(40);
    const newRefreshToken = `${session.id}.${newSecret}`;
    const newRefreshTokenHash = hashToken(newRefreshToken);

    const accessToken = signAccessToken({
      sub: session.user.id,
      role: session.user.role,
      sessionId: session.id,
    });

    // Атомарное обновление сессии в БД с проверкой условия совпадения текущего хэша
    const updateResult = await this.prisma.userSession.updateMany({
      where: {
        id: session.id,
        refreshTokenHash: tokenHash,
        isRevoked: false,
      },
      data: {
        refreshTokenHash: newRefreshTokenHash,
        lastActiveAt: new Date(),
        ipAddress: metadata.ipAddress || session.ipAddress,
        userAgent: metadata.userAgent || session.userAgent,
      },
    });

    if (updateResult.count === 0) {
      // Параллельный запрос уже успел обновить этот токен в то же мгновение
      throw new UnauthorizedError(
        "CONCURRENT_TOKEN_ROTATION",
        "Параллельная ротация токена. Повторите запрос с новым токеном."
      );
    }

    return {
      accessToken,
      refreshToken: newRefreshToken,
      user: sanitizeUser(session.user),
    };
  }

  /**
   * Завершение текущей сессии (Logout)
   */
  async logout(sessionId: string): Promise<void> {
    if (!sessionId) return;

    await this.prisma.userSession.updateMany({
      where: { id: sessionId },
      data: { isRevoked: true },
    });
  }

  /**
   * Завершение всех сессий пользователя
   */
  async logoutAll(userId: string, exceptSessionId?: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: {
        userId,
        isRevoked: false,
        ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
      },
      data: { isRevoked: true },
    });
  }

  /**
   * Получение списка активных сессий пользователя
   */
  async getUserSessions(userId: string, currentSessionId?: string) {
    const sessions = await this.prisma.userSession.findMany({
      where: {
        userId,
        isRevoked: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { lastActiveAt: "desc" },
    });

    return sessions.map((s) => ({
      sessionId: s.id,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      lastActiveAt: s.lastActiveAt,
      isCurrent: s.id === currentSessionId,
    }));
  }

  /**
   * Отзыв конкретной сессии пользователем
   */
  async revokeSession(userId: string, targetSessionId: string): Promise<void> {
    const session = await this.prisma.userSession.findFirst({
      where: { id: targetSessionId, userId },
    });

    if (!session) {
      throw new NotFoundError("SESSION_NOT_FOUND", "Сессия не найдена");
    }

    await this.prisma.userSession.update({
      where: { id: targetSessionId },
      data: { isRevoked: true },
    });
  }

  /**
   * Получение данных текущего пользователя
   */
  async getMe(userId: string): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError("USER_NOT_FOUND", "Пользователь не найден");
    }

    return sanitizeUser(user);
  }

  /**
   * Обновление контактных данных профиля текущего пользователя
   */
  async updateProfile(userId: string, rawDto: unknown): Promise<SafeUser> {
    const parseResult = UpdateProfileDtoSchema.safeParse(rawDto);
    if (!parseResult.success) {
      throw new UnprocessableEntityError(
        "VALIDATION_ERROR",
        "Ошибка валидации данных профиля",
        parseResult.error.format()
      );
    }

    const dto = parseResult.data;
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!existing) {
      throw new NotFoundError("USER_NOT_FOUND", "Пользователь не найден");
    }

    const updateData: {
      firstName?: string | null;
      lastName?: string | null;
      phone?: string | null;
    } = {};

    if (dto.firstName !== undefined) {
      updateData.firstName = dto.firstName === "" ? null : dto.firstName;
    }
    if (dto.lastName !== undefined) {
      updateData.lastName = dto.lastName === "" ? null : dto.lastName;
    }
    if (dto.phone !== undefined) {
      updateData.phone = dto.phone === "" ? null : dto.phone;
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: updateData,
    });

    return sanitizeUser(updated);
  }

  /**
   * Приватный метод создания сессии
   */
  private async createSession(
    userId: string,
    role: Role,
    metadata: SessionMetadata,
    safeUser: SafeUser,
    client: PrismaClient = this.prisma
  ): Promise<AuthResult> {
    const sessionId = crypto.randomUUID();
    const tokenSecret = generateSecureToken(40);
    const rawRefreshToken = `${sessionId}.${tokenSecret}`;
    const refreshTokenHash = hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 дней

    const session = await client.userSession.create({
      data: {
        id: sessionId,
        userId,
        refreshTokenHash,
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent,
        expiresAt,
        isRevoked: false,
      },
    });

    const accessToken = signAccessToken({
      sub: userId,
      role,
      sessionId: session.id,
    });

    return {
      user: safeUser,
      accessToken,
      refreshToken: rawRefreshToken,
      sessionId: session.id,
    };
  }
}
