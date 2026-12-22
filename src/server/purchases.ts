import crypto from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { products, stockBatches } from "#/db/schema";

const ReceiveStockBatchSchema = z.object({
  businessId: z.uuid(),
  productId: z.uuid(),
  batchNumber: z.string().optional(),
  supplierName: z.string().optional(),
  qtyBase: z.number().int().positive(),
  costPricePerBasePaisa: z.number().int().min(0),
  expiryDateAd: z.string().optional(), // YYYY-MM-DD
  receivedDateBs: z.string().min(8),
});

export const listBusinessStockBatches = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    return db
      .select({
        id: stockBatches.id,
        productId: stockBatches.productId,
        skuCode: products.skuCode,
        productName: products.nameEn,
        baseUnitName: products.baseUnitName,
        batchNumber: stockBatches.batchNumber,
        supplierName: stockBatches.supplierName,
        initialQtyBase: stockBatches.initialQtyBase,
        remainingQtyBase: stockBatches.remainingQtyBase,
        costPricePerBasePaisa: stockBatches.costPricePerBasePaisa,
        expiryDateAd: stockBatches.expiryDateAd,
        receivedDateBs: stockBatches.receivedDateBs,
        createdAt: stockBatches.createdAt,
      })
      .from(stockBatches)
      .innerJoin(
        products,
        and(
          eq(stockBatches.productId, products.id),
          eq(products.businessId, data.businessId)
        )
      )
      .where(eq(stockBatches.businessId, data.businessId))
      .orderBy(asc(stockBatches.expiryDateAd), desc(stockBatches.createdAt));
  });

export const receiveStockBatch = createServerFn({ method: "POST" })
  .validator(ReceiveStockBatchSchema)
  .handler(async ({ data }) => {
    const [product] = await db
      .select({ id: products.id })
      .from(products)
      .where(
        and(
          eq(products.id, data.productId),
          eq(products.businessId, data.businessId)
        )
      )
      .limit(1);

    if (!product) {
      throw new Error("Product not found in this business");
    }

    const [created] = await db
      .insert(stockBatches)
      .values({
        businessId: data.businessId,
        productId: data.productId,
        syncUid: `stb-${crypto.randomUUID()}`,
        batchNumber: data.batchNumber?.trim() || null,
        supplierName: data.supplierName?.trim() || null,
        initialQtyBase: data.qtyBase,
        remainingQtyBase: data.qtyBase,
        costPricePerBasePaisa: data.costPricePerBasePaisa,
        expiryDateAd: data.expiryDateAd?.trim() || null,
        receivedDateBs: data.receivedDateBs,
      })
      .returning();

    return created;
  });
