import "reflect-metadata";
import test from "node:test";
import * as assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, NestFastifyApplication } from "@nestjs/platform-fastify";
import fastifyCookie from "@fastify/cookie";
import { Role } from "@prisma/client";
import { AppModule } from "../src/app.module";
import { AppExceptionFilter } from "../src/common/filters/app-exception.filter";
import { prisma } from "../src/lib/prisma";
import { signAccessToken } from "../src/utils/jwt";
import { assertTestEnvironmentSafe } from "../src/utils/test-data-guard";
import { PaymentsService } from "../src/modules/payments/payments.service";

/**
 * Полный путь ручной оплаты через HTTP и настоящую PostgreSQL.
 * Банковские данные вымышленные и существуют только в тестовой базе.
 */
assertTestEnvironmentSafe("tests/manual-payment-flow.test.ts");

const run = randomUUID().slice(0, 8);
const CONFIG_ID = "manual-payment-methods";
// Только сигнатура PNG и заполнитель: проверяем валидацию, а не картинку
const PNG = `data:image/png;base64,${Buffer.concat([
  Buffer.from("89504e470d0a1a0a", "hex"),
  Buffer.alloc(120, 1),
]).toString("base64")}`;

const QR_ID = "testqr1";
const CARD_ID = "testcard1";
const QR_METHOD_ID = `qr:${QR_ID}`;
const CARD_METHOD_ID = `card:${CARD_ID}`;
const QR_READY = {
  id: QR_ID,
  enabled: true,
  bankName: "Тест-Банк",
  recipientName: "Тестовый Получатель",
  accountNumber: "TEST-ACCOUNT-1",
  qrImageData: PNG,
};
const VISA_READY = {
  id: CARD_ID,
  enabled: true,
  bankName: "Тест-Банк 2",
  currency: "USD",
  kgsPerUnit: 90,
  publicDetails: "Карта: TEST-CARD",
  internationalTransferConfirmed: true,
};

