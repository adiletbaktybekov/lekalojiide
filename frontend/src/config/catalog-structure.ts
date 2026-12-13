import { Category } from "../types";

export interface CanonicalCategorySpec {
  slug: string;
  aliases?: string[];
  title: string;
  subtitle: string;
  sortOrder: number;
}

/**
 * Canonical catalog category structure for LEKALO ZHIIDE.
 * Used across the storefront (Home showcase, Catalog sidebar fallback,
 * breadcrumbs, and empty-category states) so real products added via
 * `/admin/products` automatically map into a consistent taxonomy.
 */
export const CATALOG_CATEGORIES: readonly CanonicalCategorySpec[] = [
  {
    slug: "plate",
    aliases: ["platya", "dresses", "platya-i-sarafany"],
    title: "Платья и сарафаны",
    subtitle: "Базовые и вечерние силуэты",
    sortOrder: 10,
  },
  {
    slug: "yubki",
    aliases: ["yubka"],
    title: "Юбки",
    subtitle: "Прямые, трапеция, с запахом",
    sortOrder: 20,
  },
  {
    slug: "bryuki",
    aliases: ["bryuki-shorty", "shorty", "bryuki-i-shorty"],
    title: "Брюки",
    subtitle: "Точная посадка по талии",
    sortOrder: 30,
  },
  {
    slug: "bluzki-i-rubashki",
    aliases: ["bluzy", "topy", "bluzki", "rubashki", "topy-i-bluzki"],
    title: "Блузки и рубашки",
    subtitle: "Шёлк, хлопок и лён",
    sortOrder: 40,
  },
  {
    slug: "zhakety-i-zhilety",
    aliases: [
      "zhakety-verkhnyaya-odezhda",
      "verkhnyaya-odezhda",
      "zhakety",
      "verhnyaya-odezhda",
      "palto",
    ],
    title: "Жакеты и верхняя одежда",
    subtitle: "Верхняя одежда с подкладкой",
    sortOrder: 50,
  },
  {
    slug: "domashnyaya-odezhda",
    aliases: [
      "domashnyaya-sportivnaya-odezhda",
      "sportivnaya-odezhda",
      "domashnyaya",
      "trikotazh",
    ],
    title: "Домашняя одежда",
    subtitle: "Комфортные капсульные комплекты",
    sortOrder: 60,
  },
] as const;

export const CATALOG_SORT_OPTIONS = [
  { value: "newest", label: "Сначала новинки" },
  { value: "popular", label: "По популярности" },
  { value: "price_asc", label: "Сначала дешевле" },
  { value: "price_desc", label: "Сначала дороже" },
] as const;

/**
 * Normalizes and merges API categories with the canonical storefront taxonomy
 * without hiding or duplicating custom categories created in `/admin/categories`.
 */
export function mergeCatalogCategories(apiCategories: Category[]): Category[] {
  const result: Category[] = [...apiCategories];
  const existingSlugs = new Set<string>();

  const registerSlug = (slug?: string) => {
    if (slug) existingSlugs.add(slug.toLowerCase());
  };

  for (const cat of apiCategories) {
    registerSlug(cat.slug);
    if (Array.isArray(cat.children)) {
      for (const ch of cat.children) registerSlug(ch.slug);
    }
  }

  for (const spec of CATALOG_CATEGORIES) {
    const alreadyPresent =
      existingSlugs.has(spec.slug) ||
      Boolean(spec.aliases?.some((a) => existingSlugs.has(a)));
    if (!alreadyPresent) {
      result.push({
        id: `canonical-${spec.slug}`,
        slug: spec.slug,
        title: spec.title,
        name: spec.title,
        description: spec.subtitle,
      });
    }
  }

  return result;
}

/**
 * Resolves a human-readable category title for breadcrumbs, active chips,
 * and category empty states.
 */
export function getCategoryDisplayTitle(
  slug: string,
  categories: Category[] = []
): string | null {
  if (!slug) return null;
  const normalized = slug.trim().toLowerCase();

  for (const cat of categories) {
    if (cat.slug?.toLowerCase() === normalized) {
      return cat.title || cat.name || slug;
    }
    if (Array.isArray(cat.children)) {
      const child = cat.children.find((ch) => ch.slug?.toLowerCase() === normalized);
      if (child) return child.title || child.name || slug;
    }
  }

  const canonical = CATALOG_CATEGORIES.find(
    (c) => c.slug === normalized || c.aliases?.includes(normalized)
  );
  return canonical ? canonical.title : null;
}
