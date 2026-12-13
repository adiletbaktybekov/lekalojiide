import React from "react";
import Link from "next/link";
import { Metadata } from "next";
import { Download, Clock, Printer, CheckCircle2, ShieldCheck } from "lucide-react";
import { LEGAL_CONFIG } from "../../config/legal";

export const metadata: Metadata = {
  title: "Условия цифровой доставки и печать",
  description: `Способы, сроки и условия цифровой доставки выкроек PDF (A4 и плоттер 900 мм) в интернет-магазине ${LEGAL_CONFIG.brandName}.`,
};

export default function DeliveryPage() {
  return (
    <div className="bg-[#FAF8F5] min-h-screen py-12 sm:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-[#EAE4DC] rounded-xl p-6 sm:p-12 shadow-xs space-y-9">
          {/* Header */}
          <div className="border-b border-[#EFECE6] pb-6 space-y-2">
            <span className="text-[11px] uppercase tracking-widest text-brand-rose font-semibold">
              Цифровая доставка • Бесплатно (0 сом) • Мгновенный доступ
            </span>
            <h1
              className="font-serif text-3xl sm:text-4xl font-normal text-brand-chocolate tracking-tight"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              Условия цифровой доставки и стандарты печати
            </h1>
            <p className="text-xs sm:text-sm text-[#6E5F57]">
              Способы, сроки получения файлов и правила печати выкроек • {LEGAL_CONFIG.brandName}
            </p>
          </div>

          {/* Summary KPI strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 bg-[#FAF8F5] border border-[#EAE4DC] rounded-xl space-y-1">
              <div className="flex items-center gap-2 text-brand-rose">
                <Download className="w-4 h-4" />
                <span className="text-[11px] uppercase tracking-wider font-semibold">Способ</span>
              </div>
              <p className="text-sm font-semibold text-brand-chocolate">Электронная доставка</p>
              <p className="text-xs text-[#6E5F57]">В личный кабинет (PDF-файлы)</p>
            </div>
            <div className="p-4 bg-[#FAF8F5] border border-[#EAE4DC] rounded-xl space-y-1">
              <div className="flex items-center gap-2 text-brand-rose">
                <Clock className="w-4 h-4" />
                <span className="text-[11px] uppercase tracking-wider font-semibold">Срок</span>
              </div>
              <p className="text-sm font-semibold text-brand-chocolate">Мгновенно (до 5 мин)</p>
              <p className="text-xs text-[#6E5F57]">Сразу после подтверждения оплаты</p>
            </div>
            <div className="p-4 bg-[#FAF8F5] border border-[#EAE4DC] rounded-xl space-y-1">
              <div className="flex items-center gap-2 text-brand-rose">
                <CheckCircle2 className="w-4 h-4" />
                <span className="text-[11px] uppercase tracking-wider font-semibold">Стоимость</span>
              </div>
              <p className="text-sm font-semibold text-brand-chocolate">0 KGS (бесплатно)</p>
              <p className="text-xs text-[#6E5F57]">Без почтовых и курьерских сборов</p>
            </div>
          </div>

          <div className="space-y-7 text-sm text-[#5C4F47] leading-relaxed">
            <section className="space-y-3">
              <h2 className="font-serif text-xl font-medium text-brand-chocolate">
                1. Порядок и сроки доставки
              </h2>
              <p>
                Интернет-магазин <strong>{LEGAL_CONFIG.brandName}</strong> реализует исключительно
                цифровые выкройки одежды в электронном формате PDF. Физическая пересылка на бумаге
                почтой или курьером не осуществляется.
              </p>
              <p>
                Доступ к оплаченным файлам открывается автоматически сразу после подтверждения
                транзакции банком (обычно в течение 1–5 минут) в разделе{" "}
                <Link href="/cabinet/library" className="text-brand-rose underline hover:text-brand-chocolate">
                  «Моя библиотека выкроек»
                </Link>{" "}
                и{" "}
                <Link href="/cabinet/downloads" className="text-brand-rose underline hover:text-brand-chocolate">
                  «Центр скачивания PDF»
                </Link>{" "}
                вашего личного кабинета.
              </p>
              <p>
                Ссылки на скачивание защищены временной подписью и доступны для повторной загрузки
                в личном кабинете в любое время.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-serif text-xl font-medium text-brand-chocolate flex items-center gap-2">
                <Printer className="w-5 h-5 text-brand-rose" />
                <span>2. Форматы файлов</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-5 bg-[#FAF8F5] border border-[#EAE4DC] rounded-xl space-y-2">
                  <h3 className="font-semibold text-brand-chocolate text-xs uppercase tracking-wider">
                    Формат A4 (домашний принтер)
                  </h3>
                  <p className="text-xs text-[#6E5F57] leading-relaxed">
                    Выкройка разбита на листы A4 с рамками совмещения и нумерацией. Распечатывается
                    на обычном принтере и склеивается по меткам.
                  </p>
                </div>
                <div className="p-5 bg-[#FAF8F5] border border-[#EAE4DC] rounded-xl space-y-2">
                  <h3 className="font-semibold text-brand-chocolate text-xs uppercase tracking-wider">
                    Формат Плоттер (ширина 900 мм)
                  </h3>
                  <p className="text-xs text-[#6E5F57] leading-relaxed">
                    Цельный рулонный лист шириной 900 мм для быстрой печати в копицентре без
                    склеивания отдельных страниц.
                  </p>
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="font-serif text-xl font-medium text-brand-chocolate">
                3. Калибровка масштаба (100%)
              </h2>
              <div className="p-4 bg-rose-50/60 border border-rose-200 rounded-xl text-xs text-rose-950 leading-relaxed">
                <strong>Важно перед печатью:</strong> в настройках печати PDF всегда выбирайте{" "}
                <em>«Реальный размер» (Actual size)</em> или <em>«Масштаб 100%»</em>. Не используйте
                опции «По размеру страницы» или «Уменьшить лишние поля».
              </div>
              <p className="text-xs sm:text-sm">
                На первом листе каждой выкройки размещён <strong>контрольный квадрат 10×10 см</strong>{" "}
                (100×100 мм). Проверьте его линейкой после печати первого листа, прежде чем печатать
                весь комплект.
              </p>
            </section>

            <section className="space-y-2 p-4 bg-[#FAF8F5] border border-[#EAE4DC] rounded-xl">
              <div className="flex items-center gap-2 text-brand-chocolate font-semibold text-xs uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4 text-brand-rose" />
                <span>Гарантия доступности файла</span>
              </div>
              <p className="text-xs text-[#6E5F57] leading-relaxed">
                Если после оплаты файл не появился в личном кабинете или не открывается — напишите в
                поддержку через{" "}
                <Link href={LEGAL_CONFIG.routes.contacts} className="text-brand-rose underline">
                  форму обратной связи
                </Link>
                , мы оперативно проверим заказ и предоставим рабочий файл.
              </p>
            </section>
          </div>

          {/* Navigation */}
          <div className="pt-6 border-t border-[#EFECE6] flex flex-wrap items-center justify-between gap-3 text-xs">
            <Link href={LEGAL_CONFIG.routes.payment} className="text-brand-rose hover:text-brand-chocolate transition-colors font-medium">
              ← Оплата и безопасность
            </Link>
            <div className="flex gap-4">
              <Link href={LEGAL_CONFIG.routes.returns} className="text-brand-rose hover:text-brand-chocolate transition-colors font-medium">
                Правила возврата
              </Link>
              <Link href={LEGAL_CONFIG.routes.contacts} className="text-brand-rose hover:text-brand-chocolate transition-colors font-medium">
                Контакты и поддержка →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
