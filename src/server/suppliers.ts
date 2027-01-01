import { createServerFn } from "@tanstack/react-start";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import { suppliers, supplierTransactions } from "#/db/schema";

const CreateSupplierSchema = z.object({
  businessId: z.uuid(),
  name: z.string().min(2),
  contactPerson: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().optional(),
  panNumber: z.string().optional(),
  openingBalancePaisa: z.number().int().default(0),
});

const UpdateSupplierSchema = z.object({
  id: z.uuid(),
  businessId: z.uuid(),
  name: z.string().min(2).optional(),
  contactPerson: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().email().nullable().optional().or(z.literal("")),
  address: z.string().nullable().optional(),
  panNumber: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

const RecordSupplierTxSchema = z.object({
  businessId: z.uuid(),
  supplierId: z.uuid(),
  txType: z.enum(["PURCHASE_BILL", "PAYMENT", "RETURN", "ADJUSTMENT"]),
  amountPaisa: z.number().int().refine((v) => v !== 0, "Amount cannot be zero"),
  paymentMethod: z
    .enum(["CASH", "BANK", "FONEPAY", "CHEQUE", "CREDIT"])
    .default("CASH"),
  referenceNo: z.string().optional(),
  dateBs: z.string().min(8),
  notes: z.string().optional(),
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
        email: data.email?.trim() || null,
        address: data.address?.trim() || null,
        panNumber: data.panNumber?.trim() || null,
        balancePaisa: data.openingBalancePaisa,
      })
      .returning();

    return created;
  });

export const updateBusinessSupplier = createServerFn({ method: "POST" })
  .validator(UpdateSupplierSchema)
  .handler(async ({ data }) => {
    const { id, businessId, name, email, ...rest } = data;
    const [updated] = await db
      .update(suppliers)
      .set({
        ...rest,
        ...(name !== undefined ? { name: name.trim() } : {}),
        ...(email !== undefined ? { email: email?.trim() || null } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(suppliers.id, id), eq(suppliers.businessId, businessId)))
      .returning();

    if (!updated) throw new Error("Supplier not found in this business.");
    return updated;
  });

export const listSupplierTransactions = createServerFn({ method: "GET" })
  .validator(
    z.object({
      businessId: z.uuid(),
      supplierId: z.uuid(),
    })
  )
  .handler(async ({ data }) => {
    return db
      .select()
      .from(supplierTransactions)
      .where(
        and(
          eq(supplierTransactions.businessId, data.businessId),
          eq(supplierTransactions.supplierId, data.supplierId)
        )
      )
      .orderBy(desc(supplierTransactions.createdAt));
  });

export const recordSupplierTransaction = createServerFn({ method: "POST" })
  .validator(RecordSupplierTxSchema)
  .handler(async ({ data }) => {
    return db.transaction(async (tx) => {
      const [sup] = await tx
        .select({ id: suppliers.id })
        .from(suppliers)
        .where(
          and(
            eq(suppliers.id, data.supplierId),
            eq(suppliers.businessId, data.businessId)
          )
        )
        .limit(1);

      if (!sup) throw new Error("Supplier not found.");

      const absAmount = Math.abs(data.amountPaisa);
      let balanceDelta = 0;

      if (data.txType === "PURCHASE_BILL") balanceDelta = absAmount;
      else if (data.txType === "PAYMENT" || data.txType === "RETURN")
        balanceDelta = -absAmount;
      else balanceDelta = data.amountPaisa; // ADJUSTMENT keeps sign

      const [entry] = await tx
        .insert(supplierTransactions)
        .values({
          businessId: data.businessId,
          supplierId: data.supplierId,
          txType: data.txType,
          amountPaisa:
            data.txType === "ADJUSTMENT" ? data.amountPaisa : absAmount,
          paymentMethod: data.paymentMethod,
          referenceNo: data.referenceNo?.trim() || null,
          dateBs: data.dateBs.trim(),
          notes: data.notes?.trim() || null,
        })
        .returning();

      const [updatedSupplier] = await tx
        .update(suppliers)
        .set({
          balancePaisa: sql`${suppliers.balancePaisa} + ${balanceDelta}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(suppliers.id, data.supplierId),
            eq(suppliers.businessId, data.businessId)
          )
        )
        .returning();

      return { entry, supplier: updatedSupplier };
    });
  });
