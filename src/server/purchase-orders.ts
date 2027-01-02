import crypto from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db";
import {
  products,
  purchaseOrderItems,
  purchaseOrders,
  stockBatches,
  suppliers,
  supplierTransactions,
} from "#/db/schema";

const PoItemSchema = z.object({
  productId: z.uuid(),
  unitName: z.string().min(1).default("pcs"),
  conversionFactor: z.number().int().min(1).default(1),
  qtyOrdered: z.number().int().positive(),
  unitCostPaisa: z.number().int().min(0),
});

const CreatePoSchema = z.object({
  businessId: z.uuid(),
  supplierId: z.uuid().nullable().optional(),
  docKind: z.enum(["PURCHASE_ORDER", "ESTIMATE"]).default("PURCHASE_ORDER"),
  poNumber: z.string().min(1),
  dateBs: z.string().min(8),
  validUntilBs: z.string().optional(),
  discountPaisa: z.number().int().min(0).default(0),
  vatRatePct: z.number().min(0).max(100).default(13),
  notes: z.string().optional(),
  items: z.array(PoItemSchema).min(1),
});

export const listPurchaseOrders = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid() }))
  .handler(async ({ data }) => {
    const orders = await db
      .select({
        id: purchaseOrders.id,
        poNumber: purchaseOrders.poNumber,
        docKind: purchaseOrders.docKind,
        dateBs: purchaseOrders.dateBs,
        validUntilBs: purchaseOrders.validUntilBs,
        grandTotalPaisa: purchaseOrders.grandTotalPaisa,
        status: purchaseOrders.status,
        supplierId: purchaseOrders.supplierId,
        supplierName: suppliers.name,
        createdAt: purchaseOrders.createdAt,
      })
      .from(purchaseOrders)
      .leftJoin(suppliers, eq(purchaseOrders.supplierId, suppliers.id))
      .where(eq(purchaseOrders.businessId, data.businessId))
      .orderBy(desc(purchaseOrders.createdAt));

    return orders;
  });

export const createPurchaseOrder = createServerFn({ method: "POST" })
  .validator(CreatePoSchema)
  .handler(async ({ data }) => {
    return db.transaction(async (tx) => {
      const subtotalPaisa = data.items.reduce(
        (sum, it) => sum + it.qtyOrdered * it.unitCostPaisa,
        0,
      );
      const taxablePaisa = Math.max(0, subtotalPaisa - data.discountPaisa);
      const vatAmountPaisa = Math.round((taxablePaisa * data.vatRatePct) / 100);
      const grandTotalPaisa = taxablePaisa + vatAmountPaisa;

      const [created] = await tx
        .insert(purchaseOrders)
        .values({
          businessId: data.businessId,
          supplierId: data.supplierId ?? null,
          poNumber: data.poNumber.trim(),
          docKind: data.docKind,
          dateBs: data.dateBs.trim(),
          validUntilBs: data.validUntilBs?.trim() || null,
          subtotalPaisa,
          discountPaisa: data.discountPaisa,
          vatAmountPaisa,
          grandTotalPaisa,
          status: "DRAFT",
          notes: data.notes?.trim() || null,
        })
        .returning();

      await tx.insert(purchaseOrderItems).values(
        data.items.map((it) => ({
          purchaseOrderId: created.id,
          productId: it.productId,
          unitName: it.unitName,
          conversionFactor: it.conversionFactor,
          qtyOrdered: it.qtyOrdered,
          unitCostPaisa: it.unitCostPaisa,
          lineTotalPaisa: it.qtyOrdered * it.unitCostPaisa,
        })),
      );

      return created;
    });
  });

export const updatePurchaseOrderStatus = createServerFn({ method: "POST" })
  .validator(
    z.object({
      businessId: z.uuid(),
      id: z.uuid(),
      status: z.enum(["DRAFT", "SENT", "APPROVED", "CANCELLED"]),
    }),
  )
  .handler(async ({ data }) => {
    const [updated] = await db
      .update(purchaseOrders)
      .set({ status: data.status, updatedAt: new Date() })
      .where(
        and(
          eq(purchaseOrders.id, data.id),
          eq(purchaseOrders.businessId, data.businessId),
        ),
      )
      .returning();
    if (!updated) throw new Error("Purchase order not found.");
    return updated;
  });

// export const convertPurchaseOrderToStockIn = createServerFn({ method: "POST" })
//   .validator(
//     z.object({
//       businessId: z.uuid(),
//       purchaseOrderId: z.uuid(),
//       receivedDateBs: z.string().min(8),
//       paymentMethod: z
//         .enum(["CREDIT", "CASH", "BANK", "FONEPAY", "CHEQUE"])
//         .default("CREDIT"),
//     }),
//   )
//   .handler(async ({ data }) => {
//     return db.transaction(async (tx) => {
//       const [po] = await tx
//         .select()
//         .from(purchaseOrders)
//         .where(
//           and(
//             eq(purchaseOrders.id, data.purchaseOrderId),
//             eq(purchaseOrders.businessId, data.businessId),
//           ),
//         )
//         .limit(1);

