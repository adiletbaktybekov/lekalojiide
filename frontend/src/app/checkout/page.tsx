"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCart } from "../../lib/cart-context";
import { useAuth } from "../../lib/auth-context";
import { api } from "../../lib/api";
import { ManualMethodListItem, money } from "../../lib/manual-payment";
import { LEGAL_CONFIG } from "../../config/legal";
import { Button } from "../../components/ui/Button";

const label = (v: any) => (v && typeof v === "object" ? v.label || v.code : v) || "";

function Notice({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20 sm:py-28">
      <h1>{title}</h1>
      <p className="mt-4 text-lg text-brand-500">{text}</p>
      <div className="mt-8 flex flex-wrap gap-3">{children}</div>
    </div>
  );
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { cart, totalAmountKgs, refreshCart } = useCart();

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [acceptedLegalTerms, setAcceptedLegalTerms] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [methods, setMethods] = useState<ManualMethodListItem[] | null>(null);

  useEffect(() => {
    if (!user) return;
    setCustomerName((prev) => prev || [user.firstName, user.lastName].filter(Boolean).join(" "));
    setCustomerEmail((prev) => prev || user.email || "");
    setCustomerPhone((prev) => prev || user.phone || "");
  }, [user]);

  useEffect(() => {
    api
      .get<{ data: ManualMethodListItem[] }>("/api/v1/manual-payments/methods")
      .then((res) => setMethods(res.data || []))
      .catch(() => setMethods(null));
  }, []);

  if (authLoading || isLeaving) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-20" aria-busy="true">
        <p className="text-lg text-brand-500">{isLeaving ? "Заказ создан. Открываем страницу оплаты…" : "Загружаем заказ…"}</p>
      </div>
    );
  }

  if (!user) {
    return (
      <Notice title="Войдите, чтобы оформить заказ" text="Купленные файлы сохранятся в вашем кабинете, и вы сможете скачать их повторно.">
        <Link href="/login?redirect=/checkout">
          <Button size="lg">Войти</Button>
        </Link>
        <Link href="/register?redirect=/checkout">
          <Button size="lg" variant="outline">
            Создать аккаунт
          </Button>
        </Link>
      </Notice>
    );
  }

  const items = cart?.items || [];
  if (items.length === 0) {
    return (
      <Notice title="В корзине пока пусто" text="Добавьте выкройку из каталога, и здесь появится оформление.">
        <Link href="/catalog">
          <Button size="lg">Открыть каталог</Button>
        </Link>
        <Link href="/cabinet">
          <Button size="lg" variant="outline">
            Мои заказы
          </Button>
        </Link>
      </Notice>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setConsentError(null);

    if (!acceptedLegalTerms) {
      setConsentError("Отметьте согласие с условиями, чтобы оформить заказ.");
      return;
    }
    const name = customerName.trim();
    if (name.length < 2) {
      setError("Укажите имя: минимум 2 символа.");
      return;
    }
    const email = customerEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Проверьте адрес почты: он должен выглядеть как name@mail.kg.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.post<{ data: any }>("/api/v1/orders/checkout", {
        customerName: name,
        customerEmail: email,
        customerPhone: customerPhone.trim() || null,
        acceptedLegalTerms: true,
      });
      setIsLeaving(true);
      router.push(`/cabinet/orders/${res.data.orderId}`);
      refreshCart();
    } catch (err: any) {
      setError(err?.message || "Заказ не оформился. Попробуйте ещё раз.");
      setIsSubmitting(false);
    }
  };

  const field = "lz-input mt-1.5 min-h-[50px]";

  return (
    <div className="bg-brand-ivory">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <Link href="/cart" className="text-sm font-semibold underline underline-offset-4">
          Вернуться в корзину
        </Link>
        <h1 className="mt-4">Оформление заказа</h1>

        <form onSubmit={handleSubmit} noValidate className="mt-8 grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white rounded-xl p-6 sm:p-9 space-y-6">
            {error && (
              <p role="alert" className="rounded-md bg-red-50 text-red-900 p-4 text-sm">
                {error}
              </p>
            )}
            <h2 className="text-2xl">Ваши контакты</h2>
            <div>
              <label htmlFor="customerName" className="text-sm font-semibold">
                Имя и фамилия
              </label>
              <input
                id="customerName"
                name="customerName"
                autoComplete="name"
                required
                minLength={2}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className={field}
              />
            </div>
            <div>
              <label htmlFor="customerEmail" className="text-sm font-semibold">
                Почта
              </label>
              <input
                id="customerEmail"
                name="customerEmail"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className={field}
              />
              <p className="mt-1.5 text-sm text-brand-taupe">Используется для связи по заказу, если потребуется.</p>
            </div>
            <div>
              <label htmlFor="customerPhone" className="text-sm font-semibold">
                Телефон, необязательно
              </label>
              <input
                id="customerPhone"
                name="customerPhone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className={field}
              />
            </div>

            <div className="pt-6 border-t border-brand-beige">
              <h2 className="text-2xl">Оплата</h2>
              {methods && methods.length > 0 ? (
                <>
                  <p className="mt-2 text-brand-500">Способ выберете на следующем шаге. Сейчас доступны:</p>
                  <ul className="mt-2 list-disc pl-5 font-semibold">
                    {methods.map((m) => (
                      <li key={m.id}>{m.name}</li>
                    ))}
                  </ul>
                </>
              ) : methods ? (
                <p className="mt-3 rounded-md bg-tape-soft p-4">
                  Сейчас оплата временно недоступна. Заказ можно оформить: реквизиты появятся на его странице.
                </p>
              ) : (
                <p className="mt-2 text-brand-500">Способ выберете на следующем шаге.</p>
              )}
            </div>
          </div>

          <aside className="lg:col-span-5 lg:sticky lg:top-28 bg-white rounded-xl p-6 sm:p-8">
            <h2 className="text-xl">В заказе</h2>
            <ul className="mt-3 divide-y divide-brand-beige">
              {items.map((item: any) => {
                const specs = item.isBundle
                  ? "Все размеры и ростовки"
                  : [label(item.size || item.variant?.size), label(item.height || item.variant?.height), label(item.format || item.variant?.format)]
                      .filter(Boolean)
                      .join(", ");
                return (
                  <li key={item.id} className="py-4 flex justify-between gap-4">
                    <div>
                      <p className="font-semibold text-brand-chocolate">
                        {item.title || item.variant?.product?.title || "Выкройка"}
                      </p>
                      <p className="text-sm text-brand-taupe">{specs}</p>
                    </div>
                    <p className="font-semibold whitespace-nowrap">
                      {money(item.price ?? item.variant?.priceKgs ?? item.variant?.price ?? 0, "KGS")}
                    </p>
                  </li>
                );
              })}
            </ul>
            <div className="pt-4 border-t-2 border-brand-chocolate flex justify-between items-baseline">
              <span className="font-semibold">Итого</span>
              <span className="text-2xl font-bold">{money(totalAmountKgs, "KGS")}</span>
            </div>

            <div className="mt-6">
              <label htmlFor="checkout-legal-consent" className="flex items-start gap-3 text-sm cursor-pointer">
                <input
                  id="checkout-legal-consent"
                  type="checkbox"
                  required
                  aria-required="true"
                  aria-invalid={Boolean(consentError)}
                  aria-describedby="checkout-legal-consent-hint"
                  checked={acceptedLegalTerms}
                  onChange={(e) => {
                    setAcceptedLegalTerms(e.target.checked);
                    if (e.target.checked) setConsentError(null);
                  }}
                  className="mt-0.5 w-6 h-6 shrink-0 accent-brand-rose"
                />
                <span>
                  Согласен с{" "}
                  <Link href={LEGAL_CONFIG.routes.terms} target="_blank" className="underline">
                    офертой
                  </Link>
                  ,{" "}
                  <Link href={LEGAL_CONFIG.routes.privacy} target="_blank" className="underline">
                    политикой конфиденциальности
                  </Link>{" "}
                  и{" "}
                  <Link href={LEGAL_CONFIG.routes.returns} target="_blank" className="underline">
                    правилами возврата
                  </Link>
                </span>
              </label>
              <p
                id="checkout-legal-consent-hint"
                role={consentError ? "alert" : undefined}
                className={`mt-2 text-sm ${consentError ? "text-red-800 font-semibold" : "text-brand-taupe"}`}
              >
                {consentError || "Без согласия оформить заказ нельзя."}
              </p>
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full mt-6"
              isLoading={isSubmitting}
              disabled={isSubmitting || !acceptedLegalTerms}
            >
              Оформить заказ
            </Button>
          </aside>
        </form>
      </div>
    </div>
  );
}
