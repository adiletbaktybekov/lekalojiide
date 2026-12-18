import assert from "node:assert/strict";
import {
  buildManualMethods,
  calculatePayable,
  isManualTransferGateway,
} from "../src/modules/manual-payments/manual-payment.policy";

const methods = buildManualMethods(null);
assert.equal(methods.length, 2);
assert.equal(methods[0].available, false);
assert.equal(methods[1].available, false);
assert.equal(methods[0].bankName, null);
assert.equal(methods[1].publicDetails.details, undefined);
assert.equal(isManualTransferGateway("MANUAL_QR"), true);
assert.equal(isManualTransferGateway("FREEDOM_PAY"), false);

const incompleteVisa = buildManualMethods({
  visa: {
    enabled: true,
    bankName: "Тестовый банк",
    currency: "USD",
    publicDetails: "нельзя публиковать без подтверждения банка",
    internationalTransferConfirmed: false,
  },
});
assert.equal(incompleteVisa[1].available, false);
assert.equal(incompleteVisa[1].bankName, null);

const readyQr = buildManualMethods({
  qr: {
    enabled: true,
    bankName: "Банк",
    recipientName: "Магазин",
    accountNumber: "123",
    qrImageUrl: "http://insecure.example/qr.png",
  },
});
assert.equal(readyQr[0].available, true);
assert.equal(readyQr[0].qrImageUrl, null, "QR принимается только по https");
assert.equal(readyQr[0].publicDetails.accountNumber, "123");

const visaWithoutRate = buildManualMethods({
  visa: {
    enabled: true,
    bankName: "Подтверждённый банк",
    currency: "USD",
    publicDetails: "IBAN публичный",
    internationalTransferConfirmed: true,
  },
});
assert.equal(visaWithoutRate[1].available, false, "Заказы в KGS: без курса сумму в USD посчитать нельзя");

assert.deepEqual(calculatePayable(450, { currency: "KGS", kgsPerUnit: null }), { amount: 450, currency: "KGS", kgsPerUnit: null });
assert.equal(calculatePayable(450, { currency: "USD", kgsPerUnit: 87.45 }).amount, 5.15, "Округление вверх до цента");
assert.equal(calculatePayable(1260, { currency: "USD", kgsPerUnit: 90 }).amount, 14, "Без двоичного хвоста 14.01");
assert.throws(() => calculatePayable(450, { currency: "USD", kgsPerUnit: null }), /MANUAL_RATE_MISSING/);

const readyVisa = buildManualMethods({
  visa: {
    enabled: true,
    bankName: "Подтверждённый банк",
    kgsPerUnit: 87.5,
    currency: "usd",
    publicDetails: "IBAN публичный",
    internationalTransferConfirmed: true,
  },
});
assert.equal(readyVisa[1].available, true);
assert.equal(readyVisa[1].currency, "USD");

console.log("manual-payment-policy.test.ts: PASS");
