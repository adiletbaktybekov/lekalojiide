import { strict as assert } from "assert";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const frontendSrc = path.resolve(__dirname, "../frontend/src");

  const tests: Array<{ name: string; fn: () => void }> = [
    {
      name: "1. FavoritesProvider, guest/user storage keys, and auth-sync merge logic exist",
      fn: () => {
        const favCtx = fs.readFileSync(path.join(frontendSrc, "lib/favorites-context.tsx"), "utf8");
        assert.ok(favCtx.includes("GUEST_FAVORITES_KEY"));
        assert.ok(favCtx.includes("getUserFavoritesKey"));
        assert.ok(favCtx.includes("mergeFavoriteLists"));
        assert.ok(favCtx.includes('window.addEventListener("storage"'));

        // Verify RootLayout wraps app with FavoritesProvider inside AuthProvider
        const layout = fs.readFileSync(path.join(frontendSrc, "app/layout.tsx"), "utf8");
        assert.ok(layout.includes("<FavoritesProvider>"));
        assert.ok(
          layout.indexOf("<AuthProvider>") < layout.indexOf("<FavoritesProvider>"),
          "FavoritesProvider must be nested inside AuthProvider for user sync"
        );
      },
    },
    {
      name: "2. /favorites page, ProductCard heart button, and Navbar/Footer indicators are wired",
      fn: () => {
        const favPage = fs.readFileSync(path.join(frontendSrc, "app/favorites/page.tsx"), "utf8");
        assert.ok(favPage.includes("useFavorites"));
        assert.ok(favPage.includes("Избранные выкройки"));
        assert.ok(favPage.includes("Очистить избранное"));

        const card = fs.readFileSync(path.join(frontendSrc, "components/catalog/ProductCard.tsx"), "utf8");
        assert.ok(card.includes("toggleFavorite"));
        assert.ok(card.includes("favorite-toggle-"));
        assert.ok(card.includes("aria-pressed"));

        const navbar = fs.readFileSync(path.join(frontendSrc, "components/layout/Navbar.tsx"), "utf8");
        assert.ok(navbar.includes('data-testid="nav-favorites"'));
        assert.ok(navbar.includes('data-testid="nav-mobile-favorites"'));

        const footer = fs.readFileSync(path.join(frontendSrc, "components/layout/Footer.tsx"), "utf8");
        assert.ok(footer.includes('href="/favorites"'));
      },
    },
    {
      name: "3. CartContext surfaces API errors and CartPage explains digital PDF license quantity = 1",
      fn: () => {
        const cartCtx = fs.readFileSync(path.join(frontendSrc, "lib/cart-context.tsx"), "utf8");
        assert.ok(cartCtx.includes("cartError"));
        assert.ok(cartCtx.includes("clearCartError"));
        assert.ok(cartCtx.includes("GUEST_CART_KEY"));

        const cartPage = fs.readFileSync(path.join(frontendSrc, "app/cart/page.tsx"), "utf8");
        assert.ok(cartPage.includes("digital-license-badge"));
        assert.ok(cartPage.includes("Почему количество — 1 шт."));
        assert.ok(cartPage.includes("displayedError"));
        assert.ok(cartPage.includes("cart-total-amount"));
      },
    },
  ];

  let passed = 0;
  for (const t of tests) {
    try {
      t.fn();
      console.log(`✅ PASS: ${t.name}`);
      passed++;
    } catch (err: any) {
      console.error(`❌ FAIL: ${t.name}`);
      console.error(err?.stack || err);
      process.exitCode = 1;
    }
  }
  console.log(`\nStage 3 Favorites & Cart Suite: ${passed}/${tests.length} passed.`);
  if (passed !== tests.length) process.exit(1);
}

main();
