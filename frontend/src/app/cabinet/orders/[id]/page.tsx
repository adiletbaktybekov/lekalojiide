"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Check, Copy } from "lucide-react";
import { api } from "../../../../lib/api";
import { useAuth } from "../../../../lib/auth-context";
import { LEGAL_CONFIG } from "../../../../config/legal";
import { ManualPaymentState, money } from "../../../../lib/manual-payment";
import { Button } from "../../../../components/ui/Button";
import { OrderStatusBadge } from "../../../../components/orders/OrderStatusBadge";

const label = (v: any) => (v && typeof v === "object" ? v.label || v.code : v) || "";

function CopyRow({ title, value }: { title: string; value: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      /* буфер обмена недоступен: значение видно на экране, его можно выделить */
    }
  };
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm text-brand-taupe">{title}</p>
        <p className="text-lg font-semibold text-brand-chocolate break-words whitespace-pre-line">{value}</p>
      </div>
      <button
        type="button"
        onClick={copy}
        aria-label={`Скопировать: ${title}`}
        className="shrink-0 min-h-[44px] px-3 inline-flex items-center gap-2 rounded-md bg-brand-ivory hover:bg-brand-beige text-sm font-semibold text-brand-chocolate"
      >
        {done ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        {done ? "Скопировано" : "Копировать"}
      </button>
    </div>
  );
}

