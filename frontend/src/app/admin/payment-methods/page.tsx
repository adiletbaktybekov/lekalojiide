"use client";

import React, { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import { Button } from "../../../components/ui/Button";
import { Badge } from "../../../components/ui/Badge";

interface QrConfig {
  enabled: boolean;
  bankName: string;
  recipientName: string;
  accountNumber: string;
  qrImageUrl: string;
  qrImageData: string;
  paymentPurposeSupported: boolean;
}
interface VisaConfig {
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

const EMPTY_QR: QrConfig = {
  enabled: false,
  bankName: "",
  recipientName: "",
  accountNumber: "",
  qrImageUrl: "",
  qrImageData: "",
  paymentPurposeSupported: false,
};
const EMPTY_VISA: VisaConfig = {
  enabled: false,
  bankName: "",
  currency: "",
  kgsPerUnit: "",
  publicDetails: "",
  internationalTransferConfirmed: false,
};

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

export default function PaymentMethodsPage() {
  const [qr, setQr] = useState<QrConfig>(EMPTY_QR);
  const [visa, setVisa] = useState<VisaConfig>(EMPTY_VISA);
  const [methods, setMethods] = useState<MethodStatus[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const apply = (data: any) => {
    setQr({ ...EMPTY_QR, ...(data.stored?.qr || {}) });
    const v = data.stored?.visa || {};
    setVisa({ ...EMPTY_VISA, ...v, kgsPerUnit: v.kgsPerUnit ? String(v.kgsPerUnit) : "" });
    setMethods(data.methods || []);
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

  const pickQr = (file?: File) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 400 * 1024) {
      setMessage({ ok: false, text: "QR должен быть изображением PNG, JPG или WebP до 400 КБ." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setQr((p) => ({ ...p, qrImageData: String(reader.result || "") }));
    reader.readAsDataURL(file);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const rate = visa.kgsPerUnit.trim() ? Number(visa.kgsPerUnit.replace(",", ".")) : undefined;
      if (rate !== undefined && !(rate > 0)) throw new Error("Курс должен быть числом больше нуля, например 87,45.");
      const res = await api.put<{ data: any }>("/api/v1/admin/manual-payments/config", {
        qr,
        visa: { ...visa, kgsPerUnit: rate },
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
        <form onSubmit={save} className="mt-8 space-y-6">
          <div className="grid lg:grid-cols-2 gap-6 items-start">
            <fieldset className="bg-white border border-brand-beige rounded-xl p-6 space-y-5">
              <legend className="sr-only">QR-перевод</legend>
              <h2 className="text-xl">QR для Кыргызстана</h2>
              <Status method={methods.find((m) => m.id === "qr_kg")} />
              <Field id="qr-bank" label="Банк" value={qr.bankName} maxLength={120} onChange={(e) => setQr({ ...qr, bankName: e.target.value })} />
              <Field id="qr-recipient" label="Получатель" value={qr.recipientName} maxLength={160} onChange={(e) => setQr({ ...qr, recipientName: e.target.value })} />
              <Field
                id="qr-account"
                label="Счёт или номер телефона"
                hint="Необязательно, если загружен QR."
                value={qr.accountNumber}
                maxLength={64}
                onChange={(e) => setQr({ ...qr, accountNumber: e.target.value })}
              />
              <div>
                <label htmlFor="qr-file" className="text-sm font-semibold">
                  Картинка с QR-кодом
                </label>
                {qr.qrImageData && (
                  <div className="mt-2 flex items-end gap-4">
                    <img src={qr.qrImageData} alt="Загруженный QR-код" className="w-40 rounded-md border border-brand-beige" />
                    <Button type="button" variant="outline" size="sm" onClick={() => setQr({ ...qr, qrImageData: "" })}>
                      Убрать
                    </Button>
                  </div>
                )}
                <input
                  id="qr-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => pickQr(e.target.files?.[0])}
                  className="mt-2 block w-full text-sm"
                />
                <p className="mt-1 text-sm text-brand-taupe">PNG, JPG или WebP до 400 КБ.</p>
              </div>
              <Toggle
                id="qr-purpose"
                label="Банк позволяет указать назначение платежа"
                checked={qr.paymentPurposeSupported}
                onChange={(v) => setQr({ ...qr, paymentPurposeSupported: v })}
              />
              <Toggle id="qr-enabled" label="Показывать этот способ покупателям" checked={qr.enabled} onChange={(v) => setQr({ ...qr, enabled: v })} />
            </fieldset>

            <fieldset className="bg-white border border-brand-beige rounded-xl p-6 space-y-5">
              <legend className="sr-only">Перевод на Visa</legend>
              <h2 className="text-xl">Visa для других стран</h2>
              <Status method={methods.find((m) => m.id === "visa_intl")} />
              <Field id="visa-bank" label="Банк" value={visa.bankName} maxLength={120} onChange={(e) => setVisa({ ...visa, bankName: e.target.value })} />
              <div className="grid sm:grid-cols-2 gap-4">
                <Field
                  id="visa-currency"
                  label="Валюта карты"
                  placeholder="USD"
                  value={visa.currency}
                  maxLength={3}
                  onChange={(e) => setVisa({ ...visa, currency: e.target.value.toUpperCase() })}
                />
                <Field
                  id="visa-rate"
                  label={`Курс: 1 ${visa.currency || "USD"} в сомах`}
                  inputMode="decimal"
                  value={visa.kgsPerUnit}
                  onChange={(e) => setVisa({ ...visa, kgsPerUnit: e.target.value })}
                />
              </div>
              <p className="text-sm text-brand-taupe">
                Курс задаёте вы, сайт его не обновляет. Сумма в заказе фиксируется, когда покупатель выбирает этот способ.
              </p>
              <div>
                <label htmlFor="visa-details" className="text-sm font-semibold">
                  Реквизиты для покупателя
                </label>
                <textarea
                  id="visa-details"
                  rows={4}
                  maxLength={1000}
                  value={visa.publicDetails}
                  onChange={(e) => setVisa({ ...visa, publicDetails: e.target.value })}
                  className="lz-input mt-1.5"
                />
                <p className="mt-1 text-sm text-brand-taupe">Только то, что нужно для входящего перевода: номер карты и имя получателя.</p>
              </div>
              <Toggle
                id="visa-confirmed"
                label="Банк подтвердил, что на эту карту приходят переводы из других стран"
                checked={visa.internationalTransferConfirmed}
                onChange={(v) => setVisa({ ...visa, internationalTransferConfirmed: v })}
              />
              <Toggle id="visa-enabled" label="Показывать этот способ покупателям" checked={visa.enabled} onChange={(v) => setVisa({ ...visa, enabled: v })} />
            </fieldset>
          </div>
          <Button type="submit" size="lg" isLoading={busy}>
            Сохранить настройки
          </Button>
        </form>
      )}
    </div>
  );
}
