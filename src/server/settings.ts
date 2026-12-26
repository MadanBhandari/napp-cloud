import { createServerFn } from "@tanstack/react-start";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { shopSettings } from "#/db/schema";

const UpdateShopSettingsSchema = z.object({
  businessId: z.uuid(),
  shopNameEn: z.string().min(2),
  shopNameNp: z.string().optional(),
  panVatNumber: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  receiptFooter: z.string().optional(),
  currentFiscalYear: z.string().min(4),
});

export const getShopSettings = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    const [row] = await db
      .select()
      .from(shopSettings)
      .where(eq(shopSettings.businessId, data.businessId))
      .limit(1);
    return row ?? null;
  });

export const saveShopSettings = createServerFn({ method: "POST" })
  .validator(UpdateShopSettingsSchema)
  .handler(async ({ data }) => {
    const { businessId, ...rest } = data;
    const [saved] = await db
      .insert(shopSettings)
      .values({
        businessId,
        shopNameEn: rest.shopNameEn.trim(),
        shopNameNp: rest.shopNameNp?.trim() || null,
        panVatNumber: rest.panVatNumber?.trim() || null,
        address: rest.address?.trim() || null,
        phone: rest.phone?.trim() || null,
        receiptFooter: rest.receiptFooter?.trim() || null,
        currentFiscalYear: rest.currentFiscalYear.trim(),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: shopSettings.businessId,
        set: {
          shopNameEn: rest.shopNameEn.trim(),
          shopNameNp: rest.shopNameNp?.trim() || null,
          panVatNumber: rest.panVatNumber?.trim() || null,
          address: rest.address?.trim() || null,
          phone: rest.phone?.trim() || null,
          receiptFooter: rest.receiptFooter?.trim() || null,
          currentFiscalYear: rest.currentFiscalYear.trim(),
          updatedAt: new Date(),
        },
      })
      .returning();

    return saved;
  });
