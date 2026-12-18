"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "../../lib/api";
import { Button } from "../ui/Button";

/**
 * Прежний сценарий интернет-эквайринга. Сохранён для возможного возврата к нему.
 * По умолчанию скрыт: появляется только при NEXT_PUBLIC_LEGACY_ACQUIRING_UI=true,
 * серверная часть (src/modules/payments, webhook, проверка подписей) не изменена.
 */
export const LEGACY_ACQUIRING_ENABLED = process.env.NEXT_PUBLIC_LEGACY_ACQUIRING_UI === "true";

export function LegacyAcquiringPanel({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!LEGACY_ACQUIRING_ENABLED) return null;

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<{ data: { paymentUrl?: string; idempotencyKey?: string } }>(
        `/api/v1/orders/${orderId}/payment`,
        { isRetry: true }
      );
      const url = res.data?.paymentUrl;
      if (!url) throw new Error("Платёжная страница не получена. Выберите перевод.");
      if (url.includes("mock-gateway.example.kg")) {
        const key = encodeURIComponent(res.data.idempotencyKey || orderId);
        router.push(`/payment/mock/${key}?orderId=${encodeURIComponent(orderId)}`);
        return;
      }
      window.location.href = url;
    } catch (err: any) {
      setError(err?.message || "Онлайн-оплата недоступна. Выберите перевод.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4">
      <Button variant="outline" isLoading={busy} onClick={start}>
        Оплатить картой онлайн
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
