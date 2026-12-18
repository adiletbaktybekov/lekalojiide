/**
 * Ручная оплата по банковским реквизитам.
 * Старый эквайринг (src/modules/payments) не заменяется: эти шлюзы только для перевода.
 */

export const MANUAL_QR_GATEWAY = "MANUAL_QR";
export const MANUAL_VISA_GATEWAY = "MANUAL_VISA";

export const MANUAL_GATEWAYS = [MANUAL_QR_GATEWAY, MANUAL_VISA_GATEWAY] as const;

export type ManualGateway = (typeof MANUAL_GATEWAYS)[number];

export type ManualMethodId = "qr_kg" | "visa_intl";

export interface ManualMethodPublicView {
  id: ManualMethodId;
  gateway: ManualGateway;
  name: string;
  audience: "KG" | "INTERNATIONAL";
  bankName: string | null;
  currency: string | null;
  kgsPerUnit: number | null;
  publicDetails: Record<string, string>;
  qrImageUrl: string | null;
  instructions: string[];
  limitations: string[];
  active: boolean;
  available: boolean;
  unavailableReason: string | null;
  sortOrder: number;
}

export interface StoredManualMethods {
  qr?: {
    enabled?: boolean;
    bankName?: string;
    recipientName?: string;
    accountNumber?: string;
    qrImageUrl?: string;
    /** QR, загруженный через админку (data:image/...;base64). Хранится в БД и отдаётся только владельцу заказа. */
    qrImageData?: string;
    paymentPurposeSupported?: boolean;
  };
  visa?: {
    enabled?: boolean;
    bankName?: string;
    currency?: string;
    /** Сколько KGS стоит единица валюты карты. Задаёт владелец; обязателен, если валюта не KGS. */
    kgsPerUnit?: number;
    publicDetails?: string;
    /** Владелец явно подтвердил, что выбранный банк принимает международный перевод. */
    internationalTransferConfirmed?: boolean;
  };
}

const QR_INSTRUCTIONS = [
  "Откройте приложение своего банка в Кыргызстане.",
  "Отсканируйте QR-код или переведите указанную сумму на показанный счёт.",
  "В назначении платежа укажите номер заказа, если банк это позволяет.",
  "Файлы откроются после того, как мы увидим зачисление в банке. Скриншот перевода его не заменяет.",
];

const VISA_INSTRUCTIONS = [
  "Этот способ предназначен для покупателей вне Кыргызстана.",
  "Переводите только на опубликованные реквизиты и только в указанной валюте.",
  "Банк отправителя и банк получателя могут удержать комиссию. Итоговая сумма зачисления должна совпасть с суммой заказа.",
  "Файлы откроются после того, как мы увидим зачисление в банке. Скриншот перевода его не заменяет.",
];

