"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "../../../lib/api";
import { Button } from "../../../components/ui/Button";
import {
  Sparkles,
  Save,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Eye,
  ExternalLink,
} from "lucide-react";

interface HomepageConfigData {
  heroFeatured: {
    isEnabled: boolean;
    isVisible: boolean;
    products: Array<{ id: string; title: string; badge: string | null }>;
  };
}

/**
 * Блок «Витрина хитов» на главной странице полностью автоматический —
 * карусель собирается из реальных товаров (сначала хиты, потом новинки,
 * потом последние опубликованные). Раньше здесь можно было вручную
 * закрепить один товар и отдельно прописать для него текст — это ломалось,
 * если закреплённый товар удаляли или переименовывали (текст оставался
 * старым, а фото подставлялось от случайного другого товара). Теперь
 * владелец может только включить или выключить блок целиком.
 */
export default function AdminHomepageManagementPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [heroEnabled, setHeroEnabled] = useState(true);
  const [preview, setPreview] = useState<HomepageConfigData["heroFeatured"] | null>(null);

  const fetchData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.get<{
        success: boolean;
        data: { config: HomepageConfigData };
      }>("/api/v1/admin/homepage");

      if (res?.success && res.data?.config?.heroFeatured) {
        const h = res.data.config.heroFeatured;
        setHeroEnabled(h.isEnabled !== false);
        setPreview(h);
      }
    } catch (err: any) {
      console.error("Error loading homepage config:", err);
      setError(err?.message || "Не удалось загрузить настройки главной страницы");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    setSuccessMessage(null);
    try {
      await api.put("/api/v1/admin/homepage/hero_featured", { isEnabled: heroEnabled });
      setSuccessMessage("Настройки сохранены и опубликованы!");
      setTimeout(() => setSuccessMessage(null), 4000);
      await fetchData();
    } catch (err: any) {
      setError(err?.message || "Ошибка при сохранении настроек");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center space-y-3">
        <RefreshCw className="w-8 h-8 text-brand-900 animate-spin" />
        <p className="text-xs uppercase tracking-widest text-atelier-muted">
          Загрузка настроек главной страницы...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-16">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-atelier-border">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-brand-800 mb-1">
            <Sparkles className="w-3.5 h-3.5 text-brand-700" />
            <span>Конструктор главной витрины</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-brand-950">
            Витрина хитов
          </h1>
          <p className="text-xs text-atelier-muted mt-1 max-w-md">
            Карусель на главной странице собирается автоматически из реальных товаров
            (сначала хиты продаж, затем новинки) — ничего выбирать не нужно.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/" target="_blank" rel="noopener noreferrer">
            <Button variant="outline" size="sm" className="text-xs">
              <Eye className="w-4 h-4 mr-1.5" />
              <span>Посмотреть витрину</span>
              <ExternalLink className="w-3.5 h-3.5 ml-1 text-atelier-muted" />
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={fetchData} disabled={isLoading} className="text-xs">
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${isLoading ? "animate-spin" : ""}`} />
            <span>Обновить</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-sm flex items-start space-x-3 text-red-800 text-xs">
          <AlertCircle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
          <div className="flex-1 font-medium">{error}</div>
        </div>
      )}

      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-sm flex items-start space-x-3 text-emerald-900 text-xs animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
          <div className="flex-1 font-medium">{successMessage}</div>
        </div>
      )}

      <div className="bg-white border border-atelier-border rounded-sm p-6 space-y-5 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-atelier-border">
          <div>
            <h2 className="font-serif text-lg font-bold text-brand-950">Показ на сайте</h2>
            <p className="text-xs text-atelier-muted">
              Если выключить — блок просто не отображается, карточки каталога ниже остаются как есть.
            </p>
          </div>
          <label className="flex items-center space-x-2 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={heroEnabled}
              onChange={(e) => setHeroEnabled(e.target.checked)}
              className="w-4 h-4 text-brand-900 border-gray-300 rounded focus:ring-brand-800"
            />
            <span className="text-xs font-semibold text-brand-950">
              {heroEnabled ? "Включена на сайте" : "Отключена"}
            </span>
          </label>
        </div>

        {preview && preview.products.length > 0 ? (
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-950 block mb-2">
              Сейчас в карусели ({preview.products.length})
            </span>
            <ul className="space-y-1.5">
              {preview.products.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between text-xs bg-atelier-surface/60 border border-atelier-border rounded-sm px-3 py-2"
                >
                  <span className="text-atelier-charcoal font-medium">{p.title}</span>
                  {p.badge && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-brand-50 text-brand-800 border border-brand-200 font-semibold">
                      {p.badge}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-xs text-atelier-muted">
            Пока нет опубликованных товаров с фото — карусель появится автоматически, как только они будут в каталоге.
            Чтобы товар показывался выше остальных, отметьте «Хит продаж» или «Новинка» при редактировании товара.
          </p>
        )}

        <div className="pt-4 border-t border-atelier-border flex items-center justify-end">
          <Button onClick={handleSave} disabled={isSaving} className="px-6 text-xs font-semibold">
            <Save className="w-4 h-4 mr-2" />
            <span>{isSaving ? "Сохранение..." : "Сохранить"}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
