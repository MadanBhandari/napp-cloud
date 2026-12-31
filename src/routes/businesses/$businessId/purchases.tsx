import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { listBusinessProducts } from "#/server/products";
import {
  listBusinessStockBatches,
  receiveStockBatch,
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

function formatNPR(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function BusinessPurchasesPage() {
  const { businessId } = Route.useParams();
  const initialData = Route.useLoaderData();

  const [batches, setBatches] = useState(initialData.batches);
  const products = initialData.products;
  const suppliers = initialData.suppliers;

  const [showForm, setShowForm] = useState(false);
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [batchNumber, setBatchNumber] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [qtyBase, setQtyBase] = useState("");
  const [costNpr, setCostNpr] = useState("");
  const [expiryDateAd, setExpiryDateAd] = useState("");
  const [receivedDateBs, setReceivedDateBs] = useState("2083-09-07");

  // Table search & filters
  const [searchQuery, setSearchQuery] = useState("");
  const [stockFilter, setStockFilter] = useState<"ALL" | "IN_STOCK" | "DEPLETED">("ALL");

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedProduct = products.find((p) => p.id === productId);
  const selectedSupplier = suppliers.find((s) => s.id === supplierId);

  const estimatedTotalPaisa = useMemo(() => {
    const qty = Number(qtyBase);
    const cost = Number(costNpr);
    if (!Number.isFinite(qty) || !Number.isFinite(cost) || qty <= 0 || cost < 0) {
      return 0;
    }
    return Math.round(qty * cost * 100);
  }, [qtyBase, costNpr]);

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

  const reloadBatches = async () => {
    const fresh = await listBusinessStockBatches({ data: { businessId } });
    setBatches(fresh);
  };

  const handleReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedQty = Number(qtyBase);
    const costPaisa = Math.round(Number(costNpr) * 100);

    if (!productId) {
      setErrorMsg("Select a product first.");
      return;
    }
    if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
      setErrorMsg("Enter a valid positive base-unit quantity.");
      return;
    }
    if (!Number.isFinite(costPaisa) || costPaisa < 0) {
      setErrorMsg("Enter a valid cost price in NPR.");
      return;
    }

    setSaving(true);
    try {
      await receiveStockBatch({
        data: {
          businessId,
          productId,
          batchNumber: batchNumber.trim() || undefined,
          supplierId: supplierId || undefined,
          supplierName: selectedSupplier?.name || undefined,
          qtyBase: parsedQty,
          costPricePerBasePaisa: costPaisa,
          expiryDateAd: expiryDateAd || undefined,
          receivedDateBs: receivedDateBs.trim(),
        },
      });

      setBatchNumber("");
      setSupplierId("");
      setQtyBase("");
      setCostNpr("");
      setExpiryDateAd("");
      setShowForm(false);
      await reloadBatches();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to receive stock batch."
      );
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
            Receive distributor stock batches, per-unit costs, and expiry dates
            for tenant-scoped inventory.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
        >
          {showForm ? "Close Form" : "+ Stock-In Batch"}
        </button>
      </div>

      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleReceive}
          className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="purchase-product"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Product *
              </label>
              <select
                id="purchase-product"
                required
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                {products.length === 0 && (
                  <option value="">
                    No products available — add one first
                  </option>
                )}
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.skuCode} — {p.nameEn} ({p.baseUnitName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="purchase-batch"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Batch Number
              </label>
              <input
                id="purchase-batch"
                type="text"
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
              />
            </div>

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
                htmlFor="purchase-qty"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Quantity ({selectedProduct?.baseUnitName ?? "base units"}) *
              </label>
              <input
                id="purchase-qty"
                type="number"
                min="1"
                required
                value={qtyBase}
                onChange={(e) => setQtyBase(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
              />
            </div>

            <div>
              <label
                htmlFor="purchase-cost"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Cost / {selectedProduct?.baseUnitName ?? "unit"} (NPR) *
              </label>
              <input
                id="purchase-cost"
                type="number"
                step="0.01"
                min="0"
                required
                value={costNpr}
                onChange={(e) => setCostNpr(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="purchase-expiry"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Expiry Date (AD)
              </label>
              <input
                id="purchase-expiry"
                type="date"
                value={expiryDateAd}
                onChange={(e) => setExpiryDateAd(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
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
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <p className="text-xs font-bold text-slate-600">
              Estimated Batch Total:{" "}
              <span className="text-slate-900 font-extrabold">
                {formatNPR(estimatedTotalPaisa)}
              </span>
            </p>

            <div className="flex justify-end gap-2">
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
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-extrabold"
              >
                {saving ? "Saving..." : "Receive Batch"}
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
                  e.target.value as "ALL" | "IN_STOCK" | "DEPLETED"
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
