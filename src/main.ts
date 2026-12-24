import "reflect-metadata";

// Глобальная поддержка сериализации BigInt в JSON для моделей Prisma
(BigInt.prototype as any).toJSON = function () {
  const intVal = Number(this);
  return Number.isSafeInteger(intVal) ? intVal : this.toString();
};
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import express, { NextFunction, Request, Response } from "express";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module";
import { isAllowedOrigin } from "./config/http.config";
import { AppExceptionFilter } from "./common/filters/app-exception.filter";

/**
 * Собирает и настраивает Nest-приложение без запуска HTTP-листенера.
 * Используется и контейнерным bootstrap() (через app.listen), и Vercel-деплоем,
 * которому нужен только настроенный Express-инстанс без реального открытия порта
 * (билдер Vercel для NestJS сам перехватывает app.listen()).
 */
async function createApp(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: process.env.NODE_ENV === "development" ? undefined : ["error", "warn", "log"],
  });

  // Разбор HttpOnly cookies (замена плагина @fastify/cookie)
  app.use(cookieParser());

  // 55 MB body limit для загрузки фото (10 MB), PDF (30 MB) и 3D-моделей GLB (50 MB)
  app.use(express.json({ limit: "55mb" }));

  // TASK 54 / TASK 60: безопасный application/x-www-form-urlencoded (1 МБ, без prototype pollution).
  // express.urlencoded({ extended: false }) использует querystring (не qs), что исключает prototype pollution
  // через __proto__/constructor/prototype в ключах — то же свойство, что давал кастомный Fastify-парсер.
  app.use(express.urlencoded({ limit: "1mb", extended: false }));

  // Stage 25 / TASK 76: HTTP Security Headers (XSS, Clickjacking, MIME-sniffing, CSP, HSTS)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.header("X-Content-Type-Options", "nosniff");
    res.header("X-Frame-Options", "DENY");
    res.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
    res.header("Referrer-Policy", "strict-origin-when-cross-origin");
    res.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.header("X-XSS-Protection", "0");
    if (process.env.NODE_ENV === "production") {
      res.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    }
    next();
  });

  // Установка единого префикса /api/v1 для бизнес-эндпоинтов согласно API_SPECIFICATION.md
  // Исключаем health-пробы из префикса для удобства внешних оркестраторов
  app.setGlobalPrefix("api/v1", {
    exclude: ["health", "health/ready"],
  });

  // Глобальный фильтр ошибок доменного слоя AppError
  app.useGlobalFilters(new AppExceptionFilter());

  // Настройка CORS с использованием доверенных Origin из http.config.ts
  app.enableCors({
    origin: (origin, callback) => {
      callback(null, isAllowedOrigin(origin));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "X-CSRF-Token"],
    exposedHeaders: ["Set-Cookie"],
    maxAge: 86400,
  });

  // Корректное завершение приложения при SIGINT / SIGTERM (Graceful Shutdown)
  app.enableShutdownHooks();

  // init() регистрирует все контроллеры/маршруты; обычно это делает app.listen(),
  // но без реального открытия порта (например, при явном вызове createApp() отдельно) порт не открывается,
  // поэтому вызываем явно.
  await app.init();

  return app;
}

/**
 * Запуск с реальным HTTP-листенером — для контейнера/локальной разработки/Vercel.
 */
async function bootstrap(): Promise<NestExpressApplication> {
  const app = await createApp();
  const port = Number(process.env.PORT) || 4000;
  await app.listen(port, "0.0.0.0");
  console.log(`[NestJS] LEKALO ZHIIDE Backend Runtime успешно запущен на порту ${port}`);
  return app;
}

/**
 * Вызываем bootstrap() безусловно (без проверки require.main === module):
 * билдер Vercel для NestJS подключает этот файл через require()/import() как модуль,
 * а не запускает его как главный скрипт, поэтому require.main !== module в этом окружении —
 * guard помешал бы серверу вообще подняться при деплое на Vercel.
 */
process.on("uncaughtException", (err) => {
  console.log("DIAG_MARKER_UNCAUGHT_EXCEPTION: " + (err && err.stack ? err.stack : String(err)));
});
process.on("unhandledRejection", (err) => {
  console.log("DIAG_MARKER_UNHANDLED_REJECTION: " + (err && (err as any).stack ? (err as any).stack : String(err)));
});

bootstrap().catch((err) => {
  console.log("DIAG_MARKER_BOOTSTRAP_CATCH: " + (err && err.stack ? err.stack : String(err)));
  console.error("[NestJS] Фатальная ошибка при запуске:", err);
});

export { bootstrap, createApp };
