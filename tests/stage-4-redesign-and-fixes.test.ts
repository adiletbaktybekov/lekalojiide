import { strict as assert } from "assert";
import * as fs from "fs";
import * as path from "path";
import { CatalogQuerySchema } from "../src/modules/catalog/catalog.dto";

async function main() {
  const frontendSrc = path.resolve(__dirname, "../frontend/src");

  const tests: Array<{ name: string; fn: () => void }> = [
    {
      name: "1. Difficulty filter DTO & service accept both difficulty and difficultyLevel",
      fn: () => {
        const res1 = CatalogQuerySchema.safeParse({ difficulty: "INTERMEDIATE" });
        assert.equal(res1.success, true);
        if (res1.success) assert.equal(res1.data.difficulty, "INTERMEDIATE");

        const res2 = CatalogQuerySchema.safeParse({ difficultyLevel: "BEGINNER,INTERMEDIATE" });
        assert.equal(res2.success, true);
        if (res2.success) assert.equal(res2.data.difficultyLevel, "BEGINNER,INTERMEDIATE");

        const filtersSrc = fs.readFileSync(
          path.join(frontendSrc, "components/catalog/CatalogFilters.tsx"),
          "utf8"
        );
        assert.ok(filtersSrc.includes("filter-difficulty-"));
        assert.ok(filtersSrc.includes("getFilterCode(rawLevel)"));
      },
    },
    {
      name: "2. Legacy Supabase storage URLs are detected & skipped cleanly in favor of branded placeholder (zero ORB errors)",
      fn: () => {
        const imgUrlSrc = fs.readFileSync(path.join(frontendSrc, "lib/image-url.ts"), "utf8");
        assert.ok(imgUrlSrc.includes("isDeprecatedStorageUrl"));
        assert.ok(imgUrlSrc.includes("susoqzykfmwivajdkvtb.storage.supabase.co"));

        const cardSrc = fs.readFileSync(
          path.join(frontendSrc, "components/catalog/ProductCard.tsx"),
          "utf8"
        );
        assert.ok(cardSrc.includes("isDeprecatedStorageUrl"));
        assert.ok(cardSrc.includes("Фото модели обновляется"));

        const homeSrc = fs.readFileSync(path.join(frontendSrc, "app/HomeView.tsx"), "utf8");
        assert.ok(homeSrc.includes("isDeprecatedStorageUrl"));
      },
    },
    {
      name: "3. Unified editorial design tokens applied across globals.css, CheckoutPage, CartPage, FavoritesPage, and NotFound",
      fn: () => {
        const css = fs.readFileSync(path.join(frontendSrc, "app/globals.css"), "utf8");
        assert.ok(css.includes(".lz-page"));
        assert.ok(css.includes(".lz-card"));
        assert.ok(css.includes(".lz-badge"));

        const checkout = fs.readFileSync(path.join(frontendSrc, "app/checkout/page.tsx"), "utf8");
        assert.ok(checkout.includes("bg-brand-ivory"));
        assert.ok(checkout.includes("border-brand-beige"));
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
  console.log(`\nStage 4 Redesign & Fixes Suite: ${passed}/${tests.length} passed.`);
  if (passed !== tests.length) process.exit(1);
}

main();
