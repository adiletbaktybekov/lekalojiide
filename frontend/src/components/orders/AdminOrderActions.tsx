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

interface PatternFile {
  orderItemId: string;
  productTitle: string;
  sizeCode: string;
  heightCode: string;
  formatLabel: string;
  variantId: string;
  versionId: string | null;
  fileName: string | null;
  fileSizeBytes: number | null;
  isVerified: boolean;
}

interface PatternFiles {
  customerName: string | null;
  customerPhone: string | null;
  files: PatternFile[];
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

/**
 * Покупатель вводит телефон на оформлении заказа свободным текстом, без кода
 * страны (checkout/page.tsx — обычный <input type="tel">, без маски). Для
 * ссылок wa.me/t.me нужен полный номер в международном формате, поэтому
 * местный кыргызстанский номер (0XXXXXXXXX, 10 цифр) приводим к +996.
 */
const toInternationalDigits = (rawPhone: string | null | undefined): string => {
  const digits = (rawPhone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("996")) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `996${digits.slice(1)}`;
  if (digits.length === 9) return `996${digits}`;
  return digits;
};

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
  const [patternFiles, setPatternFiles] = useState<PatternFiles | null>(null);
  const [patternFilesError, setPatternFilesError] = useState<string | null>(null);
  const [downloadingVersionId, setDownloadingVersionId] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await api.get<{ data: History }>(`/api/v1/admin/orders/${order.id}/history`);
      setHistory(res.data);
    } catch (err: any) {
      setMessage({ ok: false, text: err?.message || "История заказа не загрузилась" });
    }
  }, [order.id]);

  const loadPatternFiles = useCallback(async () => {
    if (order.status !== "PAID") return;
    setPatternFilesError(null);
    try {
      const res = await api.get<{ data: PatternFiles }>(`/api/v1/admin/orders/${order.id}/pattern-files`);
      setPatternFiles(res.data);
    } catch (err: any) {
      setPatternFilesError(err?.message || "Не удалось загрузить файлы выкройки для отправки");
    }
  }, [order.id, order.status]);

  useEffect(() => {
    loadHistory();
    loadPatternFiles();
  }, [loadHistory, loadPatternFiles, order.status]);

  const triggerBrowserDownload = (url: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.rel = "noopener noreferrer";
    a.target = "_blank";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const downloadPatternFile = async (variantId: string, versionId: string) => {
    setDownloadingVersionId(versionId);
    try {
      const res = await api.get<{ data: { downloadUrl: string } }>(
        `/api/v1/admin/storage/variants/${variantId}/files/${versionId}/download-test`
      );
      triggerBrowserDownload(res.data.downloadUrl);
    } catch (err: any) {
      setMessage({ ok: false, text: err?.message || "Не удалось получить ссылку на файл" });
    } finally {
      setDownloadingVersionId(null);
    }
  };

  const downloadAllPatternFiles = async () => {
    const files = (patternFiles?.files || []).filter((f) => f.versionId);
    for (const f of files) {
      setDownloadingVersionId(f.versionId);
      try {
        const res = await api.get<{ data: { downloadUrl: string } }>(
          `/api/v1/admin/storage/variants/${f.variantId}/files/${f.versionId}/download-test`
        );
        triggerBrowserDownload(res.data.downloadUrl);
      } catch (err: any) {
        setMessage({ ok: false, text: err?.message || "Не удалось получить ссылку на файл" });
      }
      // Пауза между скачиваниями — иначе браузер считает несколько файлов подряд попыткой спама и блокирует.
      await new Promise((r) => setTimeout(r, 400));
    }
    setDownloadingVersionId(null);
  };

  /**
   * WhatsApp/Telegram не позволяют открыть чат с уже приложенным файлом по ссылке
   * (нужен официальный Business API с одобрением Meta — сознательно не подключаем).
   * Поэтому открываем чат сразу (пока жив клик пользователя, иначе браузер заблокирует
   * popup) и параллельно скачиваем файлы — администратору остаётся перетащить их в чат.
   */
  const sendViaChat = (kind: "whatsapp" | "telegram") => {
    const digits = toInternationalDigits(patternFiles?.customerPhone);
    if (!digits) return;
    const text = encodeURIComponent("Здравствуйте! Оплата подтверждена. Прикладываю файл выкройки PDF.");
    const url = kind === "whatsapp" ? `https://wa.me/${digits}?text=${text}` : `https://t.me/+${digits}`;
    window.open(url, "_blank", "noopener,noreferrer");
    downloadAllPatternFiles();
  };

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
    data?.emailAccepted ? " PDF отправлен покупателю на email." : " Письмо не ушло: проверьте настройки почты и отправьте его повторно.";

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

  // Чек/реквизиты нужно видеть и ПОСЛЕ подтверждения оплаты, а не только пока
  // заказ ждёт подтверждения — поэтому ищем среди всех платежей, а не только PENDING.
  const manualPayments = (order.payments || [])
    .filter((p: any) => String(p.paymentGateway).startsWith("MANUAL_") && p.manualTransfer)
    .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const receiptPayment = manualPayments.find((p: any) => p.manualTransfer?.receiptImageData) || manualPayments[0];

  return (
    <section className="bg-white border border-brand-beige rounded-xl p-6">
      <h2 className="text-xl">Оплата и доступ</h2>
      <p className="mt-2">
        {ORDER_STATUS[order.status]?.label || order.status}
        {manual && `, ${GATEWAY_LABEL[manual.paymentGateway]}`}
        {history && history.access.active + history.access.revoked > 0 &&
          `. Открытых файлов: ${history.access.active}, закрытых: ${history.access.revoked}`}
      </p>

      {receiptPayment && (
        <div className="mt-4 rounded-lg border border-brand-beige bg-brand-ivory p-4 text-sm space-y-2">
          <h3 className="text-base">Чек и реквизиты перевода</h3>
          <p>
            Сумма к получению:{" "}
            <strong>
              {money(
                receiptPayment.manualTransfer?.payableAmount ?? Number(order.totalAmount),
                receiptPayment.manualTransfer?.payableCurrency ?? "KGS"
              )}
            </strong>
            {receiptPayment.manualTransfer?.senderName ? `, отправитель: ${receiptPayment.manualTransfer.senderName}` : ""}
            {receiptPayment.manualTransfer?.bankReference ? `, операция: ${receiptPayment.manualTransfer.bankReference}` : ""}
          </p>
          {receiptPayment.manualTransfer?.receiptImageData ? (
            <div>
              <p className="text-brand-taupe">Чек, приложенный покупателем — не доказательство оплаты, только подсказка, где искать перевод в банке.</p>
              <a href={receiptPayment.manualTransfer.receiptImageData} target="_blank" rel="noopener noreferrer">
                <img
                  src={receiptPayment.manualTransfer.receiptImageData}
                  alt="Чек перевода от покупателя"
                  className="mt-2 max-w-xs rounded-md border border-brand-beige"
                />
              </a>
            </div>
          ) : (
            <p className="text-brand-taupe">Покупатель не приложил чек/скриншот перевода.</p>
          )}
        </div>
      )}

      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`mt-4 rounded-md p-4 text-sm ${message.ok ? "bg-mat-soft text-mat-deep" : "bg-red-50 text-red-900"}`}
        >
          {message.text}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        {awaiting && <Button onClick={() => toggle("confirm")}>Подтвердить и отправить</Button>}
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
            {manual?.manualTransfer?.senderName ? `, отправитель: ${manual.manualTransfer.senderName}` : ""}. Чек от покупателя — выше, в блоке
            «Чек и реквизиты перевода».
          </p>
          <p className="text-sm text-brand-taupe">
            После подтверждения PDF сразу уйдёт покупателю на email вложением. Для WhatsApp/Telegram — отдельные кнопки ниже (файл скачается
            автоматически, останется перетащить его в чат).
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
            Подтвердить и отправить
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

      {order.status === "PAID" && (
        <div className="mt-6 rounded-lg bg-brand-ivory p-5 space-y-4">
          <h3>Отправить PDF покупателю</h3>
          <p className="text-sm text-brand-taupe">
            На email файл уже ушёл вложением при подтверждении оплаты. Для WhatsApp/Telegram открыть чат с файлом напрямую технически
            нельзя — но по кнопке ниже файл сразу скачается и откроется чат, останется перетащить его в сообщение.
          </p>

          {patternFilesError && (
            <p role="alert" className="text-sm text-red-900">
              {patternFilesError}
            </p>
          )}

          {patternFiles && patternFiles.files.length === 0 && (
            <p className="text-sm text-brand-taupe">Файл выкройки для этого заказа не найден.</p>
          )}

          {patternFiles && patternFiles.files.length > 0 && (
            <ul className="space-y-2">
              {patternFiles.files.map((f) => (
                <li
                  key={`${f.orderItemId}-${f.variantId}`}
                  className="flex items-center justify-between gap-3 rounded-md border border-brand-beige bg-white px-3 py-2"
                >
                  <div className="text-sm">
                    <p className="font-semibold">{f.productTitle}</p>
                    <p className="text-brand-taupe text-xs">
                      {f.sizeCode} · {f.heightCode} · {f.formatLabel}
                      {!f.versionId && " — файл выкройки не загружен"}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    disabled={!f.versionId || downloadingVersionId === f.versionId}
                    isLoading={downloadingVersionId === f.versionId}
                    onClick={() => f.versionId && downloadPatternFile(f.variantId, f.versionId)}
                  >
                    Скачать PDF
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {toInternationalDigits(patternFiles?.customerPhone) ? (
              <>
                <Button onClick={() => sendViaChat("whatsapp")}>Скачать и открыть WhatsApp</Button>
                <Button variant="outline" onClick={() => sendViaChat("telegram")}>
                  Скачать и открыть Telegram
                </Button>
              </>
            ) : (
              <p className="text-sm text-red-900">Телефон покупателя не указан — свяжитесь через email {order.customerEmail}.</p>
            )}
          </div>
        </div>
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
