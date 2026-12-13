import { strict as assert } from "assert";
import * as fs from "fs";
import * as path from "path";
import { ContactController } from "../src/modules/contact/contact.controller";
import { InMemoryRateLimiter } from "../src/utils/rate-limiter";

function createReq(ip = "198.51.100.20", origin?: string): any {
  return {
    ip,
    headers: {
      ...(origin ? { origin } : {}),
    },
  };
}

async function main() {
  const tests: Array<{ name: string; fn: () => void | Promise<void> }> = [
    {
      name: "1. ContactController accepts valid submission and returns referenceId",
      fn: async () => {
        const ctrl = new ContactController(new InMemoryRateLimiter(60_000, 5, 100));
        const res = await ctrl.submitContact(
          {
            name: "Айгерим",
            email: "aigerim@example.com",
            topic: "pattern",
            orderNumber: "LZ-2026-101",
            message: "Подскажите, пожалуйста, какой расход ткани нужен для пальто 46 размера?",
            acceptedPrivacy: true,
            website: "",
          },
          createReq("198.51.100.1")
        );
        assert.equal(res.success, true);
        assert.match(res.data.referenceId, /^LZ-[A-F0-9]{8}$/);
      },
    },
    {
      name: "2. ContactController rejects invalid email, short message, and missing privacy consent (422)",
      fn: async () => {
        const ctrl = new ContactController(new InMemoryRateLimiter(60_000, 10, 100));
        await assert.rejects(
          () =>
            ctrl.submitContact(
              {
                name: "А",
                email: "bad-email",
                topic: "pattern",
                message: "коротко",
                acceptedPrivacy: false,
              },
              createReq("198.51.100.2")
            ),
          (err: any) => err?.code === "VALIDATION_ERROR" && err?.statusCode === 422
        );
      },
    },
    {
      name: "3. ContactController silently drops honeypot bot submissions without generating real ticket",
      fn: async () => {
        const ctrl = new ContactController(new InMemoryRateLimiter(60_000, 5, 100));
        const res = await ctrl.submitContact(
          {
            name: "SpamBot",
            email: "bot@spam.example",
            topic: "other",
            message: "Buy cheap links right now on my spam website!",
            acceptedPrivacy: true,
            website: "https://spam.example",
          },
          createReq("198.51.100.3")
        );
        assert.equal(res.success, true);
        assert.equal(res.data.referenceId, "LZ-SPAM-IGNORED");
      },
    },
    {
      name: "4. ContactController enforces rate limiting (429 CONTACT_RATE_LIMITED) and CSRF origin check",
      fn: async () => {
        const limiter = new InMemoryRateLimiter(
          60_000,
          2,
          100,
          "CONTACT_RATE_LIMITED",
          "Слишком много обращений"
        );
        const ctrl = new ContactController(limiter);
        const validPayload = {
          name: "Тест",
          email: "test@example.com",
          topic: "order",
          message: "Проверка ограничения частоты отправки формы.",
          acceptedPrivacy: true,
          website: "",
        };

        await ctrl.submitContact(validPayload, createReq("198.51.100.4"));
        await ctrl.submitContact(validPayload, createReq("198.51.100.4"));

        await assert.rejects(
          () => ctrl.submitContact(validPayload, createReq("198.51.100.4")),
          (err: any) => err?.code === "CONTACT_RATE_LIMITED" && err?.statusCode === 429
        );

        await assert.rejects(
          () => ctrl.submitContact(validPayload, createReq("198.51.100.5", "https://evil.example.com")),
          (err: any) => err?.code === "CSRF_VIOLATION" && err?.statusCode === 403
        );
      },
    },
    {
      name: "5. All commercial pages exist (/about, /payment, /delivery, /returns, /contacts) with zero FreedomPay mentions",
      fn: () => {
        const appDir = path.resolve(__dirname, "../frontend/src/app");
        for (const rel of [
          "about/page.tsx",
          "payment/page.tsx",
          "delivery/page.tsx",
          "returns/page.tsx",
          "contacts/page.tsx",
          "terms/page.tsx",
          "privacy/page.tsx",
        ]) {
          const full = path.join(appDir, rel);
          assert.ok(fs.existsSync(full), `Commercial page missing: ${rel}`);
          const src = fs.readFileSync(full, "utf8");
          assert.equal(/freedompay|freedom pay/i.test(src), false, `${rel} must not mention FreedomPay`);
        }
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
  console.log(`\nStage 2 Commercial Readiness Suite: ${passed}/${tests.length} passed.`);
  if (passed !== tests.length) process.exit(1);
}

main();
