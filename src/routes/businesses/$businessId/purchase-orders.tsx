import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ConvertPoModal } from "#/components/ConvertPoModal";
import { listBusinessProducts } from "#/server/products";
import {
  createPurchaseOrder,
  getPurchaseOrderForConversion,
  listPurchaseOrders,
  updatePurchaseOrderStatus,
} from "#/server/purchase-orders";
import { listBusinessSuppliers } from "#/server/suppliers";

export const Route = createFileRoute("/businesses/$businessId/purchase-orders")(
  {
    loader: async ({ params }) => {
      const [orders, products, suppliers] = await Promise.all([
        listPurchaseOrders({ data: { businessId: params.businessId } }),
        listBusinessProducts({ data: { businessId: params.businessId } }),
        listBusinessSuppliers({ data: { businessId: params.businessId } }),
      ]);
      return { orders, products, suppliers };
    },
    component: PurchaseOrdersPage,
  },
);

type DocKind = "PURCHASE_ORDER" | "ESTIMATE";
type PoStatus = "DRAFT" | "SENT" | "APPROVED" | "RECEIVED" | "CANCELLED";

interface PoLineDraft {
  rowId: string;
  productId: string;
  unitName: string;
  conversionFactor: number;
  qtyOrdered: string;
  unitCostNpr: string;
}

interface ConversionState {
  po: {
    id: string;
    poNumber: string;
    docKind: string;
    supplierId: string | null;
    discountPaisa: number;
    notes: string | null;
  };
  items: {
    productId: string;
    unitName: string;
    conversionFactor: number;
    qtyOrdered: number;
    unitCostPaisa: number;
  }[];
}

const STATUS_BADGE: Record<PoStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  SENT: "bg-sky-50 text-sky-700 border-sky-200",
  APPROVED: "bg-amber-50 text-amber-800 border-amber-200",
  RECEIVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
};