//       if (!po) throw new Error("Purchase order not found.");
//       if (po.status === "RECEIVED") {
//         throw new Error("This order has already been received.");
//       }

//       const lineItems = await tx
//         .select()
//         .from(purchaseOrderItems)
//         .where(eq(purchaseOrderItems.purchaseOrderId, po.id));

//       if (lineItems.length === 0) {
//         throw new Error("Purchase order has no items.");
//       }

//       const supplierRow = po.supplierId
//         ? (
//             await tx
//               .select({ name: suppliers.name })
//               .from(suppliers)
//               .where(eq(suppliers.id, po.supplierId))
//               .limit(1)
//           )[0] ?? null
//         : null;

//       await tx.insert(stockBatches).values(
//         lineItems.map((it) => {
//           const qtyBase = it.qtyOrdered * it.conversionFactor;
//           const costPerBase = Math.round(
//             it.unitCostPaisa / Math.max(1, it.conversionFactor),
//           );
//           return {
//             businessId: data.businessId,
//             productId: it.productId,
//             syncUid: `stb-${crypto.randomUUID()}`,
//             batchNumber: po.poNumber,
//             supplierId: po.supplierId,
//             supplierName: supplierRow?.name ?? null,
//             initialQtyBase: qtyBase,
//             remainingQtyBase: qtyBase,
//             costPricePerBasePaisa: costPerBase,
//             receivedDateBs: data.receivedDateBs.trim(),
//           };
//         }),
//       );

//       if (po.supplierId && po.grandTotalPaisa > 0) {
//         await tx.insert(supplierTransactions).values({
//           businessId: data.businessId,
//           supplierId: po.supplierId,
//           txType: "PURCHASE_BILL",
//           amountPaisa: po.grandTotalPaisa,
//           paymentMethod: data.paymentMethod,
//           referenceNo: po.poNumber,
//           dateBs: data.receivedDateBs.trim(),
//           notes: `Converted from ${po.docKind} ${po.poNumber}`,
//         });

//         if (data.paymentMethod === "CREDIT") {
//           await tx
//             .update(suppliers)
//             .set({
//               balancePaisa: sql`${suppliers.balancePaisa} + ${po.grandTotalPaisa}`,
//               updatedAt: new Date(),
//             })
//             .where(
//               and(
//                 eq(suppliers.id, po.supplierId),
//                 eq(suppliers.businessId, data.businessId),
//               ),
//             );
//         }
//       }

//       const [updated] = await tx
//         .update(purchaseOrders)
//         .set({ status: "RECEIVED", updatedAt: new Date() })
//         .where(eq(purchaseOrders.id, po.id))
//         .returning();

//       return updated;
//     });
//   });

  
const ConversionItemSchema = z.object({
  productId: z.uuid(),
  unitName: z.string().min(1).default("pcs"),
  conversionFactor: z.number().int().min(1).default(1),
  qtyOrdered: z.number().int().positive(),
  unitCostPaisa: z.number().int().min(0),
  batchNumber: z.string().optional(),
  expiryDateAd: z.string().optional(), // YYYY-MM-DD
});

const ConvertPoToStockInSchema = z.object({
  businessId: z.uuid(),
  purchaseOrderId: z.uuid(),
  supplierId: z.uuid().nullable().optional(),
  receivedDateBs: z.string().min(8),
  paymentMethod: z
    .enum(["CREDIT", "CASH", "BANK", "FONEPAY", "CHEQUE"])
    .default("CREDIT"),
  recordSupplierBill: z.boolean().default(true),
  discountPaisa: z.number().int().min(0).default(0),
  vatRatePct: z.number().min(0).max(100).default(13),
  notes: z.string().optional(),
  items: z.array(ConversionItemSchema).min(1, "Keep at least one item to receive."),
});

export const getPurchaseOrderForConversion = createServerFn({ method: "GET" })
  .validator(z.object({ businessId: z.uuid(), purchaseOrderId: z.uuid() }))
  .handler(async ({ data }) => {
    const [po] = await db
      .select()
      .from(purchaseOrders)
      .where(
        and(
          eq(purchaseOrders.id, data.purchaseOrderId),
          eq(purchaseOrders.businessId, data.businessId),
        ),
      )
      .limit(1);

    if (!po) throw new Error("Purchase order not found.");

    const items = await db
      .select({
        id: purchaseOrderItems.id,
        productId: purchaseOrderItems.productId,
        skuCode: products.skuCode,
        productName: products.nameEn,
        baseUnitName: products.baseUnitName,
        unitName: purchaseOrderItems.unitName,
        conversionFactor: purchaseOrderItems.conversionFactor,
        qtyOrdered: purchaseOrderItems.qtyOrdered,
        unitCostPaisa: purchaseOrderItems.unitCostPaisa,
      })
      .from(purchaseOrderItems)
      .innerJoin(products, eq(purchaseOrderItems.productId, products.id))
      .where(eq(purchaseOrderItems.purchaseOrderId, po.id));

    return { po, items };
  });