test("Ручная оплата QR/Visa: полный сценарий", async (t) => {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter(), { logger: ["error"] });
  await app.register(fastifyCookie as any);
  app.setGlobalPrefix("api/v1", { exclude: ["health", "health/ready"] });
  app.useGlobalFilters(new AppExceptionFilter());
  await app.init();
  await app.getHttpAdapter().getInstance().ready();

  const savedConfig = await prisma.homepageConfig.findUnique({ where: { id: CONFIG_ID } });
  const users: Record<string, { id: string; token: string }> = {};
  for (const [name, role] of [
    ["buyer", Role.CUSTOMER],
    ["stranger", Role.CUSTOMER],
    ["manager", Role.CONTENT_MANAGER],
    ["admin", Role.ADMIN],
  ] as const) {
    const u = await prisma.user.create({
      data: { email: `${name}-${run}@manual.test`, passwordHash: "x", firstName: name, role },
    });
    users[name] = { id: u.id, token: signAccessToken({ sub: u.id, email: u.email, role, sessionId: randomUUID() }) };
  }

  const category = await prisma.category.create({ data: { title: `Ручная ${run}`, slug: `test-cat-e2e-${run}` } });
  const product = await prisma.product.create({
    data: {
      title: "Юбка для теста оплаты",
      slug: `test-coat-e2e-${run}`,
      description: "fixture",
      basePrice: 450,
      categoryId: category.id,
      isActive: true,
    },
  });
  const [size, height, format] = await Promise.all([
    prisma.size.findFirstOrThrow({ where: { code: { not: "ALL" } } }),
    prisma.height.findFirstOrThrow(),
    prisma.format.findFirstOrThrow(),
  ]);
  const variant = await prisma.productVariant.create({
    data: { productId: product.id, sizeId: size.id, heightId: height.id, formatId: format.id, sku: `MP-${run}` },
  });
  const file = await prisma.digitalFile.create({ data: { variantId: variant.id, title: "Лекало" } });
  const version = await prisma.fileVersion.create({
    data: {
      digitalFileId: file.id,
      versionNumber: 1,
      s3Bucket: "test-private",
      s3Key: `patterns/${variant.id}/v1.pdf`,
      originalFileName: "v1.pdf",
      fileSizeBytes: BigInt(50_000),
      checksumSha256: "a".repeat(64),
      isVerified: true,
    },
  });
  await prisma.digitalFile.update({ where: { id: file.id }, data: { currentVersionId: version.id } });
  await prisma.productInstruction.create({
    data: {
      productId: product.id,
      title: "Инструкция",
      s3Bucket: "test-private",
      s3Key: `instructions/${product.id}/v1.pdf`,
      fileName: "guide.pdf",
      fileSizeBytes: BigInt(50_000),
      checksumSha256: "b".repeat(64),
    },
  });

  const call = async (method: string, url: string, who?: string, payload?: unknown, headers: Record<string, string> = {}) => {
    const res = await app.inject({
      method: method as any,
      url: `/api/v1${url}`,
      headers: { ...(who ? { authorization: `Bearer ${users[who].token}` } : {}), ...headers },
      payload: payload as any,
    });
    const body = res.body ? JSON.parse(res.body) : null;
    return { status: res.statusCode, data: body?.data, code: body?.error?.code ?? body?.code, raw: res.body, headers: res.headers };
  };
  const saveConfig = (qrMethods: object[], cardMethods: object[]) =>
    call("PUT", "/admin/manual-payments/config", "admin", { qrMethods, cardMethods });
  const newOrder = async () => {
    const added = await call("POST", "/cart/items", "buyer", { variantId: variant.id });
    assert.ok(added.status < 300, `корзина: ${added.raw}`);
    const res = await call("POST", "/orders/checkout", "buyer", {
      customerName: "Тест Покупатель",
      customerEmail: `buyer-${run}@manual.test`,
      acceptedLegalTerms: true,
    });
    assert.equal(res.status, 201, res.raw);
    return res.data.orderId as string;
  };
  const entitlements = (orderId: string) => prisma.purchaseEntitlement.findMany({ where: { orderItem: { orderId } } });
  const statusOf = async (id: string) => (await prisma.order.findUniqueOrThrow({ where: { id } })).status;
  const confirmBody = { evidenceType: "BANK_CREDIT", bankReference: "REF-1" };

  try {
    await t.test("Настройки: доступ только администратору, секреты карты отклоняются", async () => {
      assert.equal((await call("GET", "/admin/manual-payments/config")).status, 401);
      assert.equal((await call("GET", "/admin/manual-payments/config", "buyer")).status, 403);
      assert.equal((await call("GET", "/admin/manual-payments/config", "manager")).status, 403);
      assert.equal((await call("PUT", "/admin/manual-payments/config", "manager", { qrMethods: [], cardMethods: [] })).status, 403);
      for (const publicDetails of ["4000 0000 CVV 123", "карта, пин 1234", "действует до 12/28"]) {
        assert.equal((await saveConfig([], [{ ...VISA_READY, publicDetails }])).status, 422, publicDetails);
      }
      assert.equal((await saveConfig([{ ...QR_READY, qrImageData: "data:image/svg+xml;base64,PHN2Zz4=" }], [])).status, 422);
      assert.equal(
        (await saveConfig([{ ...QR_READY, qrImageData: `data:image/png;base64,${Buffer.alloc(200, 60).toString("base64")}` }], [])).status,
        422,
        "подделанный PNG"
      );
    });

    await t.test("Публичный список: только активные способы и без реквизитов", async () => {
      await saveConfig([], []);
      assert.deepEqual((await call("GET", "/manual-payments/methods")).data, []);
      assert.equal((await saveConfig([QR_READY], [{ ...VISA_READY, enabled: false }])).status, 200);
      const res = await call("GET", "/manual-payments/methods");
      assert.deepEqual(res.data.map((m: any) => m.id), [QR_METHOD_ID]);
      for (const secret of ["TEST-ACCOUNT-1", "Тестовый Получатель", "base64", "TEST-CARD"]) {
        assert.ok(!res.raw.includes(secret), `утечка: ${secret}`);
      }
      assert.ok(!(await call("GET", "/catalog/homepage")).raw.includes("TEST-ACCOUNT-1"), "утечка через главную");
      assert.equal(
        (await saveConfig([QR_READY], [{ ...VISA_READY, kgsPerUnit: undefined }])).data.methods[1].available,
        false,
        "без курса"
      );
      assert.equal((await saveConfig([QR_READY], [VISA_READY])).data.methods[1].available, true);
    });

    let orderId = "";
    await t.test("Заказ → QR → PENDING_PAYMENT; PDF закрыт; чужим ничего не видно", async () => {
      orderId = await newOrder();
      assert.equal(await statusOf(orderId), "PENDING");
      assert.equal((await call("POST", `/admin/manual-payments/${orderId}/confirm`, "admin", confirmBody)).status, 400);
      assert.equal((await call("GET", `/orders/${orderId}/manual-payment`)).status, 401);
      assert.equal((await call("GET", `/orders/${orderId}/manual-payment`, "stranger")).status, 404);
      assert.equal((await call("POST", `/orders/${orderId}/manual-payment`, "stranger", { methodId: QR_METHOD_ID })).status, 404);
      assert.equal((await call("POST", `/orders/not-a-uuid/manual-payment`, "buyer", { methodId: QR_METHOD_ID })).status, 404);
      assert.equal((await call("POST", `/orders/${orderId}/manual-payment`, "buyer", { methodId: "cash" })).status, 422);
      assert.equal(
        (await call("POST", `/orders/${orderId}/manual-payment`, "buyer", { methodId: QR_METHOD_ID }, { origin: "https://evil.example" })).status,
        403
      );

      const res = await call("POST", `/orders/${orderId}/manual-payment`, "buyer", { methodId: QR_METHOD_ID, amount: 1 });
      assert.equal(res.status, 200, res.raw);
      assert.equal(res.data.status, "PENDING_PAYMENT");
      assert.deepEqual(res.data.payable, { amount: 450, currency: "KGS", kgsPerUnit: null });
      assert.equal(res.data.method.publicDetails.accountNumber, "TEST-ACCOUNT-1");
      assert.equal(res.headers["cache-control"], "private, no-store");
      assert.equal((await entitlements(orderId)).length, 0);

      await call("POST", `/orders/${orderId}/manual-payment`, "buyer", { methodId: QR_METHOD_ID });
      assert.equal(await prisma.payment.count({ where: { orderId } }), 1, "повторный клик не плодит платежи");
    });

    await t.test("Visa: сумма по курсу владельца, смена способа закрывает старую попытку", async () => {
      const res = await call("POST", `/orders/${orderId}/manual-payment`, "buyer", { methodId: CARD_METHOD_ID });
      assert.deepEqual(res.data.payable, { amount: 5, currency: "USD", kgsPerUnit: 90 });
      const rows = await prisma.payment.findMany({ where: { orderId }, orderBy: { createdAt: "asc" } });
      assert.deepEqual(rows.map((p) => p.status), ["CANCELED", "PENDING"]);
      await saveConfig([QR_READY], [{ ...VISA_READY, kgsPerUnit: 45 }]);
      assert.equal((await call("GET", `/orders/${orderId}/manual-payment`, "buyer")).data.payable.amount, 5, "курс зафиксирован");
      await saveConfig([QR_READY], [{ ...VISA_READY, enabled: false }]);
      const off = (await call("GET", `/orders/${orderId}/manual-payment`, "buyer")).data;
      assert.equal(off.method, null);
      assert.equal(off.methodDisabled, true);
      await saveConfig([QR_READY], [VISA_READY]);
    });

    await t.test("«Я перевёл» — не подтверждение; покупатель и менеджер не могут подтвердить", async () => {
      const res = await call("POST", `/orders/${orderId}/manual-payment/notify`, "buyer", { senderName: "Айгуль" });
      assert.ok(res.data.customerNotifiedAt);
      assert.equal(await statusOf(orderId), "PENDING_PAYMENT");
      assert.equal((await entitlements(orderId)).length, 0);
      assert.equal((await call("POST", `/orders/${orderId}/manual-payment`, "buyer", { methodId: QR_METHOD_ID })).code, "TRANSFER_ALREADY_REPORTED");
      assert.equal((await call("POST", `/admin/manual-payments/${orderId}/confirm`, "buyer", confirmBody)).status, 403);
      assert.equal((await call("POST", `/admin/manual-payments/${orderId}/confirm`, "manager", confirmBody)).status, 403);
      assert.equal((await call("POST", `/admin/manual-payments/${orderId}/confirm`, undefined, confirmBody)).status, 401);
      const shot = await call("POST", `/admin/manual-payments/${orderId}/confirm`, "admin", { evidenceType: "SCREENSHOT" });
      assert.equal(shot.code, "SCREENSHOT_NOT_PROOF");
      const list = (await call("GET", "/admin/manual-payments", "manager")).data;
      assert.equal(list.find((o: any) => o.orderId === orderId).senderName, "Айгуль");
      const adminView = (await call("GET", `/admin/orders/${orderId}`, "admin")).data;
      assert.deepEqual(adminView.payments[0].manualTransfer, {
        payableAmount: 5,
        payableCurrency: "USD",
        senderName: "Айгуль",
        receiptImageData: null,
      });
    });

    await t.test("Старый эквайринг изолирован: ни webhook, ни новая попытка не трогают ручной заказ", async () => {
      const payments = app.get(PaymentsService);
      const before = await prisma.payment.count({ where: { orderId } });
      const start = await call("POST", `/orders/${orderId}/payment`, "buyer", {});
      assert.ok(["MANUAL_TRANSFER_IN_PROGRESS", "PAYMENT_GATEWAY_DISABLED"].includes(start.code), start.raw);
      assert.equal(await prisma.payment.count({ where: { orderId } }), before);

      // Корректно подписанный webhook mock-шлюза с верной суммой и валютой
      const { MockPaymentGateway } = await import("../src/modules/payments/gateways/mock-payment.gateway");
      const gateway = app.get(MockPaymentGateway);
      const body = { orderId, amount: 450, currency: "KGS", status: "SUCCEEDED", externalId: `ext-${run}` };
      const signature = (gateway as any).generateSignature(body);
      if (String(process.env.PAYMENT_GATEWAY).toUpperCase() === "DISABLED") {
        // Эквайринг выключен целиком: webhook отклоняется ещё до поиска заказа
        await assert.rejects(payments.handleWebhook("MOCK", { "x-signature": signature }, body));
        assert.equal(await statusOf(orderId), "PENDING_PAYMENT");
        return;
      }
      const result: any = await payments.handleWebhook("MOCK", { "x-signature": signature }, body);
      assert.equal(result.ignored, true);
      assert.equal(await statusOf(orderId), "PENDING_PAYMENT");
      assert.equal((await entitlements(orderId)).length, 0);
    });

    await t.test("Отклонение: нужна причина, заказ снова можно оплатить", async () => {
      assert.equal((await call("POST", `/admin/manual-payments/${orderId}/reject`, "admin", {})).status, 422);
      assert.equal((await call("POST", `/admin/manual-payments/${orderId}/reject`, "manager", { reason: "нет денег" })).status, 403);
      assert.equal((await call("POST", `/admin/manual-payments/${orderId}/reject`, "admin", { reason: "Зачисления нет" })).status, 200);
      assert.equal(await statusOf(orderId), "PENDING");
      const state = (await call("GET", `/orders/${orderId}/manual-payment`, "buyer")).data;
      assert.equal(state.rejectionReason, "Зачисления нет");
      assert.equal(state.availableMethods.length, 2);
      assert.equal((await call("POST", `/admin/manual-payments/${orderId}/confirm`, "admin", confirmBody)).code, "PAYMENT_NOT_AWAITING");
      assert.equal((await call("POST", `/orders/${orderId}/manual-payment`, "buyer", { methodId: QR_METHOD_ID })).status, 200);
    });

    await t.test("Подтверждение: два одновременных клика дают одну выдачу; файл скачивает только владелец", async () => {
      const [a, b] = await Promise.all([
        call("POST", `/admin/manual-payments/${orderId}/confirm`, "admin", confirmBody),
        call("POST", `/admin/manual-payments/${orderId}/confirm`, "admin", confirmBody),
      ]);
      assert.deepEqual([a.status, b.status], [200, 200], a.raw + b.raw);
      assert.deepEqual([a.data.idempotent, b.data.idempotent].sort(), [false, true]);
      assert.equal(await statusOf(orderId), "PAID");
      const granted = await entitlements(orderId);
      assert.equal(granted.length, 1);
      assert.equal(granted[0].userId, users.buyer.id);

      const url = `/cabinet/files/${granted[0].id}/download-url`;
      const ok = await call("POST", url, "buyer", {});
      assert.ok(ok.status < 300, ok.raw);
      assert.equal(ok.data.expiresInSeconds, 600);
      assert.ok(!ok.raw.includes("patterns/"), "внутренний путь файла не раскрывается");
      assert.equal((await call("POST", url, "stranger", {})).status, 403);
      assert.equal((await call("POST", url)).status, 401);
      assert.equal((await call("POST", `/orders/${orderId}/manual-payment`, "buyer", { methodId: QR_METHOD_ID })).code, "ORDER_ALREADY_PAID");
      assert.equal((await call("POST", `/admin/orders/${orderId}/cancel`, "admin", { reason: "ошибка" })).code, "ORDER_NOT_CANCELLABLE");
    });

    await t.test("Доступ к PDF: закрыть, вернуть, история и повтор письма", async () => {
      const [ent] = await entitlements(orderId);
      const url = `/cabinet/files/${ent.id}/download-url`;
      assert.equal((await call("POST", `/admin/orders/${orderId}/access`, "manager", { action: "revoke", reason: "возврат" })).status, 403);
      assert.equal((await call("POST", `/admin/orders/${orderId}/access`, "admin", { action: "revoke", reason: "возврат" })).data.changed, 1);
      assert.equal((await call("POST", url, "buyer", {})).code, "ENTITLEMENT_REVOKED");
      assert.equal((await call("POST", `/admin/orders/${orderId}/access`, "admin", { action: "restore", reason: "ошибка" })).data.changed, 1);
      assert.ok((await call("POST", url, "buyer", {})).status < 300);

      assert.equal((await call("POST", `/admin/orders/${orderId}/resend-notification`, "admin", {})).data.template, "PAYMENT_SUCCESS");
      assert.equal((await call("GET", `/admin/orders/${orderId}/history`, "buyer")).status, 403);
      const history = (await call("GET", `/admin/orders/${orderId}/history`, "manager")).data;
      const events = history.events.map((e: any) => e.details.event);
      for (const name of ["METHOD_SELECTED", "CUSTOMER_REPORTED_TRANSFER", "PAYMENT_REJECTED", "PAYMENT_CONFIRMED", "ACCESS_REVOKED", "ACCESS_RESTORED", "NOTIFICATION_RESENT"]) {
        assert.ok(events.includes(name), `нет события ${name}`);
      }
      assert.equal(events.filter((e: string) => e === "PAYMENT_CONFIRMED").length, 1);
      assert.equal(history.access.active, 1);
    });

    await t.test("Отмена неоплаченного заказа закрывает оплату", async () => {
      const id = await newOrder();
      await call("POST", `/orders/${id}/manual-payment`, "buyer", { methodId: QR_METHOD_ID });
      assert.equal((await call("POST", `/admin/orders/${id}/cancel`, "admin", { reason: "Передумал" })).data.status, "CANCELLED");
      assert.equal((await call("POST", `/admin/manual-payments/${id}/confirm`, "admin", confirmBody)).code, "PAYMENT_NOT_AWAITING");
      assert.equal((await call("POST", `/orders/${id}/manual-payment`, "buyer", { methodId: QR_METHOD_ID })).code, "ORDER_CLOSED");
      assert.equal((await entitlements(id)).length, 0);
    });

    await t.test("Журнал настроек не содержит реквизитов", async () => {
      const logs = await prisma.auditLog.findMany({ where: { entityType: "ManualPaymentConfig", actorId: users.admin.id } });
      assert.ok(logs.length > 0);
      assert.ok(!JSON.stringify(logs.map((l) => l.changesDiff)).includes("TEST-"));
    });

  } finally {
    const ids = Object.values(users).map((u) => u.id);
    const own = { order: { userId: { in: ids } } };
    await prisma.downloadLog.deleteMany({ where: { userId: { in: ids } } });
    await prisma.purchaseEntitlement.deleteMany({ where: { userId: { in: ids } } });
    await prisma.paymentWebhookEvent.deleteMany({ where: { payment: own } });
    await prisma.payment.deleteMany({ where: own });
    await prisma.orderItem.deleteMany({ where: own });
    await prisma.order.deleteMany({ where: { userId: { in: ids } } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: ids } } });
    await prisma.cartItem.deleteMany({ where: { cart: { userId: { in: ids } } } });
    await prisma.cart.deleteMany({ where: { userId: { in: ids } } });
    await prisma.digitalFile.update({ where: { id: file.id }, data: { currentVersionId: null } });
    await prisma.fileVersion.deleteMany({ where: { digitalFileId: file.id } });
    await prisma.digitalFile.delete({ where: { id: file.id } });
    await prisma.productVariant.delete({ where: { id: variant.id } });
    await prisma.product.delete({ where: { id: product.id } });
    await prisma.category.delete({ where: { id: category.id } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    if (savedConfig) {
      await prisma.homepageConfig.update({ where: { id: CONFIG_ID }, data: { data: savedConfig.data as any } });
    } else {
      await prisma.homepageConfig.deleteMany({ where: { id: CONFIG_ID } });
    }
    await app.close();
  }
});