export default function CustomerOrderPage() {
  const orderId = String(useParams()?.id || "");
  const router = useRouter();
  const { user, isLoading: authLoading, isLoggingOut } = useAuth();
  const [order, setOrder] = useState<any | null>(null);
  const [state, setState] = useState<ManualPaymentState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [senderName, setSenderName] = useState("");
  const [receiptImageData, setReceiptImageData] = useState("");
  const [receiptFileName, setReceiptFileName] = useState("");
  const [receiptError, setReceiptError] = useState<string | null>(null);

  const pickReceipt = (file?: File) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setReceiptError("Чек должен быть изображением PNG, JPG или WebP до 5 МБ.");
      return;
    }
    setReceiptError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setReceiptImageData(String(reader.result || ""));
      setReceiptFileName(file.name);
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (!authLoading && !user && !isLoggingOut) {
      router.replace(`/login?redirect=${encodeURIComponent(`/cabinet/orders/${orderId}`)}`);
    }
  }, [authLoading, user, isLoggingOut, orderId, router]);

  const load = useCallback(async () => {
    try {
      const [orderRes, payRes] = await Promise.all([
        api.get<{ data: any }>(`/api/v1/orders/${orderId}`),
        api.get<{ data: ManualPaymentState }>(`/api/v1/orders/${orderId}/manual-payment`),
      ]);
      setOrder(orderRes.data);
      setState(payRes.data);
      setLoadFailed(null);
    } catch (err: any) {
      setLoadFailed(err?.status === 404 || err?.status === 403 ? "notfound" : err?.message || "Не удалось загрузить заказ");
    }
  }, [orderId]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  // Пока ждём подтверждения, раз в 30 секунд проверяем статус на открытой вкладке.
  const waiting = state?.status === "PENDING_PAYMENT" && Boolean(state.customerNotifiedAt);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 30_000);
    return () => clearInterval(timer);
  }, [waiting, load]);

  const act = async (key: string, path: string, body: unknown) => {
    setBusy(key);
    setError(null);
    try {
      const res = await api.post<{ data: ManualPaymentState }>(`/api/v1/orders/${orderId}/manual-payment${path}`, body);
      setState(res.data);
      setChoosing(false);
    } catch (err: any) {
      setError(err?.message || "Не получилось. Попробуйте ещё раз.");
    } finally {
      setBusy(null);
    }
  };

  if (loadFailed) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20">
        <h1>{loadFailed === "notfound" ? "Такого заказа нет" : "Заказ не загрузился"}</h1>
        <p className="mt-3 text-brand-taupe">
          {loadFailed === "notfound" ? "Проверьте ссылку или откройте список своих заказов." : loadFailed}
        </p>
        <div className="mt-6 flex gap-3">
          {loadFailed !== "notfound" && <Button onClick={load}>Загрузить ещё раз</Button>}
          <Link href="/cabinet">
            <Button variant="outline">Мои заказы</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!state || !order) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16" aria-busy="true">
        <div className="h-10 w-72 bg-brand-100 rounded animate-pulse" />
        <div className="mt-8 h-72 bg-brand-100 rounded-xl animate-pulse" />
      </div>
    );
  }

  const isOpen = state.status === "PENDING" || state.status === "PENDING_PAYMENT";
  const showChoice = isOpen && (state.status === "PENDING" || choosing || state.methodDisabled);

  return (
    <div className="bg-brand-ivory">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <Link href="/cabinet" className="text-sm font-semibold underline underline-offset-4">
          Мои заказы
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-3xl sm:text-4xl">Заказ {state.orderNumber}</h1>
          <OrderStatusBadge status={state.status} />
        </div>

        <div className="mt-8 grid lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 bg-white rounded-xl p-6 sm:p-9" aria-live="polite">
            {error && (
              <p role="alert" className="mb-5 rounded-md bg-red-50 text-red-900 p-4 text-sm">
                {error}
              </p>
            )}

            {state.status === "PAID" && (
              <>
                <h2 className="text-2xl">Оплата получена</h2>
                <p className="mt-3 text-brand-500">Файлы лежат в вашей библиотеке. Скачивать их можно повторно.</p>
                <Link href="/cabinet/library" className="mt-6 inline-block">
                  <Button size="lg">Скачать выкройки</Button>
                </Link>
              </>
            )}

            {!isOpen && state.status !== "PAID" && (
              <>
                <h2 className="text-2xl">Заказ закрыт</h2>
                <p className="mt-3 text-brand-500">
                  Не переводите деньги по этому заказу. Если вы уже сделали перевод, напишите нам{" "}
                  <a className="underline" href={LEGAL_CONFIG.social.telegram} target="_blank" rel="noopener noreferrer">
                    в Telegram
                  </a>
                  .
                </p>
              </>
            )}

            {showChoice && (
              <>
                {state.rejectionReason && (
                  <div className="mb-6 rounded-md bg-tape-soft p-4">
                    <p className="font-semibold">Мы не нашли ваш перевод</p>
                    <p className="mt-1 text-sm">{state.rejectionReason}</p>
                  </div>
                )}
                {state.methodDisabled && (
                  <div className="mb-6 rounded-md bg-tape-soft p-4">
                    <p className="font-semibold">Выбранный способ сейчас отключён</p>
                    <p className="mt-1 text-sm">Не переводите деньги по старым реквизитам. Выберите другой способ.</p>
                  </div>
                )}
                <h2 className="text-2xl">Как вам удобнее оплатить?</h2>
                {state.availableMethods.length > 0 ? (
                  <div className="mt-6 space-y-3">
                    {state.availableMethods.map((method) => (
                      <button
                        key={method.id}
                        type="button"
                        disabled={busy !== null}
                        onClick={() => act(method.id, "", { methodId: method.id })}
                        className="w-full text-left rounded-lg border-2 border-brand-beige hover:border-brand-rose p-5 transition-colors disabled:opacity-60"
                      >
                        <span className="block text-lg font-semibold text-brand-chocolate">
                          {busy === method.id ? "Открываем реквизиты…" : method.name}
                        </span>
                        <span className="block mt-1 text-sm text-brand-500">{method.limitations[0]}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 rounded-md bg-tape-soft p-4">
                    Оплата временно недоступна. Заказ сохранён: реквизиты появятся на этой странице.
                  </p>
                )}
                {choosing && (
                  <button type="button" onClick={() => setChoosing(false)} className="mt-5 font-semibold underline underline-offset-4">
                    Вернуться к реквизитам
                  </button>
                )}
              </>
            )}

            {!showChoice && state.status === "PENDING_PAYMENT" && state.method && state.payable && (
              <>
                <h2 className="text-2xl">{state.customerNotifiedAt ? "Проверяем ваш перевод" : state.method.name}</h2>
                {state.customerNotifiedAt && (
                  <p className="mt-3 rounded-md bg-mat-soft p-4">
                    Вы сообщили о переводе{" "}
                    {new Date(state.customerNotifiedAt).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
                    . Сумма: {money(state.payable.amount, state.payable.currency)}. Второй раз переводить не нужно. Как только увидим зачисление в банке, откроем файлы и пришлём письмо. Часы работы: {LEGAL_CONFIG.support.hours}.
                  </p>
                )}
                {!state.customerNotifiedAt && (
                  <>
                {state.method.qrImageUrl && (
                  <img
                    src={state.method.qrImageUrl}
                    alt="QR-код для перевода"
                    className="mt-6 w-64 max-w-full rounded-md border border-brand-beige bg-white"
                  />
                )}
                <div className="mt-4 divide-y divide-brand-beige">
                  <CopyRow title="Сумма перевода" value={money(state.payable.amount, state.payable.currency)} />
                  {state.method.bankName && <CopyRow title="Банк" value={state.method.bankName} />}
                  {state.method.publicDetails.recipientName && (
                    <CopyRow title="Получатель" value={state.method.publicDetails.recipientName} />
                  )}
                  {state.method.publicDetails.accountNumber && (
                    <CopyRow title="Счёт или номер телефона" value={state.method.publicDetails.accountNumber} />
                  )}
                  {state.method.publicDetails.details && (
                    <CopyRow title="Реквизиты" value={state.method.publicDetails.details} />
                  )}
                  <CopyRow title="Назначение платежа" value={state.paymentPurpose} />
                </div>
                {state.payable.kgsPerUnit && (
                  <p className="mt-3 text-sm text-brand-taupe">
                    Сумма заказа {money(state.totalAmount, state.currency)}, курс магазина: 1 {state.payable.currency} ={" "}
                    {state.payable.kgsPerUnit} сом.
                  </p>
                )}
                <ul className="mt-6 space-y-2 list-disc pl-5 text-brand-500">
                  {[...state.method.instructions, ...state.method.limitations].map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
                  </>
                )}

                {!state.customerNotifiedAt && (
                  <form
                    className="mt-8 pt-7 border-t-2 border-brand-chocolate"
                    onSubmit={(e) => {
                      e.preventDefault();
                      act("notify", "/notify", { senderName, receiptImageData });
                    }}
                  >
                    <h3>Уже перевели?</h3>
                    <label htmlFor="sender-name" className="block mt-3 text-sm font-semibold">
                      Имя отправителя, как в банке
                    </label>
                    <input
                      id="sender-name"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      maxLength={120}
                      autoComplete="name"
                      className="lz-input mt-1.5 min-h-[50px]"
                    />
                    <p className="mt-1.5 text-sm text-brand-taupe">Так мы быстрее найдём ваш перевод.</p>

                    <label htmlFor="receipt-file" className="block mt-5 text-sm font-semibold">
                      Чек или скриншот перевода, необязательно
                    </label>
                    {receiptImageData && (
                      <div className="mt-2 flex items-end gap-4">
                        <img src={receiptImageData} alt="Чек перевода" className="w-32 rounded-md border border-brand-beige" />
                        <button
                          type="button"
                          onClick={() => {
                            setReceiptImageData("");
                            setReceiptFileName("");
                          }}
                          className="text-sm font-semibold underline underline-offset-4"
                        >
                          Убрать
                        </button>
                      </div>
                    )}
                    <input
                      id="receipt-file"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => pickReceipt(e.target.files?.[0])}
                      className="mt-2 block w-full text-sm"
                    />
                    {receiptFileName && !receiptError && (
                      <p className="mt-1 text-sm text-brand-taupe">Прикреплён файл: {receiptFileName}</p>
                    )}
                    {receiptError && <p className="mt-1 text-sm text-red-700">{receiptError}</p>}
                    <p className="mt-1 text-sm text-brand-taupe">
                      PNG, JPG или WebP до 5 МБ. Чек ускоряет проверку, но не заменяет зачисление в банке.
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-4">
                      <Button type="submit" size="lg" isLoading={busy === "notify"}>
                        Сообщить о переводе
                      </Button>
                      <button type="button" onClick={() => setChoosing(true)} className="font-semibold underline underline-offset-4">
                        Сменить способ оплаты
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </section>

          <aside className="lg:col-span-5 bg-white rounded-xl p-6 sm:p-8">
            <h2 className="text-xl">В заказе</h2>
            <ul className="mt-3 divide-y divide-brand-beige">
              {(order.items || []).map((item: any) => {
                const snap = item.productSnapshot || {};
                const specs = snap.isFullBundle
                  ? "Все размеры и ростовки"
                  : [label(snap.size), label(snap.height), label(snap.format)].filter(Boolean).join(", ");
                return (
                  <li key={item.id} className="py-4 flex justify-between gap-4">
                    <div>
                      <p className="font-semibold text-brand-chocolate">{snap.title || "Выкройка"}</p>
                      <p className="text-sm text-brand-taupe">{specs}</p>
                    </div>
                    <p className="font-semibold whitespace-nowrap">{money(item.priceAtPurchase, "KGS")}</p>
                  </li>
                );
              })}
            </ul>
            <div className="pt-4 border-t-2 border-brand-chocolate flex justify-between items-baseline">
              <span className="font-semibold">Итого</span>
              <span className="text-2xl font-bold">{money(state.totalAmount, state.currency)}</span>
            </div>
            <p className="mt-6 text-sm text-brand-taupe">
              Вопрос по оплате? Напишите нам{" "}
              <a className="underline" href={LEGAL_CONFIG.social.telegram} target="_blank" rel="noopener noreferrer">
                в Telegram
              </a>{" "}
              и укажите номер заказа {state.orderNumber}. Мы никогда не просим CVV, PIN и коды из SMS.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
