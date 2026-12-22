import { createServerFn } from "@tanstack/react-start";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { businesses, type BusinessFeatureFlags } from "#/db/schema";
import { BUSINESS_TYPE_META } from "#/lib/business-features";

const BusinessTypeSchema = z.enum([
  "RETAIL_POS",
  "RESTAURANT",
  "CONSULTING",
  "CONTENT",
]);

const CreateBusinessSchema = z.object({
  name: z.string().min(2),
  nameNp: z.string().optional(),
  slug: z
    .string()
    .min(2)
    .regex(/^[a-z0-9-]+$/),
  businessType: BusinessTypeSchema,
  panNumber: z.string().optional(),
  taxMode: z.enum(["PAN", "VAT"]).default("PAN"),
  phone: z.string().min(7),
  address: z.string().min(2),
  planTier: z.enum(["STARTER", "PRO", "ENTERPRISE"]).default("STARTER"),
});

const UpdateBusinessSchema = CreateBusinessSchema.partial().extend({
  id: z.uuid(),
  isActive: z.boolean().optional(),
  features: z.record(z.string(), z.boolean()).optional(),
});

export const listBusinesses = createServerFn({ method: "GET" }).handler(
  async () => {
    return db.select().from(businesses).orderBy(desc(businesses.createdAt));
  }
);

export const getBusinessById = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.uuid() }))
  .handler(async ({ data }) => {
    const [row] = await db
      .select()
      .from(businesses)
      .where(eq(businesses.id, data.id))
      .limit(1);
    return row ?? null;
  });

export const createBusiness = createServerFn({ method: "POST" })
  .validator(CreateBusinessSchema)
  .handler(async ({ data }) => {
    const defaultFeatures = BUSINESS_TYPE_META[data.businessType].defaultFeatures;

    const [created] = await db
      .insert(businesses)
      .values({
        name: data.name.trim(),
        nameNp: data.nameNp?.trim() || null,
        slug: data.slug.trim(),
        businessType: data.businessType,
        panNumber: data.panNumber?.trim() || null,
        taxMode: data.taxMode,
        phone: data.phone.trim(),
        address: data.address.trim(),
        planTier: data.planTier,
        features: defaultFeatures,
      })
      .returning();

    return created;
  });

export const updateBusiness = createServerFn({ method: "POST" })
  .validator(UpdateBusinessSchema)
  .handler(async ({ data }) => {
    const { id, features, ...rest } = data;

    const [existing] = await db
      .select()
      .from(businesses)
      .where(eq(businesses.id, id))
      .limit(1);

    if (!existing) {
      throw new Error("Business not found");
    }

    const nextType = rest.businessType ?? existing.businessType;
    const nextFeatures: BusinessFeatureFlags = features
      ? ({ ...existing.features, ...features } as BusinessFeatureFlags)
      : rest.businessType && rest.businessType !== existing.businessType
        ? BUSINESS_TYPE_META[nextType].defaultFeatures
        : existing.features;

    const [updated] = await db
      .update(businesses)
      .set({
        ...rest,
        features: nextFeatures,
        updatedAt: new Date(),
      })
      .where(eq(businesses.id, id))
      .returning();

    return updated;
  });
