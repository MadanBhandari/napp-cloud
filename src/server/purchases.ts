import crypto from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import {
  products,
  stockBatches,
  suppliers,
  supplierTransactions,
} from "#/db/schema";

const ReceiveStockBatchSchema = z.object({
  businessId: z.uuid(),
  productId: z.uuid(),
  supplierId: z.uuid().optional(),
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
          eq(products.businessId, data.businessId),
        ),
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
          eq(products.businessId, data.businessId),
        ),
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
        supplierId: data.supplierId ?? null,
        syncUid: `stb-${crypto.randomUUID()}`,
        batchNumber: data.batchNumber?.trim() || null,
        supplierName: data.supplierName?.trim() || null,
        initialQtyBase: data.qtyBase,
        remainingQtyBase: data.qtyBase,
        costPricePerBasePaisa: data.costPricePerBasePaisa,
        expiryDateAd: data.expiryDateAd?.trim() || null,
        receivedDateBs: data.receivedDateBs.trim(),
      })
      .returning();

    return created;
  });

const BulkStockItemSchema = z.object({
  productId: z.uuid(),
  batchNumber: z.string().optional(),
  qtyBase: z.number().int().positive(),
  costPricePerBasePaisa: z.number().int().min(0),
  expiryDateAd: z.string().optional(),
});

const ReceiveBulkStockSchema = z.object({
  businessId: z.uuid(),
  supplierId: z.uuid().optional(),
  supplierName: z.string().optional(),
  billNumber: z.string().optional(),
  receivedDateBs: z.string().min(8),
  recordSupplierBill: z.boolean().default(true),
  paymentMethod: z
    .enum(["CREDIT", "CASH", "BANK", "FONEPAY", "CHEQUE"])
    .default("CREDIT"),
  notes: z.string().optional(),
  items: z.array(BulkStockItemSchema).min(1, "Add at least one product row."),
});

export const receiveBulkStockBatches = createServerFn({ method: "POST" })
  .validator(ReceiveBulkStockSchema)
  .handler(async ({ data }) => {
    return db.transaction(async (tx) => {
      const requestedProductIds = [...new Set(data.items.map((i) => i.productId))];
      const validProducts = await tx
        .select({ id: products.id })
        .from(products)
        .where(
          and(
            eq(products.businessId, data.businessId),
            inArray(products.id, requestedProductIds),
          ),
        );

      if (validProducts.length !== requestedProductIds.length) {
        throw new Error(
          "One or more selected products do not belong to this business.",
        );
      }

      let resolvedSupplierName = data.supplierName?.trim() || null;
      if (data.supplierId) {
        const [sup] = await tx
          .select({ id: suppliers.id, name: suppliers.name })
          .from(suppliers)
          .where(
            and(
              eq(suppliers.id, data.supplierId),
              eq(suppliers.businessId, data.businessId),
            ),
          )
          .limit(1);

        if (!sup) {
          throw new Error("Selected supplier not found in this business.");
        }
        resolvedSupplierName = resolvedSupplierName ?? sup.name;
      }

      const inserted = await tx
        .insert(stockBatches)
        .values(
          data.items.map((item) => ({
            businessId: data.businessId,
            productId: item.productId,
            syncUid: `stb-${crypto.randomUUID()}`,
            batchNumber:
              item.batchNumber?.trim() || data.billNumber?.trim() || null,
            supplierId: data.supplierId ?? null,
            supplierName: resolvedSupplierName,
            initialQtyBase: item.qtyBase,
            remainingQtyBase: item.qtyBase,
            costPricePerBasePaisa: item.costPricePerBasePaisa,
            expiryDateAd: item.expiryDateAd?.trim() || null,
            receivedDateBs: data.receivedDateBs.trim(),
          })),
        )
        .returning();

      const totalBillPaisa = data.items.reduce(
        (sum, item) => sum + item.qtyBase * item.costPricePerBasePaisa,
        0,
      );

      if (data.recordSupplierBill && data.supplierId && totalBillPaisa > 0) {
        await tx.insert(supplierTransactions).values({
          businessId: data.businessId,
          supplierId: data.supplierId,
          txType: "PURCHASE_BILL",
          amountPaisa: totalBillPaisa,
          paymentMethod: data.paymentMethod,
          referenceNo: data.billNumber?.trim() || null,
          dateBs: data.receivedDateBs.trim(),
          notes:
            data.notes?.trim() ||
            `Stock-in (${data.items.length} item${data.items.length > 1 ? "s" : ""})`,
        });

        if (data.paymentMethod === "CREDIT") {
          await tx
            .update(suppliers)
            .set({
              balancePaisa: sql`${suppliers.balancePaisa} + ${totalBillPaisa}`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(suppliers.id, data.supplierId),
                eq(suppliers.businessId, data.businessId),
              ),
            );
        }
      }

      return {
        batches: inserted,
        count: inserted.length,
        totalBillPaisa,
      };
    });
  });
