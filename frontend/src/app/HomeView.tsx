"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Product } from "../types";
import { api } from "../lib/api";
import { ProductCard } from "../components/catalog/ProductCard";
import { Button } from "../components/ui/Button";
import { isDeprecatedStorageUrl } from "../lib/image-url";
import { CATALOG_CATEGORIES } from "../config/catalog-structure";
import { GarmentArt, GradedPatternSheet, resolveGarmentKind } from "../components/ui/GarmentArt";
import { ArrowRight } from "lucide-react";

function collectUniqueImageUrls(items: Array<unknown>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  const pushUrl = (val: unknown) => {
    const raw =
      typeof val === "string"
        ? val
        : val && typeof val === "object" && typeof (val as any).imageUrl === "string"
        ? (val as any).imageUrl
        : "";
    const trimmed = raw.trim();
    if (trimmed && !isDeprecatedStorageUrl(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      result.push(trimmed);
    }
  };

  for (const item of items) {
    if (Array.isArray(item)) {
      // Prioritize cover images inside arrays first, then preserve order
      for (const entry of item) {
        if (entry && typeof entry === "object" && (entry as any).isCover) {
          pushUrl(entry);
        }
      }
      for (const entry of item) {
        pushUrl(entry);
      }
    } else {
      pushUrl(item);
    }
  }

  return result;
}

export interface HomepageConfigState {
  heroFeatured?: {
    isEnabled: boolean;
    isVisible: boolean;
    productId?: string | null;
    badge?: string;
    title?: string;
    subtitle?: string;
    description?: string;
    imageUrl?: string;
    buttonText?: string;
    buttonLink?: string;
    basePrice?: number;
    bundlePrice?: number | null;
    product?: {
      id?: string;
      title?: string;
      slug?: string;
      basePrice?: number;
      currentPrice?: number;
      bundlePrice?: number | null;
      coverImage?: string | null;
      images?: string[];
      categoryTitle?: string;
    } | null;
  };
  newArrivals?: {
    isEnabled: boolean;
    title?: string;
    subtitle?: string;
  };
  bestsellers?: {
    isEnabled: boolean;
    title?: string;
    subtitle?: string;
  };
}

const STEPS = [
  {
    title: "Выберите модель и размер",
    desc: "В карточке указаны доступные размеры, ростовки, ткань и сложность пошива.",
  },
  {
    title: "Оплатите переводом",
    desc: "После оформления заказа покажем сумму и реквизиты. Способы оплаты видны в заказе.",
  },
  {
    title: "Получите PDF в кабинете",
    desc: "Откроем файлы, как только увидим зачисление в банке. Пришлём письмо.",
  },
  {
    title: "Распечатайте в масштабе 100%",
    desc: "Измерьте контрольный квадрат линейкой: если 10 × 10 см, можно кроить.",
  },
];

interface HomeViewProps {
  initialProducts?: Product[] | null;
  initialHomepageConfig?: HomepageConfigState | null;
}

export function HomeView({
  initialProducts = null,
  initialHomepageConfig = null,
}: HomeViewProps) {
  const router = useRouter();
  const hasInitialProducts = Array.isArray(initialProducts);
  const [products, setProducts] = useState<Product[]>(
    hasInitialProducts ? initialProducts : []
  );
  const [homepageConfig, setHomepageConfig] = useState<HomepageConfigState | null>(
    initialHomepageConfig ?? null
  );
  const [isLoading, setIsLoading] = useState<boolean>(!hasInitialProducts);
  const [activeTab, setActiveTab] = useState<"all" | "dresses" | "bottoms" | "new">("all");
  const [heroImgState, setHeroImgState] = useState<{ key: string; index: number }>({
    key: "",
    index: 0,
  });

  useEffect(() => {
    // Если SSR уже передал и каталог, и конфигурацию главной — не перезаписываем экран повторно
    if (hasInitialProducts && initialHomepageConfig) {
      return;
    }

    let cancelled = false;

    async function loadData() {
      try {
        const [prodRes, homeRes] = await Promise.allSettled([
          hasInitialProducts
            ? Promise.resolve(null)
            : api.get<{ success: boolean; data: Product[] }>("/api/v1/catalog/products?limit=100"),
          initialHomepageConfig
            ? Promise.resolve(null)
            : api.get<{ success: boolean; data: HomepageConfigState }>("/api/v1/catalog/homepage"),
        ]);

        if (cancelled) return;

        if (!hasInitialProducts && prodRes.status === "fulfilled" && prodRes.value) {
          const rawProds: Product[] = Array.isArray(prodRes.value.data)
            ? prodRes.value.data
            : Array.isArray((prodRes.value as any)?.items)
            ? (prodRes.value as any).items
            : Array.isArray(prodRes.value)
            ? (prodRes.value as any)
            : [];
          setProducts(rawProds);
        }
        if (!initialHomepageConfig && homeRes.status === "fulfilled" && homeRes.value?.data) {
          setHomepageConfig(homeRes.value.data);
        }
      } catch (err) {
        console.warn("Failed to load homepage catalog data:", err);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    loadData();
    return () => {
      cancelled = true;
    };
  }, [hasInitialProducts, initialHomepageConfig]);

  const tabProducts = useMemo(() => {
    const list = products;
    if (activeTab === "dresses") {
      return list.filter((p) => {
        const cat = (p.category as any)?.slug || (p.category as any)?.title || "";
        return (
          cat.toLowerCase().includes("plat") ||
          p.title.toLowerCase().includes("платье") ||
          p.title.toLowerCase().includes("сарафан")
        );
      });
    }
    if (activeTab === "bottoms") {
      return list.filter((p) => {
        const cat = (p.category as any)?.slug || (p.category as any)?.title || "";
        return (
          cat.toLowerCase().includes("yubk") ||
          cat.toLowerCase().includes("bryuk") ||
          p.title.toLowerCase().includes("юбк") ||
          p.title.toLowerCase().includes("брюк")
        );
      });
    }
    if (activeTab === "new") {
      return list.filter((p) => p.isNew);
    }
    return list;
  }, [products, activeTab]);

  // Featured hero product: only use homepageConfig.heroFeatured if its linked product actually exists;
  // otherwise pick the first real product with a cover image so the hero never links to a 404 or broken image.
  const heroFeatured = homepageConfig?.heroFeatured;
  const hasValidHeroConfig = Boolean(heroFeatured?.isEnabled && heroFeatured?.product?.slug);
  const firstProductWithCover =
    products.find((p) => Boolean(p.coverImage)) || products[0] || null;
  const featuredProduct = hasValidHeroConfig ? heroFeatured!.product! : firstProductWithCover;

  // Блок «Выкройка недели» показываем, только если владелец включил его в админке и товар существует.
  const showFeatured = hasValidHeroConfig;

  const heroImageUrls = useMemo(() => {
    if (hasValidHeroConfig) {
      return collectUniqueImageUrls([
        heroFeatured?.imageUrl,
        featuredProduct?.coverImage,
        featuredProduct?.images,
      ]);
    }
    return collectUniqueImageUrls([
      featuredProduct?.coverImage,
      featuredProduct?.images,
    ]);
  }, [hasValidHeroConfig, heroFeatured?.imageUrl, featuredProduct]);

  const heroImageStateKey = `${featuredProduct?.id || "hero"}::${heroImageUrls.join("|")}`;
  const activeHeroImgIdx = heroImgState.key === heroImageStateKey ? heroImgState.index : 0;
  const currentHeroImageUrl = heroImageUrls[activeHeroImgIdx] || "";
  const heroProductLink = hasValidHeroConfig
    ? heroFeatured?.buttonLink || `/catalog/${featuredProduct!.slug}`
    : featuredProduct?.slug
    ? `/catalog/${featuredProduct.slug}`
    : "/catalog";
  const heroProductTitle = hasValidHeroConfig
    ? heroFeatured?.title || featuredProduct?.title || "Выбор редакции"
    : featuredProduct?.title || "Каталог выкроек";
  const heroProductPrice = hasValidHeroConfig
    ? heroFeatured?.basePrice ?? featuredProduct?.currentPrice ?? featuredProduct?.basePrice ?? 0
    : featuredProduct?.currentPrice ?? featuredProduct?.basePrice ?? 0;

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") || "").trim();
    router.push(q ? `/catalog?search=${encodeURIComponent(q)}` : "/catalog");
  };

  return (
    <div className="bg-white">
      <section className="cutting-mat text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 py-14 sm:py-20 lg:py-28">
            <h1 className="text-white text-[2.5rem] leading-[1.02] sm:text-6xl lg:text-7xl font-extrabold">
              Распечатайте выкройку дома и начните шить
            </h1>
            <p className="mt-6 text-lg sm:text-xl text-white/90 max-w-xl">
              Готовые PDF-лекала одежды по размеру и росту. Печатайте дома на листах A4 или в копицентре на плоттере.
            </p>
            <form onSubmit={handleSearch} role="search" className="mt-9 flex flex-col sm:flex-row gap-3 max-w-xl">
              <label htmlFor="home-search" className="sr-only">
                Найти выкройку
              </label>
              <input
                id="home-search"
                name="q"
                type="search"
                placeholder="Платье, юбка, жакет"
                className="flex-1 min-h-[56px] px-5 rounded-md bg-white text-brand-chocolate text-base placeholder-brand-taupe"
              />
              <button
                type="submit"
                className="min-h-[56px] px-8 rounded-md bg-tape text-brand-chocolate text-base font-bold hover:bg-tape-deep transition-colors"
              >
                Найти выкройку
              </button>
            </form>
            <Link
              href="/catalog"
              className="mt-6 inline-flex items-center gap-2 text-base font-semibold text-white underline underline-offset-4 decoration-2 hover:text-tape"
            >
              Смотреть весь каталог
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </Link>
          </div>
          <div className="hidden lg:block lg:col-span-5 self-end">
            <GradedPatternSheet className="w-full max-h-[620px] " />
          </div>
        </div>
      </section>
      <div className="tape-measure" aria-hidden="true" />

      <section className="py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2>Что будем шить?</h2>
          <div className="mt-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
            {CATALOG_CATEGORIES.map((cat) => (
              <Link
                key={cat.slug}
                href={`/catalog?categorySlug=${cat.slug}`}
                className="group rounded-lg bg-brand-ivory hover:bg-mat text-mat hover:text-white transition-colors p-4 sm:p-5 flex flex-col"
              >
                <GarmentArt kind={resolveGarmentKind(cat.slug, cat.title)} className="h-28 sm:h-32 mx-auto" />
                <span className="mt-5 text-base font-semibold leading-snug text-brand-chocolate group-hover:text-white">
                  {cat.title}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {showFeatured && (
        <section className="pb-14 sm:pb-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <Link
              href={heroProductLink}
              className="group grid md:grid-cols-2 rounded-xl overflow-hidden bg-tape-soft text-brand-chocolate"
            >
              <div className="aspect-[4/3] md:aspect-auto md:min-h-[420px] bg-mat-soft text-mat flex items-center justify-center overflow-hidden">
                {currentHeroImageUrl ? (
                  <img
                    key={currentHeroImageUrl}
                    src={currentHeroImageUrl}
                    alt={heroProductTitle}
                    onError={() =>
                      setHeroImgState((prev) => ({
                        key: heroImageStateKey,
                        index: (prev.key === heroImageStateKey ? prev.index : 0) + 1,
                      }))
                    }
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <GarmentArt
                    kind={resolveGarmentKind((featuredProduct as any)?.categoryTitle, heroProductTitle)}
                    className="h-3/5 max-h-72"
                  />
                )}
              </div>
              <div className="p-7 sm:p-12 flex flex-col justify-center">
                <p className="text-sm font-semibold text-brand-500">{heroFeatured?.badge || "Выкройка недели"}</p>
                <h2 className="mt-3 text-3xl sm:text-4xl">{heroProductTitle}</h2>
                {heroFeatured?.description && <p className="mt-4 text-base">{heroFeatured.description}</p>}
                {Number(heroProductPrice) > 0 && (
                  <p className="mt-6 text-2xl font-bold">{Number(heroProductPrice).toLocaleString("ru-RU")} сом</p>
                )}
                <span className="mt-7 inline-flex self-start items-center min-h-[54px] px-7 rounded-md bg-brand-chocolate text-white text-base font-semibold group-hover:bg-mat transition-colors">
                  Открыть выкройку
                </span>
              </div>
            </Link>
          </div>
        </section>
      )}

      <section className="pb-16 sm:pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
            <h2>Выкройки в каталоге</h2>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Подборка">
              {(
                [
                  ["all", "Все"],
                  ["dresses", "Платья"],
                  ["bottoms", "Юбки и брюки"],
                  ["new", "Новинки"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={activeTab === key}
                  onClick={() => setActiveTab(key)}
                  className={`min-h-[44px] px-4 rounded-md text-sm font-semibold transition-colors ${
                    activeTab === key
                      ? "bg-brand-chocolate text-white"
                      : "bg-brand-ivory text-brand-chocolate hover:bg-brand-beige"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-10 sm:gap-x-6" aria-busy="true">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx}>
                  <div className="aspect-[3/4] rounded-lg bg-brand-100 animate-pulse" />
                  <div className="h-5 w-3/4 bg-brand-100 rounded mt-4 animate-pulse" />
                </div>
              ))}
            </div>
          ) : tabProducts.length > 0 ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-10 sm:gap-x-6">
              {tabProducts.map((product, index) => (
                <ProductCard key={product.id} product={product} priority={index < 4} />
              ))}
            </div>
          ) : (
            <div className="rounded-lg bg-brand-ivory p-8 sm:p-12">
              <h3>{activeTab === "all" ? "Каталог пополняется" : "В этой подборке пока пусто"}</h3>
              <p className="mt-2 text-brand-taupe">
                {activeTab === "all"
                  ? "Новые выкройки появятся здесь, как только мы их опубликуем."
                  : "Посмотрите все выкройки, которые есть сейчас."}
              </p>
              {activeTab !== "all" && (
                <Button className="mt-5" onClick={() => setActiveTab("all")}>
                  Показать все выкройки
                </Button>
              )}
            </div>
          )}

          {tabProducts.length > 0 && (
            <Link href="/catalog" className="mt-12 inline-block">
              <Button variant="outline" size="lg">
                Открыть весь каталог
              </Button>
            </Link>
          )}
        </div>
      </section>

      <section id="how-it-works" className="bg-brand-ivory py-16 sm:py-24 scroll-mt-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 lg:gap-16">
          <div className="lg:col-span-4">
            <h2>От заказа до раскроя</h2>
            <p className="mt-4 text-brand-taupe">
              Файлы хранятся в вашем кабинете: если лист испортился, распечатайте его ещё раз.
            </p>
            <Link href="/delivery" className="mt-6 inline-block font-semibold underline underline-offset-4 decoration-2">
              Как правильно распечатать
            </Link>
          </div>
          <ol className="lg:col-span-8 divide-y-2 divide-brand-300 border-y-2 border-brand-300">
            {STEPS.map((step, index) => (
              <li key={step.title} className="py-6 sm:py-7 grid grid-cols-[3rem_1fr] sm:grid-cols-[5rem_1fr] gap-x-3">
                <span className="text-3xl sm:text-4xl font-extrabold leading-none text-brand-rose" aria-hidden="true">
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-xl sm:text-2xl">{step.title}</h3>
                  <p className="mt-1.5 text-brand-500">{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-2 gap-5">
          <div className="rounded-xl bg-brand-ivory p-7 sm:p-10">
            <h2 className="text-2xl sm:text-3xl">A4: печать дома</h2>
            <p className="mt-3 text-brand-500">
              Выкройка разбита на обычные листы с метками для склейки. Печатайте без подгонки под страницу.
            </p>
            <svg viewBox="0 0 320 150" className="mt-8 w-full max-w-sm text-mat" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {[0, 1, 2, 3].map((c) => [0, 1].map((r) => <rect key={`${c}-${r}`} x={4 + c * 78} y={4 + r * 72} width="74" height="68" />))}
              <path d="M40 130 C70 60 120 120 160 60 C200 10 250 40 285 24 L296 120 Z" stroke="#F2C01F" strokeWidth="4" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="rounded-xl bg-brand-ivory p-7 sm:p-10">
            <h2 className="text-2xl sm:text-3xl">Плоттер: печать в копицентре</h2>
            <p className="mt-3 text-brand-500">
              Один длинный лист шириной 900 мм, клеить ничего не нужно. Отправьте файл в любой копицентр с плоттером.
            </p>
            <svg viewBox="0 0 320 150" className="mt-8 w-full max-w-sm text-mat" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M28 6 H316 V146 H28" />
              <ellipse cx="28" cy="76" rx="16" ry="70" />
              <ellipse cx="28" cy="76" rx="5" ry="22" />
              <path d="M70 130 C100 60 140 120 176 60 C210 10 256 40 288 24 L300 120 Z" stroke="#F2C01F" strokeWidth="4" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </section>
    </div>
  );
}
