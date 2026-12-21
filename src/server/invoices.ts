import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { businesses, customers, invoiceItems, invoices } from "../db/schema";

const CreateInvoiceSchema = z.object({
  businessId: z.string().uuid(),
  customerId: z.string().uuid().nullable().optional(),
  dateBs: z.string().min(8),
  discountPaisa: z.number().int().min(0).default(0),
  paymentMethod: z.enum(["CASH", "FONEPAY_QR", "BANK_TRANSFER", "UDHARO"]),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid().nullable().optional(),
        description: z.string().min(1),
        qty: z.number().int().positive(),
        unitPricePaisa: z.number().int().min(0),
      })
    )
    .min(1),
});

export const listBusinessInvoices = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.string().uuid() }))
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
        customerName: customers.fullName,
      })
      .from(invoices)
      .leftJoin(
        customers,
        and(
          eq(invoices.customerId, customers.id),
          eq(customers.businessId, data.businessId)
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
      if (!biz) throw new Error("Business not found");

      const [{ cnt }] = await tx
        .select({ cnt: sql<number>`count(*)::int` })
        .from(invoices)
        .where(
          and(
            eq(invoices.businessId, data.businessId),
            eq(invoices.fiscalYear, biz.currentFiscalYear)
          )
        );

      const invoiceNumber = `${biz.currentFiscalYear}-${String(cnt + 1).padStart(5, "0")}`;
      const subtotalPaisa = data.items.reduce(
        (sum, item) => sum + item.qty * item.unitPricePaisa,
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
          qty: item.qty,
          unitPricePaisa: item.unitPricePaisa,
          lineTotalPaisa: item.qty * item.unitPricePaisa,
        }))
      );

      if (data.paymentMethod === "UDHARO" && data.customerId) {
        await tx
          .update(customers)
          .set({
            udharoBalancePaisa: sql`${customers.udharoBalancePaisa} + ${grandTotalPaisa}`,
          })
          .where(
            and(
              eq(customers.id, data.customerId),
              eq(customers.businessId, data.businessId)
            )
          );
      }

      return created;
    });
  });