function formatNPR(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function makeLine(defaultProductId = "", defaultUnit = "pcs"): PoLineDraft {
  return {
    rowId: crypto.randomUUID(),
    productId: defaultProductId,
    unitName: defaultUnit,
    conversionFactor: 1,
    qtyOrdered: "1",
    unitCostNpr: "0.00",
  };
}

function PurchaseOrdersPage() {
  const { businessId } = Route.useParams();
  const initialData = Route.useLoaderData();

  const [orders, setOrders] = useState(initialData.orders);
  const products = initialData.products;
  const suppliers = initialData.suppliers;

  // Create form state
  const [showForm, setShowForm] = useState(false);
  const [docKind, setDocKind] = useState<DocKind>("PURCHASE_ORDER");
  const [poNumber, setPoNumber] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [dateBs, setDateBs] = useState("2083-09-19");
  const [validUntilBs, setValidUntilBs] = useState("");
  const [discountNpr, setDiscountNpr] = useState("0");
  const [vatRatePct, setVatRatePct] = useState("13");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<PoLineDraft[]>(() => [
    makeLine(products[0]?.id ?? "", products[0]?.baseUnitName ?? "pcs"),
  ]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"ALL" | DocKind>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | PoStatus>("ALL");

  // Conversion modal
  const [conversionState, setConversionState] =
    useState<ConversionState | null>(null);
  const [loadingConversionId, setLoadingConversionId] = useState<string | null>(
    null,
  );
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const draftTotals = useMemo(() => {
    const subtotalPaisa = lines.reduce((sum, l) => {
      const qty = Number(l.qtyOrdered);
      const cost = Number(l.unitCostNpr);
      if (
        !Number.isFinite(qty) ||
        !Number.isFinite(cost) ||
        qty <= 0 ||
        cost < 0
      ) {
        return sum;
      }
      return sum + Math.round(qty * cost * 100);
    }, 0);
    const discountPaisa = Math.max(
      0,
      Math.round((Number(discountNpr) || 0) * 100),
    );
    const vatPct = Math.max(0, Number(vatRatePct) || 0);
    const taxablePaisa = Math.max(0, subtotalPaisa - discountPaisa);
    const vatAmountPaisa = Math.round((taxablePaisa * vatPct) / 100);
    return {
      subtotalPaisa,
      discountPaisa,
      vatAmountPaisa,
      grandTotalPaisa: taxablePaisa + vatAmountPaisa,
    };
  }, [lines, discountNpr, vatRatePct]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (kindFilter !== "ALL" && o.docKind !== kindFilter) return false;
      if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
      if (!q) return true;
      const hay = [o.poNumber, o.supplierName ?? "", o.dateBs, o.docKind]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [orders, searchQuery, kindFilter, statusFilter]);

  const reloadOrders = async () => {
    const fresh = await listPurchaseOrders({ data: { businessId } });
    setOrders(fresh);
  };

  const updateLine = (rowId: string, patch: Partial<PoLineDraft>) => {
    setLines((prev) =>
      prev.map((l) => (l.rowId === rowId ? { ...l, ...patch } : l)),
    );
  };

  const addLine = () => {
    const first = products[0];
    setLines((prev) => [
      ...prev,
      makeLine(first?.id ?? "", first?.baseUnitName ?? "pcs"),
    ]);
  };

  const removeLine = (rowId: string) => {
    setLines((prev) =>
      prev.length > 1 ? prev.filter((l) => l.rowId !== rowId) : prev,
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const parsedItems: {
      productId: string;
      unitName: string;
      conversionFactor: number;
      qtyOrdered: number;
      unitCostPaisa: number;
    }[] = [];

    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const qty = Number(l.qtyOrdered);
      const costPaisa = Math.round(Number(l.unitCostNpr) * 100);

      if (!l.productId) {
        setBanner({ type: "err", text: `Item ${i + 1}: Select a product.` });
        return;
      }
      if (!Number.isInteger(qty) || qty <= 0) {
        setBanner({
          type: "err",
          text: `Item ${i + 1}: Enter a valid positive quantity.`,
        });
        return;
      }
      if (!Number.isFinite(costPaisa) || costPaisa < 0) {
        setBanner({
          type: "err",
          text: `Item ${i + 1}: Enter a valid unit cost.`,
        });
        return;
      }

      parsedItems.push({
        productId: l.productId,
        unitName: l.unitName.trim() || "pcs",
        conversionFactor: Math.max(1, Number(l.conversionFactor) || 1),
        qtyOrdered: qty,
        unitCostPaisa: costPaisa,
      });
    }

    setSaving(true);
    try {
      const prefix = docKind === "ESTIMATE" ? "EST" : "PO";
      const finalNumber =
        poNumber.trim() || `${prefix}-${Date.now().toString().slice(-6)}`;

      await createPurchaseOrder({
        data: {
          businessId,
          supplierId: supplierId || null,
          docKind,
          poNumber: finalNumber,
          dateBs: dateBs.trim(),
          validUntilBs: validUntilBs.trim() || undefined,
          discountPaisa: draftTotals.discountPaisa,
          vatRatePct: Math.max(0, Number(vatRatePct) || 0),
          notes: notes.trim() || undefined,
          items: parsedItems,
        },
      });

      setPoNumber("");
      setSupplierId("");
      setValidUntilBs("");
      setDiscountNpr("0");
      setNotes("");
      setLines([
        makeLine(products[0]?.id ?? "", products[0]?.baseUnitName ?? "pcs"),
      ]);
      setShowForm(false);
      setBanner({
        type: "ok",
        text: `${docKind === "ESTIMATE" ? "Estimate" : "Purchase order"} ${finalNumber} saved.`,
      });
      await reloadOrders();
    } catch (err) {
      setBanner({
        type: "err",
        text:
          err instanceof Error ? err.message : "Failed to save purchase order.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (
    id: string,
    status: "DRAFT" | "SENT" | "APPROVED" | "CANCELLED",
  ) => {
    setUpdatingStatusId(id);
    setBanner(null);
    try {
      await updatePurchaseOrderStatus({ data: { businessId, id, status } });
      await reloadOrders();
      setBanner({ type: "ok", text: `Status updated to ${status}.` });
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to update status.",
      });
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleOpenConvert = async (purchaseOrderId: string) => {
    setLoadingConversionId(purchaseOrderId);
    setBanner(null);
    try {
      const detail = await getPurchaseOrderForConversion({
        data: { businessId, purchaseOrderId },
      });
      setConversionState({
        po: {
          id: detail.po.id,
          poNumber: detail.po.poNumber,
          docKind: detail.po.docKind,
          supplierId: detail.po.supplierId,
          discountPaisa: detail.po.discountPaisa,
          notes: detail.po.notes,
        },
        items: detail.items.map((it) => ({
          productId: it.productId,
          unitName: it.unitName,
          conversionFactor: it.conversionFactor,
          qtyOrdered: it.qtyOrdered,
          unitCostPaisa: it.unitCostPaisa,
        })),
      });
    } catch (err) {
      setBanner({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "Could not load order for conversion.",
      });
    } finally {
      setLoadingConversionId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            Purchase Orders &amp; Estimates
          </h1>
          <p className="text-xs text-slate-500">
            Draft supplier quotes or purchase orders, then convert into stock-in
            batches with line-item edits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/businesses/$businessId/purchases"
            params={{ businessId }}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800"
          >
            Stock-In Batches
          </Link>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
          >
            {showForm ? "Close Form" : "+ New PO / Estimate"}
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs font-bold ${
            banner.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Create PO / Estimate Form */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-extrabold text-slate-900">
              Create Purchase Order / Estimate
            </h2>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setDocKind("PURCHASE_ORDER")}
                className={`px-3 py-1.5 rounded-lg ${
                  docKind === "PURCHASE_ORDER"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600"
                }`}
              >
                Purchase Order
              </button>
              <button
                type="button"
                onClick={() => setDocKind("ESTIMATE")}
                className={`px-3 py-1.5 rounded-lg ${
                  docKind === "ESTIMATE"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600"
                }`}
              >
                Estimate / Quote
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label
                htmlFor="po-number"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                {docKind === "ESTIMATE" ? "Estimate #" : "PO #"}
              </label>
              <input
                id="po-number"
                type="text"
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
                placeholder="Auto if blank"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="po-supplier"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Supplier
              </label>
              <select
                id="po-supplier"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">Select supplier (optional)</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="po-date-bs"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Date (BS) *
              </label>
              <input
                id="po-date-bs"
                type="text"
                required
                value={dateBs}
                onChange={(e) => setDateBs(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>

            <div>
              <label
                htmlFor="po-valid-bs"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Valid Until (BS)
              </label>
              <input
                id="po-valid-bs"
                type="text"
                value={validUntilBs}
                onChange={(e) => setValidUntilBs(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase text-slate-500">
                Line Items ({lines.length})
              </span>
              <button
                type="button"
                onClick={addLine}
                disabled={products.length === 0}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-bold"
              >
                + Add Item
              </button>
            </div>

            {lines.map((line, idx) => (
              <div
                key={line.rowId}
                className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 items-end"
              >
                <div className="lg:col-span-5">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Product #{idx + 1} *
                  </label>
                  <select
                    required
                    value={line.productId}
                    onChange={(e) => {
                      const prod = products.find(
                        (p) => p.id === e.target.value,
                      );
                      updateLine(line.rowId, {
                        productId: e.target.value,
                        unitName: prod?.baseUnitName ?? "pcs",
                        conversionFactor: 1,
                      });
                    }}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                  >
                    {products.length === 0 && (
                      <option value="">No products available</option>
                    )}
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.skuCode} — {p.nameEn} ({p.baseUnitName})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Qty *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={line.qtyOrdered}
                    onChange={(e) =>
                      updateLine(line.rowId, { qtyOrdered: e.target.value })
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Unit &times; Factor
                  </label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={line.unitName}
                      onChange={(e) =>
                        updateLine(line.rowId, { unitName: e.target.value })
                      }
                      className="w-16 px-2 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                    />
                    <input
                      type="number"
                      min="1"
                      value={line.conversionFactor}
                      onChange={(e) =>
                        updateLine(line.rowId, {
                          conversionFactor: Math.max(
                            1,
                            Number(e.target.value) || 1,
                          ),
                        })
                      }
                      className="w-14 px-2 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Unit Cost (NPR) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={line.unitCostNpr}
                    onChange={(e) =>
                      updateLine(line.rowId, { unitCostNpr: e.target.value })
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>

                <div className="lg:col-span-1 flex justify-end pb-1">
                  <button
                    type="button"
                    disabled={lines.length === 1}
                    onClick={() => removeLine(line.rowId)}
                    className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-40 text-xs font-bold"
                  >
                    &times;
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label
                htmlFor="po-discount"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Discount (NPR)
              </label>
              <input
                id="po-discount"
                type="number"
                step="0.01"
                min="0"
                value={discountNpr}
                onChange={(e) => setDiscountNpr(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
              />
            </div>
            <div>
              <label
                htmlFor="po-vat"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                VAT (%)
              </label>
              <input
                id="po-vat"
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={vatRatePct}
                onChange={(e) => setVatRatePct(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
              />
            </div>
            <div>
              <label
                htmlFor="po-notes"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Notes
              </label>
              <input
                id="po-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Delivery terms or remarks"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="text-xs space-x-4 text-slate-600">
              <span>
                Subtotal:{" "}
                <strong className="text-slate-900">
                  {formatNPR(draftTotals.subtotalPaisa)}
                </strong>
              </span>
              <span>
                VAT:{" "}
                <strong className="text-slate-900">
                  {formatNPR(draftTotals.vatAmountPaisa)}
                </strong>
              </span>
              <span className="text-sm">
                Total:{" "}
                <strong className="text-slate-900">
                  {formatNPR(draftTotals.grandTotalPaisa)}
                </strong>
              </span>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || products.length === 0}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
              >
                {saving ? "Saving..." : "Save Document"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Search, Filters & Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="po-search"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Search Orders / Estimates
            </label>
            <input
              id="po-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="PO #, estimate #, supplier, or BS date..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="po-kind-filter"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Type
            </label>
            <select
              id="po-kind-filter"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as "ALL" | DocKind)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            >
              <option value="ALL">All Types</option>
              <option value="PURCHASE_ORDER">Purchase Orders</option>
              <option value="ESTIMATE">Estimates</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="po-status-filter"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Status
            </label>
            <select
              id="po-status-filter"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "ALL" | PoStatus)
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="SENT">Sent</option>
              <option value="APPROVED">Approved</option>
              <option value="RECEIVED">Received</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-2.5 px-3">Number / Type</th>
                <th className="py-2.5 px-3">Supplier</th>
                <th className="py-2.5 px-3">Date (BS)</th>
                <th className="py-2.5 px-3 text-right">Total</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.map((o) => {
                const canConvert =
                  o.status !== "RECEIVED" && o.status !== "CANCELLED";

                return (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3">
                      <div className="font-mono font-bold text-slate-900">
                        {o.poNumber}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {o.docKind === "ESTIMATE"
                          ? "Estimate"
                          : "Purchase Order"}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700">
                      {o.supplierName ?? "—"}
                    </td>
                    <td className="py-3 px-3 text-xs font-mono text-slate-600">
                      {o.dateBs}
                      {o.validUntilBs ? ` → ${o.validUntilBs}` : ""}
                    </td>
                    <td className="py-3 px-3 text-right font-extrabold text-slate-900">
                      {formatNPR(o.grandTotalPaisa)}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold whitespace-nowrap ${
                          STATUS_BADGE[o.status as PoStatus]
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right space-x-2 text-xs font-bold whitespace-nowrap">
                      {canConvert && (
                        <>
                          <button
                            type="button"
                            disabled={loadingConversionId === o.id}
                            onClick={() => void handleOpenConvert(o.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white"
                          >
                            {loadingConversionId === o.id
                              ? "Loading..."
                              : "Convert to Stock-In"}
                          </button>
                          {o.status === "DRAFT" && (
                            <button
                              type="button"
                              disabled={updatingStatusId === o.id}
                              onClick={() =>
                                void handleStatusChange(o.id, "APPROVED")
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700"
                            >
                              Approve
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={updatingStatusId === o.id}
                            onClick={() =>
                              void handleStatusChange(o.id, "CANCELLED")
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-700"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredOrders.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-xs text-slate-400"
                  >
                    No purchase orders or estimates match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Editable PO -> Stock-In Conversion Modal */}
      {conversionState && (
        <ConvertPoModal
          businessId={businessId}
          po={conversionState.po}
          initialItems={conversionState.items}
          products={products}
          suppliers={suppliers}
          onClose={() => setConversionState(null)}
          onConverted={async (summary) => {
            setConversionState(null);
            await reloadOrders();
            setBanner({
              type: "ok",
              text: `Converted into ${summary.batchCount} stock batch(es) totaling ${formatNPR(summary.grandTotalPaisa)}.`,
            });
          }}
        />
      )}
    </div>
  );
}
