import React from "react";
import Link from "next/link";
import { Metadata } from "next";
import { CreditCard, ShieldCheck, Lock, CheckCircle2, AlertTriangle, HelpCircle } from "lucide-react";
import { LEGAL_CONFIG } from "../../config/legal";

export const metadata: Metadata = {
  title: "Оплата и безопасность платежей",
  description: `Порядок оформления заказа, оплата банковскими картами в сомах (KGS) и безопасность платежей в интернет-магазине ${LEGAL_CONFIG.brandName}.`,
};

const ORDER_STEPS = [
  {
    step: "01",
    title: "Выбор модели и параметров",
    desc: "Откройте карточку выкройки в каталоге, выберите нужный размер, ростовку и формат печати (A4 или плоттер) либо полный размерный ряд.",
  },
  {
    step: "02",
    title: "Проверка корзины и согласие с условиями",
    desc: "Перейдите в корзину, проверьте состав заказа и итоговую сумму в сомах (KGS), подтвердите ознакомление с публичной офертой и политикой конфиденциальности.",
  },
  {
    step: "03",
    title: "Оплата на защищённой странице банка",
    desc: "После нажатия кнопки оплаты вы переходите на защищённый платёжный шлюз банка-эквайера, где вводятся реквизиты банковской карты и выполняется подтверждение 3-D Secure.",
  },
  {
    step: "04",
    title: "Открытие доступа после оплаты",
    desc: "После подтверждения платежа банком заказ автоматически переходит в статус «Оплачен», и PDF-файлы открываются в вашей библиотеке в личном кабинете.",
  },
];

