"use client";

import React from "react";
import Link from "next/link";
import { Heart, Trash2, ArrowRight, Sparkles } from "lucide-react";
import { useFavorites } from "../../lib/favorites-context";
import { useAuth } from "../../lib/auth-context";
import { ProductCard } from "../../components/catalog/ProductCard";
import { Button } from "../../components/ui/Button";
import { Product } from "../../types";

export default function FavoritesPage() {
  const { favorites, favoritesCount, isHydrated, clearFavorites } = useFavorites();
  const { user } = useAuth();

  if (!isHydrated) {
    return (
      <div className="bg-[#FAF8F5] min-h-[75vh] py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="h-9 w-56 bg-[#EAE4DC] animate-pulse rounded-md" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="aspect-[3/4] bg-[#EFEAE3] animate-pulse rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (favoritesCount === 0) {
    return (
      <div className="bg-[#FAF8F5] min-h-[75vh] flex items-center justify-center py-16 px-4 sm:px-6">
        <div className="max-w-md w-full mx-auto text-center bg-white p-8 sm:p-10 border border-[#EAE4DC] rounded-xl shadow-xs">
          <div className="w-12 h-12 rounded-full bg-[#FAF8F5] border border-[#EAE4DC] flex items-center justify-center mx-auto mb-4">
            <Heart className="w-5 h-5 text-brand-rose stroke-[1.6]" />
          </div>
          <h1
            className="font-serif text-2xl font-normal text-brand-chocolate"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            В избранном пока пусто
          </h1>
          <p className="text-xs sm:text-sm text-[#8C7E75] mt-2 leading-relaxed">
            Нажимайте на сердечко на карточках понравившихся выкроек, чтобы сохранить модели и
            вернуться к ним в любое время.
          </p>
          <Link href="/catalog" className="inline-block mt-6">
            <Button size="lg">
              <span>Перейти в каталог</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF8F5] min-h-screen py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-[#EAE4DC] pb-5 gap-4">
          <div>
            <span className="text-[11px] uppercase tracking-widest text-brand-rose font-semibold">
              Персональная подборка
            </span>
            <h1
              className="font-serif text-2xl sm:text-3xl font-normal text-brand-chocolate mt-1"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              Избранные выкройки ({favoritesCount})
            </h1>
          </div>
          <button
            type="button"
            onClick={() => clearFavorites()}
            className="inline-flex items-center gap-1.5 text-xs text-[#8C7E75] hover:text-red-600 transition-colors self-start sm:self-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Очистить избранное</span>
          </button>
        </div>

        {/* Sync hint for guests */}
        {!user && (
          <div className="p-4 bg-white border border-[#EAE4DC] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#6E5F57]">
            <div className="flex items-start sm:items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-brand-rose shrink-0 mt-0.5 sm:mt-0" />
              <span>
                Ваш список сохранён в этом браузере. При входе в аккаунт избранные выкройки
                автоматически синхронизируются с вашим профилем.
              </span>
            </div>
            <Link
              href="/login?redirect=/favorites"
              className="text-brand-chocolate hover:text-brand-rose font-medium underline shrink-0"
            >
              Войти в аккаунт →
            </Link>
          </div>
        )}

        {/* Product Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {favorites.map((item) => (
            <ProductCard key={item.id} product={item as unknown as Product} />
          ))}
        </div>

        {/* Bottom CTA */}
        <div className="pt-6 border-t border-[#EAE4DC] flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/catalog"
            className="text-xs sm:text-sm text-brand-chocolate hover:text-brand-rose font-medium underline underline-offset-4"
          >
            ← Продолжить выбор выкроек в каталоге
          </Link>
          <Link href="/cart">
            <Button variant="outline" size="md" className="bg-white">
              Перейти в корзину
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
