/**
 * Наполняет локальную демо-базу реальными образцами выкроек — по 2 на
 * каждую из 6 категорий каталога, с настоящими фото (из frontend/public/images/products)
 * и готовой матрицей размеров/ростовок/формата (А4). Нужен только для
 * локальной проверки, как выглядит витрина с заполненным каталогом.
 *
 * Запуск: npx ts-node scripts/seed-demo-products.ts
 */
import { PrismaClient, DifficultyLevel } from "@prisma/client";

const prisma = new PrismaClient();

const SIZES = ["42", "44", "46", "48", "50"];
const HEIGHT = "164-170";
const FORMAT = "A4";

interface SeedProduct {
  title: string;
  slug: string;
  categorySlug: string;
  basePrice: number;
  bundlePrice: number;
  shortDescription: string;
  description: string;
  difficultyLevel: DifficultyLevel;
  isNew?: boolean;
  isBestseller?: boolean;
  fabricType: string;
  notions: string;
  consumption: string;
  measurements: string;
  images: string[]; // первая — обложка
}

const PRODUCTS: SeedProduct[] = [
  {
    title: "Платье-рубашка миди с поясом",
    slug: "plate-rubashka-midi-s-poyasom",
    categorySlug: "plate",
    basePrice: 1450,
    bundlePrice: 2900,
    shortDescription: "Приталенный силуэт, пояс на талии, длина миди с разрезом",
    description:
      "Универсальное платье-рубашка на каждый день: приталенный крой, мягкий пояс подчёркивает талию, длина миди с боковым разрезом для свободы шага. Хорошо держит форму в трикотаже и в костюмной ткани.",
    difficultyLevel: DifficultyLevel.INTERMEDIATE,
    isBestseller: true,
    fabricType: "Трикотаж рибана, костюмная вискоза, лён средней плотности",
    notions: "Пуговицы 2 шт (при необходимости), нитки в тон",
    consumption: "42–46: 1.8 м; 48–52: 2.1 м; 54–60: 2.5 м при ширине 150 см",
    measurements: "Длина изделия: 118 см; Прибавка по груди: +4 см; по талии: +2 см",
    images: ["/images/products/domashnee-plate-nezhnost.jpg"],
  },
  {
    title: "Платье-футляр приталенное",
    slug: "plate-futlyar-pritalennoe",
    categorySlug: "plate",
    basePrice: 1290,
    bundlePrice: 2600,
    shortDescription: "Классический силуэт-футляр для офиса и вечера",
    description:
      "Базовое платье-футляр с вытачками по линии груди и талии. Подходит для плотных костюмных тканей — держит силуэт без подкладки, можно сшить на подкладке для нарядного варианта.",
    difficultyLevel: DifficultyLevel.ADVANCED,
    isNew: true,
    fabricType: "Костюмная шерсть, плотный жаккард, креп",
    notions: "Потайная молния 50 см, нитки в тон",
    consumption: "42–46: 1.6 м; 48–52: 1.9 м; 54–60: 2.3 м при ширине 150 см",
    measurements: "Длина изделия: 100 см; Прибавка по груди: +3 см; по бёдрам: +3 см",
    images: ["https://picsum.photos/seed/dress-case/700/900"],
  },
  {
    title: "Юбка-карандаш классическая",
    slug: "yubka-karandash-klassicheskaya",
    categorySlug: "yubki",
    basePrice: 850,
    bundlePrice: 1700,
    shortDescription: "Прямой силуэт по фигуре, шлица сзади, пояс на молнии",
    description:
      "Базовая юбка-карандаш до колена: прямой силуэт, разрез сзади для удобства шага, втачной пояс на потайной молнии. Хорошо сидит на костюмных тканях с небольшим процентом эластана.",
    difficultyLevel: DifficultyLevel.INTERMEDIATE,
    fabricType: "Костюмная ткань с эластаном, плотный хлопок",
    notions: "Потайная молния 20 см, крючок, нитки в тон",
    consumption: "42–46: 0.9 м; 48–52: 1.1 м; 54–60: 1.3 м при ширине 150 см",
    measurements: "Длина изделия: 62 см; Прибавка по бёдрам: +2 см",
    images: ["https://picsum.photos/seed/skirt-pencil/700/900"],
  },
  {
    title: "Юбка-трапеция со складками",
    slug: "yubka-trapetsiya-so-skladkami",
    categorySlug: "yubki",
    basePrice: 920,
    bundlePrice: 1840,
    shortDescription: "Свободный силуэт А-формы с мягкими складками",
    description:
      "Юбка-трапеция средней длины с мягкими встречными складками спереди — силуэт скрадывает бёдра и хорошо держит объём в плательных тканях средней плотности.",
    difficultyLevel: DifficultyLevel.BEGINNER,
    isNew: true,
    fabricType: "Плательная вискоза, штапель, лёгкая костюмная ткань",
    notions: "Потайная молния 18 см, нитки в тон",
    consumption: "42–46: 1.2 м; 48–52: 1.4 м; 54–60: 1.7 м при ширине 150 см",
    measurements: "Длина изделия: 68 см; Прибавка по талии: +1 см",
    images: ["https://picsum.photos/seed/skirt-aline/700/900"],
  },
  {
    title: "Брюки широкие бежевые",
    slug: "bryuki-shirokie-bezhevye",
    categorySlug: "bryuki",
    basePrice: 980,
    bundlePrice: 1960,
    shortDescription: "Широкий крой со стрелками, высокая посадка",
    description:
      "Брюки прямого широкого кроя со стрелками и высокой посадкой. Складки у пояса создают объём, длина — в пол с лёгким напуском на обувь.",
    difficultyLevel: DifficultyLevel.INTERMEDIATE,
    isBestseller: true,
    fabricType: "Костюмная ткань, плотная вискоза, твил",
    notions: "Молния 15 см, пуговица, крючок, нитки в тон",
    consumption: "42–46: 1.5 м; 48–52: 1.7 м; 54–60: 2.0 м при ширине 150 см",
    measurements: "Длина по внутреннему шву: 76 см; Прибавка по талии: +2 см",
    images: ["/images/products/rubashka-oversajz-basic.jpg"],
  },
  {
    title: "Брюки прямого кроя тёмно-серые",
    slug: "bryuki-pryamye-temno-serye",
    categorySlug: "bryuki",
    basePrice: 1050,
    bundlePrice: 2100,
    shortDescription: "Классический прямой крой, зауженный к низу",
    description:
      "Строгие брюки прямого кроя со стрелками, слегка зауженные к низу. Хорошо держат форму на костюмных тканях, подходят для офисного и делового гардероба.",
    difficultyLevel: DifficultyLevel.INTERMEDIATE,
    fabricType: "Костюмная шерсть, твил, плотный хлопок",
    notions: "Молния 15 см, пуговица, нитки в тон",
    consumption: "42–46: 1.3 м; 48–52: 1.5 м; 54–60: 1.8 м при ширине 150 см",
    measurements: "Длина по внутреннему шву: 78 см; Прибавка по бёдрам: +2 см",
    images: ["/images/products/bluzka-s-zapakhom-shyolk.jpg"],
  },
  {
    title: "Блузка-кимоно с запахом из шёлка",
    slug: "bluzka-kimono-s-zapakhom-shyolk",
    categorySlug: "bluzki-i-rubashki",
    basePrice: 890,
    bundlePrice: 1780,
    shortDescription: "Запах на поясе, рукав три четверти, свободный крой",
    description:
      "Блузка с запахом и поясом, рукав три четверти, широкая пройма для свободы движения. Отлично держит форму на шёлке и вискозе с эффектом атласа.",
    difficultyLevel: DifficultyLevel.BEGINNER,
    isBestseller: true,
    fabricType: "Шёлк, плательная вискоза, атлас",
    notions: "Пояс из основной ткани, нитки в тон",
    consumption: "42–46: 1.3 м; 48–52: 1.5 м; 54–60: 1.8 м при ширине 140 см",
    measurements: "Длина изделия: 64 см; Прибавка по груди: +6 см",
    images: ["/images/products/bluzka-s-zapakhom-shyolk.jpg"],
  },
  {
    title: "Рубашка оверсайз в полоску",
    slug: "rubashka-oversayz-v-polosku",
    categorySlug: "bluzki-i-rubashki",
    basePrice: 760,
    bundlePrice: 1520,
    shortDescription: "Свободный силуэт, заниженная линия плеча",
    description:
      "Базовая рубашка оверсайз с заниженной линией плеча и прямым низом. Хорошо смотрится на хлопке и поплине в полоску, но подойдёт и для однотонных тканей.",
    difficultyLevel: DifficultyLevel.BEGINNER,
    isNew: true,
    fabricType: "Хлопок, поплин, лёгкая джинсовая ткань",
    notions: "Пуговицы 7 шт, нитки в тон",
    consumption: "42–46: 1.5 м; 48–52: 1.7 м; 54–60: 2.0 м при ширине 150 см",
    measurements: "Длина изделия: 70 см; Прибавка по груди: +10 см",
    images: ["/images/products/rubashka-oversajz-basic.jpg"],
  },
  {
    title: "Жакет твидовый в стиле Шанель",
    slug: "zhaket-tvidovyy-shanel",
    categorySlug: "zhakety-i-zhilety",
    basePrice: 2200,
    bundlePrice: 4400,
    shortDescription: "Прямой силуэт без воротника, накладные карманы",
    description:
      "Жакет прямого силуэта без воротника в узнаваемом стиле Шанель: накладные карманы, декоративные пуговицы, обработка края тесьмой. Шьётся на подкладке из плотного твида или букле.",
    difficultyLevel: DifficultyLevel.ADVANCED,
    isBestseller: true,
    fabricType: "Твид, букле, плотный жаккард",
    notions: "Пуговицы декоративные 8 шт, тесьма для обработки края, подкладочная ткань",
    consumption: "42–46: 1.4 м; 48–52: 1.6 м; 54–60: 1.9 м при ширине 150 см",
    measurements: "Длина изделия: 56 см; Прибавка по груди: +6 см",
    images: ["/images/products/zhaket-shanel.jpg"],
  },
  {
    title: "Пальто оверсайз карамель",
    slug: "palto-oversayz-karamel",
    categorySlug: "zhakety-i-zhilety",
    basePrice: 2800,
    bundlePrice: 5600,
    shortDescription: "Оверсайз силуэт, пояс, объёмный лацкан",
    description:
      "Длинное пальто оверсайз с объёмным лацканом и поясом по талии. Свободная пройма и расширенный рукав рассчитаны на тёплый свитер под низ. Шьётся из плотной пальтовой шерсти.",
    difficultyLevel: DifficultyLevel.ADVANCED,
    isNew: true,
    fabricType: "Пальтовая шерсть, драп, кашемировая смесь",
    notions: "Пуговицы 4 шт, пояс из основной ткани, подкладочная ткань",
    consumption: "42–46: 2.6 м; 48–52: 3.0 м; 54–60: 3.5 м при ширине 150 см",
    measurements: "Длина изделия: 112 см; Прибавка по груди: +14 см",
    images: [
      "/images/products/palto-oversayz-cholpon-cover.jpg",
      "/images/products/palto-oversayz-cholpon-detail.jpg",
      "/images/products/palto-oversayz-cholpon-tech.jpg",
    ],
  },
  {
    title: "Тренч классический бежевый",
    slug: "trench-klassicheskiy-bezhevyy",
    categorySlug: "zhakety-i-zhilety",
    basePrice: 2100,
    bundlePrice: 4200,
    shortDescription: "Двубортный силуэт, погоны, съёмный пояс",
    description:
      "Классический тренч с двубортной застёжкой, погонами и манжетами на хлястиках. Съёмный пояс с пряжкой. Хорошо держит форму на плотном хлопковом твиле или габардине.",
    difficultyLevel: DifficultyLevel.ADVANCED,
    fabricType: "Хлопковый твил, габардин, плащёвая ткань",
    notions: "Пуговицы 10 шт, пряжка для пояса, нитки в тон",
    consumption: "42–46: 2.4 м; 48–52: 2.8 м; 54–60: 3.2 м при ширине 150 см",
    measurements: "Длина изделия: 108 см; Прибавка по груди: +8 см",
    images: ["/images/products/trench-klassik.jpg"],
  },
  {
    title: "Жилет трансформер шерстяной",
    slug: "zhilet-transformer-sherstyanoy",
    categorySlug: "zhakety-i-zhilety",
    basePrice: 1100,
    bundlePrice: 2200,
    shortDescription: "Удлинённый силуэт, накладные карманы, без рукавов",
    description:
      "Удлинённый жилет прямого силуэта с накладными карманами — носится как самостоятельный верх или поверх рубашки. Хорошо держит форму на костюмной шерсти.",
    difficultyLevel: DifficultyLevel.INTERMEDIATE,
    fabricType: "Костюмная шерсть, твид, плотный хлопок",
    notions: "Пуговицы 4 шт, нитки в тон",
    consumption: "42–46: 1.0 м; 48–52: 1.2 м; 54–60: 1.4 м при ширине 150 см",
    measurements: "Длина изделия: 64 см; Прибавка по груди: +4 см",
    images: ["/images/products/zhilet-minimal.jpg"],
  },
  {
    title: "Пижамный комплект Комфорт",
    slug: "pizhamnyy-komplekt-komfort",
    categorySlug: "domashnyaya-odezhda",
    basePrice: 1200,
    bundlePrice: 2400,
    shortDescription: "Рубашка на пуговицах + широкие брюки, кант контрастным цветом",
    description:
      "Комплект для дома и сна: рубашка свободного кроя на пуговицах с нагрудным карманом и широкие брюки на резинке. Кант контрастным цветом по краям. Шьётся из мягкого трикотажа или вискозы.",
    difficultyLevel: DifficultyLevel.BEGINNER,
    isNew: true,
    fabricType: "Вискоза, мягкий трикотаж, хлопковый сатин",
    notions: "Пуговицы 5 шт, резинка 3 см, кант контрастный",
    consumption: "42–46: 2.6 м; 48–52: 2.9 м; 54–60: 3.3 м при ширине 150 см",
    measurements: "Длина рубашки: 68 см; Длина брюк: 100 см",
    images: ["/images/products/pizhamnyj-komplekt-komfort.jpg"],
  },
  {
    title: "Спортивный костюм Актив",
    slug: "sportivnyy-kostyum-aktiv",
    categorySlug: "domashnyaya-odezhda",
    basePrice: 1650,
    bundlePrice: 3300,
    shortDescription: "Худи оверсайз + брюки джоггеры на манжетах",
    description:
      "Комфортный костюм на каждый день: худи свободного кроя с капюшоном и брюки-джоггеры на манжетах. Шьётся из футера трёхнитки или петельного трикотажа.",
    difficultyLevel: DifficultyLevel.BEGINNER,
    isBestseller: true,
    fabricType: "Футер трёхнитка, петельный трикотаж, флис",
    notions: "Шнурок для капюшона, резинка и манжеты, нитки в тон",
    consumption: "42–46: 2.8 м; 48–52: 3.1 м; 54–60: 3.5 м при ширине 180 см",
    measurements: "Длина худи: 66 см; Длина брюк: 102 см",
    images: ["/images/products/sportivnyj-kostyum-active.jpg"],
  },
];

