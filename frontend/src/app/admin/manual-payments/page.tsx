"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "../../../lib/api";
import { GATEWAY_LABEL, money } from "../../../lib/manual-payment";
import { Button } from "../../../components/ui/Button";

interface PendingOrder {
  orderId: string;
  orderNumber: string;
  customerEmail: string;
  customerName: string;
  items: string[];
  totalAmount: number;
  payableAmount: number;
  payableCurrency: string;
  gateway: string | null;
  customerNotifiedAt: string | null;
  senderName: string | null;
  createdAt: string;
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function ManualPaymentsQueuePage() {
  const [orders, setOrders] = useState<PendingOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await api.get<{ data: PendingOrder[] }>("/api/v1/admin/manual-payments");
      setOrders(res.data);
    } catch (err: any) {
      setError(err?.message || "Список не загрузился");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const reported = (orders || []).filter((o) => o.customerNotifiedAt);
  const waiting = (orders || []).filter((o) => !o.customerNotifiedAt);

  const renderList = (list: PendingOrder[]) => (
    <ul className="mt-4 space-y-3">
      {list.map((o) => (
        <li key={o.orderId} className="bg-white border border-brand-beige rounded-lg p-5 flex flex-col md:flex-row md:items-center gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-lg font-semibold">
              {money(o.payableAmount, o.payableCurrency)}
              <span className="ml-2 text-sm font-normal text-brand-taupe">{GATEWAY_LABEL[o.gateway || ""] || o.gateway}</span>
            </p>
            {o.payableCurrency !== "KGS" && (
              <p className="text-sm text-brand-taupe">Сумма заказа {money(o.totalAmount, "KGS")}</p>
            )}
            <p className="mt-1 text-sm">
              {o.orderNumber}, {o.customerName}, {o.customerEmail}
            </p>
            <p className="text-sm text-brand-taupe truncate">{o.items.join(", ")}</p>
            {o.customerNotifiedAt && (
              <p className="mt-2 text-sm font-semibold text-brand-rose">
                Сообщил о переводе {when(o.customerNotifiedAt)}
                {o.senderName ? `, отправитель: ${o.senderName}` : ""}
              </p>
            )}
          </div>
          <Link href={`/admin/orders/${o.orderId}`}>
            <Button size="md">Проверить</Button>
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Проверка оплат</h1>
        <Button variant="outline" size="sm" onClick={load}>
          Обновить
        </Button>
      </div>
      <p className="mt-3 max-w-2xl text-brand-500">
        Сначала найдите зачисление в приложении банка. Скриншот или сообщение покупателя его не заменяют.
      </p>
      {error && (
        <p role="alert" className="mt-5 rounded-md bg-red-50 text-red-900 p-4 text-sm">
          {error}
        </p>
      )}
      {!orders && !error && <p className="mt-8 text-brand-taupe">Загружаем…</p>}
      {orders && orders.length === 0 && (
        <p className="mt-8 rounded-lg bg-white border border-brand-beige p-8">Все переводы проверены, новых заказов нет.</p>
      )}
      {reported.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl">Покупатель сообщил о переводе ({reported.length})</h2>
          {renderList(reported)}
        </section>
      )}
      {waiting.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl">Реквизиты открыты, перевода пока нет ({waiting.length})</h2>
          {renderList(waiting)}
        </section>
      )}
    </div>
  );
}
