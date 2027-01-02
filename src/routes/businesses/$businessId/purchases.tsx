import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { listBusinessProducts } from "#/server/products";
import {
  listBusinessStockBatches,
  receiveBulkStockBatches,
} from "#/server/purchases";
import { listBusinessSuppliers } from "#/server/suppliers";

export const Route = createFileRoute("/businesses/$businessId/purchases")({
  loader: async ({ params }) => {
    const [batches, products, suppliers] = await Promise.all([
      listBusinessStockBatches({ data: { businessId: params.businessId } }),
      listBusinessProducts({ data: { businessId: params.businessId } }),
      listBusinessSuppliers({ data: { businessId: params.businessId } }),
    ]);
    return { batches, products, suppliers };
  },
  component: BusinessPurchasesPage,
});

interface StockLineDraft {
  rowId: string;
  productId: string;
  batchNumber: string;
  qtyBase: string;
  costNpr: string;
  expiryDateAd: string;
}

type PaymentMethod = "CREDIT" | "CASH" | "BANK" | "FONEPAY" | "CHEQUE";

function formatNPR(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function makeEmptyRow(defaultProductId = ""): StockLineDraft {
  return {
    rowId: crypto.randomUUID(),
    productId: defaultProductId,
    batchNumber: "",
    qtyBase: "",
    costNpr: "",
    expiryDateAd: "",
  };
}

function BusinessPurchasesPage() {
  const { businessId } = Route.useParams();
  const initialData = Route.useLoaderData();

  const [batches, setBatches] = useState(initialData.batches);
  const products = initialData.products;
  const suppliers = initialData.suppliers;

  const [showForm, setShowForm] = useState(false);

  // Shared purchase header fields
  const [supplierId, setSupplierId] = useState("");
  const [billNumber, setBillNumber] = useState("");
  const [receivedDateBs, setReceivedDateBs] = useState("2083-09-17");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CREDIT");
  const [recordSupplierBill, setRecordSupplierBill] = useState(true);
  const [notes, setNotes] = useState("");

  // Dynamic product rows
  const [rows, setRows] = useState<StockLineDraft[]>([
    makeEmptyRow(products[0]?.id ?? ""),
  ]);

  // Table search & filters
  const [searchQuery, setSearchQuery] = useState("");
  const [stockFilter, setStockFilter] = useState<"ALL" | "IN_STOCK" | "DEPLETED">("ALL");

  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const selectedSupplier = suppliers.find((s) => s.id === supplierId);

  const productById = useMemo(() => {
    const map = new Map<string, (typeof products)[number]>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const estimatedTotalPaisa = useMemo(() => {
    return rows.reduce((sum, row) => {
      const qty = Number(row.qtyBase);
      const cost = Number(row.costNpr);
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
  }, [rows]);

  const filteredBatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return batches.filter((b) => {
      if (stockFilter === "IN_STOCK" && b.remainingQtyBase <= 0) return false;
      if (stockFilter === "DEPLETED" && b.remainingQtyBase > 0) return false;
      if (!q) return true;
      const hay = [
        b.productName,
        b.skuCode,
        b.batchNumber ?? "",
        b.supplierName ?? "",
        b.receivedDateBs,
        b.expiryDateAd ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [batches, searchQuery, stockFilter]);

  const updateRow = (
    rowId: string,
    patch: Partial<Omit<StockLineDraft, "rowId">>,
  ) => {
    setRows((prev) =>
      prev.map((row) => (row.rowId === rowId ? { ...row, ...patch } : row)),
    );
  };

  const addRow = () => {
    setRows((prev) => [...prev, makeEmptyRow(products[0]?.id ?? "")]);
  };

  const removeRow = (rowId: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.rowId !== rowId) : prev));
  };

  const reloadBatches = async () => {
    const fresh = await listBusinessStockBatches({ data: { businessId } });
    setBatches(fresh);
  };

  const handleReceiveBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const parsedItems: {
      productId: string;
      batchNumber?: string;
      qtyBase: number;
      costPricePerBasePaisa: number;
      expiryDateAd?: string;
    }[] = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const qty = Number(r.qtyBase);
      const costPaisa = Math.round(Number(r.costNpr) * 100);

      if (!r.productId) {
        setBanner({ type: "err", text: `Row ${i + 1}: Select a product.` });
        return;
      }
      if (!Number.isInteger(qty) || qty <= 0) {
        setBanner({
          type: "err",
          text: `Row ${i + 1}: Enter a valid positive integer quantity.`,
        });
        return;
      }
      if (!Number.isFinite(costPaisa) || costPaisa < 0) {
        setBanner({
          type: "err",
          text: `Row ${i + 1}: Enter a valid cost price in NPR.`,
        });
        return;
      }

      parsedItems.push({
        productId: r.productId,
        batchNumber: r.batchNumber.trim() || undefined,
        qtyBase: qty,
        costPricePerBasePaisa: costPaisa,
        expiryDateAd: r.expiryDateAd || undefined,
      });
    }

    setSaving(true);
    try {
      const result = await receiveBulkStockBatches({
        data: {
          businessId,
          supplierId: supplierId || undefined,
          supplierName: selectedSupplier?.name || undefined,
          billNumber: billNumber.trim() || undefined,
          receivedDateBs: receivedDateBs.trim(),
          recordSupplierBill: Boolean(supplierId && recordSupplierBill),
          paymentMethod,
          notes: notes.trim() || undefined,
          items: parsedItems,
        },
      });

      setBillNumber("");
      setSupplierId("");
      setNotes("");
      setRows([makeEmptyRow(products[0]?.id ?? "")]);
      setShowForm(false);
      setBanner({
        type: "ok",
        text: `Received ${result.count} stock batch(es) totaling ${formatNPR(result.totalBillPaisa)}.`,
      });
      await reloadBatches();
    } catch (err) {
      setBanner({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "Failed to receive stock batches.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            Purchases &amp; Stock Batches (FEFO)
          </h1>
          <p className="text-xs text-slate-500">
            Receive multiple products from the same supplier in a single bill
            with per-item costs and expiry dates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
        >
          {showForm ? "Close Form" : "+ Stock-In Bill"}
        </button>
      </div>

      {banner && (
        <div
          className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold ${
            banner.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {banner.text}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleReceiveBulk}
          className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4"
        >
          {/* Shared Supplier & Bill Header */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label
                htmlFor="purchase-supplier"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Supplier / Distributor
              </label>
              <select
                id="purchase-supplier"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">Select existing supplier (optional)</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="purchase-bill"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Bill / Invoice #
              </label>
              <input
                id="purchase-bill"
                type="text"
                value={billNumber}
                onChange={(e) => setBillNumber(e.target.value)}
                placeholder="Shared bill ref"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
              />
            </div>

            <div>
              <label
                htmlFor="purchase-received-bs"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Received Date (BS) *
              </label>
              <input
                id="purchase-received-bs"
                type="text"
                required
                value={receivedDateBs}
                onChange={(e) => setReceivedDateBs(e.target.value)}
                placeholder="YYYY-MM-DD"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
              />
            </div>

            <div>
              <label
                htmlFor="purchase-payment"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Payment Method
              </label>
              <select
                id="purchase-payment"
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="CREDIT">Credit (Adds to Payable)</option>
                <option value="CASH">Cash Paid</option>
                <option value="BANK">Bank Transfer</option>
                <option value="FONEPAY">Fonepay / QR</option>
                <option value="CHEQUE">Cheque</option>
              </select>
            </div>
          </div>

          {supplierId && (
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={recordSupplierBill}
                onChange={(e) => setRecordSupplierBill(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600"
              />
              Record total bill in {selectedSupplier?.name ?? "supplier"} ledger
            </label>
          )}

          {/* Line Items */}
          <div className="space-y-2.5 pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Products in This Bill ({rows.length})
              </h2>
              <button
                type="button"
                onClick={addRow}
                disabled={products.length === 0}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-bold"
              >
                + Add Product Row
              </button>
            </div>

            <div className="space-y-2">
              {rows.map((row, idx) => {
                const product = productById.get(row.productId);
                const lineQty = Number(row.qtyBase);
                const lineCost = Number(row.costNpr);
                const lineTotalPaisa =
                  Number.isFinite(lineQty) &&
                  Number.isFinite(lineCost) &&
                  lineQty > 0 &&
                  lineCost >= 0
                    ? Math.round(lineQty * lineCost * 100)
                    : 0;

                return (
                  <div
                    key={row.rowId}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 p-3 rounded-xl bg-white border border-slate-200 items-end"
                  >
                    <div className="lg:col-span-4">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Product #{idx + 1} *
                      </label>
                      <select
                        required
                        value={row.productId}
                        onChange={(e) =>
                          updateRow(row.rowId, { productId: e.target.value })
                        }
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
                        Qty ({product?.baseUnitName ?? "unit"}) *
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={row.qtyBase}
                        onChange={(e) =>
                          updateRow(row.rowId, { qtyBase: e.target.value })
                        }
                        placeholder="0"
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Cost / Unit (NPR) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={row.costNpr}
                        onChange={(e) =>
                          updateRow(row.rowId, { costNpr: e.target.value })
                        }
                        placeholder="0.00"
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Expiry (AD)
                      </label>
                      <input
                        type="date"
                        value={row.expiryDateAd}
                        onChange={(e) =>
                          updateRow(row.rowId, { expiryDateAd: e.target.value })
                        }
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>

                    <div className="lg:col-span-1">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Batch #
                      </label>
                      <input
                        type="text"
                        value={row.batchNumber}
                        onChange={(e) =>
                          updateRow(row.rowId, { batchNumber: e.target.value })
                        }
                        placeholder="Opt"
                        className="w-full px-2 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                      />
                    </div>

                    <div className="lg:col-span-1 flex items-center justify-between lg:justify-end gap-2 pb-1">
                      <span className="text-[11px] font-bold text-slate-600 lg:hidden">
                        {formatNPR(lineTotalPaisa)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeRow(row.rowId)}
                        disabled={rows.length === 1}
                        className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-40 text-xs font-bold"
                        title="Remove row"
                      >
                        &times;
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
            <div className="flex-1 min-w-[200px]">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Bill notes (optional)"
                className="w-full max-w-sm px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
              />
            </div>

            <div className="flex items-center gap-4">
              <p className="text-xs font-bold text-slate-600">
                Bill Total:{" "}
                <span className="text-base text-slate-900 font-black">
                  {formatNPR(estimatedTotalPaisa)}
                </span>
              </p>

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
                {saving
                  ? "Saving..."
                  : `Receive ${rows.length} Item${rows.length > 1 ? "s" : ""}`}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="batch-search"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Search Batches
            </label>
            <input
              id="batch-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search SKU, product, batch #, or supplier..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="batch-stock-filter"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Stock Status
            </label>
            <select
              id="batch-stock-filter"
              value={stockFilter}
              onChange={(e) =>
                setStockFilter(
                  e.target.value as "ALL" | "IN_STOCK" | "DEPLETED",
                )
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            >
              <option value="ALL">All Batches</option>
              <option value="IN_STOCK">Remaining Stock</option>
              <option value="DEPLETED">Depleted</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span>
            Showing{" "}
            <strong className="text-slate-900">{filteredBatches.length}</strong>{" "}
            of <strong className="text-slate-900">{batches.length}</strong>
          </span>
          {(searchQuery || stockFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStockFilter("ALL");
              }}
              className="font-bold text-emerald-700 hover:underline"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Existing Batches Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <th className="py-2.5 px-3">Product</th>
              <th className="py-2.5 px-3">Batch / Supplier</th>
              <th className="py-2.5 px-3">Received (BS)</th>
              <th className="py-2.5 px-3">Expiry (AD)</th>
              <th className="py-2.5 px-3 text-right">Remaining</th>
              <th className="py-2.5 px-3 text-right">Cost / Unit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredBatches.map((b) => (
              <tr key={b.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-3">
                  <div className="font-bold text-slate-900">{b.productName}</div>
                  <div className="text-xs font-mono text-slate-500">
                    {b.skuCode}
                  </div>
                </td>
                <td className="py-2.5 px-3 text-xs text-slate-700">
                  <span className="font-mono">{b.batchNumber ?? "—"}</span>
                  {b.supplierName ? ` • ${b.supplierName}` : ""}
                </td>
                <td className="py-2.5 px-3 text-xs font-mono text-slate-600">
                  {b.receivedDateBs}
                </td>
                <td className="py-2.5 px-3 text-xs font-mono text-slate-600">
                  {b.expiryDateAd ?? "No expiry"}
                </td>
                <td className="py-2.5 px-3 text-right font-extrabold text-slate-900">
                  {b.remainingQtyBase} / {b.initialQtyBase} {b.baseUnitName}
                </td>
                <td className="py-2.5 px-3 text-right font-bold text-slate-700">
                  {formatNPR(b.costPricePerBasePaisa)}
                </td>
              </tr>
            ))}

            {filteredBatches.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="py-8 text-center text-xs text-slate-400"
                >
                  {batches.length === 0
                    ? "No stock batches recorded for this business yet."
                    : "No batches match the current search or filter."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
