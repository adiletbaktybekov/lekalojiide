import React from "react";
import Link from "next/link";
import { Metadata } from "next";
import { Ruler, Layers, Printer, ShieldCheck, ArrowRight, Building2 } from "lucide-react";
import { LEGAL_CONFIG } from "../../config/legal";
import { Button } from "../../components/ui/Button";

export const metadata: Metadata = {
  title: "О бренде и магазине",
  description: `Информация о бренде ${LEGAL_CONFIG.brandName}, стандартах разработки цифровых выкроек одежды в PDF и сведения о продавце.`,
};

export default function AboutPage() {
  return (
    <div className="bg-brand-ivory min-h-screen py-12 sm:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Hero Card */}
        <section className="bg-white border border-brand-beige rounded-xl p-7 sm:p-12 shadow-xs">
          <div className="max-w-3xl space-y-4">
            <span className="text-xs text-brand-rose font-semibold">
              О бренде • {LEGAL_CONFIG.city}, {LEGAL_CONFIG.jurisdiction}
            </span>
            <h1
              className="text-3xl sm:text-5xl font-bold text-brand-chocolate tracking-tight"
            >
              {LEGAL_CONFIG.brandName} — цифровые выкройки с точной посадкой
            </h1>
            <p className="text-sm sm:text-base text-brand-500 leading-relaxed">
              <strong>Твоя идея. Твоя форма.</strong> {LEGAL_CONFIG.brandName} — это специализированный
              онлайн-магазин готовых электронных выкроек одежды в формате PDF для самостоятельного пошива,
              ателье и небольших швейных мастерских.
            </p>
            <p className="text-base text-brand-500 leading-relaxed">
              Мы разрабатываем современные базовые и акцентные модели женского гардероба: платья, блузы,
              юбки, брюки, жакеты и верхнюю одежду по мере пополнения каталога. Каждая готовая к продаже
              модель сопровождается размерной градацией и инструкцией по печати и пошиву.
            </p>
          </div>
        </section>

        {/* Product & Quality Standards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white border border-brand-beige rounded-xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-full bg-brand-ivory border border-brand-beige flex items-center justify-center">
              <Ruler className="w-4 h-4 text-brand-rose stroke-[1.7]" />
            </div>
            <h2 className="text-lg font-bold text-brand-chocolate">
              Точная конструкторская база
            </h2>
            <p className="text-sm text-brand-500 leading-relaxed">
              Лекала строятся с учётом типовых ростовых групп, контрольными метками совмещения и
              направлением долевой нити. Сведения о припусках на швы и рекомендуемых тканях
              указываются в описании каждой модели и инструкции по пошиву.
            </p>
          </div>

          <div className="bg-white border border-brand-beige rounded-xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-full bg-brand-ivory border border-brand-beige flex items-center justify-center">
              <Printer className="w-4 h-4 text-brand-rose stroke-[1.7]" />
            </div>
            <h2 className="text-lg font-bold text-brand-chocolate">
              Форматы A4 и плоттер 900 мм
            </h2>
            <p className="text-sm text-brand-500 leading-relaxed">
              Выкройки доступны для печати на обычном домашнем принтере формата A4 и на широкоформатном
              плоттере в копицентре с тестовым квадратом 10×10 см.
            </p>
          </div>

          <div className="bg-white border border-brand-beige rounded-xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-full bg-brand-ivory border border-brand-beige flex items-center justify-center">
              <Layers className="w-4 h-4 text-brand-rose stroke-[1.7]" />
            </div>
            <h2 className="text-lg font-bold text-brand-chocolate">
              Доступ и хранение
            </h2>
            <p className="text-sm text-brand-500 leading-relaxed">
              После подтверждения оплаты файлы появляются в разделе «Моя библиотека выкроек» в
              личном кабинете с возможностью повторного скачивания.
            </p>
          </div>
        </section>

        {/* Seller Info (strictly from LEGAL_CONFIG, zero invented data) */}
        <section className="bg-white border border-brand-beige rounded-xl p-7 sm:p-10 space-y-6">
          <div className="flex items-center gap-2.5 text-brand-chocolate border-b border-brand-beige pb-4">
            <Building2 className="w-5 h-5 text-brand-rose" />
            <h2
              className="text-xl sm:text-2xl font-bold"
            >
              Сведения о продавце
            </h2>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div className="p-4 bg-brand-ivory border border-brand-beige rounded-lg">
              <dt className="text-xs text-brand-taupe font-semibold">
                Наименование продавца (ИП / ОсОО)
              </dt>
              <dd className="text-brand-chocolate font-medium mt-1">{LEGAL_CONFIG.seller.legalName}</dd>
            </div>
            <div className="p-4 bg-brand-ivory border border-brand-beige rounded-lg">
              <dt className="text-xs text-brand-taupe font-semibold">
                Юрисдикция и город
              </dt>
              <dd className="text-brand-chocolate font-medium mt-1">
                {LEGAL_CONFIG.city}, {LEGAL_CONFIG.jurisdiction}
              </dd>
            </div>
            <div className="p-4 bg-brand-ivory border border-brand-beige rounded-lg">
              <dt className="text-xs text-brand-taupe font-semibold">
                ИНН / ОКПО
              </dt>
              <dd className="text-brand-chocolate font-medium mt-1">
                ИНН: {LEGAL_CONFIG.seller.inn} • ОКПО: {LEGAL_CONFIG.seller.okpo}
              </dd>
            </div>
            <div className="p-4 bg-brand-ivory border border-brand-beige rounded-lg">
              <dt className="text-xs text-brand-taupe font-semibold">
                Служба поддержки
              </dt>
              <dd className="text-brand-chocolate font-medium mt-1">
                {LEGAL_CONFIG.support.email} ({LEGAL_CONFIG.support.hours})
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-brand-beige">
            <div className="flex flex-wrap gap-4 text-xs text-brand-500">
              <Link href={LEGAL_CONFIG.routes.payment} className="hover:text-brand-chocolate underline">
                Оплата и безопасность
              </Link>
              <Link href={LEGAL_CONFIG.routes.delivery} className="hover:text-brand-chocolate underline">
                Условия доставки
              </Link>
              <Link href={LEGAL_CONFIG.routes.returns} className="hover:text-brand-chocolate underline">
                Правила возврата
              </Link>
              <Link href={LEGAL_CONFIG.routes.contacts} className="hover:text-brand-chocolate underline">
                Контакты и реквизиты
              </Link>
            </div>
            <Link href="/catalog">
              <Button variant="primary" size="md">
                Перейти в каталог
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </Link>
          </div>
        </section>

        {/* Bottom quick trust banner */}
        <div className="flex items-center gap-3 p-4 bg-white border border-brand-beige rounded-xl text-xs text-brand-500">
          <ShieldCheck className="w-5 h-5 text-brand-rose shrink-0" />
          <span>
            Все правовые документы открыты для ознакомления до оплаты:{" "}
            <Link href={LEGAL_CONFIG.routes.terms} className="text-brand-chocolate underline">
              Публичная оферта
            </Link>{" "}
            и{" "}
            <Link href={LEGAL_CONFIG.routes.privacy} className="text-brand-chocolate underline">
              Политика конфиденциальности
            </Link>
            .
          </span>
        </div>
      </div>
    </div>
  );
}