const VISA_LIMITATIONS = [
  "Перевод с Visa на Visa работает не для каждой карты и не из каждой страны. Уточните это в своём банке до отправки.",
];

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function httpsUrl(value: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function isManualTransferGateway(gateway: string | null | undefined): boolean {
  return gateway === MANUAL_QR_GATEWAY || gateway === MANUAL_VISA_GATEWAY;
}

export function gatewayForMethod(id: ManualMethodId): ManualGateway {
  return id === "qr_kg" ? MANUAL_QR_GATEWAY : MANUAL_VISA_GATEWAY;
}

const QR_DATA_PREFIX = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

function qrDataUrl(value: string): string | null {
  return value && QR_DATA_PREFIX.test(value) ? value : null;
}

/** Сумма к переводу. Заказы всегда в KGS, поэтому для иностранной валюты нужен курс владельца. */
export function calculatePayable(
  totalKgs: number,
  method: Pick<ManualMethodPublicView, "currency" | "kgsPerUnit">
): { amount: number; currency: string; kgsPerUnit: number | null } {
  const currency = method.currency || "KGS";
  if (currency === "KGS") return { amount: totalKgs, currency, kgsPerUnit: null };
  if (!method.kgsPerUnit || method.kgsPerUnit <= 0) {
    throw new Error("MANUAL_RATE_MISSING");
  }
  // Округляем вверх до сотых; toFixed убирает двоичный «хвост» вида 14.000000000000002
  const raw = Number(((totalKgs / method.kgsPerUnit) * 100).toFixed(6));
  return { amount: Math.ceil(raw) / 100, currency, kgsPerUnit: method.kgsPerUnit };
}

export function buildManualMethods(stored: StoredManualMethods | null | undefined): ManualMethodPublicView[] {
  const qr = stored?.qr || {};
  const visa = stored?.visa || {};

  const qrBank = clean(qr.bankName);
  const qrRecipient = clean(qr.recipientName);
  const qrAccount = clean(qr.accountNumber);
  const qrImage = qrDataUrl(clean(qr.qrImageData)) || httpsUrl(clean(qr.qrImageUrl));
  const qrEnabled = qr.enabled === true;
  const qrReady = Boolean(qrBank && qrRecipient && (qrAccount || qrImage));
  const qrAvailable = qrEnabled && qrReady;

  const visaBank = clean(visa.bankName);
  const visaCurrency = clean(visa.currency).toUpperCase();
  const visaDetails = clean(visa.publicDetails);
  const visaEnabled = visa.enabled === true;
  const visaConfirmed = visa.internationalTransferConfirmed === true;
  const visaRate = typeof visa.kgsPerUnit === "number" && visa.kgsPerUnit > 0 ? visa.kgsPerUnit : null;
  const visaRateReady = visaCurrency === "KGS" || visaRate !== null;
  const visaReady = Boolean(visaBank && visaCurrency && visaRateReady && visaDetails && visaConfirmed);
  const visaAvailable = visaEnabled && visaReady;

  const qrReason = !qrEnabled
    ? "Способ ещё не включён владельцем магазина."
    : !qrReady
      ? "Нет подтверждённых реквизитов: банк, получатель и счёт или QR."
      : null;

  const visaReason = !visaEnabled
    ? "Международный способ ещё не включён владельцем магазина."
    : !visaConfirmed
      ? "Банк ещё не подтвердил приём международного перевода. Реквизиты не публикуются."
      : !visaReady
        ? "Нет банка, валюты, курса к сому или реквизитов."
        : null;

  const qrDetails: Record<string, string> = {};
  if (qrAvailable) {
    qrDetails.recipientName = qrRecipient;
    if (qrAccount) qrDetails.accountNumber = qrAccount;
    qrDetails.paymentPurpose = qr.paymentPurposeSupported
      ? "Укажите номер заказа в назначении платежа."
      : "Банк может не поддерживать назначение платежа. Сохраните номер заказа и сообщите его магазину после перевода.";
  }

  const visaPublic: Record<string, string> = {};
  if (visaAvailable) {
    visaPublic.details = visaDetails;
  }

  return [
    {
      id: "qr_kg",
      gateway: MANUAL_QR_GATEWAY,
      name: "QR-перевод в Кыргызстане",
      audience: "KG",
      bankName: qrAvailable ? qrBank : null,
      currency: "KGS",
      kgsPerUnit: null,
      publicDetails: qrDetails,
      qrImageUrl: qrAvailable ? qrImage : null,
      instructions: QR_INSTRUCTIONS,
      limitations: [
        "Только для переводов внутри Кыргызстана.",
      ],
      active: qrEnabled,
      available: qrAvailable,
      unavailableReason: qrAvailable ? null : qrReason,
      sortOrder: 1,
    },
    {
      id: "visa_intl",
      gateway: MANUAL_VISA_GATEWAY,
      name: "Перевод на карту Visa",
      audience: "INTERNATIONAL",
      bankName: visaAvailable ? visaBank : null,
      currency: visaAvailable ? visaCurrency : null,
      kgsPerUnit: visaAvailable && visaCurrency !== "KGS" ? visaRate : null,
      publicDetails: visaPublic,
      qrImageUrl: null,
      instructions: VISA_INSTRUCTIONS,
      limitations: VISA_LIMITATIONS,
      active: visaEnabled,
      available: visaAvailable,
      unavailableReason: visaAvailable ? null : visaReason,
      sortOrder: 2,
    },
  ];
}

export function parseStoredManualMethods(raw: unknown): StoredManualMethods {
  if (!raw || typeof raw !== "object") return {};
  const data = raw as { qr?: unknown; visa?: unknown };
  const qr = data.qr && typeof data.qr === "object" ? (data.qr as StoredManualMethods["qr"]) : undefined;
  const visa = data.visa && typeof data.visa === "object" ? (data.visa as StoredManualMethods["visa"]) : undefined;
  return { qr, visa };
}
