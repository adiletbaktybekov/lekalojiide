import React from "react";
import Link from "next/link";
import { Metadata } from "next";
import { LEGAL_CONFIG } from "../../config/legal";
import { Button } from "../../components/ui/Button";

export const metadata: Metadata = {
  title: "Как оплатить выкройку",
  description: `Оплата выкроек в ${LEGAL_CONFIG.brandName}: QR-перевод в Кыргызстане и перевод на карту Visa из других стран.`,
};

const STEPS = [
  ["Оформите заказ", "Добавьте выкройку в корзину и заполните контакты. Для этого нужен аккаунт: в нём хранятся купленные файлы."],
  ["Выберите способ", "На странице заказа показаны способы, которые работают сейчас, и точная сумма."],
  ["Сделайте перевод", "Переведите деньги в приложении своего банка и нажмите «Сообщить о переводе»."],
  ["Дождитесь проверки", "Мы увидим зачисление в банке, откроем файлы и отправим письмо."],
];

export default function PaymentInfoPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20">
      <h1>Как оплатить выкройку</h1>
      <p className="mt-5 text-lg text-brand-500 max-w-2xl">
        Оплата идёт переводом. Цены указаны в сомах, за получение файлов доплачивать не нужно.
      </p>

      <ol className="mt-12 grid sm:grid-cols-2 gap-x-10 gap-y-8">
        {STEPS.map(([title, text], i) => (
          <li key={title} className="border-t-4 border-tape pt-4">
            <h2 className="text-xl">
              {i + 1}. {title}
            </h2>
            <p className="mt-2 text-brand-500">{text}</p>
          </li>
        ))}
      </ol>

      <div className="mt-16 grid md:grid-cols-2 gap-5">
        <section className="rounded-xl bg-brand-ivory p-7">
          <h2 className="text-2xl">Вы в Кыргызстане</h2>
          <p className="mt-3 text-brand-500">Отсканируйте QR-код в приложении банка и переведите сумму в сомах.</p>
        </section>
        <section className="rounded-xl bg-brand-ivory p-7">
          <h2 className="text-2xl">Вы в другой стране</h2>
          <p className="mt-3 text-brand-500">
            Переведите деньги на карту Visa. Такой перевод доступен не для каждой карты и страны, а банк может взять комиссию: уточните это
            у своего банка до отправки.
          </p>
        </section>
      </div>

      <section className="mt-16 max-w-3xl space-y-7">
        <div>
          <h2 className="text-2xl">Почему скриншота недостаточно</h2>
          <p className="mt-2 text-brand-500">
            Файлы открываются только после зачисления денег на счёт. Скриншот или квитанция помогают найти перевод, но не заменяют его.
          </p>
        </div>
        <div>
          <h2 className="text-2xl">Где брать реквизиты</h2>
          <p className="mt-2 text-brand-500">
            Только на странице своего заказа в личном кабинете. Мы не присылаем реквизиты в письмах и сообщениях и никогда не просим CVV, PIN
            и коды из SMS.
          </p>
        </div>
        <div>
          <h2 className="text-2xl">Деньги ушли, а файлы не открылись</h2>
          <p className="mt-2 text-brand-500">
            Напишите нам{" "}
            <a className="underline" href={LEGAL_CONFIG.social.telegram} target="_blank" rel="noopener noreferrer">
              в Telegram
            </a>{" "}
            и укажите номер заказа и операции. Мы отвечаем {LEGAL_CONFIG.support.hours}. Условия возврата описаны{" "}
            <Link href={LEGAL_CONFIG.routes.returns} className="underline">
              в правилах
            </Link>
            .
          </p>
        </div>
      </section>

      <Link href="/catalog" className="mt-12 inline-block">
        <Button size="lg">Выбрать выкройку</Button>
      </Link>
    </div>
  );
}