export const convertPurchaseOrderToStockIn = createServerFn({ method: "POST" })
  .validator(ConvertPoToStockInSchema)
  .handler(async ({ data }) => {
    return db.transaction(async (tx) => {
      const [po] = await tx
        .select()
        .from(purchaseOrders)
        .where(
          and(
            eq(purchaseOrders.id, data.purchaseOrderId),
            eq(purchaseOrders.businessId, data.businessId),
          ),
        )
        .limit(1);

      if (!po) throw new Error("Purchase order not found.");
      if (po.status === "RECEIVED") {
        throw new Error("This purchase order has already been converted.");
      }

      // 1. Validate all products belong to this tenant
      const requestedIds = [...new Set(data.items.map((i) => i.productId))];
      const validProducts = await tx
        .select({ id: products.id })
        .from(products)
        .where(
          and(
            eq(products.businessId, data.businessId),
            inArray(products.id, requestedIds),
          ),
        );

      if (validProducts.length !== requestedIds.length) {
        throw new Error("One or more products do not belong to this business.");
      }

      const effectiveSupplierId =
        data.supplierId !== undefined ? data.supplierId : po.supplierId;

      const supplierRow = effectiveSupplierId
        ? (
            await tx
              .select({ id: suppliers.id, name: suppliers.name })
              .from(suppliers)
              .where(
                and(
                  eq(suppliers.id, effectiveSupplierId),
                  eq(suppliers.businessId, data.businessId),
                ),
              )
              .limit(1)
          )[0] ?? null
        : null;

      // 2. Reconcile PO line items to match what was actually received
      await tx
        .delete(purchaseOrderItems)
        .where(eq(purchaseOrderItems.purchaseOrderId, po.id));

      await tx.insert(purchaseOrderItems).values(
        data.items.map((it) => ({
          purchaseOrderId: po.id,
          productId: it.productId,
          unitName: it.unitName.trim(),
          conversionFactor: it.conversionFactor,
          qtyOrdered: it.qtyOrdered,
          unitCostPaisa: it.unitCostPaisa,
          lineTotalPaisa: it.qtyOrdered * it.unitCostPaisa,
        })),
      );

      // 3. Recalculate totals from final items
      const subtotalPaisa = data.items.reduce(
        (sum, it) => sum + it.qtyOrdered * it.unitCostPaisa,
        0,
      );
      const taxablePaisa = Math.max(0, subtotalPaisa - data.discountPaisa);
      const vatAmountPaisa = Math.round((taxablePaisa * data.vatRatePct) / 100);
      const grandTotalPaisa = taxablePaisa + vatAmountPaisa;

      // 4. Insert FEFO stock batches using adjusted quantities, costs, batch #s & expiry
      const insertedBatches = await tx
        .insert(stockBatches)
        .values(
          data.items.map((it) => {
            const qtyBase = it.qtyOrdered * it.conversionFactor;
            const costPerBase = Math.round(
              it.unitCostPaisa / Math.max(1, it.conversionFactor),
            );
            return {
              businessId: data.businessId,
              productId: it.productId,
              syncUid: `stb-${crypto.randomUUID()}`,
              batchNumber: it.batchNumber?.trim() || po.poNumber,
              supplierId: effectiveSupplierId,
              supplierName: supplierRow?.name ?? null,
              initialQtyBase: qtyBase,
              remainingQtyBase: qtyBase,
              costPricePerBasePaisa: costPerBase,
              expiryDateAd: it.expiryDateAd?.trim() || null,
              receivedDateBs: data.receivedDateBs.trim(),
            };
          }),
        )
        .returning();

      // 5. Optional supplier ledger bill & payable balance update
      if (data.recordSupplierBill && effectiveSupplierId && grandTotalPaisa > 0) {
        await tx.insert(supplierTransactions).values({
          businessId: data.businessId,
          supplierId: effectiveSupplierId,
          txType: "PURCHASE_BILL",
          amountPaisa: grandTotalPaisa,
          paymentMethod: data.paymentMethod,
          referenceNo: po.poNumber,
          dateBs: data.receivedDateBs.trim(),
          notes:
            data.notes?.trim() ||
            `Stock-in from ${po.docKind} ${po.poNumber} (${data.items.length} item(s))`,
        });

        if (data.paymentMethod === "CREDIT") {
          await tx
            .update(suppliers)
            .set({
              balancePaisa: sql`${suppliers.balancePaisa} + ${grandTotalPaisa}`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(suppliers.id, effectiveSupplierId),
                eq(suppliers.businessId, data.businessId),
              ),
            );
        }
      }

      // 6. Mark PO as RECEIVED with reconciled totals
      const [updatedPo] = await tx
        .update(purchaseOrders)
        .set({
          supplierId: effectiveSupplierId,
          subtotalPaisa,
          discountPaisa: data.discountPaisa,
          vatAmountPaisa,
          grandTotalPaisa,
          status: "RECEIVED",
          notes: data.notes?.trim() ?? po.notes,
          updatedAt: new Date(),
        })
        .where(eq(purchaseOrders.id, po.id))
        .returning();

      return { po: updatedPo, batchCount: insertedBatches.length, grandTotalPaisa };
    });
  });
