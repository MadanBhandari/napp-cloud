import crypto from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { products, productUnits } from "#/db/schema";

const BulkUnitInputSchema = z.object({
  unitName: z.string().min(1),
  conversionFactor: z.number().int().min(2),
  bulkBarcode: z.string().nullable().optional(),
  bulkSellingPricePaisa: z.number().int().min(0).nullable().optional(),
});

const VariantValuesSchema = z.record(z.string(), z.string()).default({});

const CreateProductSchema = z.object({
  businessId: z.uuid(),
  skuCode: z.string().min(1),
  barcode: z.string().nullable().optional(),
  nameEn: z.string().min(1),
  nameNp: z.string().nullable().optional(),
  categoryId: z.uuid().nullable().optional(),
  category: z.string().min(1).default("OTHER"),
  supplierId: z.uuid().nullable().optional(),
  brand: z.string().nullable().optional(),
  baseUnitName: z.string().min(1).default("pkt"),
  mrpPaisa: z.number().int().min(0),
  isVatExempt: z.boolean().default(false),
  reorderLevelBase: z.number().int().min(0).default(24),
  variantValues: VariantValuesSchema,
  bulkUnits: z.array(BulkUnitInputSchema).default([]),
});

const UpdateProductSchema = CreateProductSchema.extend({
  id: z.uuid(),
  isActive: z.boolean().optional(),
});

function normalizeBulkUnits(
  businessId: string,
  productId: string,
  bulkUnits: z.infer<typeof BulkUnitInputSchema>[],
) {
  return bulkUnits.map((u) => ({
    businessId,
    productId,
    unitName: u.unitName.trim(),
    conversionFactor: u.conversionFactor,
    bulkBarcode: u.bulkBarcode?.trim() || null,
    bulkSellingPricePaisa: u.bulkSellingPricePaisa ?? null,
  }));
}

export const listBusinessProducts = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    const [productRows, unitRows] = await Promise.all([
      db
        .select()
        .from(products)
        .where(eq(products.businessId, data.businessId))
        .orderBy(desc(products.updatedAt)),
      db
        .select()
        .from(productUnits)
        .where(eq(productUnits.businessId, data.businessId)),
    ]);

    const unitsByProduct = new Map<string, typeof unitRows>();
    for (const u of unitRows) {
      const list = unitsByProduct.get(u.productId) ?? [];
      list.push(u);
      unitsByProduct.set(u.productId, list);
    }

    return productRows.map((p) => ({
      ...p,
      units: unitsByProduct.get(p.id) ?? [],
    }));
  });

export const createBusinessProduct = createServerFn({ method: "POST" })
  .validator(CreateProductSchema)
  .handler(async ({ data }) => {
    return db.transaction(async (tx) => {
      const [created] = await tx
        .insert(products)
        .values({
          businessId: data.businessId,
          syncUid: `prd-${crypto.randomUUID()}`,
          skuCode: data.skuCode.trim(),
          barcode: data.barcode?.trim() || null,
          nameEn: data.nameEn.trim(),
          nameNp: data.nameNp?.trim() || null,
          categoryId: data.categoryId ?? null,
          category: data.category.trim(),
          supplierId: data.supplierId ?? null,
          brand: data.brand?.trim() || "Generic",
          baseUnitName: data.baseUnitName.trim(),
          mrpPaisa: data.mrpPaisa,
          isVatExempt: data.isVatExempt,
          reorderLevelBase: data.reorderLevelBase,
          variantValues: data.variantValues,
          isActive: true,
        })
        .returning();

      if (data.bulkUnits.length > 0) {
        await tx
          .insert(productUnits)
          .values(normalizeBulkUnits(data.businessId, created.id, data.bulkUnits));
      }

      return created;
    });
  });

export const updateBusinessProduct = createServerFn({ method: "POST" })
  .validator(UpdateProductSchema)
  .handler(async ({ data }) => {
    const { id, businessId, bulkUnits, isActive, ...patch } = data;

    return db.transaction(async (tx) => {
      const [updated] = await tx
        .update(products)
        .set({
          skuCode: patch.skuCode.trim(),
          barcode: patch.barcode?.trim() || null,
          nameEn: patch.nameEn.trim(),
          nameNp: patch.nameNp?.trim() || null,
          categoryId: patch.categoryId ?? null,
          category: patch.category.trim(),
          supplierId: patch.supplierId ?? null,
          brand: patch.brand?.trim() || "Generic",
          baseUnitName: patch.baseUnitName.trim(),
          mrpPaisa: patch.mrpPaisa,
          isVatExempt: patch.isVatExempt,
          reorderLevelBase: patch.reorderLevelBase,
          variantValues: patch.variantValues,
          ...(isActive !== undefined ? { isActive } : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(products.id, id), eq(products.businessId, businessId)))
        .returning();

      if (!updated) {
        throw new Error("Product not found in this business.");
      }

      await tx
        .delete(productUnits)
        .where(
          and(
            eq(productUnits.productId, id),
            eq(productUnits.businessId, businessId),
          ),
        );

      if (bulkUnits.length > 0) {
        await tx
          .insert(productUnits)
          .values(normalizeBulkUnits(businessId, id, bulkUnits));
      }

      return updated;
    });
  });

export const deleteBusinessProduct = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.uuid(), businessId: z.uuid() }))
  .handler(async ({ data }) => {
    const [deleted] = await db
      .delete(products)
      .where(
        and(eq(products.id, data.id), eq(products.businessId, data.businessId)),
      )
      .returning({ id: products.id });

    if (!deleted) {
      throw new Error("Product not found in this business.");
    }

    return deleted;
  });
