import { createServerFn } from "@tanstack/react-start";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { products, stockBatches } from "#/db/schema";

export const listBusinessStockSummary = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    const rows = await db
      .select({
        productId: products.id,
        skuCode: products.skuCode,
        barcode: products.barcode,
        nameEn: products.nameEn,
        nameNp: products.nameNp,
        category: products.category,
        brand: products.brand,
        baseUnitName: products.baseUnitName,
        mrpPaisa: products.mrpPaisa,
        reorderLevelBase: products.reorderLevelBase,
        availableQtyBase: sql<number>`coalesce(sum(${stockBatches.remainingQtyBase}), 0)::int`,
        batchCount: sql<number>`count(${stockBatches.id})::int`,
        activeBatchCount: sql<number>`count(*) filter (where ${stockBatches.remainingQtyBase} > 0)::int`,
        earliestExpiryAd: sql<string | null>`min(${stockBatches.expiryDateAd}) filter (where ${stockBatches.remainingQtyBase} > 0)`,
        weightedCostPaisa: sql<number>`coalesce(
          sum(${stockBatches.remainingQtyBase} * ${stockBatches.costPricePerBasePaisa})
          / nullif(sum(${stockBatches.remainingQtyBase}), 0),
          0
        )::int`,
      })
      .from(products)
      .leftJoin(
        stockBatches,
        and(
          eq(stockBatches.productId, products.id),
          eq(stockBatches.businessId, data.businessId)
        )
      )
      .where(eq(products.businessId, data.businessId))
      .groupBy(products.id)
      .orderBy(asc(products.nameEn));

    return rows;
  });
