/**
 * Ручная оплата по банковским реквизитам.
 * Старый эквайринг (src/modules/payments) не заменяется: эти шлюзы только для перевода.
 *
 * Рельсов перевода ровно два — QR внутри Кыргызстана и карта для других стран — и это
 * не меняется: именно эти две константы используются во всех транзакционных фильтрах
 * (`isManualTransferGateway`, `MANUAL_GATEWAYS`). Внутри каждого рельса можно завести
 * сколько угодно конкретных способов (разные банки QR, разные карты): они различаются
 * только по `id`, который хранится в `gatewayPayload.methodId`, а не в самой колонке БД.
 */

export const MANUAL_QR_GATEWAY = "MANUAL_QR";
export const MANUAL_VISA_GATEWAY = "MANUAL_VISA";

export const MANUAL_GATEWAYS = [MANUAL_QR_GATEWAY, MANUAL_VISA_GATEWAY] as const;

export type ManualGateway = (typeof MANUAL_GATEWAYS)[number];

/** Вида "qr:<id>" или "card:<id>". Раньше было фиксировано "qr_kg" | "visa_intl". */
export type ManualMethodId = string;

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

export interface QrMethodEntry {
  id: string;
  enabled?: boolean;
  bankName?: string;
  recipientName?: string;
  accountNumber?: string;
  qrImageUrl?: string;
  /** QR, загруженный через админку (data:image/...;base64). Хранится в БД и отдаётся только владельцу заказа. */
  qrImageData?: string;
  paymentPurposeSupported?: boolean;
}

export interface CardMethodEntry {
  id: string;
  enabled?: boolean;
  bankName?: string;
  currency?: string;
  /** Сколько KGS стоит единица валюты карты. Задаёт владелец; обязателен, если валюта не KGS. */
  kgsPerUnit?: number;
  publicDetails?: string;
  /** Владелец явно подтвердил, что выбранный банк принимает международный перевод. */
  internationalTransferConfirmed?: boolean;
}

export interface StoredManualMethods {
  qrMethods?: QrMethodEntry[];
  cardMethods?: CardMethodEntry[];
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
  "Перевод с карты на карту работает не для каждой карты и не из каждой страны. Уточните это в своём банке до отправки.",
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

/** Рельс ручного перевода (не конкретный способ): используется во всех транзакционных фильтрах. Не менять без ревизии всех мест, где вызывается. */
export function isManualTransferGateway(gateway: string | null | undefined): boolean {
  return gateway === MANUAL_QR_GATEWAY || gateway === MANUAL_VISA_GATEWAY;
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

function buildQrMethodView(entry: QrMethodEntry, sortOrder: number): ManualMethodPublicView {
  const bankName = clean(entry.bankName);
  const recipient = clean(entry.recipientName);
  const account = clean(entry.accountNumber);
  const image = qrDataUrl(clean(entry.qrImageData)) || httpsUrl(clean(entry.qrImageUrl));
  const enabled = entry.enabled === true;
  const ready = Boolean(bankName && recipient && (account || image));
  const available = enabled && ready;

  const reason = !enabled
    ? "Способ ещё не включён владельцем магазина."
    : !ready
      ? "Нет подтверждённых реквизитов: банк, получатель и счёт или QR."
      : null;

  const publicDetails: Record<string, string> = {};
  if (available) {
    publicDetails.recipientName = recipient;
    if (account) publicDetails.accountNumber = account;
    publicDetails.paymentPurpose = entry.paymentPurposeSupported
      ? "Укажите номер заказа в назначении платежа."
      : "Банк может не поддерживать назначение платежа. Сохраните номер заказа и сообщите его магазину после перевода.";
  }

  return {
    id: `qr:${entry.id}`,
    gateway: MANUAL_QR_GATEWAY,
    name: available ? bankName : "QR-перевод в Кыргызстане",
    audience: "KG",
    bankName: available ? bankName : null,
    currency: "KGS",
    kgsPerUnit: null,
    publicDetails,
    qrImageUrl: available ? image : null,
    instructions: QR_INSTRUCTIONS,
    limitations: ["Только для переводов внутри Кыргызстана."],
    active: enabled,
    available,
    unavailableReason: available ? null : reason,
    sortOrder,
  };
}

function buildCardMethodView(entry: CardMethodEntry, sortOrder: number): ManualMethodPublicView {
  const bankName = clean(entry.bankName);
  const currency = clean(entry.currency).toUpperCase();
  const details = clean(entry.publicDetails);
  const enabled = entry.enabled === true;
  const confirmed = entry.internationalTransferConfirmed === true;
  const rate = typeof entry.kgsPerUnit === "number" && entry.kgsPerUnit > 0 ? entry.kgsPerUnit : null;
  const rateReady = currency === "KGS" || rate !== null;
  const ready = Boolean(bankName && currency && rateReady && details && confirmed);
  const available = enabled && ready;

  const reason = !enabled
    ? "Способ ещё не включён владельцем магазина."
    : !confirmed
      ? "Банк ещё не подтвердил приём международного перевода. Реквизиты не публикуются."
      : !ready
        ? "Нет банка, валюты, курса к сому или реквизитов."
        : null;

  return {
    id: `card:${entry.id}`,
    gateway: MANUAL_VISA_GATEWAY,
    name: available ? `Перевод на карту — ${bankName}` : "Перевод на карту",
    audience: "INTERNATIONAL",
    bankName: available ? bankName : null,
    currency: available ? currency : null,
    kgsPerUnit: available && currency !== "KGS" ? rate : null,
    publicDetails: available ? { details } : {},
    qrImageUrl: null,
    instructions: VISA_INSTRUCTIONS,
    limitations: VISA_LIMITATIONS,
    active: enabled,
    available,
    unavailableReason: available ? null : reason,
    sortOrder,
  };
}

export function buildManualMethods(stored: StoredManualMethods | null | undefined): ManualMethodPublicView[] {
  const qrMethods = (stored?.qrMethods || []).map((entry, i) => buildQrMethodView(entry, i + 1));
  const cardMethods = (stored?.cardMethods || []).map((entry, i) => buildCardMethodView(entry, qrMethods.length + i + 1));
  return [...qrMethods, ...cardMethods];
}

function sanitizeId(value: unknown, fallback: string): string {
  const s = typeof value === "string" ? value.trim() : "";
  return /^[A-Za-z0-9_-]{1,40}$/.test(s) ? s : fallback;
}

export function parseStoredManualMethods(raw: unknown): StoredManualMethods {
  if (!raw || typeof raw !== "object") return {};
  const data = raw as { qrMethods?: unknown; cardMethods?: unknown };
  const qrMethods = Array.isArray(data.qrMethods)
    ? data.qrMethods
        .filter((v): v is Record<string, unknown> => Boolean(v) && typeof v === "object")
        .map((v, i) => ({ ...v, id: sanitizeId(v.id, `qr${i}`) }) as QrMethodEntry)
    : undefined;
  const cardMethods = Array.isArray(data.cardMethods)
    ? data.cardMethods
        .filter((v): v is Record<string, unknown> => Boolean(v) && typeof v === "object")
        .map((v, i) => ({ ...v, id: sanitizeId(v.id, `card${i}`) }) as CardMethodEntry)
    : undefined;
  return { qrMethods, cardMethods };
}