export default function PaymentInfoPage() {
  return (
    <div className="bg-[#FAF8F5] min-h-screen py-12 sm:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-[#EAE4DC] rounded-xl p-6 sm:p-12 shadow-xs space-y-10">
          {/* Header */}
          <div className="border-b border-[#EFECE6] pb-6 space-y-2">
            <span className="text-[11px] uppercase tracking-widest text-brand-rose font-semibold">
              Коммерческая информация • Валюта расчётов: KGS (кыргызский сом)
            </span>
            <h1
              className="font-serif text-3xl sm:text-4xl font-normal text-brand-chocolate tracking-tight"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              Оплата и безопасность платежей
            </h1>
            <p className="text-xs sm:text-sm text-[#6E5F57]">
              Прозрачный порядок оплаты цифровых выкроек и защита данных покупателей • {LEGAL_CONFIG.brandName}
            </p>
          </div>

          {/* 1. Payment Methods */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5 text-brand-chocolate">
              <CreditCard className="w-5 h-5 text-brand-rose" />
              <h2 className="font-serif text-xl font-medium">1. Способы оплаты</h2>
            </div>
            <p className="text-sm text-[#5C4F47] leading-relaxed">
              Оплата заказов в интернет-магазине <strong>{LEGAL_CONFIG.brandName}</strong> осуществляется
              в безналичной форме в национальной валюте Кыргызской Республики — <strong>сомах (KGS)</strong>.
              Комиссия со стороны интернет-магазина при оплате заказа не взимается (возможную комиссию
              или конвертацию валюты со стороны банка-эмитента карты уточняйте в вашем банке).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-[#FAF8F5] border border-[#EAE4DC] rounded-lg space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-chocolate">
                  Банковские карты онлайн
                </p>
                <p className="text-xs text-[#6E5F57] leading-relaxed">
                  Оплата банковскими картами международных и национальных платёжных систем через
                  защищённый интернет-эквайринг обслуживающего банка (при подключённом эквайринге).
                </p>
              </div>
              <div className="p-4 bg-[#FAF8F5] border border-[#EAE4DC] rounded-lg space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-chocolate">
                  Подтверждение оплаты
                </p>
                <p className="text-xs text-[#6E5F57] leading-relaxed">
                  Доступ к файлам предоставляется только после фактического подтверждения транзакции
                  банком. Статус заказа и история покупок отображаются в личном кабинете.
                </p>
              </div>
            </div>
          </section>

          {/* 2. Step-by-step order flow */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5 text-brand-chocolate">
              <CheckCircle2 className="w-5 h-5 text-brand-rose" />
              <h2 className="font-serif text-xl font-medium">2. Порядок оформления заказа</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {ORDER_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="p-4 bg-[#FAF8F5] border border-[#EAE4DC] rounded-lg space-y-1.5"
                >
                  <span className="text-[11px] font-mono font-semibold text-brand-rose">
                    ШАГ {item.step}
                  </span>
                  <h3 className="text-sm font-semibold text-brand-chocolate">{item.title}</h3>
                  <p className="text-xs text-[#6E5F57] leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Security */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5 text-brand-chocolate">
              <Lock className="w-5 h-5 text-brand-rose" />
              <h2 className="font-serif text-xl font-medium">3. Безопасность платёжных операций</h2>
            </div>
            <div className="p-5 bg-[#FAF8F5] border border-[#EAE4DC] rounded-xl space-y-3 text-xs sm:text-sm text-[#5C4F47] leading-relaxed">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-brand-rose shrink-0 mt-0.5" />
                <p>
                  <strong>{LEGAL_CONFIG.brandName} не собирает, не обрабатывает и не хранит реквизиты банковских карт</strong>{" "}
                  (номер карты, срок действия, код CVV/CVC). Ввод данных карты выполняется исключительно
                  на защищённой платёжной странице банка-эквайера.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-brand-rose shrink-0 mt-0.5" />
                <p>
                  Передача данных между браузером покупателя и сервером защищена протоколом шифрования{" "}
                  <strong>HTTPS (TLS)</strong>. Для дополнительной защиты транзакций применяется
                  технология подтверждения владельца карты <strong>3-D Secure</strong> (SMS-код или
                  подтверждение в приложении банка-эмитента).
                </p>
              </div>
            </div>
          </section>

          {/* 4. Payment failure / double charge */}
          <section className="space-y-3">
            <div className="flex items-center gap-2.5 text-brand-chocolate">
              <AlertTriangle className="w-5 h-5 text-brand-rose" />
              <h2 className="font-serif text-xl font-medium">4. Если платёж не прошёл</h2>
            </div>
            <p className="text-xs sm:text-sm text-[#5C4F47] leading-relaxed">
              Наиболее частые причины отклонения операции: недостаточно средств на карте, отключена
              возможность интернет-платежей в приложении банка, превышен дневной лимит или не введён
              код подтверждения 3-D Secure.
            </p>
            <p className="text-xs sm:text-sm text-[#5C4F47] leading-relaxed">
              Если средства списались, но доступ к файлам не открылся, или произошло ошибочное
              повторное списание — свяжитесь со службой поддержки через{" "}
              <Link href={LEGAL_CONFIG.routes.contacts} className="text-brand-rose underline hover:text-brand-chocolate">
                форму обратной связи
              </Link>{" "}
              или по email{" "}
              <a href={`mailto:${LEGAL_CONFIG.support.email}`} className="text-brand-rose underline hover:text-brand-chocolate">
                {LEGAL_CONFIG.support.email}
              </a>
              , указав номер заказа и дату операции.
            </p>
          </section>

          {/* Footer navigation */}
          <div className="pt-6 border-t border-[#EFECE6] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#6E5F57]">
              <HelpCircle className="w-4 h-4 text-brand-rose" />
              <span>См. также:</span>
              <Link href={LEGAL_CONFIG.routes.delivery} className="text-brand-chocolate hover:text-brand-rose underline">
                Доставка файлов
              </Link>
              <span>•</span>
              <Link href={LEGAL_CONFIG.routes.returns} className="text-brand-chocolate hover:text-brand-rose underline">
                Правила возврата
              </Link>
              <span>•</span>
              <Link href={LEGAL_CONFIG.routes.terms} className="text-brand-chocolate hover:text-brand-rose underline">
                Оферта
              </Link>
            </div>
            <Link href={LEGAL_CONFIG.routes.contacts} className="text-brand-rose hover:text-brand-chocolate font-medium">
              Связаться с поддержкой →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
