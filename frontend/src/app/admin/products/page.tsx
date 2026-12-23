"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { api } from "../../../lib/api";
import { Category } from "../../../types";
import { Button } from "../../../components/ui/Button";
import { Badge } from "../../../components/ui/Badge";
import { isDeprecatedStorageUrl } from "../../../lib/image-url";
import {
  Package,
  PlusCircle,
  Search,
  Filter,
  RefreshCw,
  AlertCircle,
  Eye,
  CheckCircle,
  XCircle,
  Edit2,
  Sparkles,
  Flame,
  Tag,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface AdminProductItem {
  id: string;
  title: string;
  slug: string;
  isActive: boolean;
  basePrice: number;
  currentPrice: number;
  discountPrice: number | null;
  discountPercent: number | null;
  isDiscountActive: boolean;
  bundlePrice: number | null;
  isNew: boolean;
  isBestseller: boolean;
  category?: { id: string; title?: string; name?: string; slug: string; isActive?: boolean } | null;
  coverImage: string | null;
  assetsSummary: { imagesCount: number; digitalFilesCount: number };
}

interface AdminProductsSummary {
  totalAll: number;
  publishedCount: number;
  draftCount: number;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProductItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [summary, setSummary] = useState<AdminProductsSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Pagination
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      if (searchInput !== search) {
        setSearch(searchInput);
        setPage(1);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput, search]);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(limit));
      if (search.trim()) params.set("search", search.trim());
      if (selectedCategory !== "ALL") params.set("categorySlug", selectedCategory);
      if (selectedStatus !== "ALL") params.set("status", selectedStatus);

      const [prodRes, catRes] = await Promise.all([
        api.get<{
          success: boolean;
          data: AdminProductItem[];
          summary?: AdminProductsSummary;
          pagination?: { page: number; limit: number; totalItems: number; totalPages: number };
        }>(`/api/v1/admin/products?${params.toString()}`),
        api.get<{ success: boolean; data: Category[] }>("/api/v1/admin/categories"),
      ]);

      if (prodRes.success && Array.isArray(prodRes.data)) {
        setProducts(prodRes.data);
        if (prodRes.summary) setSummary(prodRes.summary);
        if (prodRes.pagination) {
          setTotalPages(prodRes.pagination.totalPages || 1);
          setTotalItems(prodRes.pagination.totalItems ?? prodRes.data.length);
        } else {
          setTotalPages(1);
          setTotalItems(prodRes.data.length);
        }
      }

      if (catRes.success && Array.isArray(catRes.data)) {
        setCategories(catRes.data);
      }
    } catch (err: any) {
      setError(err?.message || "Не удалось загрузить список выкроек");
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, search, selectedCategory, selectedStatus]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleToggleStatus = async (productId: string, currentActive: boolean) => {
    setActionLoadingId(productId);
    try {
      await api.patch(`/api/v1/admin/products/${productId}/status`, {
        isActive: !currentActive,
      });
      await fetchData();
    } catch (err: any) {
      alert(`Ошибка смены статуса: ${err?.message || "Действие отклонено"}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDelete = async (productId: string) => {
    setActionLoadingId(productId);
    try {
      await api.delete(`/api/v1/admin/products/${productId}`);
      await fetchData();
    } catch (err: any) {
      alert(err?.message || "Не удалось удалить товар");
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-atelier-border pb-6">
        <div>
          <span className="text-xs uppercase tracking-[0.25em] text-brand-700 font-semibold">
            Каталог ателье
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-brand-950 mt-1">
            Управление выкройками
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            disabled={isLoading}
            className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 sm:px-3 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
            Обновить
          </Button>

          <Link href="/admin/products/new">
            <Button
              size="sm"
              className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 sm:px-3 text-xs bg-brand-900 hover:bg-brand-950 text-white font-medium shadow-sm"
            >
              <PlusCircle className="w-3.5 h-3.5 mr-1.5" />
              Добавить выкройку
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary KPI Strip */}
      {summary && (
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white border border-atelier-border rounded-sm p-3.5">
            <div className="text-xs uppercase tracking-wider text-atelier-muted">Всего</div>
            <div className="text-xl font-bold text-brand-950 font-mono mt-0.5">{summary.totalAll}</div>
          </div>
          <div className="bg-white border border-atelier-border rounded-sm p-3.5">
            <div className="text-xs uppercase tracking-wider text-atelier-muted">Опубликовано</div>
            <div className="text-xl font-bold text-emerald-700 font-mono mt-0.5">{summary.publishedCount}</div>
          </div>
          <div className="bg-white border border-atelier-border rounded-sm p-3.5">
            <div className="text-xs uppercase tracking-wider text-atelier-muted">Черновики</div>
            <div className="text-xl font-bold text-amber-700 font-mono mt-0.5">{summary.draftCount}</div>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-sm text-xs text-red-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            className="min-h-[44px] sm:min-h-0 px-4 text-xs"
          >
            Повторить
          </Button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 border border-atelier-border rounded-sm shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 justify-between">
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-atelier-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Поиск по названию, slug или категории..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-9 pr-3 py-2 min-h-[44px] text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2.5">
            <div className="flex items-center space-x-1.5 text-xs">
              <Filter className="w-3.5 h-3.5 text-atelier-muted shrink-0 hidden sm:block" />
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setPage(1);
                }}
                className="w-full sm:w-auto px-3 py-2 min-h-[44px] sm:min-h-0 sm:py-2 text-xs border border-atelier-border rounded-sm bg-white focus:outline-none focus:border-brand-900"
              >
                <option value="ALL">Все категории</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.title || c.name || c.slug}
                    {c.isActive === false ? " (скрыта)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-auto px-3 py-2 min-h-[44px] sm:min-h-0 sm:py-2 text-xs border border-atelier-border rounded-sm bg-white focus:outline-none focus:border-brand-900"
            >
              <option value="ALL">Все статусы публикации</option>
              <option value="ACTIVE">Опубликованы</option>
              <option value="INACTIVE">Черновики / Сняты</option>
            </select>
          </div>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white border border-atelier-border rounded-sm shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="p-12 text-center text-xs text-atelier-muted">
              Загрузка списка выкроек...
            </div>
          ) : products.length === 0 ? (
            <div className="p-12 text-center text-xs text-atelier-muted space-y-3">
              <Package className="w-8 h-8 mx-auto text-atelier-muted stroke-1" />
              <p>По выбранным фильтрам выкройки не найдены</p>
              <Button
                size="sm"
                variant="outline"
                className="text-xs"
                onClick={() => {
                  setSearchInput("");
                  setSearch("");
                  setSelectedCategory("ALL");
                  setSelectedStatus("ALL");
                  setPage(1);
                }}
              >
                Сбросить фильтры
              </Button>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-atelier-surface text-atelier-muted uppercase tracking-wider text-xs border-b border-atelier-border">
                <tr>
                  <th className="py-3 px-4">Выкройка</th>
                  <th className="py-3 px-4">Категория</th>
                  <th className="py-3 px-4">Цена (KGS)</th>
                  <th className="py-3 px-4">Публикация</th>
                  <th className="py-3 px-4 text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-atelier-border">
                {products.map((p) => {
                  const isActive = p.isActive !== false;
                  const isActionLoading = actionLoadingId === p.id;
                  const hasDiscount = p.isDiscountActive && p.discountPrice && p.discountPrice < p.basePrice;

                  return (
                    <tr key={p.id} className="transition-colors hover:bg-atelier-subtle">
                      {/* Product info */}
                      <td className="py-3 px-4">
                        <div className="flex items-start space-x-3">
                          <div className="w-12 h-14 bg-atelier-surface border border-atelier-border rounded-sm overflow-hidden shrink-0 flex items-center justify-center">
                            {p.coverImage && !isDeprecatedStorageUrl(p.coverImage) ? (
                              <img
                                src={p.coverImage}
                                alt={p.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package className="w-5 h-5 text-atelier-muted stroke-1" />
                            )}
                          </div>
                          <div className="min-w-0">
                            {(p.isNew || p.isBestseller || hasDiscount) && (
                              <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                                {p.isNew && (
                                  <span className="inline-flex items-center text-xs font-bold px-1.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded">
                                    <Sparkles className="w-2.5 h-2.5 mr-0.5" />
                                    Новинка
                                  </span>
                                )}
                                {p.isBestseller && (
                                  <span className="inline-flex items-center text-xs font-bold px-1.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded">
                                    <Flame className="w-2.5 h-2.5 mr-0.5" />
                                    Хит
                                  </span>
                                )}
                                {hasDiscount && (
                                  <span className="inline-flex items-center text-xs font-bold px-1.5 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded">
                                    <Tag className="w-2.5 h-2.5 mr-0.5" />-{p.discountPercent || ""}%
                                  </span>
                                )}
                              </div>
                            )}

                            <div className="font-semibold text-brand-950 hover:text-brand-700">
                              <Link href={`/admin/products/${p.id}/edit`}>{p.title}</Link>
                            </div>
                            <div className="text-xs text-atelier-muted font-mono">
                              /{p.slug}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-4 text-atelier-charcoal align-top">
                        <div>{p.category?.title || p.category?.name || p.category?.slug || "—"}</div>
                        {p.category?.isActive === false && (
                          <span className="text-xs text-amber-700">(категория скрыта)</span>
                        )}
                      </td>

                      {/* Prices */}
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        {hasDiscount ? (
                          <div className="flex items-baseline space-x-1.5">
                            <span className="font-bold text-rose-700 font-mono">
                              {Number(p.discountPrice).toLocaleString("ru-RU")} KGS
                            </span>
                            <span className="text-xs text-atelier-muted line-through font-mono">
                              {Number(p.basePrice).toLocaleString("ru-RU")}
                            </span>
                          </div>
                        ) : (
                          <div className="font-semibold text-brand-950 font-mono">
                            {Number(p.basePrice || 0).toLocaleString("ru-RU")} KGS
                          </div>
                        )}
                        {p.bundlePrice ? (
                          <div className="text-xs text-brand-800 font-medium mt-0.5">
                            ALL: <span className="font-mono font-bold">{Number(p.bundlePrice).toLocaleString("ru-RU")} KGS</span>
                          </div>
                        ) : null}
                      </td>

                      {/* Publication Status */}
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <Badge variant={isActive ? "success" : "neutral"}>
                          {isActive ? "Опубликована" : "Черновик / Скрыта"}
                        </Badge>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right align-top">
                        <div className="inline-flex flex-wrap max-w-[260px] items-center justify-end gap-1">
                          <Link href={`/admin/products/${p.id}/edit`} title="Редактировать">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="min-h-[44px] sm:min-h-0 sm:h-8 px-2.5 text-xs sm:text-xs text-atelier-charcoal hover:text-brand-950"
                            >
                              <Edit2 className="w-3.5 h-3.5 mr-1" />
                              Изменить
                            </Button>
                          </Link>

                          <Link href={`/catalog/${p.slug}`} target="_blank" title="Открыть на сайте">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-8 p-2 flex items-center justify-center"
                            >
                              <Eye className="w-3.5 h-3.5 text-atelier-muted hover:text-brand-900" />
                            </Button>
                          </Link>

                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isActionLoading}
                            onClick={() => handleToggleStatus(p.id, isActive)}
                            className="min-h-[44px] sm:min-h-0 sm:h-8 px-2.5 text-xs sm:text-xs"
                            title={isActive ? "Снять с публикации" : "Опубликовать"}
                          >
                            {isActive ? (
                              <>
                                <XCircle className="w-3.5 h-3.5 mr-1 text-amber-600" />
                                В черновик
                              </>
                            ) : (
                              <>
                                <CheckCircle className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                                Опубликовать
                              </>
                            )}
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isActionLoading}
                            onClick={() => handleDelete(p.id)}
                            className="min-h-[44px] sm:min-h-0 sm:h-8 px-2.5 text-xs sm:text-xs text-red-700 border-red-200 hover:bg-red-50"
                            title="Удалить безвозвратно"
                          >
                            <Trash2 className="w-3.5 h-3.5 mr-1" />
                            Удалить
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-atelier-border bg-atelier-surface/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-atelier-muted">
          <span>
            Показано <strong>{products.length}</strong> из <strong>{totalItems}</strong> моделей (страница{" "}
            {page} из {totalPages})
          </span>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[40px] sm:min-h-0 sm:h-8 px-3 text-xs"
            >
              <ChevronLeft className="w-3.5 h-3.5 mr-1" />
              Назад
            </Button>
            <span className="px-2 font-mono text-brand-950 font-semibold">
              {page} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[40px] sm:min-h-0 sm:h-8 px-3 text-xs"
            >
              Вперёд
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
