import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Req,
  Res,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { extractAuthUser } from "./auth.guard";
import { fetchTelegramBotUsername } from "./telegram-login.util";
import {
  getRefreshTokenCookieOptions,
  getClearCookieOptions,
  REFRESH_TOKEN_COOKIE_NAME,
} from "../../utils/cookies";
import { isAllowedOrigin } from "../../config/http.config";
import { ForbiddenError } from "../../utils/errors";

/**
 * NestJS HTTP-контроллер аутентификации и сессий (Express Engine).
 * Делегирует выполнение существующему AuthService, обеспечивая строгое соответствие API_SPECIFICATION.md.
 */
@Controller("auth")
export class AuthHttpController {
  constructor(private readonly authService: AuthService) {}

  /**
   * GET /api/v1/auth/telegram/widget-config
   * Username бота — для встраивания Telegram Login Widget на фронтенде
   */
  @Get("telegram/widget-config")
  @HttpCode(HttpStatus.OK)
  async telegramWidgetConfig() {
    const botToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
    const botUsername = botToken ? await fetchTelegramBotUsername(botToken) : null;
    return {
      success: true,
      data: { botUsername },
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * POST /api/v1/auth/register
   * Регистрация нового покупателя (email + телефон + пароль)
   */
  @Post("register")
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) reply: Response
  ) {
    this.checkOrigin(req);

    const result = await this.authService.register(body, {
      ipAddress: this.getIp(req),
      userAgent: req.headers["user-agent"],
    });

    this.setRefreshCookie(reply, result.refreshToken);

    return {
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * POST /api/v1/auth/login
   * Вход по телефону/email и паролю
   */
  @Post("login")
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) reply: Response
  ) {
    this.checkOrigin(req);

    const result = await this.authService.login(body, {
      ipAddress: this.getIp(req),
      userAgent: req.headers["user-agent"],
    });

    this.setRefreshCookie(reply, result.refreshToken);

    return {
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * POST /api/v1/auth/telegram/deeplink/start
   * Запускает вход по диплинку в бота: возвращает одноразовый токен и username
   * бота для построения ссылки t.me/<bot>?start=login_<token>.
   */
  @Post("telegram/deeplink/start")
  @HttpCode(HttpStatus.OK)
  async startTelegramDeepLink(@Req() req: Request) {
    this.checkOrigin(req);
    const result = await this.authService.startTelegramDeepLinkLogin();
    return {
      success: true,
      data: result,
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * GET /api/v1/auth/telegram/deeplink/poll?token=...
   * Опрашивается фронтендом, пока пользователь подтверждает вход в Telegram.
   */
  @Get("telegram/deeplink/poll")
  @HttpCode(HttpStatus.OK)
  async pollTelegramDeepLink(
    @Query("token") token: string,
    @Res({ passthrough: true }) reply: Response
  ) {
    const result = await this.authService.pollTelegramDeepLinkLogin(token || "");
    if (result.status === "confirmed" && result.refreshToken) {
      this.setRefreshCookie(reply, result.refreshToken);
    }
    return {
      success: true,
      data: { status: result.status, user: result.user, accessToken: result.accessToken },
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * POST /api/v1/auth/telegram
   * Вход/регистрация через Telegram Login Widget
   */
  @Post("telegram")
  @HttpCode(HttpStatus.OK)
  async loginWithTelegram(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) reply: Response
  ) {
    this.checkOrigin(req);

    const result = await this.authService.loginWithTelegram(body, {
      ipAddress: this.getIp(req),
      userAgent: req.headers["user-agent"],
    });

    this.setRefreshCookie(reply, result.refreshToken);

    return {
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * POST /api/v1/auth/refresh
   * Обновление пары токенов по HttpOnly Refresh-cookie
   */
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) reply: Response
  ) {
    this.checkOrigin(req);

    // Извлечение refresh-токена из cookies (cookie-parser) или заголовка
    const cookies = (req as any).cookies || {};
    const refreshToken = cookies[REFRESH_TOKEN_COOKIE_NAME];

    const result = await this.authService.refresh(refreshToken || "", {
      ipAddress: this.getIp(req),
      userAgent: req.headers["user-agent"],
    });

    this.setRefreshCookie(reply, result.refreshToken);

    return {
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * POST /api/v1/auth/logout
   * Завершение текущей сессии
   */
  @Post("logout")
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) reply: Response
  ) {
    this.checkOrigin(req);

    const authUser = extractAuthUser(req.headers["authorization"]);
    await this.authService.logout(authUser.sessionId);

    this.clearRefreshCookie(reply);

    return {
      success: true,
      data: { message: "Успешный выход из системы" },
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * POST /api/v1/auth/logout-all
   * Завершение всех сессий пользователя
   */
  @Post("logout-all")
  @HttpCode(HttpStatus.OK)
  async logoutAll(
    @Req() req: Request,
    @Res({ passthrough: true }) reply: Response
  ) {
    this.checkOrigin(req);

    const authUser = extractAuthUser(req.headers["authorization"]);
    await this.authService.logoutAll(authUser.sub);

    this.clearRefreshCookie(reply);

    return {
      success: true,
      data: { message: "Все активные сессии успешно завершены" },
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * GET /api/v1/auth/me
   * Получение данных текущего авторизованного пользователя
   */
  @Get("me")
  @HttpCode(HttpStatus.OK)
  async getMe(@Req() req: Request) {
    const authUser = extractAuthUser(req.headers["authorization"]);
    const user = await this.authService.getMe(authUser.sub);

    return {
      success: true,
      data: user,
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * PATCH /api/v1/auth/me
   * Обновление имени, фамилии и телефона текущего авторизованного пользователя
   */
  @Patch("me")
  @HttpCode(HttpStatus.OK)
  async updateMe(@Body() body: unknown, @Req() req: Request) {
    this.checkOrigin(req);
    const authUser = extractAuthUser(req.headers["authorization"]);
    const user = await this.authService.updateProfile(authUser.sub, body);

    return {
      success: true,
      data: user,
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * GET /api/v1/auth/sessions
   * Получение списка активных сессий пользователя
   */
  @Get("sessions")
  @HttpCode(HttpStatus.OK)
  async getSessions(@Req() req: Request) {
    const authUser = extractAuthUser(req.headers["authorization"]);
    const sessions = await this.authService.getUserSessions(authUser.sub, authUser.sessionId);

    return {
      success: true,
      data: sessions,
      meta: { timestamp: new Date().toISOString() },
    };
  }

  /**
   * DELETE /api/v1/auth/sessions/:id
   * Отзыв конкретной сессии по ID
   */
  @Delete("sessions/:id")
  @HttpCode(HttpStatus.OK)
  async revokeSession(
    @Param("id") sessionId: string,
    @Req() req: Request
  ) {
    const authUser = extractAuthUser(req.headers["authorization"]);
    await this.authService.revokeSession(authUser.sub, sessionId);

    return {
      success: true,
      data: { message: "Сессия успешно отозвана" },
      meta: { timestamp: new Date().toISOString() },
    };
  }

  private checkOrigin(req: Request): void {
    const origin = (req.headers["origin"] || req.headers["referer"]) as string | undefined;
    if (origin && !isAllowedOrigin(origin)) {
      throw new ForbiddenError("CSRF_VIOLATION", "Запрос отклонен политикой CORS/CSRF");
    }
  }

  private getIp(req: Request): string {
    return (req.ip || req.headers["x-forwarded-for"] || "127.0.0.1") as string;
  }

  private setRefreshCookie(reply: Response, refreshToken: string): void {
    const opts = getRefreshTokenCookieOptions();
    reply.cookie(REFRESH_TOKEN_COOKIE_NAME, refreshToken, {
      httpOnly: opts.httpOnly,
      secure: opts.secure,
      sameSite: opts.sameSite,
      path: opts.path,
      maxAge: opts.maxAge,
      expires: new Date(Date.now() + opts.maxAge),
    });
  }

  private clearRefreshCookie(reply: Response): void {
    const opts = getClearCookieOptions();
    reply.clearCookie(REFRESH_TOKEN_COOKIE_NAME, {
      httpOnly: opts.httpOnly,
      secure: opts.secure,
      sameSite: opts.sameSite,
      path: opts.path,
    });
  }
}
