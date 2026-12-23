"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { User, BookOpen } from "lucide-react";

export function CabinetNav() {
  const pathname = usePathname();

  const tabs = [
    { href: "/cabinet", label: "Обзор и заказы", icon: User, exact: true },
    { href: "/cabinet/library", label: "Библиотека выкроек", icon: BookOpen, exact: false },
  ];

  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-brand-beige">
      <nav className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none" aria-label="Разделы кабинета">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = tab.exact ? pathname === tab.href : pathname?.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`inline-flex items-center space-x-2 px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-all border ${
                active
                  ? "bg-brand-chocolate text-white border-brand-chocolate shadow-2xs"
                  : "bg-white text-brand-graphite border-brand-beige hover:border-brand-chocolate/50"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? "text-brand-beige" : "text-brand-rose"}`} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
