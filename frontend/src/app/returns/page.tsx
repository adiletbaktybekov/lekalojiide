import React from "react";
import Link from "next/link";
import { Metadata } from "next";
import { ShieldCheck, AlertCircle, Clock } from "lucide-react";
import { LEGAL_CONFIG } from "../../config/legal";

export const metadata: Metadata = {
  title: "Правила возврата цифровых товаров",
  description: `Правила и порядок возврата цифровых выкроек одежды интернет-магазина ${LEGAL_CONFIG.brandName}.`,
};

export default function ReturnsPage() {
  return (
    <div className="bg-[#FAF8F5] min-h-screen py-12 sm:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-[#EAE4DC] rounded-xl p-6 sm:p-12 shadow-xs space-y-9">
          {/* Header */}
          <div className="border-b border-[#EFECE6] pb-6 space-y-2">
            <span className="text-[11px] uppercase tracking-widest text-brand-rose font-semibold">
              Защита прав потребителей • Цифровой контент
            </span>
            <h1
              className="font-serif text-3xl sm:text-4xl font-normal text-brand-chocolate tracking-tight"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              Правила возврата цифровых товаров
            </h1>
            <p className="text-xs sm:text-sm text-[#6E5F57]">
              Политика возврата и порядок обращения • {LEGAL_CONFIG.city}, {LEGAL_CONFIG.jurisdiction}
            </p>
          </div>

          <div className="space-y-7 text-sm text-[#5C4F47] leading-relaxed">
            <section className="space-y-3">
              <h2 className="font-serif text-xl font-medium text-brand-chocolate">
                1. Особенности цифровых товаров
              </h2>
              <p>
                В соответствии с законодательством {LEGAL_CONFIG.jurisdiction} «О защите прав
                потребителей» и международными стандартами электронной коммерции,{" "}
                <strong>
                  цифровые товары надлежащего качества (электронные файлы выкроек в формате PDF)
                  после предоставления доступа к скачиванию обмену и возврату не подлежат
                </strong>
                , так как не могут быть возвращены продавцу в исходном виде.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-serif text-xl font-medium text-brand-chocolate flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-brand-rose" />
                <span>2. Случаи, когда возврат возможен</span>
              </h2>
              <p>
                Возврат денежных средств (или бесплатная замена файла по выбору покупателя)
                выполняется в следующих случаях:
              </p>
              <ul className="space-y-2.5 text-xs sm:text-sm">
                <li className="p-3.5 bg-[#FAF8F5] border border-[#EAE4DC] rounded-lg">
                  <strong className="text-brand-chocolate">Технический дефект файла:</strong> PDF
                  повреждён или не открывается в стандартных программах просмотра, и служба
                  поддержки не смогла предоставить исправленный файл в течение 2 рабочих дней с
                  момента обращения.
                </li>
                <li className="p-3.5 bg-[#FAF8F5] border border-[#EAE4DC] rounded-lg">
                  <strong className="text-brand-chocolate">Ошибочное двойное списание:</strong> при
                  техническом сбое платёжного канала за один и тот же заказ произошло повторное
                  списание.
                </li>
                <li className="p-3.5 bg-[#FAF8F5] border border-[#EAE4DC] rounded-lg">
                  <strong className="text-brand-chocolate">Несоответствие комплектации:</strong>{" "}
                  открыт файл другой модели или размера, не совпадающий с оформленным заказом.
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="font-serif text-xl font-medium text-brand-chocolate flex items-center gap-2">
                <Clock className="w-5 h-5 text-brand-rose" />
                <span>3. Порядок обращения и сроки возврата</span>
              </h2>
              <p>
                Для оформления заявки напишите нам через{" "}
                <Link href={LEGAL_CONFIG.routes.contacts} className="text-brand-rose underline hover:text-brand-chocolate">
                  форму обратной связи
                </Link>{" "}
                либо на email{" "}
                <a
                  href={`mailto:${LEGAL_CONFIG.support.email}`}
                  className="text-brand-rose underline hover:text-brand-chocolate"
                >
                  {LEGAL_CONFIG.support.email}
                </a>{" "}
                с темой <em>«Возврат: Заказ [номер заказа]»</em>. Укажите дату оплаты, email
                аккаунта и описание проблемы (при технической ошибке — скриншот).
              </p>
              <div className="p-4 bg-[#FAF8F5] border border-[#EAE4DC] rounded-xl flex items-start gap-2.5 text-xs text-[#5C4F47]">
                <AlertCircle className="w-4 h-4 text-brand-rose shrink-0 mt-0.5" />
                <p>
                  Заявки рассматриваются в течение <strong>2 рабочих дней</strong>. При
                  подтверждении возврата доступ к файлу в личном кабинете отзывается, а средства
                  возвращаются исключительно на ту же банковскую карту, с которой была выполнена
                  оплата. Фактический срок зачисления зависит от банка-эмитента карты (обычно от 1
                  до 5 банковских дней).
                </p>
              </div>
            </section>
          </div>

          {/* Navigation */}
          <div className="pt-6 border-t border-[#EFECE6] flex flex-wrap items-center justify-between gap-3 text-xs">
            <Link href={LEGAL_CONFIG.routes.payment} className="text-brand-rose hover:text-brand-chocolate transition-colors font-medium">
              ← Оплата и безопасность
            </Link>
            <div className="flex gap-4">
              <Link href={LEGAL_CONFIG.routes.delivery} className="text-brand-rose hover:text-brand-chocolate transition-colors font-medium">
                Цифровая доставка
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
