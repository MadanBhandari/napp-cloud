import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  createBusinessProduct,
  listBusinessProducts,
  updateBusinessProduct,
} from "#/server/products";

export const Route = createFileRoute("/businesses/$businessId/products")({
  loader: ({ params }) =>
    listBusinessProducts({ data: { businessId: params.businessId } }),
  component: BusinessProductsPage,
});

function formatNPR(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function BusinessProductsPage() {
  const { businessId } = Route.useParams();
  const initialProducts = Route.useLoaderData();

  const [items, setItems] = useState(initialProducts);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  // Add Product form state
  const [skuCode, setSkuCode] = useState("");
  const [barcode, setBarcode] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [nameNp, setNameNp] = useState("");
  const [category, setCategory] = useState("GROCERY");
  const [brand, setBrand] = useState("Generic");
  const [baseUnitName, setBaseUnitName] = useState("pkt");
  const [mrpNpr, setMrpNpr] = useState("");
  const [reorderLevelBase, setReorderLevelBase] = useState("24");
  const [isVatExempt, setIsVatExempt] = useState(false);

  // Optional single bulk unit conversion (e.g., Carton / Case)
  const [bulkUnitName, setBulkUnitName] = useState("");
  const [bulkConversion, setBulkConversion] = useState("");
  const [bulkBarcode, setBulkBarcode] = useState("");
  const [bulkPriceNpr, setBulkPriceNpr] = useState("");

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const reloadProducts = async () => {
    const fresh = await listBusinessProducts({ data: { businessId } });
    setItems(fresh);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const mrpPaisa = Math.round(Number(mrpNpr) * 100);
    if (!Number.isFinite(mrpPaisa) || mrpPaisa < 0) {
      setErrorMsg("Enter a valid MRP in NPR.");
      return;
    }

    const conversionFactor = Number(bulkConversion);
    const units =
      bulkUnitName.trim() && Number.isInteger(conversionFactor) && conversionFactor >= 2
        ? [
            {
              unitName: bulkUnitName.trim(),
              conversionFactor,
              bulkBarcode: bulkBarcode.trim() || undefined,
              bulkSellingPricePaisa: bulkPriceNpr
                ? Math.round(Number(bulkPriceNpr) * 100)
                : undefined,
            },
          ]
        : undefined;

    setSaving(true);
    try {
      await createBusinessProduct({
        data: {
          businessId,
          skuCode,
          barcode: barcode || undefined,
          nameEn,
          nameNp: nameNp || undefined,
          category,
          brand,
          baseUnitName,
          mrpPaisa,
          isVatExempt,
          reorderLevelBase: Math.max(0, Number(reorderLevelBase) || 0),
          units,
        },
      });

      setSkuCode("");
      setBarcode("");
      setNameEn("");
      setNameNp("");
      setMrpNpr("");
      setReorderLevelBase("24");
      setIsVatExempt(false);
      setBulkUnitName("");
      setBulkConversion("");
      setBulkBarcode("");
      setBulkPriceNpr("");
      setShowForm(false);
      await reloadProducts();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to create product."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (
    productId: string,
    currentActive: boolean
  ) => {
    setErrorMsg(null);
    try {
      await updateBusinessProduct({
        data: {
          id: productId,
          businessId,
          isActive: !currentActive,
        },
      });
      await reloadProducts();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update product."
      );
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = q
    ? items.filter(
        (p) =>
          p.nameEn.toLowerCase().includes(q) ||
          (p.nameNp ?? "").toLowerCase().includes(q) ||
          p.skuCode.toLowerCase().includes(q) ||
          (p.barcode ?? "").toLowerCase().includes(q)
      )
    : items;

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">
              Products &amp; Bulk Units
            </h1>
            <p className="text-xs text-slate-500">
              Tenant-isolated SKUs, barcodes, MRP, and carton conversions for
              offline nApp POS sync.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, barcode, name..."
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs w-56 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
            >
              {showForm ? "Close Form" : "+ Add Product"}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
            {errorMsg}
          </div>
        )}

        {showForm && (
          <form
            onSubmit={handleCreate}
            className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={skuCode}
                onChange={(e) => setSkuCode(e.target.value)}
                placeholder="SKU Code * (e.g. WAIWAI-75)"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
              />
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Barcode (optional)"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
              />
              <input
                type="text"
                required
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="Name (English) *"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
              <input
                type="text"
                value={nameNp}
                onChange={(e) => setNameNp(e.target.value)}
                placeholder="Name (Nepali)"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Category"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Brand"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
              <input
                type="text"
                required
                value={baseUnitName}
                onChange={(e) => setBaseUnitName(e.target.value)}
                placeholder="Base Unit (pkt, kg, pcs)"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={mrpNpr}
                onChange={(e) => setMrpNpr(e.target.value)}
                placeholder="MRP (NPR) *"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
              <input
                type="number"
                min="0"
                value={reorderLevelBase}
                onChange={(e) => setReorderLevelBase(e.target.value)}
                placeholder="Reorder Level (base units)"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isVatExempt}
                  onChange={(e) => setIsVatExempt(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600"
                />
                VAT Exempt
              </label>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Optional Bulk Unit Conversion
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={bulkUnitName}
                  onChange={(e) => setBulkUnitName(e.target.value)}
                  placeholder="Unit Name (e.g. Carton 30)"
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
                <input
                  type="number"
                  min="2"
                  value={bulkConversion}
                  onChange={(e) => setBulkConversion(e.target.value)}
                  placeholder="Factor (e.g. 30)"
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
                <input
                  type="text"
                  value={bulkBarcode}
                  onChange={(e) => setBulkBarcode(e.target.value)}
                  placeholder="Bulk Barcode"
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={bulkPriceNpr}
                  onChange={(e) => setBulkPriceNpr(e.target.value)}
                  placeholder="Bulk Price (NPR)"
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
              </div>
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
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-extrabold"
              >
                {saving ? "Saving..." : "Save Product"}
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-2.5 px-3">SKU</th>
                <th className="py-2.5 px-3">Product</th>
                <th className="py-2.5 px-3">Category / Brand</th>
                <th className="py-2.5 px-3">Base Unit</th>
                <th className="py-2.5 px-3">Bulk Units</th>
                <th className="py-2.5 px-3 text-right">MRP</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-mono text-xs font-bold text-slate-800">
                    {p.skuCode}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-slate-900">{p.nameEn}</div>
                    {p.nameNp && (
                      <div className="text-xs text-slate-500">{p.nameNp}</div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600">
                    {p.category} &bull; {p.brand}
                  </td>
                  <td className="py-2.5 px-3 text-xs font-semibold text-slate-700">
                    {p.baseUnitName}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600">
                    {p.units.length > 0
                      ? p.units
                          .map((u) => `${u.unitName} (×${u.conversionFactor})`)
                          .join(", ")
                      : "—"}
                  </td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-slate-900">
                    {formatNPR(p.mrpPaisa)}
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        p.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {p.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(p.id, p.isActive)}
                      className="text-xs font-bold text-slate-700 hover:text-emerald-700"
                    >
                      {p.isActive ? "Disable" : "Enable"}
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 text-center text-xs text-slate-400"
                  >
                    No products found for this business.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
