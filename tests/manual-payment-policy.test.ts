import assert from "node:assert/strict";
import {
  buildManualMethods,
  calculatePayable,
  isManualTransferGateway,
} from "../src/modules/manual-payments/manual-payment.policy";

// Без конфигурации — ни одного способа (раньше было 2 фиксированных «пустых» слота).
assert.deepEqual(buildManualMethods(null), []);
assert.equal(isManualTransferGateway("MANUAL_QR"), true);
assert.equal(isManualTransferGateway("MANUAL_VISA"), true);
assert.equal(isManualTransferGateway("FREEDOM_PAY"), false);

const incompleteCard = buildManualMethods({
  cardMethods: [
    {
      id: "c1",
      enabled: true,
      bankName: "Тестовый банк",
      currency: "USD",
      publicDetails: "нельзя публиковать без подтверждения банка",
      internationalTransferConfirmed: false,
    },
  ],
});
assert.equal(incompleteCard.length, 1);
assert.equal(incompleteCard[0].available, false);
assert.equal(incompleteCard[0].bankName, null);
assert.equal(incompleteCard[0].id, "card:c1");

const readyQr = buildManualMethods({
  qrMethods: [
    {
      id: "q1",
      enabled: true,
      bankName: "Банк",
      recipientName: "Магазин",
      accountNumber: "123",
      qrImageUrl: "http://insecure.example/qr.png",
    },
  ],
});
assert.equal(readyQr[0].id, "qr:q1");
assert.equal(readyQr[0].available, true);
assert.equal(readyQr[0].qrImageUrl, null, "QR принимается только по https");
assert.equal(readyQr[0].publicDetails.accountNumber, "123");

// Несколько способов на одном рельсе — у каждого свой id и свои реквизиты.
const twoQrBanks = buildManualMethods({
  qrMethods: [
    { id: "mbank", enabled: true, bankName: "MBank", recipientName: "Жийде М.", accountNumber: "111" },
    { id: "optima", enabled: true, bankName: "Optima Bank", recipientName: "Жийде М.", accountNumber: "222" },
  ],
});
assert.equal(twoQrBanks.length, 2);
assert.deepEqual(twoQrBanks.map((m) => m.id), ["qr:mbank", "qr:optima"]);
assert.equal(twoQrBanks[0].publicDetails.accountNumber, "111");
assert.equal(twoQrBanks[1].publicDetails.accountNumber, "222");
assert.ok(twoQrBanks.every((m) => m.gateway === "MANUAL_QR"), "все QR-способы используют один и тот же рельс");

const cardWithoutRate = buildManualMethods({
  cardMethods: [
    {
      id: "c2",
      enabled: true,
      bankName: "Подтверждённый банк",
      currency: "USD",
      publicDetails: "IBAN публичный",
      internationalTransferConfirmed: true,
    },
  ],
});
assert.equal(cardWithoutRate[0].available, false, "Заказы в KGS: без курса сумму в USD посчитать нельзя");

assert.deepEqual(calculatePayable(450, { currency: "KGS", kgsPerUnit: null }), { amount: 450, currency: "KGS", kgsPerUnit: null });
assert.equal(calculatePayable(450, { currency: "USD", kgsPerUnit: 87.45 }).amount, 5.15, "Округление вверх до цента");
assert.equal(calculatePayable(1260, { currency: "USD", kgsPerUnit: 90 }).amount, 14, "Без двоичного хвоста 14.01");
assert.throws(() => calculatePayable(450, { currency: "USD", kgsPerUnit: null }), /MANUAL_RATE_MISSING/);

const readyCard = buildManualMethods({
  cardMethods: [
    {
      id: "c3",
      enabled: true,
      bankName: "Подтверждённый банк",
      kgsPerUnit: 87.5,
      currency: "usd",
      publicDetails: "IBAN публичный",
      internationalTransferConfirmed: true,
    },
  ],
});
assert.equal(readyCard[0].available, true);
assert.equal(readyCard[0].currency, "USD");

console.log("manual-payment-policy.test.ts: PASS");
