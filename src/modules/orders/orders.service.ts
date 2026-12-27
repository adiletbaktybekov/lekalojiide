import { Injectable, Optional, Inject } from "@nestjs/common";
import { PrismaClient, OrderStatus, Role, Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { PrismaService } from "../../lib/prisma.service";
import { prisma as defaultPrisma } from "../../lib/prisma";
import { AccessTokenPayload } from "../../utils/jwt";
import { CheckoutDto, OrderQueryDto, assertCheckoutLegalConsent } from "./orders.dto";
import { calculateEffectivePrice } from "../../utils/pricing";
import {
  NotFoundError,
  BadRequestError,
  ForbiddenError,
  UnprocessableEntityError,
} from "../../utils/errors";
import { assertPatternAvailable, checkFullBundleAvailability } from "../../utils/pattern-availability";
import { isManualTransferGateway } from "../manual-payments/manual-payment.policy";
import { IMailService, createMailService } from "../auth/mail.service";
import { IStorageService, STORAGE_SERVICE } from "../storage/storage.interface";
import { createFallbackStorageService } from "../storage/storage.module";
import {
  ITelegramNotificationService,
  createTelegramNotificationService,
} from "../notifications/telegram-notification.service";

export interface OrderPaymentSummary {
  id: string;
  paymentGateway: string;
  status: string;
  amount: number;
  currency: string;
  externalId: string | null;
  idempotencyKey: string;
  /** Что именно администратор должен найти в банке (только для ручных переводов). */
  manualTransfer?: {
    payableAmount: number;
    payableCurrency: string;
    senderName: string | null;
    /** Чек/скриншот, который прикрепил покупатель. Не доказательство оплаты — только подсказка. */
    receiptImageData: string | null;
    /** Номер операции в банке, который администратор ввёл при подтверждении. */
    bankReference: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItemResponse {
  id: string;
  variantId: string | null;
  productId?: string | null;
  isFullBundle?: boolean;
  priceAtPurchase: number;
  productSnapshot: any;
  createdAt: string;
}

export interface OrderDetailResponse {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  totalAmount: number;
  currency: string;
  userId?: string | null;
  customerEmail: string;
  customerName: string;
  customerPhone: string | null;
  itemsCount: number;
  items: OrderItemResponse[];
  payments?: OrderPaymentSummary[];
  user?: { id: string; email: string; firstName: string | null; lastName: string | null; phone?: string | null } | null;
  createdAt: string;
  updatedAt: string;
}

function manualTransferView(gateway: string, payload: unknown): OrderPaymentSummary["manualTransfer"] {
  if (!isManualTransferGateway(gateway) || !payload || typeof payload !== "object") return null;
  const data = payload as Record<string, unknown>;
  if (data.payableAmount === undefined) return null;
  return {
    payableAmount: Number(data.payableAmount),
    payableCurrency: String(data.payableCurrency || "KGS"),
    senderName: typeof data.senderName === "string" ? data.senderName : null,
    receiptImageData: typeof data.receiptImageData === "string" ? data.receiptImageData : null,
    bankReference: typeof data.bankReference === "string" ? data.bankReference : null,
  };
}

@Injectable()
export class OrdersService {
  private prisma: PrismaClient;
  private mailService: IMailService;
  private storageService: IStorageService | null;
  private telegramService: ITelegramNotificationService;

  constructor(
    @Optional() prismaService?: PrismaService,
    @Optional() customPrisma?: PrismaClient,
    @Optional() mailService?: IMailService,
    @Optional() @Inject(STORAGE_SERVICE) storageService?: IStorageService,
    @Optional() telegramService?: ITelegramNotificationService
  ) {
    if (customPrisma) {
      this.prisma = customPrisma;
    } else if (prismaService?.client) {
      this.prisma = prismaService.client;
    } else {
      this.prisma = defaultPrisma;
    }
    this.mailService = mailService || createMailService();
    this.telegramService = telegramService || createTelegramNotificationService();
    // Вне полного Nest-контейнера (юнит-тесты, создающие сервис напрямую) токен
    // STORAGE_SERVICE не резолвится — создаём отдельный экземпляр по тем же
    // переменным окружения. Не критично: без него просто не будет вложений в письмах.
    if (storageService) {
      this.storageService = storageService;
    } else {
      try {
        this.storageService = createFallbackStorageService();
      } catch {
        this.storageService = null;
      }
    }
  }

  /**
   * Оформление заказа из корзины авторизованного покупателя с транзакционной гарантией целостности
   */
  async checkout(user: AccessTokenPayload, dto: CheckoutDto) {
    assertCheckoutLegalConsent(dto);
    const createdResult = await this.prisma.$transaction(
      async (tx) => {
      // 1. Пессимистическая блокировка строки корзины (Pessimistic Row Lock / SELECT FOR UPDATE)
      // для гарантированной защиты от race condition при параллельных конкурентных кликах чекаута
      await tx.$queryRaw`SELECT id FROM carts WHERE user_id = ${user.sub}::uuid FOR UPDATE`;

      // Получаем корзину покупателя вместе с позициями, вариантами и товарами
      const cart = await tx.cart.findFirst({
        where: { userId: user.sub },
        include: {
          items: {
            include: {
              product: {
                include: {
                  instructions: {
                    where: { isActive: true },
                    orderBy: { version: "desc" },
                  },
                  variants: {
                    where: { isActive: true },
                    include: {
                      size: true,
                      height: true,
                      format: true,
                      digitalFiles: {
                        where: { isActive: true },
                        include: {
                          currentVersion: true,
                          versions: true,
                        },
                      },
                    },
                  },
                },
              },
              variant: {
                include: {
                  product: {
                    include: {
                      instructions: {
                        where: { isActive: true },
                        orderBy: { version: "desc" },
                      },
                    },
                  },
                  size: true,
                  height: true,
                  format: true,
                  digitalFiles: {
                    where: { isActive: true },
                    include: {
                      currentVersion: true,
                      versions: true,
                    },
                  },
                },
              },
            },
            orderBy: { createdAt: "asc" },
          },
        },
      });

      if (!cart || cart.items.length === 0) {
        throw new UnprocessableEntityError("CART_EMPTY", "Невозможно оформить заказ с пустой корзиной");
      }

      // 2. Повторная проверка активности всех товаров, вариантов и наличия готовых PDF-выкроек в корзине
      for (const item of cart.items) {
        if (item.isFullBundle) {
          const prod = item.product;
          if (!prod) {
            throw new BadRequestError("PRODUCT_NOT_FOUND", "Товар комплекта ALL не найден");
          }
          if (!prod.isActive) {
            throw new BadRequestError(
              "PRODUCT_INACTIVE",
              `Выкройка «${prod.title}» снята с продажи и недоступна для оформления`
            );
          }
          const bundleAvail = checkFullBundleAvailability(prod);
          if (!bundleAvail.isAvailable) {
            const errorCode =
              bundleAvail.reason === "MISSING_INSTRUCTIONS"
                ? "MISSING_INSTRUCTIONS"
                : "PATTERN_FILE_NOT_READY";
            throw new BadRequestError(
              errorCode,
              bundleAvail.message ||
                `Комплект ALL для «${prod.title}» пока готовится конструктором и недоступен для оформления`
            );
          }
          continue;
        }

        if (!item.variant) {
          throw new BadRequestError("VARIANT_NOT_FOUND", "Вариант выкройки не найден в позиции корзины");
        }
        if (!item.variant.product.isActive) {
          throw new BadRequestError(
            "PRODUCT_INACTIVE",
            `Выкройка «${item.variant.product.title}» снята с продажи и недоступна для оформления`
          );
        }
        if (!item.variant.isActive) {
          throw new BadRequestError(
            "VARIANT_INACTIVE",
            `Вариант «${item.variant.sku}» для выкройки «${item.variant.product.title}» недоступен для заказа`
          );
        }
        // Защита: проверяем наличие действующего производственного PDF-лекала
        let childVariants: any[] | undefined = undefined;
        if (item.variant.size?.code === "ALL") {
          childVariants = await tx.productVariant.findMany({
            where: {
              productId: item.variant.productId,
              heightId: item.variant.heightId,
              formatId: item.variant.formatId,
              isActive: true,
              size: { code: { not: "ALL" } },
            },
            include: {
              digitalFiles: {
                where: { isActive: true },
                include: {
                  currentVersion: true,
                  versions: true,
                },
              },
            },
          });
        }

        assertPatternAvailable(item.variant, undefined, childVariants);
      }

      // 3. Данные покупателя из профиля или переданного DTO
      const userProfile = await tx.user.findUnique({
        where: { id: user.sub },
      });

      const customerEmail = dto.customerEmail || userProfile?.email || user.email;
      const fullName = [userProfile?.firstName, userProfile?.lastName].filter(Boolean).join(" ");
      const customerName = dto.customerName || (fullName.length > 0 ? fullName : "Покупатель");
      const customerPhone = dto.customerPhone !== undefined ? dto.customerPhone : userProfile?.phone || null;

      // 4. Серверный расчёт цен позиций и итоговой стоимости в KGS
      let total = 0;
      const orderItemsData = cart.items.map((item) => {
        if (item.isFullBundle && item.product) {
          const prod = item.product;
          const price = Number(prod.bundlePrice);
          total += price;

          const regularVariants = (prod.variants || []).filter(
            (c) => c.isActive !== false && c.size?.code !== "ALL"
          );
          const sizeCodes = Array.from(new Set(regularVariants.map((c) => c.size?.code).filter(Boolean))).sort();
          const heightCodes = Array.from(new Set(regularVariants.map((c) => c.height?.code).filter(Boolean))).sort();

          const productSnapshot = {
            productId: prod.id,
            title: prod.title,
            slug: prod.slug,
            sku: `${String(prod.slug || "BUNDLE").toUpperCase()}-ALL`,
            difficultyLevel: prod.difficultyLevel,
            size: { id: "ALL", code: "ALL", label: `Все размеры (${sizeCodes.join(", ")})` },
            height: { id: "ALL", code: "ALL", label: `Все ростовки (${heightCodes.join(", ")} см)` },
            format: { id: "ALL", code: "ALL", label: "A4 + Плоттер 900 мм" },
            price,
            originalPrice: price,
            isDiscountActive: false,
            isBundle: true,
            isFullBundle: true,
            bundleVariantsCount: regularVariants.length,
            bundleLabel: "Комплект ALL — все размеры и ростовки",
            currency: "KGS",
          };

          return {
            productVariantId: null,
            productId: prod.id,
            isFullBundle: true,
            priceAtPurchase: new Prisma.Decimal(price),
            productSnapshot,
          };
        }

        const v = item.variant!;
        const isBundleVariant = v.size.code === "ALL";
        const pricing = calculateEffectivePrice(
          {
            basePrice: v.product.basePrice,
            discountPrice: v.product.discountPrice,
            discountFrom: v.product.discountFrom,
            discountUntil: v.product.discountUntil,
            bundlePrice: v.product.bundlePrice,
          },
          { isBundleVariant, priceOverride: v.priceOverride }
        );
        const price = pricing.currentPrice;
        total += price;

        const productSnapshot = {
          productId: v.product.id,
          title: v.product.title,
          slug: v.product.slug,
          sku: v.sku,
          difficultyLevel: v.product.difficultyLevel,
          size: { id: v.size.id, code: v.size.code, label: v.size.label },
          height: { id: v.height.id, code: v.height.code, label: v.height.label },
          format: { id: v.format.id, code: v.format.code, label: v.format.label },
          price,
          originalPrice: pricing.originalPrice,
          isDiscountActive: pricing.isDiscountActive,
          isBundle: pricing.isBundle,
          isFullBundle: false,
          currency: "KGS",
        };

        return {
          productVariantId: v.id,
          productId: v.product.id,
          isFullBundle: false,
          priceAtPurchase: new Prisma.Decimal(price),
          productSnapshot,
        };
      });

      const roundedTotal = Math.round(total * 100) / 100;

      // 5. Номер заказа — простой сквозной счётчик (LZ-000001, LZ-000002, ...).
      // Реальный порядковый номер назначает Postgres (autoincrement) только
      // при вставке строки, поэтому сначала создаём заказ с временным
      // плейсхолдером, затем сразу обновляем orderNumber по своему же
      // sequenceNumber — остаётся в той же транзакции, поэтому атомарно.
      const order = await tx.order.create({
        data: {
          orderNumber: randomBytes(8).toString("hex"),
          userId: user.sub,
          customerEmail,
          customerName,
          customerPhone,
          totalAmount: new Prisma.Decimal(roundedTotal),
          currency: "KGS",
          status: OrderStatus.PENDING,
          items: {
            create: orderItemsData,
          },
        },
        include: {
          items: true,
        },
      });

      const orderNumber = `LZ-${String(order.sequenceNumber).padStart(6, "0")}`;
      await tx.order.update({ where: { id: order.id }, data: { orderNumber } });
      order.orderNumber = orderNumber;

      // 7. Очистка корзины покупателя только после успешного создания заказа
      await tx.cartItem.deleteMany({
        where: { cartId: cart.id },
      });

      await tx.cart.update({
        where: { id: cart.id },
        data: { updatedAt: new Date() },
      });

      // 8. Возврат данных созданного заказа
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        totalAmount: roundedTotal,
        currency: order.currency,
        status: order.status,
        customerEmail: order.customerEmail,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        itemsCount: order.items.length,
        createdAt: order.createdAt.toISOString(),
        _emailItems: orderItemsData.map((it) => ({
          title: it.productSnapshot?.title || "Цифровая выкройка",
          size: it.productSnapshot?.size?.label || it.productSnapshot?.size?.code || "—",
          format: it.productSnapshot?.format?.label || it.productSnapshot?.format?.code || "PDF",
        })),
      };
    },
    { maxWait: 15000, timeout: 25000 });

    // 9. Неблокирующее письмо подтверждения оформления заказа
    const { _emailItems, ...publicResult } = createdResult;
    if (publicResult.customerEmail) {
      try {
        await this.mailService.sendOrderCreatedEmail(
          publicResult.customerEmail,
          publicResult.orderNumber,
          publicResult.totalAmount,
          _emailItems
        );
      } catch (mailErr: any) {
        console.warn("[ORDERS] Order created email delivery skipped/failed:", mailErr?.message || mailErr);
      }
    }

    // 10. Неблокирующее уведомление в Telegram-канал администратора о новом заказе
    try {
      await this.telegramService.notifyNewOrder({
        orderNumber: publicResult.orderNumber,
        totalAmount: publicResult.totalAmount,
        currency: publicResult.currency,
        customerName: publicResult.customerName,
        customerEmail: publicResult.customerEmail,
        customerPhone: publicResult.customerPhone,
        items: _emailItems,
      });
    } catch (telegramErr: any) {
      console.warn("[ORDERS] Telegram order notification skipped/failed:", telegramErr?.message || telegramErr);
    }

    return publicResult;
  }

  /**
   * Получение списка заказов текущего покупателя
   */
  async getUserOrders(userId: string): Promise<OrderDetailResponse[]> {
    const orders = await this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    return orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      totalAmount: Number(order.totalAmount),
      currency: order.currency,
      customerEmail: order.customerEmail,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      itemsCount: order.items.length,
      items: order.items.map((item) => ({
        id: item.id,
        variantId: item.productVariantId,
        priceAtPurchase: Number(item.priceAtPurchase),
        productSnapshot: item.productSnapshot,
        createdAt: item.createdAt.toISOString(),
      })),
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    }));
  }

  /**
   * Получение подробной информации о конкретном заказе с проверкой принадлежности
   */
  async getOrderById(user: AccessTokenPayload, orderId: string): Promise<OrderDetailResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!order) {
      throw new NotFoundError("ORDER_NOT_FOUND", "Заказ не найден");
    }

    // Проверка принадлежности заказа: только владелец или персонал (ADMIN, CONTENT_MANAGER)
    const isStaff = user.role === Role.ADMIN || user.role === Role.CONTENT_MANAGER;
    if (order.userId !== user.sub && !isStaff) {
      throw new ForbiddenError("FORBIDDEN", "Доступ к чужому заказу запрещен");
    }

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      totalAmount: Number(order.totalAmount),
      currency: order.currency,
      customerEmail: order.customerEmail,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      itemsCount: order.items.length,
      items: order.items.map((item) => ({
        id: item.id,
        variantId: item.productVariantId,
        priceAtPurchase: Number(item.priceAtPurchase),
        productSnapshot: item.productSnapshot,
        createdAt: item.createdAt.toISOString(),
      })),
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    };
  }

  /**
   * Административный просмотр списка всех заказов с фильтрацией и пагинацией
   */
  async getAdminOrders(query: OrderQueryDto) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(50, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {};
    if (query.status) {
      where.status = query.status;
    }
    const searchTerm = (query.customerEmail || query.email || query.search || "").trim();
    if (searchTerm) {
      where.OR = [
        {
          customerEmail: {
            contains: searchTerm,
            mode: "insensitive",
          },
        },
        {
          orderNumber: {
            contains: searchTerm,
            mode: "insensitive",
          },
        },
      ];
    }

    const [totalItems, orders] = await Promise.all([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          items: true,
          user: {
            select: { id: true, email: true, firstName: true, lastName: true },
          },
        },
      }),
    ]);

    return {
      items: orders.map((order) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        totalAmount: Number(order.totalAmount),
        currency: order.currency,
        customerEmail: order.customerEmail,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        itemsCount: order.items.length,
        user: order.user,
        createdAt: order.createdAt.toISOString(),
        updatedAt: order.updatedAt.toISOString(),
      })),
      meta: {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
      },
    };
  }

  /**
   * Административный просмотр детальной информации о любом заказе
   */
  async getAdminOrderById(orderId: string): Promise<OrderDetailResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
        payments: {
          orderBy: { createdAt: "desc" },
        },
        user: {
          select: { id: true, email: true, firstName: true, lastName: true, phone: true },
        },
      },
    });

    if (!order) {
      throw new NotFoundError("ORDER_NOT_FOUND", "Заказ не найден");
    }

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      totalAmount: Number(order.totalAmount),
      currency: order.currency,
      userId: order.userId,
      customerEmail: order.customerEmail,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      itemsCount: order.items.length,
      user: order.user,
      items: order.items.map((item) => ({
        id: item.id,
        variantId: item.productVariantId,
        productId: item.productId,
        isFullBundle: item.isFullBundle,
        priceAtPurchase: Number(item.priceAtPurchase),
        productSnapshot: item.productSnapshot,
        createdAt: item.createdAt.toISOString(),
      })),
      payments: order.payments.map((p) => ({
        id: p.id,
        paymentGateway: p.paymentGateway,
        status: p.status,
        amount: Number(p.amount),
        currency: p.currency,
        externalId: p.externalId,
        idempotencyKey: p.idempotencyKey,
        manualTransfer: manualTransferView(p.paymentGateway, p.gatewayPayload),
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      })),
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    };
  }

  /**
   * Для каждой позиции заказа находит загруженный PATTERN-PDF варианта(ов) и
   * его расположение в хранилище. Общий внутренний шаг для getOrderPatternFiles
   * (метаданные для админки) и getOrderPatternFileAttachments (байты для письма).
   */
  private async resolveOrderPatternFiles(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        customerName: true,
        customerPhone: true,
        items: { select: { id: true, productVariantId: true, productId: true, isFullBundle: true } },
      },
    });
    if (!order) {
      throw new NotFoundError("ORDER_NOT_FOUND", "Заказ не найден");
    }

    const variantInclude = {
      product: { select: { title: true } },
      size: { select: { code: true } },
      height: { select: { code: true } },
      format: { select: { code: true, label: true } },
      digitalFiles: {
        where: { isActive: true, fileType: "PATTERN" as const },
        include: { currentVersion: true },
      },
    };

    const files: Array<{
      orderItemId: string;
      productTitle: string;
      sizeCode: string;
      heightCode: string;
      formatLabel: string;
      variantId: string;
      versionId: string | null;
      fileName: string | null;
      fileSizeBytes: number | null;
      isVerified: boolean;
      s3Bucket: string | null;
      s3Key: string | null;
    }> = [];

    for (const item of order.items) {
      let variantsToResolve: Array<Prisma.ProductVariantGetPayload<{ include: typeof variantInclude }>> = [];

      if (item.productVariantId) {
        const v = await this.prisma.productVariant.findUnique({
          where: { id: item.productVariantId },
          include: variantInclude,
        });
        if (v) variantsToResolve = [v];
      } else if (item.productId) {
        variantsToResolve = await this.prisma.productVariant.findMany({
          where: { productId: item.productId, isActive: true, size: { code: { not: "ALL" } } },
          include: variantInclude,
        });
      }

      for (const v of variantsToResolve) {
        const patternFile = v.digitalFiles[0];
        const currentVersion = patternFile?.currentVersion || null;
        files.push({
          orderItemId: item.id,
          productTitle: v.product.title,
          sizeCode: v.size.code,
          heightCode: v.height.code,
          formatLabel: v.format.label,
          variantId: v.id,
          versionId: currentVersion?.id || null,
          fileName: currentVersion?.originalFileName || null,
          fileSizeBytes: currentVersion ? Number(currentVersion.fileSizeBytes) : null,
          isVerified: currentVersion?.isVerified || false,
          s3Bucket: currentVersion?.s3Bucket || null,
          s3Key: currentVersion?.s3Key || null,
        });
      }
    }

    return {
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      files,
    };
  }

  /**
   * Для каждой позиции заказа находит загруженный PATTERN-PDF варианта(ов),
   * чтобы администратор мог скачать файл и вручную отправить его покупателю
   * в WhatsApp/Telegram после подтверждения оплаты. Не требует наличия
   * PurchaseEntitlement — файл привязан к товару/варианту, а не к покупке.
   */
  async getOrderPatternFiles(orderId: string) {
    const resolved = await this.resolveOrderPatternFiles(orderId);
    return {
      customerName: resolved.customerName,
      customerPhone: resolved.customerPhone,
      files: resolved.files.map(({ s3Bucket, s3Key, ...rest }) => rest),
    };
  }

  /**
   * Готовит файлы выкройки как вложения письма (base64) — чтобы покупатель
   * получил PDF сразу в письме о подтверждении оплаты, без перехода по ссылке.
   * Файлы, суммарно превышающие maxTotalBytes (лимит почтового провайдера),
   * пропускаются — письмо всё равно уйдёт, просто без вложения.
   */
  async getOrderPatternFileAttachments(
    orderId: string,
    maxTotalBytes = 20 * 1024 * 1024
  ): Promise<Array<{ filename: string; content: string }>> {
    if (!this.storageService) return [];
    const { files } = await this.resolveOrderPatternFiles(orderId);
    const attachments: Array<{ filename: string; content: string }> = [];
    let total = 0;

    for (const f of files) {
      if (!f.versionId || !f.s3Bucket || !f.s3Key || !f.fileSizeBytes) continue;
      if (total + f.fileSizeBytes > maxTotalBytes) continue;
      try {
        const object = await this.storageService.getObject(f.s3Bucket, f.s3Key);
        const safeName = (f.fileName || `${f.productTitle}.pdf`).replace(/[\\/:*?"<>|]/g, "_");
        attachments.push({ filename: safeName, content: object.body.toString("base64") });
        total += f.fileSizeBytes;
      } catch {
        // Не срываем отправку письма из-за одного повреждённого/недоступного файла.
      }
    }

    return attachments;
  }
}
