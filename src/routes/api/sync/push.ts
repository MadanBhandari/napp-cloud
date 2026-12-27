import { createFileRoute } from "@tanstack/react-router";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { businesses, khataCustomers as customers, invoiceItems, invoices } from "@/db/schema";

interface PushChange {
  id: number;
  entity_type: string;
  entity_uid: string;
  operation: string;
  payload: Record<string, any>;
}

export const Route = createFileRoute("/api/sync/push")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authHeader = request.headers.get("authorization") ?? "";
        const token = authHeader.replace(/^Bearer\s+/i, "").trim();
        const deviceId = request.headers.get("x-device-id") ?? "unknown-device";

        if (!token) {
          return Response.json(
            { error: "Missing Bearer token" },
            { status: 401 },
          );
        }

        const [biz] = await db
          .select()
          .from(businesses)
          .where(
            and(
              eq(businesses.syncApiToken, token),
              eq(businesses.isActive, true),
            ),
          )
          .limit(1);

        if (!biz) {
          return Response.json(
            { error: "Invalid or inactive business token" },
            { status: 403 },
          );
        }

        const body = (await request.json()) as { changes?: PushChange[] };
        const changes = Array.isArray(body.changes) ? body.changes : [];
        const accepted_uids: string[] = [];

        for (const change of changes) {
          try {
            if (
              change.entity_type === "invoice" &&
              change.operation === "INSERT"
            ) {
              const p = change.payload;

              const [existing] = await db
                .select({ id: invoices.id })
                .from(invoices)
                .where(
                  and(
                    eq(invoices.businessId, biz.id),
                    eq(invoices.syncUid, change.entity_uid),
                  ),
                )
                .limit(1);

              if (!existing) {
                await db.transaction(async (tx) => {
                  const [inserted] = await tx
                    .insert(invoices)
                    .values({
                      businessId: biz.id,
                      syncUid: change.entity_uid,
                      deviceId,
                      fiscalYear: String(
                        p.fiscal_year ?? biz.currentFiscalYear,
                      ),
                      invoiceNumber: String(p.invoice_number),
                      dateBs: String(p.date_bs ?? "2083-09-06"),
                      subtotalPaisa: Number(p.subtotal_paisa ?? 0),
                      discountPaisa: Number(p.discount_paisa ?? 0),
                      vatAmountPaisa: Number(p.vat_amount_paisa ?? 0),
                      grandTotalPaisa: Number(p.grand_total_paisa ?? 0),
                      paymentMethod: String(p.payment_method ?? "CASH"),
                      status: p.payment_method === "UDHARO" ? "ISSUED" : "PAID",
                      notes: p.customer_name
                        ? `Customer: ${p.customer_name}`
                        : null,
                    })
                    .returning();

                  if (Array.isArray(p.items) && p.items.length > 0) {
                    await tx.insert(invoiceItems).values(
                      p.items.map((item: any) => ({
                        businessId: biz.id,
                        invoiceId: inserted.id,
                        description: String(item.unit_sold_name ?? "Item"),
                        qty: Number(item.qty_sold ?? 1),
                        unitPricePaisa: Number(item.unit_price_paisa ?? 0),
                        lineTotalPaisa:
                          Number(item.qty_sold ?? 1) *
                          Number(item.unit_price_paisa ?? 0),
                      })),
                    );
                  }
                });
              }

              accepted_uids.push(change.entity_uid);
            } else if (change.entity_type === "customer") {
              const p = change.payload;
              await db
                .insert(customers)
                .values({
                  businessId: biz.id,
                  syncUid: change.entity_uid,
                  fullName: String(p.full_name ?? "Customer"),
                  phone: p.phone ?? null,
                  address: p.address ?? null,
                  udharoBalancePaisa: Number(p.balance_paisa ?? 0),
                })
                .onConflictDoUpdate({
                  target: [customers.businessId, customers.syncUid],
                  set: {
                    fullName: String(p.full_name ?? "Customer"),
                    phone: p.phone ?? null,
                    udharoBalancePaisa: Number(p.balance_paisa ?? 0),
                    updatedAt: new Date(),
                  },
                });

              accepted_uids.push(change.entity_uid);
            }
          } catch (err) {
            console.error(`Failed to sync ${change.entity_uid}:`, err);
          }
        }

        return Response.json({
          accepted_uids,
          server_time: new Date().toISOString(),
        });
      },
    },
  },
});
