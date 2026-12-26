import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { listBusinessProducts } from "#/server/products";
import {
  listBusinessStockBatches,
  receiveStockBatch,
} from "#/server/purchases";
import { QuickSupplierModal } from "#/components/QuickCreateModals";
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

  const [suppliers, setSuppliers] = useState(initialData.suppliers);
  
  const [showForm, setShowForm] = useState(false);
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [batchNumber, setBatchNumber] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [qtyBase, setQtyBase] = useState("");
  const [costNpr, setCostNpr] = useState("");
  const [expiryDateAd, setExpiryDateAd] = useState("");
  const [receivedDateBs, setReceivedDateBs] = useState("2083-09-07");

  const [supplierModalOpen, setSupplierModalOpen] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedProduct = products.find((p) => p.id === productId);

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
          batchNumber: batchNumber || undefined,
          supplierName: supplierName || undefined,
          supplierId: supplierId || undefined, // TODO: support selecting supplier from existing list
          qtyBase: parsedQty,
          costPricePerBasePaisa: costPaisa,
          expiryDateAd: expiryDateAd || undefined,
          receivedDateBs,
        },
      });

      setBatchNumber("");
      setSupplierName("");
      setSupplierId("");
      setQtyBase("");
      setCostNpr("");
      setExpiryDateAd("");
      setShowForm(false);
      await reloadBatches();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to receive stock batch.",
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
            <select
              required
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
            >
              {products.length === 0 && (
                <option value="">No products available — add one first</option>
              )}
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.skuCode} — {p.nameEn} ({p.baseUnitName})
                </option>
              ))}
            </select>

            <input
              type="text"
              value={batchNumber}
              onChange={(e) => setBatchNumber(e.target.value)}
              placeholder="Batch # (optional)"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
            />

            {/* <input
              type="text"
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              placeholder="Supplier / Distributor"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            /> */}
            <div className="flex gap-1.5">
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">Select Supplier (optional)</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setSupplierModalOpen(true)}
                className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold shrink-0"
              >
                + New
              </button>
            </div>

            <QuickSupplierModal
              businessId={businessId}
              open={supplierModalOpen}
              onClose={() => setSupplierModalOpen(false)}
              onCreated={(sup) => {
                setSuppliers((prev) =>
                  [...prev, sup].sort((a, b) => a.name.localeCompare(b.name)),
                );
                setSupplierId(sup.id);
              }}
            />

            <input
              type="number"
              min="1"
              required
              value={qtyBase}
              onChange={(e) => setQtyBase(e.target.value)}
              placeholder={`Qty (${selectedProduct?.baseUnitName ?? "base units"}) *`}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />

            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={costNpr}
              onChange={(e) => setCostNpr(e.target.value)}
              placeholder={`Cost / ${selectedProduct?.baseUnitName ?? "unit"} (NPR) *`}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />

            <input
              type="date"
              value={expiryDateAd}
              onChange={(e) => setExpiryDateAd(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />

            <input
              type="text"
              required
              value={receivedDateBs}
              onChange={(e) => setReceivedDateBs(e.target.value)}
              placeholder="Received BS (YYYY-MM-DD)"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
            />
          </div>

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
        </form>
      )}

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
            {batches.map((b) => (
              <tr key={b.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-3">
                  <div className="font-bold text-slate-900">
                    {b.productName}
                  </div>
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

            {batches.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="py-8 text-center text-xs text-slate-400"
                >
                  No stock batches recorded for this business yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
