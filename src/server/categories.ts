import { createServerFn } from "@tanstack/react-start";
import { asc, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { categories } from "#/db/schema";
import { getSessionUser } from "#/lib/auth";

const CreateGlobalCategorySchema = z.object({
  name: z.string().min(1),
  nameNp: z.string().optional(),
  isActive: z.boolean().default(true),
});

const UpdateGlobalCategorySchema = z.object({
  id: z.uuid(),
  name: z.string().min(1).optional(),
  nameNp: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

// Used inside each business workspace (returns global + tenant-specific categories)
export const listBusinessCategories = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    return db
      .select()
      .from(categories)
      .where(
        or(
          isNull(categories.businessId),
          eq(categories.businessId, data.businessId),
        ),
      )
      .orderBy(asc(categories.name));
  });

// SUPER_ADMIN: list all global categories
export const listGlobalCategories = createServerFn({ method: "GET" }).handler(
  async () => {
    const session = getSessionUser();
    if (!session || session.role !== "SUPER_ADMIN") {
      throw new Error("Forbidden: SUPER_ADMIN access required.");
    }

    return db
      .select()
      .from(categories)
      .where(isNull(categories.businessId))
      .orderBy(asc(categories.name));
  },
);

export const createGlobalCategory = createServerFn({ method: "POST" })
  .validator(CreateGlobalCategorySchema)
  .handler(async ({ data }) => {
    const session = getSessionUser();
    if (!session || session.role !== "SUPER_ADMIN") {
      throw new Error(
        "Forbidden: Only SUPER_ADMIN can create global categories.",
      );
    }

    const [created] = await db
      .insert(categories)
      .values({
        businessId: null,
        name: data.name.trim(),
        nameNp: data.nameNp?.trim() || null,
        isActive: data.isActive,
      })
      .returning();

    return created;
  });

export const updateGlobalCategory = createServerFn({ method: "POST" })
  .validator(UpdateGlobalCategorySchema)
  .handler(async ({ data }) => {
    const session = getSessionUser();
    if (!session || session.role !== "SUPER_ADMIN") {
      throw new Error(
        "Forbidden: Only SUPER_ADMIN can update global categories.",
      );
    }

    const { id, name, nameNp, isActive } = data;
    const [updated] = await db
      .update(categories)
      .set({
        ...(name !== undefined ? { name: name.trim() } : {}),
        ...(nameNp !== undefined ? { nameNp: nameNp?.trim() || null } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        updatedAt: new Date(),
      })
      .where(eq(categories.id, id))
      .returning();

    if (!updated) throw new Error("Category not found.");
    return updated;
  });
