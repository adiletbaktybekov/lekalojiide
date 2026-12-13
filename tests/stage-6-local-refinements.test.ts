import { strict as assert } from "assert";
import * as fs from "fs";
import * as path from "path";
import {
  CATALOG_CATEGORIES,
  mergeCatalogCategories,
  getCategoryDisplayTitle,
} from "../frontend/src/config/catalog-structure";

async function main() {
  const rootDir = path.resolve(__dirname, "..");
  const frontendSrc = path.join(rootDir, "frontend/src");

  const tests: Array<{ name: string; fn: () => void | Promise<void> }> = [
    {
      name: "1. AuthProvider & all /cabinet/* pages guard logout redirect against race conditions",
      fn: () => {
        const authCtx = fs.readFileSync(path.join(frontendSrc, "lib/auth-context.tsx"), "utf8");
        assert.match(authCtx, /isLoggingOut/, "AuthProvider must expose isLoggingOut");
        assert.match(authCtx, /router\.replace\(target\)/, "AuthProvider.logout must call router.replace");

        const cabinetFiles = [
          "app/cabinet/page.tsx",
          "app/cabinet/library/page.tsx",
          "app/cabinet/downloads/page.tsx",
          "app/cabinet/measurements/page.tsx",
        ];
        for (const rel of cabinetFiles) {
          const src = fs.readFileSync(path.join(frontendSrc, rel), "utf8");
          assert.match(src, /!isLoggingOut/, `${rel} must skip login redirect while isLoggingOut`);
          assert.match(src, /router\.replace\("\/login\?redirect=/, `${rel} should use router.replace for unauthenticated redirect`);
        }

        const cabinetMain = fs.readFileSync(path.join(frontendSrc, "app/cabinet/page.tsx"), "utf8");
        assert.match(cabinetMain, /await logout\("\/"\)/, "cabinet/page.tsx logout button must await logout('/')");

        const navbar = fs.readFileSync(path.join(frontendSrc, "components/layout/Navbar.tsx"), "utf8");
        assert.match(navbar, /await logout\(\)/, "Navbar logout handlers must await logout()");
      },
    },
    {
      name: "2. Canonical catalog taxonomy merges API categories without duplicating aliases and preserves custom categories",
      fn: () => {
        assert.ok(CATALOG_CATEGORIES.length >= 6, "Expected at least 6 canonical categories");

        const merged = mergeCatalogCategories([
          { id: "cat-1", slug: "platya", title: "Платья" },
          { id: "cat-2", slug: "bryuki-shorty", title: "Брюки и шорты" },
          { id: "cat-3", slug: "bluzy", title: "Блузы" },
          { id: "cat-4", slug: "verkhnyaya-odezhda", title: "Верхняя одежда" },
          { id: "cat-5", slug: "domashnyaya-sportivnaya-odezhda", title: "Домашняя одежда" },
          { id: "cat-custom", slug: "aksessuary", title: "Аксессуары" },
        ]);

        // Backend aliases must prevent duplicate canonical entries
        assert.equal(
          merged.filter((c) => c.slug === "plate" || c.slug === "platya").length,
          1,
          "Alias 'platya' must prevent duplicate 'plate' entry"
        );
        assert.equal(
          merged.filter((c) => c.slug === "bryuki" || c.slug === "bryuki-shorty").length,
          1,
          "Alias 'bryuki-shorty' must prevent duplicate 'bryuki' entry"
        );
        assert.equal(
          merged.filter((c) => c.slug === "bluzki-i-rubashki" || c.slug === "bluzy").length,
          1,
          "Alias 'bluzy' must prevent duplicate 'bluzki-i-rubashki' entry"
        );
        assert.equal(
          merged.filter((c) => c.slug === "zhakety-i-zhilety" || c.slug === "verkhnyaya-odezhda").length,
          1,
          "Alias 'verkhnyaya-odezhda' must prevent duplicate 'zhakety-i-zhilety' entry"
        );
        assert.equal(
          merged.filter(
            (c) => c.slug === "domashnyaya-odezhda" || c.slug === "domashnyaya-sportivnaya-odezhda"
          ).length,
          1,
          "Alias 'domashnyaya-sportivnaya-odezhda' must prevent duplicate 'domashnyaya-odezhda' entry"
        );

        // Custom admin category must be preserved
        assert.ok(
          merged.some((c) => c.slug === "aksessuary"),
          "Custom admin category must be preserved"
        );

        // Unseeded canonical category (yubki) should still be present
        assert.ok(merged.some((c) => c.slug === "yubki"), "Canonical 'yubki' should be present");

        assert.equal(getCategoryDisplayTitle("yubki", merged), "Юбки");
        assert.equal(getCategoryDisplayTitle("platya", merged), "Платья");
        assert.equal(getCategoryDisplayTitle("dresses", []), "Платья и сарафаны");
        assert.equal(getCategoryDisplayTitle("bryuki-shorty", []), "Брюки");
        assert.equal(getCategoryDisplayTitle("bluzy", []), "Блузки и рубашки");
      },
    },
    {
      name: "3. Legal, commercial, and storefront pages contain zero unverified promises or FreedomPay mentions",
      fn: () => {
        const pages = [
          "app/terms/page.tsx",
          "app/privacy/page.tsx",
          "app/returns/page.tsx",
          "app/delivery/page.tsx",
          "app/about/page.tsx",
          "app/payment/page.tsx",
          "app/contacts/page.tsx",
          "app/page.tsx",
          "app/HomeView.tsx",
          "app/catalog/CatalogView.tsx",
          "components/layout/Footer.tsx",
          "components/shared/TrustGuaranteeStrip.tsx",
        ];

        for (const rel of pages) {
          const src = fs.readFileSync(path.join(frontendSrc, rel), "utf8");
          assert.equal(/freedompay|freedom pay/i.test(src), false, `${rel} must not mention FreedomPay`);
          assert.equal(/в течение 24 часов/i.test(src), false, `${rel} must not promise unverified 24h SLA`);
          assert.equal(/припуск[^"'\n]*1\s*см/i.test(src), false, `${rel} must not hardcode 1 cm seam allowance for all models`);
          assert.equal(/\bDXF\b/.test(src), false, `${rel} must not promise DXF downloads on storefront`);
        }
      },
    },
  ];

  let passed = 0;
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`✅ PASS: ${t.name}`);
      passed++;
    } catch (err: any) {
      console.error(`❌ FAIL: ${t.name}`);
      console.error(err?.stack || err);
      process.exitCode = 1;
    }
  }
  console.log(`\nStage 6 Local Refinements Suite: ${passed}/${tests.length} passed.`);
  if (passed !== tests.length) process.exit(1);
}

main();
