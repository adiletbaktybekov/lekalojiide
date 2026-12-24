// Serverless-обработчик бэкенда для Vercel (Node.js Function), без контейнера/Dockerfile.
// Требует уже скомпилированный ../dist/main.js (npm run build), чтобы decorator-metadata
// Nest DI была запечена в обычный JS заранее (esbuild-бандлер Vercel не умеет emitDecoratorMetadata).
"use strict";

let appPromise = null;

function getApp() {
  if (!appPromise) {
    appPromise = Promise.resolve()
      .then(() => require("../dist/main.js"))
      .then(({ createApp }) => createApp())
      .catch((err) => {
        // Сбрасываем кэш, чтобы следующий запрос мог попробовать снова, а не
        // застрять навсегда с отклонённым промисом из-за временного сбоя (например, БД).
        appPromise = null;
        throw err;
      });
  }
  return appPromise;
}

async function handler(req, res) {
  try {
    const app = await getApp();
    const instance = app.getHttpAdapter().getInstance();
    await instance.ready();
    instance.server.emit("request", req, res);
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
}

module.exports = handler;
module.exports.default = handler;
