import React from "react";
import Link from "next/link";
import { Metadata } from "next";
import { Mail, MapPin, Clock, ShieldCheck, Phone, MessageSquare } from "lucide-react";
import { LEGAL_CONFIG } from "../../config/legal";
import { ContactForm } from "../../components/contact/ContactForm";

export const metadata: Metadata = {
  title: "Контакты и реквизиты",
  description: `Контакты службы поддержки, форма обратной связи и юридические реквизиты интернет-магазина выкроек ${LEGAL_CONFIG.brandName}.`,
};

export default function ContactsPage() {
  return (
    <div className="bg-brand-ivory min-h-screen py-12 sm:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="bg-white border border-brand-beige rounded-xl p-6 sm:p-12 shadow-xs space-y-10">
          {/* Header */}
          <div className="border-b border-brand-beige pb-6 space-y-2">
            <span className="text-xs text-brand-rose font-semibold">
              Обратная связь • Служба поддержки покупателей
            </span>
            <h1
              className="text-3xl sm:text-5xl font-bold text-brand-chocolate tracking-tight"
            >
              Контакты и реквизиты продавца
            </h1>
            <p className="text-xs sm:text-sm text-brand-500">
              Свяжитесь с нами по вопросам подбора выкроек, печати, оплаты и скачивания • {LEGAL_CONFIG.brandName}
            </p>
          </div>

          {/* Contact info cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="p-5 border border-brand-beige rounded-xl bg-brand-ivory space-y-3">
              <div className="flex items-center gap-2.5 text-brand-chocolate">
                <Mail className="w-5 h-5 text-brand-rose" />
                <h2 className="font-serif font-medium text-base">Служба поддержки</h2>
              </div>
              <p className="text-sm text-brand-500 leading-relaxed">
                По вопросам заказов, печати и технической поддержки:
              </p>
              <a
                href={`mailto:${LEGAL_CONFIG.support.email}`}
                className="inline-block text-sm font-semibold font-mono text-brand-rose hover:text-brand-chocolate transition-colors break-all"
              >
                {LEGAL_CONFIG.support.email}
              </a>
              <div className="flex items-center gap-2 text-xs text-brand-500 pt-1">
                <Phone className="w-4 h-4 text-brand-rose shrink-0" />
                <span>Телефон поддержки: {LEGAL_CONFIG.support.phone}</span>
              </div>
            </div>

            <div className="p-5 border border-brand-beige rounded-xl bg-brand-ivory space-y-3">
              <div className="flex items-center gap-2.5 text-brand-chocolate">
                <MapPin className="w-5 h-5 text-brand-rose" />
                <h2 className="font-serif font-medium text-base">География и график работы</h2>
              </div>
              <p className="text-sm text-brand-500 leading-relaxed">
                {LEGAL_CONFIG.city}, {LEGAL_CONFIG.jurisdiction}
              </p>
              <div className="flex items-center gap-2 text-xs text-brand-500 font-mono">
                <Clock className="w-4 h-4 text-brand-rose shrink-0" />
                <span>Время работы: {LEGAL_CONFIG.support.hours}</span>
              </div>
            </div>
          </div>

          {/* Interactive Feedback Form */}
          <section className="space-y-4 pt-2 border-t border-brand-beige">
            <div className="flex items-center gap-2.5 text-brand-chocolate pt-4">
              <MessageSquare className="w-5 h-5 text-brand-rose" />
              <h2
                className="text-xl sm:text-2xl font-bold"
              >
                Форма обратной связи
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-brand-500">
              Напишите нам прямо с сайта — обращению автоматически присваивается уникальный номер.
            </p>
            <ContactForm />
          </section>

          {/* Legal Requisites */}
          <section className="space-y-4 pt-4 border-t border-brand-beige">
            <h2 className="text-xl font-bold text-brand-chocolate flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-brand-rose" />
              <span>Юридические реквизиты продавца</span>
            </h2>
            <div className="p-5 bg-brand-ivory border border-brand-beige rounded-xl text-xs sm:text-sm text-brand-500 space-y-2 leading-relaxed">
              <dl className="space-y-2">
                <div className="flex flex-col sm:flex-row sm:gap-2">
                  <dt className="font-semibold text-brand-chocolate min-w-[200px]">
                    Наименование (ИП / ОсОО):
                  </dt>
                  <dd>{LEGAL_CONFIG.seller.legalName}</dd>
                </div>
                <div className="flex flex-col sm:flex-row sm:gap-2">
                  <dt className="font-semibold text-brand-chocolate min-w-[200px]">ИНН:</dt>
                  <dd>{LEGAL_CONFIG.seller.inn}</dd>
                </div>
                <div className="flex flex-col sm:flex-row sm:gap-2">
                  <dt className="font-semibold text-brand-chocolate min-w-[200px]">ОКПО:</dt>
                  <dd>{LEGAL_CONFIG.seller.okpo}</dd>
                </div>
                <div className="flex flex-col sm:flex-row sm:gap-2">
                  <dt className="font-semibold text-brand-chocolate min-w-[200px]">
                    Юридический адрес:
                  </dt>
                  <dd>{LEGAL_CONFIG.seller.legalAddress}</dd>
                </div>
                <div className="flex flex-col sm:flex-row sm:gap-2">
                  <dt className="font-semibold text-brand-chocolate min-w-[200px]">
                    Банковские реквизиты:
                  </dt>
                  <dd>{LEGAL_CONFIG.seller.bankDetails}</dd>
                </div>
              </dl>
            </div>
          </section>

          {/* Footer links */}
          <div className="pt-6 border-t border-brand-beige flex flex-wrap items-center justify-between gap-3 text-xs text-brand-500">
            <div className="flex flex-wrap gap-4">
              <Link href={LEGAL_CONFIG.routes.about} className="hover:text-brand-chocolate underline">
                О бренде
              </Link>
              <Link href={LEGAL_CONFIG.routes.payment} className="hover:text-brand-chocolate underline">
                Оплата и безопасность
              </Link>
              <Link href={LEGAL_CONFIG.routes.delivery} className="hover:text-brand-chocolate underline">
                Доставка
              </Link>
              <Link href={LEGAL_CONFIG.routes.returns} className="hover:text-brand-chocolate underline">
                Возврат
              </Link>
              <Link href={LEGAL_CONFIG.routes.terms} className="hover:text-brand-chocolate underline">
                Оферта
              </Link>
            </div>
            <Link href="/catalog" className="text-brand-rose hover:text-brand-chocolate transition-colors font-medium">
              Перейти в каталог →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
