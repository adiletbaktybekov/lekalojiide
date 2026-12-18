export interface ManualMethodListItem {
  id: "qr_kg" | "visa_intl";
  name: string;
  audience: "KG" | "INTERNATIONAL";
  currency: string | null;
  limitations: string[];
}

export interface ManualPaymentState {
  orderId: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  currency: string;
  payable: { amount: number; currency: string; kgsPerUnit: number | null } | null;
  method: {
    id: string;
    name: string;
    bankName: string | null;
    publicDetails: Record<string, string>;
    qrImageUrl: string | null;
    instructions: string[];
    limitations: string[];
  } | null;
  methodDisabled: boolean;
  paymentPurpose: string;
  customerNotifiedAt: string | null;
  rejectionReason: string | null;
  availableMethods: ManualMethodListItem[];
}

export const ORDER_STATUS: Record<string, { label: string; tone: "success" | "warning" | "neutral" | "danger" }> = {
  PENDING: { label: "Выберите способ оплаты", tone: "warning" },
  PENDING_PAYMENT: { label: "Ждёт перевод", tone: "warning" },
  PAID: { label: "Оплачен", tone: "success" },
  PARTIALLY_REFUNDED: { label: "Частичный возврат", tone: "neutral" },
  REFUNDED: { label: "Возврат", tone: "neutral" },
  CANCELLED: { label: "Отменён", tone: "danger" },
};

export const GATEWAY_LABEL: Record<string, string> = {
  MANUAL_QR: "QR-перевод",
  MANUAL_VISA: "Перевод на Visa",
  MOCK: "Тестовый шлюз",
  FREEDOM_PAY: "Freedom Pay",
  OPTIMA_BANK: "Optima Bank",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: "Ожидает",
  SUCCEEDED: "Подтверждён",
  FAILED: "Отклонён",
  CANCELED: "Закрыт",
};

export function money(amount: number, currency: string): string {
  const text = Number(amount).toLocaleString("ru-RU", {
    minimumFractionDigits: Number.isInteger(Number(amount)) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${text} ${currency === "KGS" ? "сом" : currency}`;
}
