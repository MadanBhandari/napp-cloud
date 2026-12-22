import crypto from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { khataCustomers, khataEntries } from "#/db/schema";

const CreateCustomerSchema = z.object({
  businessId: z.uuid(),
  fullName: z.string().min(2),
  phone: z.string().optional(),
  email: z.email().optional().or(z.literal("")),
  panNumber: z.string().optional(),
  address: z.string().optional(),
});

const RecordKhataEntrySchema = z.object({
  businessId: z.uuid(),
  customerId: z.uuid(),
  entryType: z.enum(["CREDIT", "PAYMENT"]),
  amountPaisa: z.number().int().positive(),
  dateBs: z.string().min(8),
  notes: z.string().optional(),
  createdByUserId: z.uuid().nullable().optional(),
});

export const listBusinessCustomers = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    return db
      .select()
      .from(khataCustomers)
      .where(eq(khataCustomers.businessId, data.businessId))
      .orderBy(desc(khataCustomers.updatedAt));
  });

export const createBusinessCustomer = createServerFn({ method: "POST" })
  .validator(CreateCustomerSchema)
  .handler(async ({ data }) => {
    const [created] = await db
      .insert(khataCustomers)
      .values({
        businessId: data.businessId,
        syncUid: `cus-${crypto.randomUUID()}`,
        fullName: data.fullName.trim(),
        phone: data.phone?.trim() || null,
        email: data.email?.trim() || null,
        panNumber: data.panNumber?.trim() || null,
        address: data.address?.trim() || null,
        balancePaisa: 0,
      })
      .returning();

    return created;
  });

export const recordKhataEntry = createServerFn({ method: "POST" })
  .validator(RecordKhataEntrySchema)
  .handler(async ({ data }) => {
    return db.transaction(async (tx) => {
      const [customer] = await tx
        .select()
        .from(khataCustomers)
        .where(
          and(
            eq(khataCustomers.id, data.customerId),
            eq(khataCustomers.businessId, data.businessId)
          )
        )
        .limit(1);

      if (!customer) {
        throw new Error("Customer not found in this business");
      }

      const [entry] = await tx
        .insert(khataEntries)
        .values({
          businessId: data.businessId,
          customerId: data.customerId,
          syncUid: `kht-${crypto.randomUUID()}`,
          entryType: data.entryType,
          amountPaisa: data.amountPaisa,
          dateBs: data.dateBs,
          notes: data.notes?.trim() || null,
          createdByUserId: data.createdByUserId ?? null,
        })
        .returning();

      const delta =
        data.entryType === "CREDIT" ? data.amountPaisa : -data.amountPaisa;

      await tx
        .update(khataCustomers)
        .set({
          balancePaisa: sql`${khataCustomers.balancePaisa} + ${delta}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(khataCustomers.id, data.customerId),
            eq(khataCustomers.businessId, data.businessId)
          )
        );

      return entry;
    });
  });

export const listCustomerKhataEntries = createServerFn({ method: "GET" })
  .validator(
    z.object({
      businessId: z.uuid(),
      customerId: z.uuid(),
    })
  )
  .handler(async ({ data }) => {
    return db
      .select()
      .from(khataEntries)
      .where(
        and(
          eq(khataEntries.businessId, data.businessId),
          eq(khataEntries.customerId, data.customerId)
        )
      )
      .orderBy(desc(khataEntries.createdAt));
  });
