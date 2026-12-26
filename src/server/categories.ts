import { createServerFn } from "@tanstack/react-start";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { categories } from "#/db/schema";

const CreateCategorySchema = z.object({
  businessId: z.uuid(),
  name: z.string().min(1),
  nameNp: z.string().optional(),
});

export const listBusinessCategories = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    return db
      .select()
      .from(categories)
      .where(eq(categories.businessId, data.businessId))
      .orderBy(asc(categories.name));
  });

export const createBusinessCategory = createServerFn({ method: "POST" })
  .validator(CreateCategorySchema)
  .handler(async ({ data }) => {
    const [created] = await db
      .insert(categories)
      .values({
        businessId: data.businessId,
        name: data.name.trim(),
        nameNp: data.nameNp?.trim() || null,
        isActive: true,
      })
      .returning();

    return created;
  });
