// Serverless-обработчик бэкенда для Vercel (Node.js Function), без контейнера/Dockerfile
// и без автоматической обёртки Vercel вокруг NestJS-приложения (её перехват app.listen()
// не успевает инициализировать наше полное приложение — трейс обрывается сразу после
// "[NestFactory] Starting Nest application..." без единой диагностической строки, даже
// с явными process.on('uncaughtException'/'unhandledRejection') — поэтому вместо неё
// используется обычная, предсказуемая serverless-функция Vercel).
// Требует уже скомпилированный ../dist/main.js (npm run build), чтобы decorator-metadata
// NestJS была запечена в обычный JS заранее (esbuild-бандлер Vercel не умеет emitDecoratorMetadata).
"use strict";

// Статический top-level require: бандлер Vercel (@vercel/nft + ncc) трассирует
// зависимости надёжнее, когда require виден сразу на верхнем уровне модуля,
// а не спрятан внутри функции, вызываемой лениво при первом запросе.
const { createApp } = require("../dist/main.js");

let appPromise = null;

function getApp() {
  if (!appPromise) {
    appPromise = createApp().catch((err) => {
      // Сбрасываем кэш, чтобы следующий запрос мог попробовать снова, а не
      // застрять навсегда с отклонённым промисом из-за временного сбоя (например, БД).
      appPromise = null;
      throw err;
    });
  }
  return appPromise;
}

module.exports = async function handler(req, res) {
  try {
    const app = await getApp();
    // Под Express getHttpAdapter().getInstance() возвращает сам Express-инстанс —
    // вызываемую функцию (req, res), которую можно передать запрос напрямую.
    const expressInstance = app.getHttpAdapter().getInstance();
    expressInstance(req, res);
  } catch (err) {
    console.error("[api/index.js] Unhandled error in serverless handler:", err && err.stack ? err.stack : err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          success: false,
          error: "INTERNAL_ERROR",
          message: err && err.message ? err.message : String(err),
        })
      );
    } else {
      res.end();
    }
  }
};
