import crypto from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import {
  businesses,
  invoiceItems,
  invoices,
  khataCustomers,
} from "#/db/schema";

const CreateInvoiceSchema = z.object({
  businessId: z.uuid(),
  customerId: z.uuid().nullable().optional(),
  cashierUserId: z.uuid().nullable().optional(),
  dateBs: z.string().min(8),
  discountPaisa: z.number().int().min(0).default(0),
  paymentMethod: z.enum(["CASH", "FONEPAY_QR", "BANK_TRANSFER", "UDHARO"]),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.uuid().nullable().optional(),
        description: z.string().min(1),
        qtyBase: z.number().int().positive(),
        unitPricePaisa: z.number().int().min(0),
      })
    )
    .min(1),
});

export const listBusinessInvoices = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    return db
      .select({
        id: invoices.id,
        fiscalYear: invoices.fiscalYear,
        invoiceNumber: invoices.invoiceNumber,
        dateBs: invoices.dateBs,
        grandTotalPaisa: invoices.grandTotalPaisa,
        paymentMethod: invoices.paymentMethod,
        status: invoices.status,
        customerName: khataCustomers.fullName,
      })
      .from(invoices)
      .leftJoin(
        khataCustomers,
        and(
          eq(invoices.customerId, khataCustomers.id),
          eq(khataCustomers.businessId, data.businessId)
        )
      )
      .where(eq(invoices.businessId, data.businessId))
      .orderBy(desc(invoices.createdAt));
  });

export const createBusinessInvoice = createServerFn({ method: "POST" })
  .validator(CreateInvoiceSchema)
  .handler(async ({ data }) => {
    return db.transaction(async (tx) => {
      const [biz] = await tx
        .select()
        .from(businesses)
        .where(eq(businesses.id, data.businessId))
        .limit(1);

      if (!biz) {
        throw new Error("Business not found");
      }

      const [countRow] = await tx
        .select({ cnt: sql<number>`count(*)::int` })
        .from(invoices)
        .where(
          and(
            eq(invoices.businessId, data.businessId),
            eq(invoices.fiscalYear, biz.currentFiscalYear)
          )
        );

      const nextSeq = (countRow?.cnt ?? 0) + 1;
      const invoiceNumber = `${biz.currentFiscalYear}-${String(nextSeq).padStart(5, "0")}`;
      const subtotalPaisa = data.items.reduce(
        (sum, item) => sum + item.qtyBase * item.unitPricePaisa,
        0
      );
      const taxable = Math.max(0, subtotalPaisa - data.discountPaisa);
      const vatAmountPaisa =
        biz.taxMode === "VAT" ? Math.round(taxable * 0.13) : 0;
      const grandTotalPaisa = taxable + vatAmountPaisa;

      const [created] = await tx
        .insert(invoices)
        .values({
          businessId: data.businessId,
          customerId: data.customerId ?? null,
          cashierUserId: data.cashierUserId ?? null,
          syncUid: `inv-${crypto.randomUUID()}`,
          fiscalYear: biz.currentFiscalYear,
          invoiceNumber,
          dateBs: data.dateBs,
          subtotalPaisa,
          discountPaisa: data.discountPaisa,
          vatAmountPaisa,
          grandTotalPaisa,
          paymentMethod: data.paymentMethod,
          status: data.paymentMethod === "UDHARO" ? "ISSUED" : "PAID",
          notes: data.notes ?? null,
        })
        .returning();

      await tx.insert(invoiceItems).values(
        data.items.map((item) => ({
          businessId: data.businessId,
          invoiceId: created.id,
          productId: item.productId ?? null,
          description: item.description,
          qtyBase: item.qtyBase,
          unitPricePaisa: item.unitPricePaisa,
          lineTotalPaisa: item.qtyBase * item.unitPricePaisa,
        }))
      );

      if (data.paymentMethod === "UDHARO" && data.customerId) {
        await tx
          .update(khataCustomers)
          .set({
            balancePaisa: sql`${khataCustomers.balancePaisa} + ${grandTotalPaisa}`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(khataCustomers.id, data.customerId),
              eq(khataCustomers.businessId, data.businessId)
            )
          );
      }

      return created;
    });
  });
