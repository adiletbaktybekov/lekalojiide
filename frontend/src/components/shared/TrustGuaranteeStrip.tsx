import React from "react";
import Link from "next/link";
import { ShieldCheck, FileCheck2, RefreshCw, Lock } from "lucide-react";
import { LEGAL_CONFIG } from "../../config/legal";

interface TrustGuaranteeStripProps {
  variant?: "full" | "compact";
}

const GUARANTEES = [
  {
    icon: FileCheck2,
    title: "Проверенные PDF-лекала",
    desc: "Каждая выкройка проверяется перед публикацией: масштаб 1:1, контрольный квадрат 10×10 см и инструкция по пошиву.",
  },
  {
    icon: RefreshCw,
    title: "Замена при тех. ошибке",
    desc: "Если файл не открывается или обнаружен технический дефект — заменим файл или оформим возврат по правилам магазина.",
  },
  {
    icon: ShieldCheck,
    title: "Бессрочная библиотека",
    desc: "Купленные выкройки остаются в личном кабинете с возможностью повторного скачивания форматов A4 и плоттера.",
  },
  {
    icon: Lock,
    title: "Защищённая оплата",
    desc: "Передача данных защищена HTTPS/TLS. Магазин не собирает и не хранит реквизиты банковских карт.",
  },
];

export function TrustGuaranteeStrip({ variant = "full" }: TrustGuaranteeStripProps) {
  if (variant === "compact") {
    return (
      <div className="bg-[#FAF8F5] border border-[#EAE4DC] rounded-xl p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-chocolate">
            Гарантии качества и безопасность покупки
          </h3>
          <Link
            href={LEGAL_CONFIG.routes.payment}
            className="text-[11px] text-brand-rose hover:text-brand-chocolate underline transition-colors shrink-0"
          >
            Об оплате →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {GUARANTEES.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-full bg-white border border-[#EAE4DC] flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-3.5 h-3.5 text-brand-rose stroke-[1.7]" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-brand-chocolate leading-snug">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-[#6E5F57] leading-relaxed mt-0.5">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="pt-2.5 border-t border-[#EAE4DC] flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#8C7E75]">
          <Link href={LEGAL_CONFIG.routes.delivery} className="hover:text-brand-chocolate underline">
            Цифровая доставка и печать
          </Link>
          <Link href={LEGAL_CONFIG.routes.returns} className="hover:text-brand-chocolate underline">
            Правила возврата
          </Link>
          <Link href={LEGAL_CONFIG.routes.contacts} className="hover:text-brand-chocolate underline">
            Служба поддержки
          </Link>
        </div>
      </div>
    );
  }

  return (
    <section className="bg-[#FAF8F5] border-y border-[#EAE4DC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="max-w-2xl">
            <span className="text-[11px] uppercase tracking-widest text-brand-rose font-semibold">
              Гарантии и прозрачные условия
            </span>
            <h2
              className="font-serif text-2xl sm:text-3xl font-normal text-brand-chocolate mt-1.5"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              Стандарты качества и защита покупателя
            </h2>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <Link
              href={LEGAL_CONFIG.routes.payment}
              className="text-brand-chocolate hover:text-brand-rose underline underline-offset-4 transition-colors"
            >
              Оплата и безопасность
            </Link>
            <Link
              href={LEGAL_CONFIG.routes.delivery}
              className="text-brand-chocolate hover:text-brand-rose underline underline-offset-4 transition-colors"
            >
              Доставка файлов
            </Link>
            <Link
              href={LEGAL_CONFIG.routes.returns}
              className="text-brand-chocolate hover:text-brand-rose underline underline-offset-4 transition-colors"
            >
              Условия возврата
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {GUARANTEES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white border border-[#EAE4DC] rounded-xl p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-full bg-[#FAF8F5] border border-[#EAE4DC] flex items-center justify-center">
                  <Icon className="w-4 h-4 text-brand-rose stroke-[1.7]" />
                </div>
                <h3 className="text-sm font-semibold text-brand-chocolate">{item.title}</h3>
                <p className="text-xs text-[#6E5F57] leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
