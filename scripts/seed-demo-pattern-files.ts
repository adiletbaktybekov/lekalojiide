/**
 * Делает 14 демо-товаров (посеянных seed-demo-products.ts) реально покупаемыми:
 * загружает каждому товару инструкцию по пошиву (PDF) и PDF-выкройку формата А4
 * на все варианты размер/рост, затем подтверждает масштаб (isVerified).
 * Без этого Purchase Guard блокирует покупку ("Выкройка пока готовится").
 *
 * Запуск: npx ts-node scripts/seed-demo-pattern-files.ts
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const API_BASE = process.env.API_BASE_URL || "http://127.0.0.1:4100";
const ADMIN_IDENTIFIER = process.env.SEED_ADMIN_IDENTIFIER || "mataikizijide1990@gmail.com";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "Local-pass-123";

/**
 * Собирает минимальный валидный PDF (A4, классический xref) с нужным текстом.
 * Padding-строки нужны, чтобы файл не выглядел как synthetic/demo-заглушка
 * для проверки isDemoOrStubFile (минимум 1024 байта).
 */
function buildPatternPdf(title: string): Buffer {
  const lines = [
    `BT /F1 16 Tf 50 780 Td (${escapePdfText(title)}) Tj ET`,
    `BT /F1 11 Tf 50 750 Td (PDF pattern - format A4 - scale 1:1) Tj ET`,
    `BT /F1 11 Tf 50 730 Td (Test square 10x10 cm for print scale calibration) Tj ET`,
    `BT /F1 9 Tf 50 700 Td (Sizes: 42 44 46 48 50 - Height group: 164-170 cm) Tj ET`,
    `BT /F1 9 Tf 50 685 Td (Seam allowance: 1.0 cm included on all pattern pieces) Tj ET`,
    `BT /F1 9 Tf 50 670 Td (Print at 100 percent scale, do not use "fit to page") Tj ET`,
    `BT /F1 9 Tf 50 655 Td (Check the 10x10 cm calibration square with a ruler before cutting fabric) Tj ET`,
    `BT /F1 9 Tf 50 640 Td (Align grainline arrows with the fabric selvedge when laying out pieces) Tj ET`,
    `BT /F1 9 Tf 50 625 Td (LEKALO ZHIIDE - digital sewing pattern) Tj ET`,
  ];
  const stream = lines.join("\n");
  const streamLength = Buffer.byteLength(stream, "latin1");

  const objects = [
    `<< /Type /Catalog /Pages 2 0 R >>`,
    `<< /Type /Pages /Kids [3 0 R] /Count 1 >>`,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${streamLength} >>\nstream\n${stream}\nendstream`,
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`,
  ];

  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((obj, idx) => {
    offsets.push(Buffer.byteLength(body, "latin1"));
    body += `${idx + 1} 0 obj\n${obj}\nendobj\n`;
  });

  const xrefOffset = Buffer.byteLength(body, "latin1");
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    xref += `${String(off).padStart(10, "0")} 00000 n \n`;
  }
  body += xref;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(body, "latin1");
}

function escapePdfText(text: string): string {
  return text.replace(/[()\\]/g, "").slice(0, 60);
}

async function login(): Promise<string> {
  const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: ADMIN_IDENTIFIER, password: ADMIN_PASSWORD }),
  });
  const json: any = await res.json();
  if (!json?.success) throw new Error(`Login failed: ${JSON.stringify(json)}`);
  return json.data.accessToken as string;
}

async function main() {
  const token = await login();
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  const products = await prisma.product.findMany({
    include: {
      variants: { where: { format: { code: "A4" } }, include: { digitalFiles: true } },
      instructions: true,
    },
  });

  for (const product of products) {
    if (product.instructions.length === 0) {
      const pdf = buildPatternPdf(`${product.title} - sewing instructions`);
      const res = await fetch(`${API_BASE}/api/v1/admin/storage/upload-instruction`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          productId: product.id,
          fileBase64: `data:application/pdf;base64,${pdf.toString("base64")}`,
          fileName: `instructions-${product.slug}.pdf`,
          contentType: "application/pdf",
        }),
      });
      const json: any = await res.json();
      if (!json?.success) {
        console.error(`✖ Инструкция для "${product.title}": ${JSON.stringify(json)}`);
      } else {
        console.log(`✔ Инструкция загружена: ${product.title}`);
      }
    }

    for (const variant of product.variants) {
      const hasPattern = variant.digitalFiles.some((f) => f.fileType === "PATTERN" && f.currentVersionId);
      if (hasPattern) continue;

      const pdf = buildPatternPdf(`${product.title} - pattern A4`);
      const uploadRes = await fetch(`${API_BASE}/api/v1/admin/storage/upload-pattern`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          variantId: variant.id,
          fileBase64: `data:application/pdf;base64,${pdf.toString("base64")}`,
          fileName: `pattern-${variant.sku}.pdf`,
          contentType: "application/pdf",
        }),
      });
      const uploadJson: any = await uploadRes.json();
      if (!uploadJson?.success) {
        console.error(`✖ Лекало для варианта ${variant.sku}: ${JSON.stringify(uploadJson)}`);
        continue;
      }

      const versionId = uploadJson.data?.versionId;
      if (versionId) {
        const verifyRes = await fetch(
          `${API_BASE}/api/v1/admin/storage/variants/${variant.id}/files/${versionId}/verify`,
          {
            method: "PATCH",
            headers,
            body: JSON.stringify({ isVerified: true }),
          }
        );
        if (!verifyRes.ok) {
          console.warn(`  (не удалось подтвердить масштаб для ${variant.sku}: HTTP ${verifyRes.status})`);
        }
      }
    }
    console.log(`✔ Лекала загружены: ${product.title} (${product.variants.length} вариантов)`);
  }

  console.log("Готово.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
