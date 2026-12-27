import { EntitlementStatus, Prisma } from "@prisma/client";

type EntitlementTx = Prisma.TransactionClient;

/**
 * Выдача цифровых прав после фактической оплаты.
 * Повторный вызов безопасен: уникальный ключ user+variant обновляет ту же запись.
 */
export async function grantPurchaseEntitlements(
  tx: EntitlementTx,
  order: {
    userId: string | null;
    customerEmail: string | null;
    items: Array<{
      id: string;
      isFullBundle?: boolean | null;
      productId?: string | null;
      productVariantId?: string | null;
      variant?: {
        id: string;
        productId: string;
        heightId: string;
        formatId: string;
        size?: { code: string } | null;
      } | null;
    }>;
  }
): Promise<void> {
  let targetUserId = order.userId;
  if (!targetUserId && order.customerEmail) {
    const userRecord = await tx.user.findUnique({
      where: { email: order.customerEmail },
    });
    if (userRecord) {
      targetUserId = userRecord.id;
    }
  }

  if (!targetUserId || !order.items?.length) return;

  for (const item of order.items) {
    if (item.isFullBundle && item.productId) {
      const allProductVariants = await tx.productVariant.findMany({
        where: {
          productId: item.productId,
          isActive: true,
          size: { code: { not: "ALL" } },
        },
      });

      for (const cVar of allProductVariants) {
        await tx.purchaseEntitlement.upsert({
          where: {
            user_variant_unique: {
              userId: targetUserId,
              variantId: cVar.id,
            },
          },
          create: {
            userId: targetUserId,
            orderItemId: item.id,
            variantId: cVar.id,
            status: EntitlementStatus.ACTIVE,
            downloadCount: 0,
          },
          update: {
            status: EntitlementStatus.ACTIVE,
            orderItemId: item.id,
            updatedAt: new Date(),
          },
        });
      }
      continue;
    }

    const variant = item.variant;
    const isBundle = variant?.size?.code === "ALL";

    if (isBundle && variant) {
      const childVariants = await tx.productVariant.findMany({
        where: {
          productId: variant.productId,
          heightId: variant.heightId,
          formatId: variant.formatId,
          isActive: true,
          size: { code: { not: "ALL" } },
        },
      });

      for (const cVar of childVariants) {
        await tx.purchaseEntitlement.upsert({
          where: {
            user_variant_unique: {
              userId: targetUserId,
              variantId: cVar.id,
            },
          },
          create: {
            userId: targetUserId,
            orderItemId: item.id,
            variantId: cVar.id,
            status: EntitlementStatus.ACTIVE,
            downloadCount: 0,
          },
          update: {
            status: EntitlementStatus.ACTIVE,
            orderItemId: item.id,
            updatedAt: new Date(),
          },
        });
      }

      const hasAllFile = await tx.digitalFile.findFirst({
        where: { variantId: variant.id, isActive: true },
      });
      if (hasAllFile) {
        await tx.purchaseEntitlement.upsert({
          where: {
            user_variant_unique: {
              userId: targetUserId,
              variantId: variant.id,
            },
          },
          create: {
            userId: targetUserId,
            orderItemId: item.id,
            variantId: variant.id,
            status: EntitlementStatus.ACTIVE,
            downloadCount: 0,
          },
          update: {
            status: EntitlementStatus.ACTIVE,
            orderItemId: item.id,
            updatedAt: new Date(),
          },
        });
      }
    } else if (item.productVariantId) {
      await tx.purchaseEntitlement.upsert({
        where: {
          user_variant_unique: {
            userId: targetUserId,
            variantId: item.productVariantId,
          },
        },
        create: {
          userId: targetUserId,
          orderItemId: item.id,
          variantId: item.productVariantId,
          status: EntitlementStatus.ACTIVE,
          downloadCount: 0,
        },
        update: {
          status: EntitlementStatus.ACTIVE,
          orderItemId: item.id,
          updatedAt: new Date(),
        },
      });
    }
  }
}
