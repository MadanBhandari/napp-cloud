import crypto from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { products, productUnits } from "#/db/schema";

const ProductUnitInputSchema = z.object({
  unitName: z.string().min(1),
  conversionFactor: z.number().int().min(2),
  bulkBarcode: z.string().optional(),
  bulkSellingPricePaisa: z.number().int().min(0).optional(),
});

const CreateProductSchema = z.object({
  businessId: z.uuid(),
  skuCode: z.string().min(1),
  barcode: z.string().optional(),
  nameEn: z.string().min(1),
  nameNp: z.string().optional(),
  category: z.string().default("OTHER"),
  brand: z.string().default("Generic"),
  baseUnitName: z.string().default("pkt"),
  mrpPaisa: z.number().int().min(0),
  isVatExempt: z.boolean().default(false),
  reorderLevelBase: z.number().int().min(0).default(24),
  units: z.array(ProductUnitInputSchema).optional(),
});

const UpdateProductSchema = CreateProductSchema.partial().extend({
  id: z.uuid(),
  businessId: z.uuid(),
  isActive: z.boolean().optional(),
});

export const listBusinessProducts = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    const productRows = await db
      .select()
      .from(products)
      .where(eq(products.businessId, data.businessId))
      .orderBy(desc(products.updatedAt));

    const unitRows = await db
      .select()
      .from(productUnits)
      .where(eq(productUnits.businessId, data.businessId));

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
          category: data.category.trim(),
          brand: data.brand.trim(),
          baseUnitName: data.baseUnitName.trim(),
          mrpPaisa: data.mrpPaisa,
          isVatExempt: data.isVatExempt,
          reorderLevelBase: data.reorderLevelBase,
          isActive: true,
        })
        .returning();

      if (data.units && data.units.length > 0) {
        await tx.insert(productUnits).values(
          data.units.map((u) => ({
            businessId: data.businessId,
            productId: created.id,
            unitName: u.unitName.trim(),
            conversionFactor: u.conversionFactor,
            bulkBarcode: u.bulkBarcode?.trim() || null,
            bulkSellingPricePaisa: u.bulkSellingPricePaisa ?? null,
          }))
        );
      }

      return created;
    });
  });

export const updateBusinessProduct = createServerFn({ method: "POST" })
  .validator(UpdateProductSchema)
  .handler(async ({ data }) => {
    const { id, businessId, units, ...rest } = data;

    const [updated] = await db
      .update(products)
      .set({
        ...rest,
        ...(rest.skuCode ? { skuCode: rest.skuCode.trim() } : {}),
        ...(rest.nameEn ? { nameEn: rest.nameEn.trim() } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(products.id, id), eq(products.businessId, businessId)))
      .returning();

    if (!updated) {
      throw new Error("Product not found in this business");
    }

    return updated;
  });
