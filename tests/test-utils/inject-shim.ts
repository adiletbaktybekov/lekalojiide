import request from "supertest";
import type { INestApplication } from "@nestjs/common";

export interface InjectOptions {
  method: string;
  url: string;
  headers?: Record<string, string>;
  payload?: string | Record<string, unknown>;
}

export interface InjectResponse {
  statusCode: number;
  payload: string;
  body: string;
  headers: Record<string, string | string[] | undefined>;
  json(): unknown;
}

// Дополняем интерфейс INestApplication методом inject(), который attachInjectShim()
// реально добавляет на объект в рантайме — NestExpressApplication унаследует
// эту сигнатуру, и все существующие вызовы app.inject(...) в тестах проходят typecheck.
declare module "@nestjs/common" {
  interface INestApplication {
    inject(opts: InjectOptions): Promise<InjectResponse>;
  }
}

/**
 * Совместимая замена Fastify-метода app.inject() поверх Express-приложения
 * (через supertest), чтобы не переписывать все вызовы app.inject(...) в тестах
 * при переходе платформы с Fastify на Express.
 */
export function attachInjectShim(app: INestApplication): void {
  const server = app.getHttpServer();

  const injectFn = async (opts: InjectOptions): Promise<InjectResponse> => {
    const method = opts.method.toLowerCase() as "get" | "post" | "put" | "patch" | "delete";
    let req: any = (request(server) as any)[method](opts.url);

    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        req = req.set(key, value);
      }
    }

    if (opts.payload !== undefined) {
      const body = typeof opts.payload === "string" ? JSON.parse(opts.payload) : opts.payload;
      req = req.send(body);
    }

    const res: any = await req;
    const payload =
      typeof res.text === "string" && res.text.length > 0 ? res.text : JSON.stringify(res.body ?? {});

    return {
      statusCode: res.status,
      payload,
      body: payload,
      headers: res.headers,
      json: () => res.body,
    };
  };

  Object.defineProperty(app, "inject", {
    value: injectFn,
    writable: true,
    configurable: true,
    enumerable: false,
  });
}
