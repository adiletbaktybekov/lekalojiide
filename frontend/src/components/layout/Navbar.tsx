"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ShoppingBag,
  User,
  Menu,
  X,
  Search,
  BookOpen,
  Download,
  LogOut,
  ShieldCheck,
  Scissors,
  Ruler,
  ChevronDown,
  Heart,
} from "lucide-react";
import { useAuth } from "../../lib/auth-context";
import { useCart } from "../../lib/cart-context";
import { useFavorites } from "../../lib/favorites-context";
import { Logo } from "../ui/Logo";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { itemsCount } = useCart();
  const { favoritesCount } = useFavorites();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [currentSearch, setCurrentSearch] = useState<string>("");
  const userMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function updateSearch() {
      if (typeof window !== "undefined") {
        setCurrentSearch(window.location.search);
      }
    }
    updateSearch();
    window.addEventListener("popstate", updateSearch);
    return () => window.removeEventListener("popstate", updateSearch);
  }, [pathname]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchValue.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    if (q) {
      router.push(`/catalog?search=${encodeURIComponent(q)}`);
    } else {
      router.push("/catalog");
    }
  };

  const isLinkActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href.startsWith("/#")) return false;

    const sp = new URLSearchParams(currentSearch);
    const currentCategory = sp.get("categorySlug") || sp.get("category") || "";
    const isNew = sp.get("isNew") === "true";
    const isBestseller = sp.get("isBestseller") === "true";

    if (href === "/catalog") {
      return pathname === "/catalog" && !currentCategory && !isNew && !isBestseller;
    }
    if (href.includes("categorySlug=platya") || href.includes("categorySlug=plate")) {
      return pathname === "/catalog" && (currentCategory === "platya" || currentCategory === "plate");
    }
    if (href.includes("isNew=true")) {
      return pathname === "/catalog" && isNew;
    }
    if (href.includes("isBestseller=true")) {
      return pathname === "/catalog" && isBestseller;
    }
    return pathname === href;
  };

  const navLinks = [
    { href: "/catalog", label: "Каталог", testId: "nav-catalog" },
    { href: "/catalog?categorySlug=plate", label: "Платья", testId: "nav-dresses" },
    { href: "/catalog?isNew=true", label: "Новинки", testId: "nav-new" },
    { href: "/payment", label: "Как оплатить", testId: "nav-payment" },
    { href: "/delivery", label: "Печать", testId: "nav-delivery" },
    { href: "/contacts", label: "Контакты", testId: "nav-contacts" },
  ];

  return (
    <header className="sticky top-0 z-50 bg-white border-b-2 border-brand-chocolate">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-[68px] sm:h-[76px] gap-4">
          {/* Brand Logo */}
          <div className="shrink-0 py-1">
            <div className="sm:hidden">
              <Logo variant="horizontal" size="sm" />
            </div>
            <div className="hidden sm:block">
              <Logo variant="horizontal" size="md" />
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-5 xl:space-x-7" aria-label="Основная навигация">
            {navLinks.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.testId}
                  href={link.href}
                  data-testid={link.testId}
                  onClick={() => {
                    if (link.href.includes("?")) {
                      setCurrentSearch(link.href.slice(link.href.indexOf("?")));
                    } else {
                      setCurrentSearch("");
                    }
                  }}
                  className={`relative text-base transition-colors whitespace-nowrap py-2 ${
                    active
                      ? "text-brand-chocolate font-semibold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[4px] after:bg-tape"
                      : "text-brand-chocolate hover:text-brand-rose font-medium"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Area */}
          <div className="flex items-center space-x-1 sm:space-x-2 shrink-0">
            {/* Desktop Quick Search */}
            <div className="hidden sm:flex items-center">
              {searchOpen ? (
                <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                  <Search className="w-4 h-4 text-brand-taupe absolute left-3 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                    placeholder="Найти выкройку"
                    className="w-44 lg:w-56 pl-9 pr-8 py-1.5 text-xs bg-brand-ivory border border-brand-300 rounded-full text-brand-chocolate placeholder-brand-taupe focus:outline-none focus:bg-white focus:border-brand-chocolate transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchValue("");
                    }}
                    className="absolute right-2.5 text-brand-taupe hover:text-brand-chocolate"
                    aria-label="Закрыть поиск"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  data-testid="nav-search"
                  onClick={() => setSearchOpen(true)}
                  className="p-2 text-brand-chocolate hover:text-brand-chocolate hover:bg-brand-ivory transition-colors rounded-full"
                  aria-label="Поиск по каталогу"
                  title="Поиск выкроек"
                >
                  <Search className="w-[22px] h-[22px] stroke-[1.6]" />
                </button>
              )}
            </div>

            {/* Favorites */}
            <Link
              href="/favorites"
              data-testid="nav-favorites"
              className={`relative min-w-[44px] min-h-[44px] flex items-center justify-center transition-colors rounded-full hover:bg-brand-ivory ${
                pathname === "/favorites"
                  ? "text-brand-rose bg-brand-ivory"
                  : "text-brand-chocolate hover:text-brand-chocolate"
              }`}
              aria-label="Избранное"
              title="Избранное"
            >
              <Heart className={`w-[22px] h-[22px] ${favoritesCount > 0 ? "text-brand-rose fill-brand-rose/15 stroke-[1.7]" : "stroke-[1.6]"}`} />
              {favoritesCount > 0 && (
                <span
                  data-testid="nav-favorites-count"
                  className="absolute top-0.5 right-0 flex items-center justify-center min-w-[19px] h-[19px] px-1 text-xs leading-none font-bold text-brand-chocolate bg-tape rounded-full"
                >
                  {favoritesCount}
                </span>
              )}
            </Link>

            {/* Cart */}
            <Link
              href="/cart"
              data-testid="nav-cart"
              className={`relative min-w-[44px] min-h-[44px] flex items-center justify-center transition-colors rounded-full hover:bg-brand-ivory ${
                pathname === "/cart"
                  ? "text-brand-rose bg-brand-ivory"
                  : "text-brand-chocolate hover:text-brand-chocolate"
              }`}
              aria-label="Корзина"
              title="Корзина"
            >
              <ShoppingBag className="w-[22px] h-[22px] stroke-[1.6]" />
              {itemsCount > 0 && (
                <span className="absolute top-0.5 right-0 flex items-center justify-center min-w-[19px] h-[19px] px-1 text-xs leading-none font-bold text-brand-chocolate bg-tape rounded-full">
                  {itemsCount}
                </span>
              )}
            </Link>

            {/* Auth / Cabinet */}
            {user ? (
              <div className="relative hidden sm:block" ref={userMenuRef}>
                <button
                  type="button"
                  data-testid="nav-auth-user"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  className="flex items-center space-x-1.5 text-xs sm:text-sm text-brand-chocolate py-1.5 px-3 rounded-full bg-brand-ivory hover:bg-brand-100 border border-brand-beige focus:outline-none transition-colors"
                  aria-expanded={userMenuOpen}
                  aria-label="Личный кабинет"
                >
                  <User className="w-3.5 h-3.5 stroke-[1.7] text-brand-rose" />
                  <span className="font-medium truncate max-w-[110px]">
                    {user?.firstName || user?.email?.split("@")?.[0] || "Кабинет"}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 text-brand-taupe transition-transform ${userMenuOpen ? "rotate-180" : ""}`} />
                </button>

                {/* Dropdown Menu */}
                {userMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-60 z-50 bg-white border border-brand-beige rounded-lg shadow-cardHover py-2 text-sm">
                    <div className="px-4 py-2 border-b border-brand-100 mb-1">
                      <p className="font-medium text-brand-chocolate truncate">
                        {user.firstName ? `${user.firstName} ${user.lastName || ""}`.trim() : "Личный кабинет"}
                      </p>
                      <p className="text-xs text-brand-taupe truncate">{user.email}</p>
                    </div>

                    {user.role === "ADMIN" && (
                      <div className="pb-1 mb-1 border-b border-brand-100">
                        <Link
                          href="/admin"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-2.5 px-4 py-2.5 text-brand-chocolate bg-brand-ivory hover:bg-brand-100 font-medium transition-colors"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-brand-rose" />
                          <span>Панель администратора</span>
                        </Link>
                        <Link
                          href="/admin/constructor"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-2.5 px-4 py-2.5 text-brand-graphite hover:bg-brand-ivory transition-colors"
                        >
                          <Scissors className="w-3.5 h-3.5 text-brand-taupe" />
                          <span>Конструктор лекал</span>
                        </Link>
                        <Link
                          href="/admin/measurements"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-2.5 px-4 py-2.5 text-brand-graphite hover:bg-brand-ivory transition-colors"
                        >
                          <Ruler className="w-3.5 h-3.5 text-brand-taupe" />
                          <span>Индивидуальные мерки</span>
                        </Link>
                      </div>
                    )}

                    <Link
                      href="/cabinet"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center space-x-2.5 px-4 py-2.5 text-brand-graphite hover:bg-brand-ivory hover:text-brand-chocolate transition-colors"
                    >
                      <User className="w-3.5 h-3.5 text-brand-taupe" />
                      <span>Обзор и заказы</span>
                    </Link>
                    <Link
                      href="/cabinet/library"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center space-x-2.5 px-4 py-2.5 text-brand-graphite hover:bg-brand-ivory hover:text-brand-chocolate transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-brand-taupe" />
                      <span>Библиотека выкроек</span>
                    </Link>
                    <Link
                      href="/cabinet/downloads"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center space-x-2.5 px-4 py-2.5 text-brand-graphite hover:bg-brand-ivory hover:text-brand-chocolate transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-brand-taupe" />
                      <span>Центр скачивания PDF</span>
                    </Link>
                    <Link
                      href="/cabinet/measurements"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center space-x-2.5 px-4 py-2.5 text-brand-graphite hover:bg-brand-ivory hover:text-brand-chocolate transition-colors"
                    >
                      <Ruler className="w-3.5 h-3.5 text-brand-taupe" />
                      <span>Мои мерки</span>
                    </Link>

                    <div className="mt-1 pt-1 border-t border-brand-100">
                      <button
                        type="button"
                        data-testid="nav-logout-btn"
                        onClick={async () => {
                          setUserMenuOpen(false);
                          await logout();
                        }}
                        className="flex items-center space-x-2.5 w-full text-left px-4 py-2 text-red-600 hover:bg-red-50/60 transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Выйти</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                data-testid="nav-login"
                className="hidden sm:inline-flex items-center space-x-1.5 text-xs sm:text-sm text-brand-chocolate py-1.5 px-3.5 rounded-full border border-brand-300 hover:border-brand-chocolate hover:bg-brand-ivory transition-colors"
                title="Войти в личный кабинет"
              >
                <User className="w-3.5 h-3.5 stroke-[1.6]" />
                <span className="font-medium">Войти</span>
              </Link>
            )}

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              data-testid="nav-mobile-toggle"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-brand-graphite hover:text-brand-chocolate hover:bg-brand-ivory rounded-full transition-colors"
              aria-label="Меню"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5 stroke-[1.6]" /> : <Menu className="w-5 h-5 stroke-[1.6]" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-brand-beige shadow-lg px-4 pt-4 pb-6 space-y-4">
          {/* Mobile Search */}
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 text-brand-taupe absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Платье, юбка, жакет"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-brand-ivory border border-brand-beige rounded-md text-brand-chocolate placeholder-brand-taupe focus:outline-none focus:bg-white focus:border-brand-chocolate"
            />
          </form>

          {/* Nav Links */}
          <div className="space-y-0.5">
            {navLinks.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={`mobile-${link.testId}`}
                  href={link.href}
                  data-testid={`mobile-${link.testId}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between text-sm py-2.5 px-2 rounded-md transition-colors ${
                    active
                      ? "bg-brand-ivory text-brand-chocolate font-medium"
                      : "text-brand-graphite/90 hover:bg-brand-ivory"
                  }`}
                >
                  <span>{link.label}</span>
                </Link>
              );
            })}

            <Link
              href="/favorites"
              data-testid="nav-mobile-favorites"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between text-sm text-brand-graphite/90 py-2.5 px-2 rounded-md hover:bg-brand-ivory"
            >
              <span>Избранное</span>
              {favoritesCount > 0 && (
                <span className="px-2 py-0.5 text-xs font-medium text-white bg-brand-rose rounded-full">
                  {favoritesCount}
                </span>
              )}
            </Link>

            <Link
              href="/cart"
              data-testid="nav-mobile-cart"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between text-sm text-brand-graphite/90 py-2.5 px-2 rounded-md hover:bg-brand-ivory"
            >
              <span>Корзина</span>
              {itemsCount > 0 && (
                <span className="px-2 py-0.5 text-xs font-medium text-white bg-brand-rose rounded-full">
                  {itemsCount}
                </span>
              )}
            </Link>

            <div className="pt-2 mt-1 border-t border-brand-beige grid grid-cols-2 gap-1.5 text-sm text-brand-500">
              <Link
                href="/about"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2.5 px-2 rounded hover:bg-brand-ivory hover:text-brand-chocolate"
              >
                О нас
              </Link>
              <Link
                href="/returns"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2.5 px-2 rounded hover:bg-brand-ivory hover:text-brand-chocolate"
              >
                Возврат
              </Link>
              <Link
                href="/terms"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2.5 px-2 rounded hover:bg-brand-ivory hover:text-brand-chocolate"
              >
                Оферта
              </Link>
              <Link
                href="/privacy"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2.5 px-2 rounded hover:bg-brand-ivory hover:text-brand-chocolate"
              >
                Конфиденциальность
              </Link>
            </div>
          </div>

          {/* Account section */}
          {user ? (
            <div className="pt-3 border-t border-brand-beige space-y-1">
              <div className="px-2 pb-1.5 text-xs text-brand-taupe">
                Аккаунт: <span className="text-brand-chocolate font-medium">{user.email}</span>
              </div>
              {user.role === "ADMIN" && (
                <div className="space-y-1 pb-2">
                  <Link
                    href="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center space-x-2 text-sm text-brand-chocolate bg-brand-ivory px-3 py-2 rounded-md font-medium border border-brand-beige"
                  >
                    <ShieldCheck className="w-4 h-4 text-brand-rose" />
                    <span>Панель администратора</span>
                  </Link>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/admin/constructor"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-center space-x-1.5 text-xs text-brand-chocolate bg-white px-3 py-2 rounded-md border border-brand-beige"
                    >
                      <Scissors className="w-3.5 h-3.5 text-brand-rose" />
                      <span>Конструктор</span>
                    </Link>
                    <Link
                      href="/admin/measurements"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-center space-x-1.5 text-xs text-brand-chocolate bg-white px-3 py-2 rounded-md border border-brand-beige"
                    >
                      <Ruler className="w-3.5 h-3.5 text-brand-rose" />
                      <span>Мерки</span>
                    </Link>
                  </div>
                </div>
              )}
              <Link
                href="/cabinet"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm text-brand-graphite py-2 px-2 rounded-md hover:bg-brand-ivory"
              >
                Личный кабинет
              </Link>
              <Link
                href="/cabinet/library"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm text-brand-graphite py-2 px-2 rounded-md hover:bg-brand-ivory"
              >
                Библиотека выкроек
              </Link>
              <Link
                href="/cabinet/downloads"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm text-brand-graphite py-2 px-2 rounded-md hover:bg-brand-ivory"
              >
                Центр скачивания PDF
              </Link>
              <Link
                href="/cabinet/measurements"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm text-brand-graphite py-2 px-2 rounded-md hover:bg-brand-ivory"
              >
                Мои мерки
              </Link>
              <button
                type="button"
                data-testid="nav-mobile-logout-btn"
                onClick={async () => {
                  setMobileMenuOpen(false);
                  await logout();
                }}
                className="block w-full text-left text-sm text-red-600 py-2.5 px-2 rounded-md hover:bg-red-50/60"
              >
                Выйти из профиля
              </button>
            </div>
          ) : (
            <div className="pt-3 border-t border-brand-beige grid grid-cols-2 gap-2.5">
              <Link
                href="/login"
                data-testid="nav-mobile-login"
                onClick={() => setMobileMenuOpen(false)}
                className="text-center py-2.5 bg-brand-rose hover:bg-brand-roseHover text-white rounded-md text-sm font-medium transition-colors"
              >
                Войти
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="text-center py-2.5 border border-brand-300 text-brand-chocolate hover:bg-brand-ivory rounded-md text-sm font-medium transition-colors"
              >
                Регистрация
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
