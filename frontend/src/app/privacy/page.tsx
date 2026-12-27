import React from "react";
import Link from "next/link";
import { Metadata } from "next";
import { LEGAL_CONFIG } from "../../config/legal";

export const metadata: Metadata = {
  title: "Политика конфиденциальности",
  description: `Политика конфиденциальности и правила обработки персональных данных в интернет-магазине ${LEGAL_CONFIG.brandName}.`,
};

export default function PrivacyPage() {
  return (
    <div className="bg-brand-ivory min-h-screen py-12 sm:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-brand-beige rounded-xl p-6 sm:p-12 shadow-xs space-y-8">
          <div className="border-b border-brand-beige pb-6 space-y-2">
            <span className="text-xs text-brand-rose font-semibold">
              Защита данных • Закон КР «Об информации персонального характера»
            </span>
            <h1
              className="text-2xl sm:text-4xl font-bold text-brand-chocolate tracking-tight break-words"
            >
              Политика конфиденциальности
            </h1>
            <p className="text-xs sm:text-sm text-brand-500">
              Действует с 27 ноября 2026 года • {LEGAL_CONFIG.city}
            </p>
          </div>

          <div className="space-y-6 text-sm text-brand-graphite leading-relaxed">
            <section className="space-y-3">
              <h2 className="font-serif text-lg font-bold text-brand-chocolate">1. Какие данные мы собираем</h2>
              <p>
                Для оформления заказов, предоставления доступа к цифровым выкройкам и направления уведомлений мы собираем следующие данные:
              </p>
              <ul className="list-disc list-inside space-y-1 pl-2 text-xs">
                <li>Имя и фамилия покупателя;</li>
                <li>Адрес электронной почты (для доступа к выкройкам и сервисных уведомлений);</li>
                <li>Номер телефона (опционально, для сервисных уведомлений);</li>
                <li>Технические данные: IP-адрес, файлы cookie и журнал скачивания PDF-файлов.</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="font-serif text-lg font-bold text-brand-chocolate">2. Безопасность и хранение платежных данных</h2>
              <p>
                <strong>Сайт не принимает оплату картой и не запрашивает номер вашей карты, срок действия, CVV и PIN.</strong> Оплата выполняется переводом через ваш банк. Мы сохраняем только сведения о переводе, которые вы сообщаете в заказе, и отметку о проверке поступления.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-brand-chocolate">3. Использование файлов cookie и локального хранилища</h2>
              <p>
                Файлы cookie и локальное хранилище браузера используются для сохранения авторизованной сессии в личном кабинете, состава корзины и списка избранного. Учет скачиваний осуществляется исключительно для контроля соблюдения условий лицензии и защиты авторских прав конструктора.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-serif text-lg font-bold text-brand-chocolate">4. Права субъекта персональных данных</h2>
              <p>
                Пользователь вправе запросить выгрузку своих персональных данных либо потребовать их удаления, направив запрос{" "}
                <a href={LEGAL_CONFIG.social.telegram} target="_blank" rel="noopener noreferrer" className="text-brand-rose underline hover:text-brand-chocolate">
                  в Telegram
                </a>
                . Сведения об операторе персональных данных: {LEGAL_CONFIG.seller.legalName}.
              </p>
            </section>
          </div>

          <div className="pt-6 border-t border-brand-beige flex items-center justify-between text-xs text-brand-graphite/70">
            <Link href={LEGAL_CONFIG.routes.terms} className="text-brand-rose hover:text-brand-chocolate transition-colors font-medium">
              ← Условия использования
            </Link>
            <Link href={LEGAL_CONFIG.routes.returns} className="text-brand-rose hover:text-brand-chocolate transition-colors font-medium">
              Правила возврата →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
