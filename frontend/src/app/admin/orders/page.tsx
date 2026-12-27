"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "../../../lib/api";
import { Order, OrderStatus } from "../../../types";
import { Button } from "../../../components/ui/Button";
import { OrderStatusBadge } from "../../../components/orders/OrderStatusBadge";
import {
  ShoppingCart,
  Search,
  RefreshCw,
  AlertCircle,
  Eye,
  Filter,
  Calendar,
  Trash2,
} from "lucide-react";
import PaymentsHubPage from "../manual-payments/page";

const PROTECTED_STATUSES: OrderStatus[] = ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"];

function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Filters
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Живой поиск с debounce — не нужно нажимать «Найти» после каждой буквы.
  useEffect(() => {
    const t = setTimeout(() => {
      if (searchInput !== search) setSearch(searchInput);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput, search]);

  const fetchOrders = async (pageNum: number = page) => {
    setIsLoading(true);
    setError(null);
    try {
      let url = `/api/v1/admin/orders?page=${pageNum}&limit=${limit}`;
      if (statusFilter !== "ALL") {
        url += `&status=${statusFilter}`;
      }
      if (search.trim()) {
        // Backend ищет и по email, и по номеру заказа одним параметром.
        url += `&search=${encodeURIComponent(search.trim())}`;
      }

      const res = await api.get<{
        success: boolean;
        data: {
          items?: Order[];
          orders?: Order[];
          meta?: { page: number; limit: number; totalItems: number; totalPages: number };
          total?: number;
          page?: number;
          limit?: number;
        };
      }>(url);

      if (res.success && res.data) {
        const list = res.data.items ?? res.data.orders ?? [];
        setOrders(list);
        setTotal(res.data.meta?.totalItems ?? res.data.total ?? list.length);
        setPage(res.data.meta?.page ?? res.data.page ?? pageNum);
      }
    } catch (err: any) {
      setError(err?.message || "Не удалось загрузить заказы клиентов");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders(1);
  }, [statusFilter, search]);

  const handleDelete = async (orderId: string) => {
    setActionLoadingId(orderId);
    try {
      await api.delete(`/api/v1/admin/orders/${orderId}`);
      await fetchOrders(page);
    } catch (err: any) {
      alert(err?.message || "Не удалось удалить заказ");
    } finally {
      setActionLoadingId(null);
    }
  };

  const totalPages = Math.ceil(total / limit) || 1;

  // Группировка заказов текущей страницы по дате оформления
  const groupedOrders = orders.reduce<Array<{ dateLabel: string; orders: Order[] }>>((groups, o) => {
    const dateLabel = new Date(o.createdAt).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const lastGroup = groups[groups.length - 1];
    if (lastGroup && lastGroup.dateLabel === dateLabel) {
      lastGroup.orders.push(o);
    } else {
      groups.push({ dateLabel, orders: [o] });
    }
    return groups;
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-atelier-border pb-6">
        <div>
          <span className="text-xs uppercase tracking-[0.25em] text-brand-700 font-semibold">
            Продажи и транзакции
          </span>
          <h1 className="font-serif text-3xl font-bold text-brand-950 mt-1">
            Заказы покупателей
          </h1>
          <p className="text-xs text-atelier-muted mt-1">
            Всего оформлено заказов: {total}
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchOrders(page)}
            disabled={isLoading}
            className="text-xs"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 mr-1.5 ${isLoading ? "animate-spin" : ""}`}
            />
            Обновить
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-sm text-xs text-red-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => fetchOrders(page)} className="text-xs">
            Повторить
          </Button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 border border-atelier-border rounded-sm shadow-sm flex flex-col md:flex-row items-center gap-4 justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-atelier-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Поиск по имени, Telegram или номеру заказа..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs border border-atelier-border rounded-sm focus:outline-none focus:border-brand-900"
          />
        </div>

        <div className="flex items-center space-x-2 text-xs w-full md:w-auto">
          <Filter className="w-3.5 h-3.5 text-atelier-muted" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-2 text-xs border border-atelier-border rounded-sm bg-white focus:outline-none focus:border-brand-900"
          >
            <option value="ALL">Все статусы заказов</option>
            <option value="PENDING_PAYMENT">Ждут перевод</option>
            <option value="PENDING">Способ не выбран</option>
            <option value="PAID">Оплаченные</option>
            <option value="CANCELLED">Отменённые</option>
            <option value="REFUNDED">Возвраты</option>
          </select>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-atelier-border rounded-sm shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          {isLoading ? (
            <table className="w-full text-left text-xs">
              <thead className="bg-atelier-surface text-atelier-muted uppercase tracking-wider text-xs border-b border-atelier-border">
                <tr>
                  <th className="py-3 px-4">№ Заказа</th>
                  <th className="py-3 px-4">Дата оформления</th>
                  <th className="py-3 px-4">Покупатель</th>
                  <th className="py-3 px-4">Позиций</th>
                  <th className="py-3 px-4">Сумма</th>
                  <th className="py-3 px-4">Статус</th>
                  <th className="py-3 px-4 text-right">Детали</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-atelier-border">
                {[1, 2, 3, 4, 5].map((n) => (
                  <tr key={n}>
                    {Array.from({ length: 7 }).map((_, i) => (
                      <td key={i} className="py-3 px-4">
                        <div className="h-3.5 bg-atelier-subtle animate-pulse rounded-sm" style={{ width: `${60 + ((i * 13) % 30)}%` }} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : orders.length === 0 ? (
            <div className="p-12 text-center text-xs text-atelier-muted space-y-2">
              <ShoppingCart className="w-8 h-8 mx-auto text-atelier-muted stroke-1" />
              <p>Заказов с указанными параметрами не найдено</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-atelier-surface text-atelier-muted uppercase tracking-wider text-xs border-b border-atelier-border">
                <tr>
                  <th className="py-3 px-4">№ Заказа</th>
                  <th className="py-3 px-4">Дата оформления</th>
                  <th className="py-3 px-4">Покупатель</th>
                  <th className="py-3 px-4">Позиций</th>
                  <th className="py-3 px-4">Сумма</th>
                  <th className="py-3 px-4">Статус</th>
                  <th className="py-3 px-4 text-right">Детали</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-atelier-border">
                {groupedOrders.map((group) => (
                  <React.Fragment key={group.dateLabel}>
                    <tr className="bg-atelier-surface/70">
                      <td colSpan={7} className="py-2 px-4 text-xs font-semibold text-atelier-charcoal uppercase tracking-wider flex items-center space-x-1.5">
                        <Calendar className="w-3.5 h-3.5 text-atelier-muted" />
                        <span>{group.dateLabel}</span>
                        <span className="text-atelier-muted font-normal normal-case">({group.orders.length})</span>
                      </td>
                    </tr>
                    {group.orders.map((o) => {
                      const isActionLoading = actionLoadingId === o.id;
                      const isProtected = PROTECTED_STATUSES.includes(o.status);
                      return (
                        <tr key={o.id} className="hover:bg-atelier-subtle transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-brand-950">
                            {o.orderNumber}
                          </td>

                          <td className="py-3 px-4 text-atelier-muted">
                            {new Date(o.createdAt).toLocaleTimeString("ru-RU", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>

                          <td className="py-3 px-4">
                            <div className="font-medium text-atelier-charcoal">
                              {o.customerName || (o.user?.telegramUsername ? `@${o.user.telegramUsername}` : "—")}
                            </div>
                            {o.customerPhone && (
                              <div className="text-xs text-atelier-muted">
                                {o.customerPhone}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-4 text-atelier-charcoal">
                            {(o as any).itemsCount ?? o.items?.length ?? (o as any)._count?.items ?? 0} шт.
                          </td>

                          <td className="py-3 px-4 font-semibold text-brand-950">
                            {Number(o.totalAmount).toLocaleString("ru-RU")} KGS
                          </td>

                          <td className="py-3 px-4">
                            <OrderStatusBadge status={o.status} />
                          </td>

                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <Link href={`/admin/orders/${o.id}`}>
                                <Button variant="outline" size="sm" className="h-7 px-2.5 text-xs">
                                  <Eye className="w-3.5 h-3.5 mr-1" />
                                  Подробнее
                                </Button>
                              </Link>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isActionLoading || isProtected}
                                onClick={() => handleDelete(o.id)}
                                className="h-7 px-2.5 text-xs text-red-700 border-red-200 hover:bg-red-50 disabled:opacity-40"
                                title={
                                  isProtected
                                    ? "Нельзя удалить оплаченный заказ — есть история оплаты и доступ к файлам"
                                    : "Удалить безвозвратно"
                                }
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {!isLoading && orders.length > 0 && (
          <div className="p-4 border-t border-atelier-border flex items-center justify-between text-xs text-atelier-muted">
            <span>
              Показано <strong>{orders.length}</strong> из <strong>{total}</strong> (страница {page} из {totalPages})
            </span>
            <div className="flex space-x-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || isLoading}
                onClick={() => fetchOrders(page - 1)}
                className="text-xs"
              >
                Назад
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || isLoading}
                onClick={() => fetchOrders(page + 1)}
                className="text-xs"
              >
                Вперёд
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const HUB_TABS = [
  { key: "orders", label: "Все заказы" },
  { key: "payments", label: "Оплаты" },
] as const;

type HubTabKey = (typeof HUB_TABS)[number]["key"];

export default function OrdersHubPage() {
  const [tab, setTab] = useState<HubTabKey>("orders");

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center gap-1 border-b border-brand-beige">
        {HUB_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-sm font-semibold rounded-t-md transition-colors ${
              tab === t.key
                ? "bg-white border border-b-0 border-brand-beige text-brand-chocolate"
                : "text-brand-taupe hover:text-brand-chocolate"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {tab === "orders" ? <AdminOrdersPage /> : <PaymentsHubPage />}
      </div>
    </div>
  );
}