async function main() {
  const categories = await prisma.category.findMany({ select: { id: true, slug: true } });
  const categoryBySlug = new Map(categories.map((c) => [c.slug, c.id]));

  const sizeRows = await prisma.size.findMany({ where: { code: { in: SIZES } } });
  const sizeIds = sizeRows.map((s) => s.id);
  const heightRow = await prisma.height.findUnique({ where: { code: HEIGHT } });
  const formatRow = await prisma.format.findUnique({ where: { code: FORMAT } });
  if (!heightRow || !formatRow || sizeIds.length !== SIZES.length) {
    throw new Error("Справочники размеров/ростовок/форматов не найдены — запустите prisma/seed.ts сначала");
  }

  for (const p of PRODUCTS) {
    const categoryId = categoryBySlug.get(p.categorySlug);
    if (!categoryId) {
      console.warn(`Категория не найдена: ${p.categorySlug}, пропускаю ${p.title}`);
      continue;
    }

    const existing = await prisma.product.findUnique({ where: { slug: p.slug } });
    if (existing) {
      console.log(`Уже существует: ${p.title}`);
      continue;
    }

    const product = await prisma.product.create({
      data: {
        title: p.title,
        slug: p.slug,
        categoryId,
        description: p.description,
        shortDescription: p.shortDescription,
        basePrice: p.basePrice,
        bundlePrice: p.bundlePrice,
        hasBundleOption: true,
        isNew: Boolean(p.isNew),
        isBestseller: Boolean(p.isBestseller),
        difficultyLevel: p.difficultyLevel,
        fabricDetails: {
          summary: p.fabricType,
          fabricType: p.fabricType,
          notions: p.notions,
          consumption: p.consumption,
          measurements: p.measurements,
        },
        isActive: true,
      },
    });

    for (let i = 0; i < p.images.length; i++) {
      await prisma.productImage.create({
        data: {
          productId: product.id,
          imageUrl: p.images[i],
          altText: p.title,
          displayOrder: i,
          isCover: i === 0,
        },
      });
    }

    for (const sizeId of sizeIds) {
      const sku = `LZ-${p.slug.slice(0, 20).toUpperCase()}-${SIZES[sizeIds.indexOf(sizeId)]}-${HEIGHT}-${FORMAT}`;
      await prisma.productVariant.upsert({
        where: {
          product_size_height_format_unique: {
            productId: product.id,
            sizeId,
            heightId: heightRow.id,
            formatId: formatRow.id,
          },
        },
        create: {
          productId: product.id,
          sizeId,
          heightId: heightRow.id,
          formatId: formatRow.id,
          sku,
          isActive: true,
        },
        update: {},
      });
    }

    console.log(`Создан: ${p.title} (${p.images.length} фото, ${sizeIds.length} вариантов)`);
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
