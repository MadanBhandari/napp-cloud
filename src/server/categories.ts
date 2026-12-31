import { createServerFn } from "@tanstack/react-start";
import { and, asc, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { businesses, categories, categoryAssignments } from "#/db/schema";
import { getSessionUser } from "#/lib/auth";

const BusinessTypeSchema = z.enum([
  "RETAIL_POS",
  "RESTAURANT",
  "CONSULTING",
  "CONTENT",
]);

const BulkUnitPresetSchema = z.object({
  unitName: z.string().min(1),
  conversionFactor: z.number().int().positive(),
});

const VariantAttributeSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  options: z.array(z.string().min(1)).min(1),
  required: z.boolean().default(false),
});

const CategoryConfigSchema = z.object({
  defaultBaseUnit: z.string().min(1).default("pcs"),
  bulkUnitPresets: z.array(BulkUnitPresetSchema).default([]),
  hasVariants: z.boolean().default(false),
  variantAttributes: z.array(VariantAttributeSchema).default([]),
  applicableBusinessTypes: z
    .array(BusinessTypeSchema)
    .default(["RETAIL_POS"]),
});

const UpsertGlobalCategorySchema = z.object({
  id: z.uuid().optional(),
  name: z.string().min(1),
  nameNp: z.string().optional(),
  isActive: z.boolean().default(true),
  config: CategoryConfigSchema,
});

const SetCategoryAssignmentsSchema = z.object({
  categoryId: z.uuid(),
  applicableBusinessTypes: z.array(BusinessTypeSchema),
  businessIds: z.array(z.uuid()), // explicit businesses enabled for this category
});

function requireSuperAdminSession() {
  const session = getSessionUser();
  if (!session || session.role !== "SUPER_ADMIN") {
    throw new Error("Forbidden: SUPER_ADMIN access required.");
  }
  return session;
}

export const listGlobalCategoriesWithAssignments = createServerFn({
  method: "GET",
}).handler(async () => {
  requireSuperAdminSession();

  const [cats, allBusinesses, assignments] = await Promise.all([
    db
      .select()
      .from(categories)
      .where(isNull(categories.businessId))
      .orderBy(asc(categories.name)),
    db
      .select({
        id: businesses.id,
        name: businesses.name,
        businessType: businesses.businessType,
        isActive: businesses.isActive,
      })
      .from(businesses)
      .orderBy(asc(businesses.name)),
    db.select().from(categoryAssignments),
  ]);

  return { categories: cats, businesses: allBusinesses, assignments };
});

export const saveGlobalCategoryConfig = createServerFn({ method: "POST" })
  .validator(UpsertGlobalCategorySchema)
  .handler(async ({ data }) => {
    requireSuperAdminSession();

    if (data.id) {
      const [updated] = await db
        .update(categories)
        .set({
          name: data.name.trim(),
          nameNp: data.nameNp?.trim() || null,
          isActive: data.isActive,
          config: data.config,
          updatedAt: new Date(),
        })
        .where(eq(categories.id, data.id))
        .returning();
      if (!updated) throw new Error("Category not found.");
      return updated;
    }

    const [created] = await db
      .insert(categories)
      .values({
        businessId: null,
        name: data.name.trim(),
        nameNp: data.nameNp?.trim() || null,
        isActive: data.isActive,
        config: data.config,
      })
      .returning();

    return created;
  });

export const setCategoryAssignments = createServerFn({ method: "POST" })
  .validator(SetCategoryAssignmentsSchema)
  .handler(async ({ data }) => {
    requireSuperAdminSession();

    return db.transaction(async (tx) => {
      const [cat] = await tx
        .select()
        .from(categories)
        .where(eq(categories.id, data.categoryId))
        .limit(1);
      if (!cat) throw new Error("Category not found.");

      await tx
        .update(categories)
        .set({
          config: {
            ...cat.config,
            applicableBusinessTypes: data.applicableBusinessTypes,
          },
          updatedAt: new Date(),
        })
        .where(eq(categories.id, data.categoryId));

      await tx
        .delete(categoryAssignments)
        .where(eq(categoryAssignments.categoryId, data.categoryId));

      if (data.businessIds.length > 0) {
        await tx.insert(categoryAssignments).values(
          data.businessIds.map((businessId) => ({
            categoryId: data.categoryId,
            businessId,
            isEnabled: true,
          }))
        );
      }

      return { ok: true };
    });
  });

// Workspace loader: returns global categories matching businessType OR explicitly assigned,
// plus tenant-owned categories.
export const listBusinessCategories = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    const [biz] = await db
      .select({ id: businesses.id, businessType: businesses.businessType })
      .from(businesses)
      .where(eq(businesses.id, data.businessId))
      .limit(1);

    if (!biz) return [];

    const [rows, explicitAssignments] = await Promise.all([
      db
        .select()
        .from(categories)
        .where(
          and(
            eq(categories.isActive, true),
            or(isNull(categories.businessId), eq(categories.businessId, data.businessId))
          )
        )
        .orderBy(asc(categories.name)),
      db
        .select()
        .from(categoryAssignments)
        .where(
          and(
            eq(categoryAssignments.businessId, data.businessId),
            eq(categoryAssignments.isEnabled, true)
          )
        ),
    ]);

    const explicitIds = new Set(explicitAssignments.map((a) => a.categoryId));

    return rows.filter((cat) => {
      if (cat.businessId === data.businessId) return true;
      if (explicitIds.has(cat.id)) return true;
      return cat.config?.applicableBusinessTypes?.includes(biz.businessType);
    });
  });
