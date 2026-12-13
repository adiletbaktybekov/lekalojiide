"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useCart } from "../../lib/cart-context";
import { useAuth } from "../../lib/auth-context";
import { Button } from "../../components/ui/Button";
import {
  Trash2,
  ShoppingBag,
  ArrowRight,
  Scissors,
  ShieldCheck,
  Layers,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  Info,
} from "lucide-react";

export default function CartPage() {
  const { user } = useAuth();
  const {
    cart,
    itemsCount,
    totalAmountKgs,
    removeItem,
    clearCart,
    refreshCart,
    isLoading,
    cartError,
    clearCartError,
  } = useCart();
  const [actionError, setActionError] = useState<string | null>(null);

  const handleRemove = async (itemId: string) => {
    setActionError(null);
    try {
      await removeItem(itemId);
    } catch (err: any) {
      setActionError(err?.message || "Не удалось удалить позицию из корзины. Попробуйте ещё раз.");
    }
  };

  const handleClear = async () => {
    setActionError(null);
    try {
      await clearCart();
    } catch (err: any) {
      setActionError(err?.message || "Не удалось очистить корзину. Попробуйте ещё раз.");
    }
  };

  if (isLoading && !cart) {
    return (
      <div className="bg-[#FAF8F5] min-h-[75vh] py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="h-8 w-48 bg-[#EAE4DC] animate-pulse rounded-md mb-8" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="h-28 bg-white border border-[#EAE4DC] animate-pulse rounded-xl" />
              ))}
            </div>
            <div className="lg:col-span-4 h-64 bg-white border border-[#EAE4DC] animate-pulse rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  const items = cart?.items || [];
  const hasUnavailableItems = items.some((it) => it.isAvailable === false);
  const displayedError = actionError || cartError;

  if (items.length === 0) {
    return (
      <div className="bg-[#FAF8F5] min-h-[75vh] flex items-center justify-center py-16 px-4 sm:px-6">
        <div className="max-w-md w-full mx-auto text-center bg-white p-8 sm:p-10 border border-[#EAE4DC] rounded-xl shadow-xs space-y-4">
          {displayedError && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-lg text-left flex items-start gap-2 text-xs text-red-800"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p>{displayedError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setActionError(null);
                    clearCartError();
                    refreshCart();
                  }}
                  className="mt-1.5 inline-flex items-center gap-1 font-semibold underline"
                >
                  <RefreshCw className="w-3 h-3" />
                  Повторить загрузку
                </button>
              </div>
            </div>
          )}
          <div className="w-12 h-12 rounded-full bg-[#FAF8F5] border border-[#EAE4DC] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-5 h-5 text-brand-rose stroke-[1.6]" />
          </div>
          <h1
            className="font-serif text-2xl font-normal text-brand-chocolate"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Ваша корзина пуста
          </h1>
          <p className="text-xs sm:text-sm text-[#8C7E75] leading-relaxed">
            Вы пока не выбрали ни одной выкройки. В нашем каталоге представлены современные модели
            с точной посадкой и готовыми PDF-файлами.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
            <Link href="/catalog">
              <Button size="lg" className="w-full sm:w-auto">
                Перейти в каталог
              </Button>
            </Link>
            <Link href="/favorites">
              <Button variant="outline" size="lg" className="w-full sm:w-auto">
                Избранное
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF8F5] min-h-screen py-10 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-[#EAE4DC] pb-4 mb-6 gap-4">
          <div>
            <div className="flex items-center space-x-2 text-[11px] uppercase tracking-wider text-[#8C7E75] mb-1">
              <span className="text-brand-rose font-semibold">1. Корзина</span>
              <span>→</span>
              <span>2. Оформление и оплата</span>
            </div>
            <h1
              className="font-serif text-2xl sm:text-3xl font-normal text-brand-chocolate"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              Корзина ({itemsCount})
            </h1>
          </div>
          <button
            type="button"
            onClick={handleClear}
            className="text-xs text-[#8C7E75] hover:text-red-600 transition-colors self-start sm:self-auto"
          >
            Очистить корзину
          </button>
        </div>

        {/* API Error Banner */}
        {displayedError && (
          <div
            role="alert"
            className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start justify-between gap-3 text-xs text-red-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{displayedError}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                clearCartError();
                refreshCart();
              }}
              className="inline-flex items-center gap-1 font-semibold underline shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Повторить
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Cart items list - 8 cols */}
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => {
              const title = item.title || item.variant?.product?.title || "Выкройка";
              const slug = item.slug || item.variant?.product?.slug || "";
              const coverImage = item.coverImage || item.variant?.product?.coverImage;
              const sizeStr = typeof item.size === "object" ? item.size?.label : item.size || item.variant?.size;
              const heightStr = typeof item.height === "object" ? item.height?.label : item.height || item.variant?.height;
              const formatStr = typeof item.format === "object" ? item.format?.label : item.format || item.variant?.format;
              const price = item.price ?? item.variant?.priceKgs ?? item.variant?.price ?? 0;
              const isBundle = Boolean(
                item.isBundle ||
                  sizeStr === "ALL" ||
                  (typeof sizeStr === "string" && sizeStr.toLowerCase().includes("все размеры"))
              );

              return (
                <div
                  key={item.id}
                  data-testid="cart-item-row"
                  className={`bg-white p-4 sm:p-6 border rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xs ${
                    item.isAvailable === false
                      ? "border-amber-300 bg-amber-50/15"
                      : "border-[#EAE4DC]"
                  }`}
                >
                  <div className="flex items-start sm:items-center space-x-4 w-full sm:w-auto">
                    {/* Thumbnail */}
                    <div className="w-16 h-20 bg-[#F6F2EC] border border-[#EAE4DC] rounded-lg overflow-hidden flex items-center justify-center shrink-0">
                      {coverImage ? (
                        <img
                          src={coverImage}
                          alt={title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Scissors className="w-6 h-6 text-[#A58E80]" />
                      )}
                    </div>

                    {/* Info */}
                    <div className="min-w-0 flex-1">
                      <Link
                        href={slug ? `/catalog/${slug}` : "/catalog"}
                        className="font-medium text-sm sm:text-base text-brand-chocolate hover:text-brand-rose line-clamp-1 transition-colors"
                      >
                        {title}
                      </Link>

                      {/* Variant Specs */}
                      <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-[#6E5F57]">
                        {isBundle ? (
                          <span className="bg-amber-100/80 text-amber-900 border border-amber-200/80 font-semibold px-2 py-0.5 rounded-md inline-flex items-center space-x-1">
                            <Layers className="w-3 h-3 text-amber-700" />
                            <span>
                              {item.bundleLabel || "Комплект ALL — все размеры и ростовки"}
                            </span>
                          </span>
                        ) : (
                          sizeStr && (
                            <span className="bg-[#FAF8F5] border border-[#EAE4DC] px-2 py-0.5 rounded-md">
                              Размер: {sizeStr} RU
                            </span>
                          )
                        )}
                        {heightStr && (
                          <span className="bg-[#FAF8F5] border border-[#EAE4DC] px-2 py-0.5 rounded-md">
                            Рост: {heightStr}
                          </span>
                        )}
                        {formatStr && (
                          <span className="bg-[#FAF8F5] border border-[#EAE4DC] px-2 py-0.5 rounded-md">
                            Формат: {formatStr}
                          </span>
                        )}
                        <span
                          data-testid="digital-license-badge"
                          className="bg-[#FAF8F5] border border-[#EAE4DC] px-2 py-0.5 rounded-md text-[#8C7E75]"
                        >
                          1 шт. • Цифровая PDF-лицензия
                        </span>
                      </div>

                      {slug && (
                        <div className="mt-2">
                          <Link
                            href={`/catalog/${slug}`}
                            className="text-[11px] text-brand-rose hover:text-brand-chocolate underline"
                          >
                            Выбрать другой размер или формат
                          </Link>
                        </div>
                      )}

                      {/* Unavailable Pattern Warning */}
                      {item.isAvailable === false && (
                        <div className="mt-2.5 p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-start space-x-2 text-amber-900 text-xs">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-semibold text-amber-950">
                              Выкройка пока готовится:{" "}
                            </span>
                            <span className="text-amber-800 text-[11px]">
                              {(item as any).unavailableMessage ||
                                "Файл лекала в данном размере и формате проходит оцифровку конструктором. Удалите эту позицию для продолжения оформления заказа."}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Price & Remove */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto pt-3 sm:pt-0 border-t sm:border-0 border-[#EAE4DC]">
                    <span className="font-serif text-lg font-semibold text-brand-chocolate">
                      {price.toLocaleString("ru-RU")} KGS
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemove(item.id)}
                      className="p-1.5 -mr-1.5 text-xs text-[#8C7E75] hover:text-red-600 flex items-center space-x-1 sm:mt-2 transition-colors rounded-md hover:bg-red-50"
                      aria-label="Удалить из корзины"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span className="text-[11px]">Удалить</span>
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Digital license quantity explanation */}
            <div className="p-4 bg-white border border-[#EAE4DC] rounded-xl flex items-start gap-2.5 text-xs text-[#6E5F57] leading-relaxed">
              <Info className="w-4 h-4 text-brand-rose shrink-0 mt-0.5" />
              <p>
                <strong>Почему количество — 1 шт.:</strong> электронная выкройка в выбранном
                размере и формате приобретается один раз и сохраняется в вашей библиотеке с
                неограниченным количеством скачиваний (защита от двойной оплаты одного файла).
                Если нужен дополнительный размер — выберите его на странице модели.
              </p>
            </div>
          </div>

          {/* Summary Box - 4 cols */}
          <div className="lg:col-span-4">
            <div className="bg-white p-6 border border-[#EAE4DC] rounded-xl shadow-xs sticky top-28 space-y-6">
              <h2
                className="font-serif text-xl font-normal text-brand-chocolate border-b border-[#EAE4DC] pb-3"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                Итого к оплате
              </h2>

              <div className="space-y-3 text-xs">
                <div className="flex justify-between text-[#5C4F47]">
                  <span>Количество позиций:</span>
                  <span className="font-medium text-brand-chocolate">{itemsCount} шт.</span>
                </div>
                <div className="flex justify-between text-[#5C4F47]">
                  <span>Цифровая доставка:</span>
                  <span className="font-medium text-emerald-700">0 KGS (PDF в ЛК)</span>
                </div>
                <div className="flex justify-between text-[#5C4F47]">
                  <span>Валюта расчётов:</span>
                  <span className="font-medium text-brand-chocolate">KGS (сом)</span>
                </div>

                <div className="pt-3 border-t border-[#EAE4DC] flex justify-between items-baseline">
                  <span className="text-sm font-semibold text-brand-chocolate">
                    Сумма заказа:
                  </span>
                  <span
                    data-testid="cart-total-amount"
                    className="font-serif text-2xl font-semibold text-brand-chocolate"
                  >
                    {totalAmountKgs.toLocaleString("ru-RU")} KGS
                  </span>
                </div>
              </div>

              {/* Unavailable Items Warning */}
              {hasUnavailableItems && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start space-x-2 text-amber-900 text-xs">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-amber-950">
                      Оформление временно заблокировано
                    </p>
                    <p className="text-amber-800 text-[11px] mt-0.5 leading-relaxed">
                      В корзине есть выкройки, которые пока готовятся конструктором. Пожалуйста,
                      удалите неготовые позиции, чтобы продолжить заказ.
                    </p>
                  </div>
                </div>
              )}

              {/* Action Buttons: Logged In vs Guest */}
              {user ? (
                hasUnavailableItems ? (
                  <Button
                    size="lg"
                    disabled
                    className="w-full text-base opacity-60 cursor-not-allowed"
                  >
                    <span>Выкройка пока готовится</span>
                  </Button>
                ) : (
                  <Link href="/checkout" className="block">
                    <Button size="lg" className="w-full text-base">
                      <span>Оформить заказ</span>
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                )
              ) : (
                <div className="space-y-3 pt-1">
                  {hasUnavailableItems ? (
                    <Button
                      size="lg"
                      disabled
                      className="w-full text-base opacity-60 cursor-not-allowed"
                    >
                      <span>Выкройка пока готовится</span>
                    </Button>
                  ) : (
                    <Link href="/login?redirect=/checkout" className="block">
                      <Button size="lg" className="w-full text-base">
                        <span>Войти и оформить заказ</span>
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </Link>
                  )}
                  <Link href="/register?redirect=/checkout" className="block">
                    <Button variant="outline" size="sm" className="w-full text-xs">
                      Зарегистрироваться
                    </Button>
                  </Link>
                  <p className="text-[11px] text-[#8C7E75] text-center leading-relaxed">
                    Для оформления заказа и сохранения PDF-выкроек в личном кабинете требуется
                    авторизация.
                  </p>
                </div>
              )}

              <div className="p-3.5 bg-[#FAF8F5] rounded-xl border border-[#EAE4DC] flex items-start space-x-2 text-[11px] text-[#5C4F47]">
                <ShieldCheck className="w-4 h-4 text-brand-rose shrink-0 mt-0.5" />
                <span>
                  Электронные выкройки станут доступны для скачивания в личном кабинете сразу
                  после подтверждения оплаты.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
