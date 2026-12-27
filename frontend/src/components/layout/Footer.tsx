import React from "react";
import Link from "next/link";
import { Instagram, MessageCircle, Send } from "lucide-react";
import { LEGAL_CONFIG } from "../../config/legal";
import { CATALOG_CATEGORIES } from "../../config/catalog-structure";
import { Logo } from "../ui/Logo";

const linkClass = "inline-block py-1.5 text-white/85 hover:text-tape transition-colors";

export function Footer() {
  return (
    <footer className="mt-auto bg-mat-deep text-white">
      <div className="tape-measure" aria-hidden="true" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <Logo variant="inverted" size="md" withSlogan />
            <p className="mt-5 max-w-xs text-sm text-white/80">
              Цифровые выкройки одежды в PDF. Цены в сомах.
            </p>
            <a
              href={LEGAL_CONFIG.social.telegram}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-block font-semibold underline underline-offset-4 hover:text-tape"
            >
              Написать в Telegram
            </a>
            <div className="mt-5 flex items-center space-x-3">
              <a
                href={LEGAL_CONFIG.social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="flex items-center justify-center w-10 h-10 rounded-full border border-white/30 text-white/85 hover:text-tape hover:border-tape transition-colors"
              >
                <Instagram className="w-4.5 h-4.5" />
              </a>
              <a
                href={LEGAL_CONFIG.social.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="flex items-center justify-center w-10 h-10 rounded-full border border-white/30 text-white/85 hover:text-tape hover:border-tape transition-colors"
              >
                <MessageCircle className="w-4.5 h-4.5" />
              </a>
              <a
                href={LEGAL_CONFIG.social.telegram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Telegram"
                className="flex items-center justify-center w-10 h-10 rounded-full border border-white/30 text-white/85 hover:text-tape hover:border-tape transition-colors"
              >
                <Send className="w-4.5 h-4.5" />
              </a>
            </div>
          </div>

          <nav className="lg:col-span-3" aria-label="Каталог">
            <p className="text-base font-semibold mb-2">Каталог</p>
            <ul className="text-sm">
              <li>
                <Link href="/catalog" className={linkClass}>
                  Все выкройки
                </Link>
              </li>
              {CATALOG_CATEGORIES.map((cat) => (
                <li key={cat.slug}>
                  <Link href={`/catalog?categorySlug=${cat.slug}`} className={linkClass}>
                    {cat.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav className="lg:col-span-3" aria-label="Покупателям">
            <p className="text-base font-semibold mb-2">Покупателям</p>
            <ul className="text-sm">
              <li><Link href="/cabinet" className={linkClass}>Мои заказы</Link></li>
              <li><Link href="/cabinet/library" className={linkClass}>Мои выкройки</Link></li>
              <li><Link href="/favorites" className={linkClass}>Избранное</Link></li>
              <li><Link href="/payment" className={linkClass}>Как оплатить</Link></li>
              <li><Link href="/returns" className={linkClass}>Возврат</Link></li>
            </ul>
          </nav>

          <nav className="lg:col-span-2" aria-label="О магазине">
            <p className="text-base font-semibold mb-2">О магазине</p>
            <ul className="text-sm">
              <li><Link href="/about" className={linkClass}>О нас</Link></li>
              <li><Link href="/contacts" className={linkClass}>Контакты</Link></li>
              <li><Link href="/terms" className={linkClass}>Публичная оферта</Link></li>
              <li><Link href="/privacy" className={linkClass}>Конфиденциальность</Link></li>
            </ul>
          </nav>
        </div>
        <p className="mt-12 pt-6 border-t border-white/20 text-sm text-white/70">
          © {new Date().getFullYear()} {LEGAL_CONFIG.brandName}
        </p>
      </div>
    </footer>
  );
}
