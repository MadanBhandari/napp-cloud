import { createFileRoute } from "@tanstack/react-router";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { businesses, khataCustomers as customers, products } from "@/db/schema";

export const Route = createFileRoute("/api/sync/pull")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
        if (!token) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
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
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        const url = new URL(request.url);
        const sinceParam = url.searchParams.get("since");
        const sinceDate = sinceParam ? new Date(sinceParam) : null;
        const validSince =
          sinceDate && !Number.isNaN(sinceDate.getTime()) ? sinceDate : null;

        const productRows = await db
          .select()
          .from(products)
          .where(
            validSince
              ? and(
                  eq(products.businessId, biz.id),
                  gt(products.updatedAt, validSince),
                )
              : eq(products.businessId, biz.id),
          );

        const customerRows = await db
          .select()
          .from(customers)
          .where(
            validSince
              ? and(
                  eq(customers.businessId, biz.id),
                  gt(customers.updatedAt, validSince),
                )
              : eq(customers.businessId, biz.id),
          );

        return Response.json({
          next_cursor: new Date().toISOString(),
          products: productRows.map((p) => ({
            sync_uid: p.syncUid,
            sku_code: p.skuCode,
            barcode: p.barcode,
            name_en: p.name,
            name_np: p.nameNp,
            category: p.category,
            brand: p.brand,
            base_unit_name: p.unitName,
            mrp_paisa: p.unitPricePaisa,
            is_vat_exempt: p.isVatExempt ? 1 : 0,
            reorder_level_base: p.reorderLevelBase,
            is_active: p.isActive ? 1 : 0,
          })),
          customers: customerRows.map((c) => ({
            sync_uid: c.syncUid,
            full_name: c.fullName,
            phone: c.phone,
            email: c.email,
            pan_number: c.panNumber,
            address: c.address,
            udharo_balance_paisa: c.udharoBalancePaisa,
          })),
        });
      },
    },
  },
});
