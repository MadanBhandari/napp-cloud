import { createServerFn } from "@tanstack/react-start";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { suppliers } from "#/db/schema";

const CreateSupplierSchema = z.object({
  businessId: z.uuid(),
  name: z.string().min(1),
  contactPerson: z.string().optional(),
  phone: z.string().optional(),
  panNumber: z.string().optional(),
  address: z.string().optional(),
});

export const listBusinessSuppliers = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    return db
      .select()
      .from(suppliers)
      .where(eq(suppliers.businessId, data.businessId))
      .orderBy(asc(suppliers.name));
  });

export const createBusinessSupplier = createServerFn({ method: "POST" })
  .validator(CreateSupplierSchema)
  .handler(async ({ data }) => {
    const [created] = await db
      .insert(suppliers)
      .values({
        businessId: data.businessId,
        name: data.name.trim(),
        contactPerson: data.contactPerson?.trim() || null,
        phone: data.phone?.trim() || null,
        panNumber: data.panNumber?.trim() || null,
        address: data.address?.trim() || null,
        isActive: true,
      })
      .returning();

    return created;
  });
