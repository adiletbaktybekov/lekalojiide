"use client";

import React, { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/api";
import { GATEWAY_LABEL, ORDER_STATUS, money } from "../../lib/manual-payment";
import { Button } from "../ui/Button";

interface History {
  access: { active: number; revoked: number };
  createdAt: string;
  events: Array<{ id: string; at: string; actorEmail: string | null; actorRole: string | null; details: any }>;
}

const EVENT: Record<string, string> = {
  METHOD_SELECTED: "Покупатель выбрал способ оплаты",
  CUSTOMER_REPORTED_TRANSFER: "Покупатель сообщил о переводе",
  PAYMENT_CONFIRMED: "Оплата подтверждена",
  PAYMENT_REJECTED: "Перевод не найден",
  ORDER_CANCELLED: "Заказ отменён",
  ACCESS_REVOKED: "Доступ к файлам закрыт",
  ACCESS_RESTORED: "Доступ к файлам открыт",
  NOTIFICATION_RESENT: "Письмо отправлено повторно",
};

const stamp = (iso: string) => new Date(iso).toLocaleString("ru-RU");

type Action = "confirm" | "reject" | "cancel" | "revoke" | "restore";

const REASON_ACTIONS: Record<Exclude<Action, "confirm">, { title: string; button: string; hint: string }> = {
  reject: { title: "Перевод не найден", button: "Отклонить перевод", hint: "Покупатель увидит причину и сможет выбрать способ оплаты заново." },
  cancel: { title: "Отменить заказ", button: "Отменить заказ", hint: "Оплатить отменённый заказ будет нельзя. Причину увидит покупатель в письме." },
  revoke: { title: "Закрыть доступ к файлам", button: "Закрыть доступ", hint: "Покупатель больше не сможет скачать PDF из этого заказа. Доступ можно вернуть." },
  restore: { title: "Вернуть доступ к файлам", button: "Вернуть доступ", hint: "Покупатель снова сможет скачивать PDF из этого заказа." },
};

export function AdminOrderActions({ order, onChanged }: { order: any; onChanged: () => void }) {
  const [history, setHistory] = useState<History | null>(null);
  const [open, setOpen] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [checkedBank, setCheckedBank] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await api.get<{ data: History }>(`/api/v1/admin/orders/${order.id}/history`);
      setHistory(res.data);
    } catch (err: any) {
      setMessage({ ok: false, text: err?.message || "История заказа не загрузилась" });
    }
  }, [order.id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, order.status]);

  const toggle = (action: Action) => {
    setOpen((prev) => (prev === action ? null : action));
    setReason("");
    setReference("");
    setCheckedBank(false);
    setMessage(null);
  };

  const run = async (path: string, body: unknown, done: (data: any) => string) => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await api.post<{ data: any }>(path, body);
      setMessage({ ok: true, text: done(res.data) });
      setOpen(null);
      onChanged();
      loadHistory();
    } catch (err: any) {
      setMessage({ ok: false, text: err?.message || "Действие не выполнено" });
    } finally {
      setBusy(false);
    }
  };

  const mail = (data: any) =>
    data?.emailAccepted ? " Письмо передано почтовому сервису." : " Письмо не ушло: проверьте настройки почты и отправьте его повторно.";

  const submitReason = (action: Exclude<Action, "confirm">) => {
    if (action === "reject")
      return run(`/api/v1/admin/manual-payments/${order.id}/reject`, { reason }, (d) => `Перевод отклонён.${mail(d)}`);
    if (action === "cancel")
      return run(`/api/v1/admin/orders/${order.id}/cancel`, { reason }, (d) => `Заказ отменён.${mail(d)}`);
    return run(`/api/v1/admin/orders/${order.id}/access`, { action, reason }, (d) =>
      action === "revoke" ? `Доступ закрыт, файлов: ${d.changed}.` : `Доступ открыт, файлов: ${d.changed}.`
    );
  };

  const manual = (order.payments || []).find((p: any) => String(p.paymentGateway).startsWith("MANUAL_") && p.status === "PENDING");
  const awaiting = order.status === "PENDING_PAYMENT" && Boolean(manual);
  const unpaid = order.status === "PENDING" || order.status === "PENDING_PAYMENT";
  const reasonAction = open && open !== "confirm" ? REASON_ACTIONS[open] : null;

  return (
    <section className="bg-white border border-brand-beige rounded-xl p-6">
      <h2 className="text-xl">Оплата и доступ</h2>
      <p className="mt-2">
        {ORDER_STATUS[order.status]?.label || order.status}
        {manual && `, ${GATEWAY_LABEL[manual.paymentGateway]}`}
        {history && history.access.active + history.access.revoked > 0 &&
          `. Открытых файлов: ${history.access.active}, закрытых: ${history.access.revoked}`}
      </p>

      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`mt-4 rounded-md p-4 text-sm ${message.ok ? "bg-mat-soft text-mat-deep" : "bg-red-50 text-red-900"}`}
        >
          {message.text}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        {awaiting && <Button onClick={() => toggle("confirm")}>Подтвердить оплату</Button>}
        {awaiting && (
          <Button variant="outline" onClick={() => toggle("reject")}>
            Перевод не найден
          </Button>
        )}
        {unpaid && (
          <Button variant="outline" onClick={() => toggle("cancel")}>
            Отменить заказ
          </Button>
        )}
        {Boolean(history?.access.active) && (
          <Button variant="outline" onClick={() => toggle("revoke")}>
            Закрыть доступ к файлам
          </Button>
        )}
        {Boolean(history?.access.revoked) && order.status === "PAID" && (
          <Button variant="outline" onClick={() => toggle("restore")}>
            Вернуть доступ
          </Button>
        )}
        {order.status !== "REFUNDED" && (
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              run(`/api/v1/admin/orders/${order.id}/resend-notification`, {}, (d) =>
                d.emailAccepted ? "Письмо передано почтовому сервису." : "Письмо не ушло: проверьте настройки почты."
              )
            }
          >
            Отправить письмо ещё раз
          </Button>
        )}
      </div>

      {open === "confirm" && (
        <form
          className="mt-6 rounded-lg bg-brand-ivory p-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              `/api/v1/admin/manual-payments/${order.id}/confirm`,
              { evidenceType: "BANK_CREDIT", bankReference: reference },
              (d) => (d.idempotent ? "Оплата уже была подтверждена раньше." : `Оплата подтверждена, файлы открыты.${mail(d)}`)
            );
          }}
        >
          <h3>Деньги пришли?</h3>
          <p className="text-sm">
            Найдите в банке{" "}
            <strong className="text-base">
              {money(
                manual?.manualTransfer?.payableAmount ?? Number(order.totalAmount),
                manual?.manualTransfer?.payableCurrency ?? "KGS"
              )}
            </strong>
            {manual?.manualTransfer?.senderName ? `, отправитель: ${manual.manualTransfer.senderName}` : ""}. После подтверждения покупатель
            сразу получит PDF.
          </p>
          <div>
            <label htmlFor="bank-ref" className="text-sm font-semibold">
              Номер операции в банке, необязательно
            </label>
            <input id="bank-ref" value={reference} maxLength={120} onChange={(e) => setReference(e.target.value)} className="lz-input mt-1.5" />
          </div>
          <label htmlFor="bank-checked" className="flex items-start gap-3 cursor-pointer text-sm">
            <input
              id="bank-checked"
              type="checkbox"
              checked={checkedBank}
              onChange={(e) => setCheckedBank(e.target.checked)}
              className="mt-0.5 w-6 h-6 shrink-0 accent-brand-rose"
            />
            <span>Вижу зачисление в банке, сумма совпадает. Это не скриншот от покупателя.</span>
          </label>
          <Button type="submit" isLoading={busy} disabled={!checkedBank || busy}>
            Подтвердить оплату
          </Button>
        </form>
      )}

      {reasonAction && open && open !== "confirm" && (
        <form
          className="mt-6 rounded-lg bg-brand-ivory p-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submitReason(open as Exclude<Action, "confirm">);
          }}
        >
          <h3>{reasonAction.title}</h3>
          <p className="text-sm">{reasonAction.hint}</p>
          <div>
            <label htmlFor="action-reason" className="text-sm font-semibold">
              Причина
            </label>
            <textarea
              id="action-reason"
              rows={2}
              required
              minLength={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="lz-input mt-1.5"
            />
          </div>
          <Button type="submit" variant={open === "restore" ? "primary" : "danger"} isLoading={busy} disabled={reason.trim().length < 3 || busy}>
            {reasonAction.button}
          </Button>
        </form>
      )}

      <h3 className="mt-8">История</h3>
      <ol className="mt-3 space-y-3 text-sm">
        {(history?.events || []).map((event) => (
          <li key={event.id} className="border-l-4 border-brand-beige pl-4">
            <p className="font-semibold">{EVENT[event.details?.event] || event.details?.event || "Изменение"}</p>
            <p className="text-brand-taupe">
              {stamp(event.at)}, {event.actorEmail || "система"}
            </p>
            {event.details?.event === "METHOD_SELECTED" && <p>{GATEWAY_LABEL[event.details.gateway]}</p>}
            {event.details?.reason && <p>Причина: {event.details.reason}</p>}
            {event.details?.bankReference && <p>Операция: {event.details.bankReference}</p>}
          </li>
        ))}
        <li className="border-l-4 border-brand-beige pl-4">
          <p className="font-semibold">Заказ создан</p>
          <p className="text-brand-taupe">{stamp(order.createdAt)}</p>
        </li>
      </ol>
    </section>
  );
}
