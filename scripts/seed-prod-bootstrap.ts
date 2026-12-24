/**
 * Одноразовый бутстрап продакшн-базы: справочники категорий + админ-аккаунт.
 * Админ регистрируется через реальный HTTP API продакшна (правильный хэш пароля),
 * затем роль ADMIN назначается напрямую через Prisma.
 * Запуск: DATABASE_URL=... DIRECT_URL=... API_BASE_URL=... npx ts-node scripts/seed-prod-bootstrap.ts
 */
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();
const API_BASE = process.env.API_BASE_URL || "https://lekalozhiide-prod.vercel.app";

const CATEGORIES = [
  { slug: "plate", title: "Платья и сарафаны", displayOrder: 1 },
  { slug: "yubki", title: "Юбки", displayOrder: 2 },
  { slug: "bryuki", title: "Брюки", displayOrder: 3 },
  { slug: "bluzki-i-rubashki", title: "Блузки и рубашки", displayOrder: 4 },
  { slug: "zhakety-i-zhilety", title: "Жакеты и верхняя одежда", displayOrder: 5 },
  { slug: "domashnyaya-odezhda", title: "Домашняя одежда", displayOrder: 6 },
];

const ADMIN_EMAIL = "mataikizijide1990@gmail.com";
const ADMIN_PHONE = "+996707900627";
const ADMIN_PASSWORD = "Local-pass-123";
const ADMIN_FIRST_NAME = "Жийде";
const ADMIN_LAST_NAME = "Админ";

async function main() {
  console.log("--- Категории ---");
  for (const c of CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: { title: c.title, displayOrder: c.displayOrder },
      create: { slug: c.slug, title: c.title, displayOrder: c.displayOrder, isActive: true },
    });
    console.log(`✔ ${c.title}`);
  }

  console.log("--- Админ ---");
  let user = await prisma.user.findUnique({ where: { email: ADMIN_EMAIL } });

  if (!user) {
    const res = await fetch(`${API_BASE}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: ADMIN_EMAIL,
        phone: ADMIN_PHONE,
        password: ADMIN_PASSWORD,
        firstName: ADMIN_FIRST_NAME,
        lastName: ADMIN_LAST_NAME,
      }),
    });
    const json: any = await res.json();
    if (!json?.success) {
      console.error(`✖ Регистрация не удалась: ${JSON.stringify(json)}`);
      process.exitCode = 1;
      return;
    }
    console.log(`✔ Зарегистрирован: ${ADMIN_EMAIL}`);
    user = await prisma.user.findUnique({ where: { email: ADMIN_EMAIL } });
  } else {
    console.log(`✔ Уже существует: ${ADMIN_EMAIL}`);
  }

  if (user && user.role !== Role.ADMIN) {
    await prisma.user.update({ where: { id: user.id }, data: { role: Role.ADMIN } });
    console.log(`✔ Роль ADMIN назначена`);
  } else {
    console.log(`✔ Роль ADMIN уже была назначена`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
