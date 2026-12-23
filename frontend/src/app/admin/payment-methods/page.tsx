"use client";

import React, { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import { Button } from "../../../components/ui/Button";
import { Badge } from "../../../components/ui/Badge";

interface QrMethod {
  id: string;
  enabled: boolean;
  bankName: string;
  recipientName: string;
  accountNumber: string;
  qrImageUrl: string;
  qrImageData: string;
  paymentPurposeSupported: boolean;
}
interface CardMethod {
  id: string;
  enabled: boolean;
  bankName: string;
  currency: string;
  kgsPerUnit: string;
  publicDetails: string;
  internationalTransferConfirmed: boolean;
}
interface MethodStatus {
  id: string;
  available: boolean;
  unavailableReason: string | null;
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  }
  return `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function emptyQr(): QrMethod {
  return {
    id: newId(),
    enabled: false,
    bankName: "",
    recipientName: "",
    accountNumber: "",
    qrImageUrl: "",
    qrImageData: "",
    paymentPurposeSupported: false,
  };
}
function emptyCard(): CardMethod {
  return {
    id: newId(),
    enabled: false,
    bankName: "",
    currency: "",
    kgsPerUnit: "",
    publicDetails: "",
    internationalTransferConfirmed: false,
  };
}

function Field({
  id,
  label,
  hint,
  ...props
}: { id: string; label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <input id={id} autoComplete="off" className="lz-input mt-1.5 min-h-[46px]" {...props} />
      {hint && <p className="mt-1 text-sm text-brand-taupe">{hint}</p>}
    </div>
  );
}

function Toggle({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label htmlFor={id} className="flex items-start gap-3 cursor-pointer">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 w-6 h-6 shrink-0 accent-brand-rose"
      />
      <span className="text-sm">{label}</span>
    </label>
  );
}

function Status({ method }: { method?: MethodStatus }) {
  if (!method) return null;
  return method.available ? (
    <Badge variant="success">Виден покупателям</Badge>
  ) : (
    <div>
      <Badge variant="neutral">Скрыт от покупателей</Badge>
      <p className="mt-1.5 text-sm text-brand-taupe">{method.unavailableReason}</p>
    </div>
  );
}

function QrMethodCard({
  value,
  status,
  onChange,
  onRemove,
}: {
  value: QrMethod;
  status?: MethodStatus;
  onChange: (next: QrMethod) => void;
  onRemove: () => void;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const pickQr = (file?: File) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 400 * 1024) {
      setMessage("QR должен быть изображением PNG, JPG или WebP до 400 КБ.");
      return;
    }
    setMessage(null);
    const reader = new FileReader();
    reader.onload = () => onChange({ ...value, qrImageData: String(reader.result || "") });
    reader.readAsDataURL(file);
  };

  return (
    <fieldset className="bg-white border border-brand-beige rounded-xl p-6 space-y-5">
      <legend className="sr-only">Способ QR-перевода</legend>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold">{value.bankName || "Новый способ QR"}</h3>
        <button
          type="button"
          onClick={onRemove}
          className="shrink-0 text-sm font-semibold text-red-700 hover:underline"
        >
          Удалить
        </button>
      </div>
      <Status method={status} />
      {message && <p className="text-sm text-red-700">{message}</p>}
      <Field
        id={`qr-bank-${value.id}`}
        label="Банк"
        placeholder="Например: MBank"
        value={value.bankName}
        maxLength={120}
        onChange={(e) => onChange({ ...value, bankName: e.target.value })}
      />
      <Field
        id={`qr-recipient-${value.id}`}
        label="Получатель"
        value={value.recipientName}
        maxLength={160}
        onChange={(e) => onChange({ ...value, recipientName: e.target.value })}
      />
      <Field
        id={`qr-account-${value.id}`}
        label="Счёт или номер телефона"
        hint="Необязательно, если загружен QR."
        value={value.accountNumber}
        maxLength={64}
        onChange={(e) => onChange({ ...value, accountNumber: e.target.value })}
      />
      <div>
        <label htmlFor={`qr-file-${value.id}`} className="text-sm font-semibold">
          Картинка с QR-кодом
        </label>
        {value.qrImageData && (
          <div className="mt-2 flex items-end gap-4">
            <img src={value.qrImageData} alt="Загруженный QR-код" className="w-40 rounded-md border border-brand-beige" />
            <Button type="button" variant="outline" size="sm" onClick={() => onChange({ ...value, qrImageData: "" })}>
              Убрать
            </Button>
          </div>
        )}
        <input
          id={`qr-file-${value.id}`}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => pickQr(e.target.files?.[0])}
          className="mt-2 block w-full text-sm"
        />
        <p className="mt-1 text-sm text-brand-taupe">PNG, JPG или WebP до 400 КБ.</p>
      </div>
      <Toggle
        id={`qr-purpose-${value.id}`}
        label="Банк позволяет указать назначение платежа"
        checked={value.paymentPurposeSupported}
        onChange={(v) => onChange({ ...value, paymentPurposeSupported: v })}
      />
      <Toggle
        id={`qr-enabled-${value.id}`}
        label="Показывать этот способ покупателям"
        checked={value.enabled}
        onChange={(v) => onChange({ ...value, enabled: v })}
      />
    </fieldset>
  );
}

function CardMethodCard({
  value,
  status,
  onChange,
  onRemove,
}: {
  value: CardMethod;
  status?: MethodStatus;
  onChange: (next: CardMethod) => void;
  onRemove: () => void;
}) {
  return (
    <fieldset className="bg-white border border-brand-beige rounded-xl p-6 space-y-5">
      <legend className="sr-only">Способ перевода на карту</legend>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold">{value.bankName || "Новый способ для других стран"}</h3>
        <button
          type="button"
          onClick={onRemove}
          className="shrink-0 text-sm font-semibold text-red-700 hover:underline"
        >
          Удалить
        </button>
      </div>
      <Status method={status} />
      <Field
        id={`card-bank-${value.id}`}
        label="Банк"
        value={value.bankName}
        maxLength={120}
        onChange={(e) => onChange({ ...value, bankName: e.target.value })}
      />
      <div className="grid sm:grid-cols-2 gap-4">
        <Field
          id={`card-currency-${value.id}`}
          label="Валюта карты"
          placeholder="USD"
          value={value.currency}
          maxLength={3}
          onChange={(e) => onChange({ ...value, currency: e.target.value.toUpperCase() })}
        />
        <Field
          id={`card-rate-${value.id}`}
          label={`Курс: 1 ${value.currency || "USD"} в сомах`}
          inputMode="decimal"
          value={value.kgsPerUnit}
          onChange={(e) => onChange({ ...value, kgsPerUnit: e.target.value })}
        />
      </div>
      <p className="text-sm text-brand-taupe">
        Курс задаёте вы, сайт его не обновляет. Сумма в заказе фиксируется, когда покупатель выбирает этот способ.
      </p>
      <div>
        <label htmlFor={`card-details-${value.id}`} className="text-sm font-semibold">
          Реквизиты для покупателя
        </label>
        <textarea
          id={`card-details-${value.id}`}
          rows={4}
          maxLength={1000}
          value={value.publicDetails}
          onChange={(e) => onChange({ ...value, publicDetails: e.target.value })}
          className="lz-input mt-1.5"
        />
        <p className="mt-1 text-sm text-brand-taupe">Только то, что нужно для входящего перевода: номер карты и имя получателя.</p>
      </div>
      <Toggle
        id={`card-confirmed-${value.id}`}
        label="Банк подтвердил, что на эту карту приходят переводы из других стран"
        checked={value.internationalTransferConfirmed}
        onChange={(v) => onChange({ ...value, internationalTransferConfirmed: v })}
      />
      <Toggle
        id={`card-enabled-${value.id}`}
        label="Показывать этот способ покупателям"
        checked={value.enabled}
        onChange={(v) => onChange({ ...value, enabled: v })}
      />
    </fieldset>
  );
}

export default function PaymentMethodsPage() {
  const [qrMethods, setQrMethods] = useState<QrMethod[]>([]);
  const [cardMethods, setCardMethods] = useState<CardMethod[]>([]);
  const [statuses, setStatuses] = useState<MethodStatus[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const apply = (data: any) => {
    const storedQr = (data.stored?.qrMethods || []) as any[];
    const storedCards = (data.stored?.cardMethods || []) as any[];
    setQrMethods(
      storedQr.map((m) => ({
        id: m.id,
        enabled: Boolean(m.enabled),
        bankName: m.bankName || "",
        recipientName: m.recipientName || "",
        accountNumber: m.accountNumber || "",
        qrImageUrl: m.qrImageUrl || "",
        qrImageData: m.qrImageData || "",
        paymentPurposeSupported: Boolean(m.paymentPurposeSupported),
      }))
    );
    setCardMethods(
      storedCards.map((m) => ({
        id: m.id,
        enabled: Boolean(m.enabled),
        bankName: m.bankName || "",
        currency: m.currency || "",
        kgsPerUnit: m.kgsPerUnit ? String(m.kgsPerUnit) : "",
        publicDetails: m.publicDetails || "",
        internationalTransferConfirmed: Boolean(m.internationalTransferConfirmed),
      }))
    );
    setStatuses(data.methods || []);
  };

  useEffect(() => {
    api
      .get<{ data: any }>("/api/v1/admin/manual-payments/config")
      .then((res) => {
        apply(res.data);
        setLoaded(true);
      })
      .catch((err) => setMessage({ ok: false, text: err?.message || "Настройки не загрузились" }));
  }, []);

  const statusFor = (prefix: "qr" | "card", id: string) => statuses.find((s) => s.id === `${prefix}:${id}`);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const cardPayload = cardMethods.map((c) => {
        const rate = c.kgsPerUnit.trim() ? Number(c.kgsPerUnit.replace(",", ".")) : undefined;
        if (rate !== undefined && !(rate > 0)) {
          throw new Error(`Курс для «${c.bankName || "способа"}» должен быть числом больше нуля, например 87,45.`);
        }
        return { ...c, kgsPerUnit: rate };
      });
      const res = await api.put<{ data: any }>("/api/v1/admin/manual-payments/config", {
        qrMethods,
        cardMethods: cardPayload,
      });
      apply(res.data);
      setMessage({ ok: true, text: "Настройки сохранены." });
    } catch (err: any) {
      setMessage({ ok: false, text: err?.message || "Настройки не сохранились" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl">
      <h1 className="text-3xl">Способы оплаты</h1>
      <p className="mt-3 max-w-2xl text-brand-500">
        Покупатель увидит реквизиты только внутри своего заказа. Никогда не вводите сюда CVV, PIN и срок действия карты.
        Можно добавить сколько угодно банков для QR и способов перевода на карту.
      </p>
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`mt-5 rounded-md p-4 text-sm ${message.ok ? "bg-mat-soft text-mat-deep" : "bg-red-50 text-red-900"}`}
        >
          {message.text}
        </p>
      )}

      {loaded && (
        <form onSubmit={save} className="mt-8 space-y-10">
          <section className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl">QR для Кыргызстана</h2>
              <Button type="button" variant="outline" size="sm" onClick={() => setQrMethods((prev) => [...prev, emptyQr()])}>
                + Добавить банк
              </Button>
            </div>
            {qrMethods.length === 0 && (
              <p className="text-sm text-brand-taupe">Способов пока нет. Добавьте первый банк кнопкой выше.</p>
            )}
            <div className="grid lg:grid-cols-2 gap-6 items-start">
              {qrMethods.map((m) => (
                <QrMethodCard
                  key={m.id}
                  value={m}
                  status={statusFor("qr", m.id)}
                  onChange={(next) => setQrMethods((prev) => prev.map((x) => (x.id === m.id ? next : x)))}
                  onRemove={() => setQrMethods((prev) => prev.filter((x) => x.id !== m.id))}
                />
              ))}
            </div>
          </section>

          <section className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl">Перевод на карту для других стран</h2>
              <Button type="button" variant="outline" size="sm" onClick={() => setCardMethods((prev) => [...prev, emptyCard()])}>
                + Добавить карту
              </Button>
            </div>
            {cardMethods.length === 0 && (
              <p className="text-sm text-brand-taupe">Способов пока нет. Добавьте первую карту кнопкой выше.</p>
            )}
            <div className="grid lg:grid-cols-2 gap-6 items-start">
              {cardMethods.map((m) => (
                <CardMethodCard
                  key={m.id}
                  value={m}
                  status={statusFor("card", m.id)}
                  onChange={(next) => setCardMethods((prev) => prev.map((x) => (x.id === m.id ? next : x)))}
                  onRemove={() => setCardMethods((prev) => prev.filter((x) => x.id !== m.id))}
                />
              ))}
            </div>
          </section>

          <Button type="submit" size="lg" isLoading={busy}>
            Сохранить настройки
          </Button>
        </form>
      )}
    </div>
  );
}
