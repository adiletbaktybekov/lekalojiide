import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Product } from "../../types";
import { ArrowUpRight, Heart, Scissors } from "lucide-react";
import { useFavorites } from "../../lib/favorites-context";
import { isDeprecatedStorageUrl } from "../../lib/image-url";

interface ProductCardProps {
  product: Product;
  priority?: boolean;
}

const DIFFICULTY_SHORT: Record<string, string> = {
  BEGINNER: "Начинающий",
  INTERMEDIATE: "Средний",
  ADVANCED: "Продвинутый",
};

function resolveProductImageCandidates(product: Product): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];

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
      urls.push(trimmed);
    }
  };

  pushUrl(product.coverImage);

  if (Array.isArray(product.images)) {
    for (const img of product.images as any[]) {
      if (img && typeof img === "object" && img.isCover) {
        pushUrl(img);
      }
    }
    for (const img of product.images as any[]) {
      pushUrl(img);
    }
  }

  return urls;
}

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const liked = isFavorite(product.id);
  const imageCandidates = useMemo(() => resolveProductImageCandidates(product), [product]);
  const imageStateKey = `${product.id}::${imageCandidates.join("|")}`;
  const [imageState, setImageState] = useState<{ key: string; index: number }>({
    key: imageStateKey,
    index: 0,
  });

  // Синхронный сброс индекса при смене product.id или списка URL (без кадра со старым фото)
  const activeImageIndex = imageState.key === imageStateKey ? imageState.index : 0;
  const coverImageUrl = imageCandidates[activeImageIndex];

  const basePrice = product.basePrice ?? product.priceFromKgs ?? 0;
  const currentPrice =
    product.currentPrice ??
    (product.isDiscountActive && product.discountPrice ? product.discountPrice : basePrice);
  const isDiscount = Boolean(
    product.isDiscountActive && product.discountPrice && product.discountPrice < basePrice
  );
  const discountPercent =
    product.discountPercent ??
    (isDiscount ? Math.round(((basePrice - product.discountPrice!) / basePrice) * 100) : 0);

  const categoryName = (product.category as any)?.title || product.category?.name;
  const difficultyKey = product.difficulty || (product as any)?.difficultyLevel;
  const difficultyLabel = difficultyKey ? DIFFICULTY_SHORT[difficultyKey] : null;

  // Single refined badge
  let singleBadgeText: string | null = null;
  let singleBadgeClass = "bg-white/95 text-brand-chocolate border border-[#EAE4DC]";

  if (isDiscount) {
    singleBadgeText = `-${discountPercent}%`;
    singleBadgeClass = "bg-brand-rose text-white border border-brand-rose";
  } else if (product.isNew) {
    singleBadgeText = "Новинка";
    singleBadgeClass = "bg-white/95 text-brand-chocolate border border-[#EAE4DC]";
  } else if (product.isBestseller) {
    singleBadgeText = "Хит";
    singleBadgeClass = "bg-[#F5EFE7]/95 text-brand-chocolate border border-[#E5DCCF]";
  }

  return (
    <Link
      href={`/catalog/${product.slug}`}
      className="group flex flex-col transition-all duration-300"
    >
      {/* 1. Image container (aspect 3:4) */}
      <div className="relative aspect-[3/4] bg-[#F6F2EC] rounded-lg overflow-hidden border border-[#EFEAE3] group-hover:border-[#DCD3C7] transition-colors">
        {coverImageUrl ? (
          <img
            key={`${product.id}:${coverImageUrl}`}
            src={coverImageUrl}
            alt={product.title}
            className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500 ease-out"
            loading={priority ? "eager" : "lazy"}
            onError={() =>
              setImageState((prev) => ({
                key: imageStateKey,
                index: (prev.key === imageStateKey ? prev.index : 0) + 1,
              }))
            }
          />
        ) : (
          <div className="flex flex-col items-center justify-center p-6 text-center w-full h-full bg-gradient-to-b from-[#FAF7F2] to-[#F3ECE2]">
            <div className="w-12 h-12 rounded-full bg-white/90 border border-[#E6DDD1] flex items-center justify-center mb-3 shadow-2xs">
              <Scissors className="w-5 h-5 text-brand-rose stroke-[1.5]" />
            </div>
            <span className="text-[11px] font-serif tracking-widest uppercase text-brand-chocolate/80">
              LEKALO ZHIIDE
            </span>
            <span className="text-[10px] text-[#8C7E75] mt-1">
              Фото модели обновляется
            </span>
          </div>
        )}

        {/* Top-left badge */}
        {singleBadgeText && (
          <div className="absolute top-3 left-3 z-10">
            <span
              className={`inline-block px-2.5 py-0.5 text-[11px] font-medium tracking-tight rounded-full shadow-2xs backdrop-blur-xs ${singleBadgeClass}`}
            >
              {singleBadgeText}
            </span>
          </div>
        )}

        {/* Top-right favorite toggle button */}
        <button
          type="button"
          data-testid={`favorite-toggle-${product.slug}`}
          aria-label={liked ? "Удалить из избранного" : "Добавить в избранное"}
          aria-pressed={liked}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleFavorite(product);
          }}
          className={`absolute top-2.5 right-2.5 z-20 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-xs border transition-all ${
            liked
              ? "bg-white text-brand-rose border-brand-rose/40 shadow-xs"
              : "bg-white/90 text-brand-graphite/75 border-[#EAE4DC] hover:text-brand-rose hover:border-brand-rose/40"
          }`}
        >
          <Heart className={`w-4 h-4 ${liked ? "fill-brand-rose text-brand-rose" : "stroke-[1.7]"}`} />
        </button>

        {/* Subtle hover quick-open pill */}
        <div className="absolute bottom-3 right-3 z-10 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 hidden sm:flex items-center space-x-1 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs text-[11px] font-medium text-brand-chocolate shadow-xs border border-[#EAE4DC]">
          <span>Подробнее</span>
          <ArrowUpRight className="w-3 h-3 text-brand-rose" />
        </div>
      </div>

      {/* 2. Card Metadata */}
      <div className="pt-3 pb-1 flex flex-col flex-1 justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            {categoryName ? (
              <p className="text-[11px] text-[#8C7E75] truncate font-normal">
                {categoryName}
              </p>
            ) : (
              <span />
            )}
            {difficultyLabel && (
              <span className="text-[10px] text-[#A58E80] shrink-0">
                {difficultyLabel}
              </span>
            )}
          </div>
          <h3 className="text-sm font-medium text-brand-graphite group-hover:text-brand-chocolate transition-colors line-clamp-1 leading-snug">
            {product.title}
          </h3>
        </div>

        <div className="mt-1.5 flex items-baseline justify-between pt-0.5">
          <div className="flex items-baseline space-x-2">
            <span className="text-sm font-semibold text-brand-chocolate">
              {currentPrice > 0 ? `${currentPrice.toLocaleString("ru-RU")} KGS` : "Бесплатно"}
            </span>
            {isDiscount && (
              <span className="text-xs text-[#A58E80] line-through font-normal">
                {basePrice.toLocaleString("ru-RU")} KGS
              </span>
            )}
          </div>

          <span className="text-[11px] text-[#8C7E75] group-hover:text-brand-rose transition-colors">
            PDF · A4
          </span>
        </div>
      </div>
    </Link>
  );
}
