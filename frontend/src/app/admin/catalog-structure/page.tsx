"use client";

import React, { useState } from "react";
import AdminCategoriesPage from "../categories/page";
import AdminSizesPage from "../sizes/page";
import AdminDictionariesPage from "../dictionaries/page";

const TABS = [
  { key: "categories", label: "Категории" },
  { key: "sizes", label: "Размеры" },
  { key: "dictionaries", label: "Ростовки и форматы" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function CatalogStructurePage() {
  const [tab, setTab] = useState<TabKey>("categories");

  return (
    <div className="max-w-7xl">
      <h1 className="text-3xl">Структура каталога</h1>
      <p className="mt-2 text-sm text-brand-taupe">
        Категории, размеры и ростовочные сетки выкроек — всё в одном месте.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-1 border-b border-brand-beige">
        {TABS.map((t) => (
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
        {tab === "categories" && <AdminCategoriesPage />}
        {tab === "sizes" && <AdminSizesPage />}
        {tab === "dictionaries" && <AdminDictionariesPage />}
      </div>
    </div>
  );
}
