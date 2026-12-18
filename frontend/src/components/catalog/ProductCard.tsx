import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Product } from "../../types";
import { Heart } from "lucide-react";
import { GarmentArt, resolveGarmentKind } from "../ui/GarmentArt";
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
  let singleBadgeClass = "bg-white text-brand-chocolate";

  if (isDiscount) {
    singleBadgeText = `-${discountPercent}%`;
    singleBadgeClass = "bg-tape text-brand-chocolate";
  } else if (product.isNew) {
    singleBadgeText = "Новинка";
  } else if (product.isBestseller) {
    singleBadgeText = "Хит";
  }

  return (
    <Link
      href={`/catalog/${product.slug}`}
      className="group flex flex-col"
    >
      {/* 1. Image container (aspect 3:4) */}
      <div className="relative aspect-[3/4] bg-mat-soft rounded-lg overflow-hidden">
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
          <div className="flex flex-col items-center justify-center w-full h-full p-5 text-center text-mat">
            <GarmentArt
              kind={resolveGarmentKind(product.category?.slug, categoryName, product.title)}
              className="w-3/5 max-h-[68%]"
            />
            <span className="mt-4 text-xs text-brand-taupe">Фото модели обновляется</span>
          </div>
        )}

        {/* Top-left badge */}
        {singleBadgeText && (
          <div className="absolute top-3 left-3 z-10">
            <span
              className={`inline-block px-2.5 py-1 text-xs font-semibold rounded-sm ${singleBadgeClass}`}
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
          className={`absolute top-1.5 right-1.5 z-20 w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
            liked
              ? "bg-white text-brand-rose"
              : "bg-white/85 text-brand-chocolate hover:text-brand-rose"
          }`}
        >
          <Heart className={`w-5 h-5 ${liked ? "fill-brand-rose text-brand-rose" : "stroke-[1.7]"}`} />
        </button>
      </div>

      <div className="pt-4 flex flex-col flex-1">
        {(categoryName || difficultyLabel) && (
          <p className="text-xs text-brand-taupe truncate">
            {[categoryName, difficultyLabel].filter(Boolean).join(", ")}
          </p>
        )}
        <h3 className="mt-1 text-base font-semibold leading-snug line-clamp-2 group-hover:underline underline-offset-4 decoration-2">
          {product.title}
        </h3>
        <div className="mt-auto pt-2 flex flex-wrap items-baseline gap-x-2">
          <span className="text-lg font-bold text-brand-chocolate">
            {currentPrice > 0 ? `${currentPrice.toLocaleString("ru-RU")} сом` : "Цена уточняется"}
          </span>
          {isDiscount && (
            <span className="text-sm text-brand-taupe line-through">{basePrice.toLocaleString("ru-RU")} сом</span>
          )}
        </div>
      </div>
    </Link>
  );
}
