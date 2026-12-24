// Serverless-обработчик бэкенда для Vercel (Node.js Function), без контейнера/Dockerfile.
// Требует уже скомпилированный ../dist/main.js (npm run build), чтобы decorator-metadata
// Nest DI была запечена в обычный JS заранее (esbuild-бандлер Vercel не умеет emitDecoratorMetadata).
"use strict";

let appPromise = null;

function getApp() {
  if (!appPromise) {
    const { createApp } = require("../dist/main.js");
    appPromise = createApp();
  }
  return appPromise;
}

async function handler(req, res) {
  const app = await getApp();
  const instance = app.getHttpAdapter().getInstance();
  await instance.ready();
  instance.server.emit("request", req, res);
}

// Дублируем экспорт в обеих формах (CJS и ESM-default): Vercel's Node.js
// bundler в некоторых сборках трактует этот файл как ESM-интероп и ищет
// именно .default, падая с "Invalid export found in module" без него.
module.exports = handler;
module.exports.default = handler;
