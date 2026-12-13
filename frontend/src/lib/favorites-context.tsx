"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { Product } from "../types";
import { useAuth } from "./auth-context";

export const GUEST_FAVORITES_KEY = "lekalo_favorites_guest";

export function getUserFavoritesKey(userId: string): string {
  return `lekalo_favorites_user_${userId}`;
}

export interface FavoriteProductSnapshot {
  id: string;
  slug: string;
  title: string;
  basePrice?: number;
  currentPrice?: number;
  discountPrice?: number | null;
  isDiscountActive?: boolean;
  discountPercent?: number;
  bundlePrice?: number | null;
  coverImage?: string | null;
  images?: any[];
  category?: { id?: string; name?: string; title?: string; slug?: string };
  difficulty?: string;
  isNew?: boolean;
  isBestseller?: boolean;
  addedAt: string;
}

interface FavoritesContextType {
  favorites: FavoriteProductSnapshot[];
  favoritesCount: number;
  isHydrated: boolean;
  isFavorite: (productId: string) => boolean;
  toggleFavorite: (product: Product | FavoriteProductSnapshot) => void;
  removeFavorite: (productId: string) => void;
  clearFavorites: () => void;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

function readFavoritesFromStorage(key: string): FavoriteProductSnapshot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FavoriteProductSnapshot =>
        Boolean(item && typeof item.id === "string" && typeof item.slug === "string")
    );
  } catch {
    return [];
  }
}

function writeFavoritesToStorage(key: string, items: FavoriteProductSnapshot[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch (err) {
    console.warn("Could not persist favorites to localStorage:", err);
  }
}

export function mergeFavoriteLists(
  primary: FavoriteProductSnapshot[],
  incoming: FavoriteProductSnapshot[]
): FavoriteProductSnapshot[] {
  const map = new Map<string, FavoriteProductSnapshot>();
  for (const item of primary) {
    if (item?.id) map.set(item.id, item);
  }
  for (const item of incoming) {
    if (item?.id && !map.has(item.id)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

function toFavoriteSnapshot(product: Product | FavoriteProductSnapshot): FavoriteProductSnapshot {
  const anyProd = product as any;
  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    basePrice: product.basePrice ?? anyProd.priceFromKgs ?? 0,
    currentPrice: product.currentPrice ?? product.basePrice ?? anyProd.priceFromKgs ?? 0,
    discountPrice: anyProd.discountPrice ?? null,
    isDiscountActive: Boolean(anyProd.isDiscountActive),
    discountPercent: anyProd.discountPercent ?? 0,
    bundlePrice: anyProd.bundlePrice ?? null,
    coverImage:
      product.coverImage ||
      (Array.isArray(product.images) && product.images.length > 0
        ? typeof product.images[0] === "string"
          ? product.images[0]
          : (product.images[0] as any)?.imageUrl || null
        : null),
    images: Array.isArray(product.images) ? product.images.slice(0, 3) : [],
    category: product.category
      ? {
          id: (product.category as any).id,
          name: (product.category as any).name,
          title: (product.category as any).title,
          slug: (product.category as any).slug,
        }
      : undefined,
    difficulty: (product as any).difficulty || (product as any).difficultyLevel,
    isNew: Boolean((product as any).isNew),
    isBestseller: Boolean((product as any).isBestseller),
    addedAt: (product as FavoriteProductSnapshot).addedAt || new Date().toISOString(),
  };
}

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const [favorites, setFavorites] = useState<FavoriteProductSnapshot[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  const activeStorageKey = user?.id ? getUserFavoritesKey(user.id) : GUEST_FAVORITES_KEY;

  // Hydrate & merge guest favorites into user's list upon sign-in
  useEffect(() => {
    if (authLoading) return;

    if (user?.id) {
      const userKey = getUserFavoritesKey(user.id);
      const userItems = readFavoritesFromStorage(userKey);
      const guestItems = readFavoritesFromStorage(GUEST_FAVORITES_KEY);

      if (guestItems.length > 0) {
        const merged = mergeFavoriteLists(userItems, guestItems);
        writeFavoritesToStorage(userKey, merged);
        writeFavoritesToStorage(GUEST_FAVORITES_KEY, []);
        setFavorites(merged);
      } else {
        setFavorites(userItems);
      }
    } else {
      setFavorites(readFavoritesFromStorage(GUEST_FAVORITES_KEY));
    }

    setIsHydrated(true);
  }, [authLoading, user?.id]);

  // Cross-tab synchronization
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleStorage = (e: StorageEvent) => {
      if (e.key === activeStorageKey) {
        setFavorites(readFavoritesFromStorage(activeStorageKey));
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [activeStorageKey]);

  const isFavorite = useCallback(
    (productId: string) => favorites.some((item) => item.id === productId),
    [favorites]
  );

  const toggleFavorite = useCallback(
    (product: Product | FavoriteProductSnapshot) => {
      setFavorites((prev) => {
        const exists = prev.some((item) => item.id === product.id);
        const next = exists
          ? prev.filter((item) => item.id !== product.id)
          : [toFavoriteSnapshot(product), ...prev];
        writeFavoritesToStorage(activeStorageKey, next);
        return next;
      });
    },
    [activeStorageKey]
  );

  const removeFavorite = useCallback(
    (productId: string) => {
      setFavorites((prev) => {
        const next = prev.filter((item) => item.id !== productId);
        writeFavoritesToStorage(activeStorageKey, next);
        return next;
      });
    },
    [activeStorageKey]
  );

  const clearFavorites = useCallback(() => {
    setFavorites([]);
    writeFavoritesToStorage(activeStorageKey, []);
  }, [activeStorageKey]);

  return (
    <FavoritesContext.Provider
      value={{
        favorites,
        favoritesCount: favorites.length,
        isHydrated,
        isFavorite,
        toggleFavorite,
        removeFavorite,
        clearFavorites,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) {
    throw new Error("useFavorites must be used within a FavoritesProvider");
  }
  return ctx;
}
