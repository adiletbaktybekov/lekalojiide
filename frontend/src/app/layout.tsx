import "./globals.css";
import type { Metadata } from "next";
import localFont from "next/font/local";
import { Navbar } from "../components/layout/Navbar";
import { Footer } from "../components/layout/Footer";
import { AuthProvider } from "../lib/auth-context";
import { CartProvider } from "../lib/cart-context";
import { FavoritesProvider } from "../lib/favorites-context";
import { LEGAL_CONFIG } from "../config/legal";
import { resolvePublicSiteUrl } from "../lib/site-url";

// Onest (SIL OFL) лежит в репозитории: сборка не зависит от Google Fonts.
// Отдельные файлы нужны для кыргызских букв ң, ө, ү.
const onest = localFont({
  src: "../fonts/onest-cyrillic-wght-normal.woff2",
  variable: "--font-onest-cyr",
  display: "swap",
  weight: "100 900",
  adjustFontFallback: false,
});
const onestLatin = localFont({
  src: "../fonts/onest-latin-wght-normal.woff2",
  variable: "--font-onest-lat",
  display: "swap",
  weight: "100 900",
  adjustFontFallback: false,
});
const onestExt = localFont({
  src: "../fonts/onest-cyrillic-ext-wght-normal.woff2",
  variable: "--font-onest-ext",
  display: "swap",
  weight: "100 900",
  adjustFontFallback: false,
  preload: false,
});

const siteUrl = resolvePublicSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${LEGAL_CONFIG.brandName} — ВЫКРОЙКИ ОНЛАЙН • Твоя идея. Твоя форма.`,
    template: `%s | ${LEGAL_CONFIG.brandName}`,
  },
  description:
    `${LEGAL_CONFIG.brandName} — онлайн-магазин современных выкроек одежды в PDF для самостоятельного пошива. Твоя идея. Твоя форма. Выкройки с припусками на швы, подробные инструкции, форматы A4 и плоттер. Оплата в KGS (сом).`,
  keywords: [
    LEGAL_CONFIG.brandName,
    "выкройки онлайн",
    "выкройки",
    "выкройки одежды",
    "цифровые выкройки PDF",
    "купить выкройки",
    "лекала женской одежды",
    "выкройки платьев",
    "выкройки Бишкек",
    "выкройки Кыргызстан",
    "Твоя идея. Твоя форма.",
  ],
  authors: [{ name: LEGAL_CONFIG.brandName }],
  creator: LEGAL_CONFIG.brandName,
  publisher: LEGAL_CONFIG.brandName,
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    type: "website",
    locale: "ru_RU",
    url: siteUrl,
    siteName: LEGAL_CONFIG.brandName,
    title: `${LEGAL_CONFIG.brandName} — ВЫКРОЙКИ ОНЛАЙН • Твоя идея. Твоя форма.`,
    description:
      "Онлайн-магазин современных выкроек одежды в PDF для самостоятельного пошива. Твоя идея. Твоя форма. Точный крой, припуски на швы, форматы A4 и плоттер.",
  },
  twitter: {
    card: "summary_large_image",
    title: `${LEGAL_CONFIG.brandName} — ВЫКРОЙКИ ОНЛАЙН`,
    description:
      "Современные выкройки одежды в PDF для самостоятельного пошива. Твоя идея. Твоя форма.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru" className={`${onest.variable} ${onestLatin.variable} ${onestExt.variable}`}>
      <body className="antialiased flex flex-col min-h-screen text-brand-graphite bg-white selection:bg-tape selection:text-brand-chocolate">
        <AuthProvider>
          <FavoritesProvider>
            <CartProvider>
              <Navbar />
              <main className="flex-1">{children}</main>
              <Footer />
            </CartProvider>
          </FavoritesProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
