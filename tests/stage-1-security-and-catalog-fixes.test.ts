import { strict as assert } from "assert";
import * as fs from "fs";
import * as path from "path";
import { AppExceptionFilter } from "../src/common/filters/app-exception.filter";
import { HealthService } from "../src/modules/health/health.service";
import { AuthService } from "../src/modules/auth/auth.service";
import { InMemoryRateLimiter } from "../src/utils/rate-limiter";
import {
  isTestOrE2EProduct,
  buildPublicCatalogTestExclusionWhere,
} from "../src/utils/test-data-guard";
import { isProductAllowedInPublicCatalog } from "../src/modules/catalog/catalog.service";
import { BadRequestError } from "../src/utils/errors";

async function main() {
  const tests: Array<{ name: string; fn: () => void | Promise<void> }> = [
    {
      name: "1. C-02: AppExceptionFilter masks raw Prisma/500 error messages in NODE_ENV=production",
      fn: () => {
        const prevEnv = process.env.NODE_ENV;
        process.env.NODE_ENV = "production";
        try {
          const filter = new AppExceptionFilter();
          let capturedStatus = 0;
          let capturedPayload: any = null;
          const mockHost: any = {
            switchToHttp: () => ({
              getResponse: () => ({
                status: (s: number) => {
                  capturedStatus = s;
                  return {
                    send: (body: any) => {
                      capturedPayload = body;
                      return body;
                    },
                  };
                },
              }),
            }),
          };

          filter.catch(
            new Error("Invalid `prisma.user.findUnique()` invocation: Environment variable not found: DATABASE_URL"),
            mockHost
          );
          assert.equal(capturedStatus, 500);
          assert.equal(capturedPayload.error.code, "INTERNAL_SERVER_ERROR");
          assert.equal(capturedPayload.error.message, "Внутренняя ошибка сервера");
          assert.equal(JSON.stringify(capturedPayload).includes("DATABASE_URL"), false);
          assert.equal(JSON.stringify(capturedPayload).includes("prisma"), false);

          // AppError domain messages remain intact
          filter.catch(new BadRequestError("INVALID_INPUT", "Некорректный параметр"), mockHost);
          assert.equal(capturedStatus, 400);
          assert.equal(capturedPayload.error.code, "INVALID_INPUT");
          assert.equal(capturedPayload.error.message, "Некорректный параметр");
        } finally {
          process.env.NODE_ENV = prevEnv;
        }
      },
    },
    {
      name: "2. C-02: HealthService.checkReadiness() masks raw Prisma/DB errors in NODE_ENV=production",
      fn: async () => {
        const prevEnv = process.env.NODE_ENV;
        process.env.NODE_ENV = "production";
        try {
          const fakePrisma: any = {
            client: {
              $queryRaw: async () => {
                throw new Error("Environment variable not found: DATABASE_URL at schema.prisma:3");
              },
            },
          };
          const svc = new HealthService(fakePrisma);
          const readiness = await svc.checkReadiness();
          assert.equal(readiness.status, "not_ready");
          assert.equal(readiness.database.status, "disconnected");
          assert.equal(readiness.database.error, "Database connection failed");
          assert.equal(String(readiness.database.error).includes("DATABASE_URL"), false);
        } finally {
          process.env.NODE_ENV = prevEnv;
        }
      },
    },
    {
      name: "3. H-04: AuthService.register() enforces rate limiting (429 REGISTER_RATE_LIMITED)",
      fn: async () => {
        const strictLimiter = new InMemoryRateLimiter(
          60_000,
          2,
          100,
          "REGISTER_RATE_LIMITED",
          "Слишком много попыток регистрации. Повторите попытку позже."
        );
        const fakePrisma: any = {
          user: {
            findUnique: async () => ({ id: "existing-id" }),
          },
        };
        const auth = new AuthService(fakePrisma, undefined, undefined, strictLimiter);

        for (let i = 0; i < 2; i++) {
          await assert.rejects(
            () =>
              auth.register(
                { email: `user${i}@example.com`, password: "Password123!" },
                { ipAddress: "203.0.113.10" }
              ),
            /EMAIL_ALREADY_EXISTS|уже зарегистрирован/i
          );
        }

        // 3rd attempt from the same IP must be blocked with REGISTER_RATE_LIMITED
        await assert.rejects(
          () =>
            auth.register(
              { email: "user3@example.com", password: "Password123!" },
              { ipAddress: "203.0.113.10" }
            ),
          (err: any) => err?.code === "REGISTER_RATE_LIMITED" && err?.statusCode === 429
        );
      },
    },
    {
      name: "4. C-03: Public catalog excludes known test product 'sgsgesg' and HomeView has no .slice(0, 8) cap",
      fn: () => {
        assert.equal(isTestOrE2EProduct({ slug: "sgsgesg", title: "sgsgesg" }), true);
        assert.equal(
          isProductAllowedInPublicCatalog({ isActive: true, slug: "sgsgesg", title: "sgsgesg" }),
          false
        );
        assert.equal(
          isProductAllowedInPublicCatalog({
            isActive: true,
            slug: "palto-oversayz-cholpon",
            title: "Пальто оверсайз «Чолпон»",
          }),
          true
        );

        const whereJson = JSON.stringify(buildPublicCatalogTestExclusionWhere());
        assert.ok(whereJson.includes("sgsgesg"), "Prisma WHERE must exclude sgsgesg");

        const homeViewPath = path.resolve(__dirname, "../frontend/src/app/HomeView.tsx");
        const homeViewSrc = fs.readFileSync(homeViewPath, "utf8");
        assert.equal(homeViewSrc.includes(".slice(0, 8)"), false, "HomeView must not artificially slice products to 8");
      },
    },
    {
      name: "5. M-02 & L-01: Universal 404 page text and Suspense boundary in /register",
      fn: () => {
        const notFoundSrc = fs.readFileSync(
          path.resolve(__dirname, "../frontend/src/app/not-found.tsx"),
          "utf8"
        );
        assert.ok(notFoundSrc.includes("Страница не найдена"));
        assert.equal(notFoundSrc.includes("Выкройка не найдена"), false);

        const registerSrc = fs.readFileSync(
          path.resolve(__dirname, "../frontend/src/app/register/page.tsx"),
          "utf8"
        );
        assert.ok(registerSrc.includes("Suspense"), "/register must wrap useSearchParams in Suspense");
      },
    },
  ];

  let passed = 0;
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`✅ PASS: ${t.name}`);
      passed++;
    } catch (err: any) {
      console.error(`❌ FAIL: ${t.name}`);
      console.error(err?.stack || err);
      process.exitCode = 1;
    }
  }
  console.log(`\nStage 1 Security & Catalog Fixes Suite: ${passed}/${tests.length} passed.`);
  if (passed !== tests.length) process.exit(1);
}

main();
