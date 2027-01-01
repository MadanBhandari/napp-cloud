import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { listBusinessStockSummary } from "#/server/stocks";

export const Route = createFileRoute("/businesses/$businessId/stocks")({
  loader: async ({ params }) => {
    return listBusinessStockSummary({ data: { businessId: params.businessId } });
  },
  component: BusinessStocksPage,
});

type StockStatusFilter = "ALL" | "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

function formatNPR(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getStockStatus(availableQtyBase: number, reorderLevelBase: number) {
  if (availableQtyBase <= 0) {
    return {
      key: "OUT_OF_STOCK" as const,
      label: "OUT OF STOCK",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }
  if (reorderLevelBase > 0 && availableQtyBase <= reorderLevelBase) {
    return {
      key: "LOW_STOCK" as const,
      label: "LOW STOCK",
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  return {
    key: "IN_STOCK" as const,
    label: "IN STOCK",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  };
}

function BusinessStocksPage() {
  const { businessId } = Route.useParams();
  const stockRows = Route.useLoaderData();

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<StockStatusFilter>("ALL");

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const row of stockRows) {
      if (row.category) set.add(row.category);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [stockRows]);

  const summary = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    let totalInventoryCostPaisa = 0;

    for (const row of stockRows) {
      const status = getStockStatus(row.availableQtyBase, row.reorderLevelBase);
      if (status.key === "IN_STOCK") inStock++;
      if (status.key === "LOW_STOCK") lowStock++;
      if (status.key === "OUT_OF_STOCK") outOfStock++;
      totalInventoryCostPaisa += row.availableQtyBase * row.weightedCostPaisa;
    }

    return {
      totalProducts: stockRows.length,
      inStock,
      lowStock,
      outOfStock,
      totalInventoryCostPaisa,
    };
  }, [stockRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stockRows.filter((row) => {
      if (categoryFilter !== "ALL" && row.category !== categoryFilter) {
        return false;
      }
      const status = getStockStatus(row.availableQtyBase, row.reorderLevelBase);
      if (statusFilter !== "ALL" && status.key !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const hay = [
        row.skuCode,
        row.barcode ?? "",
        row.nameEn,
        row.nameNp ?? "",
        row.brand ?? "",
        row.category,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [stockRows, searchQuery, categoryFilter, statusFilter]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            Current Stocks
          </h1>
          <p className="text-xs text-slate-500">
            Available base-unit stock across all products, FEFO batch counts,
            and reorder alerts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/businesses/$businessId/purchases"
            params={{ businessId }}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
          >
            + Stock-In Batch
          </Link>
          <Link
            to="/businesses/$businessId/products"
            params={{ businessId }}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold"
          >
            Catalog
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold text-slate-500">Products</p>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {summary.totalProducts}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold text-slate-500">In Stock</p>
          <p className="text-2xl font-black text-emerald-700 mt-1">
            {summary.inStock}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold text-slate-500">Low Stock</p>
          <p className="text-2xl font-black text-amber-700 mt-1">
            {summary.lowStock}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold text-slate-500">Out of Stock</p>
          <p className="text-2xl font-black text-rose-700 mt-1">
            {summary.outOfStock}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 col-span-2 lg:col-span-1">
          <p className="text-[11px] font-bold text-slate-500">Stock Value (Cost)</p>
          <p className="text-lg font-black text-slate-900 mt-1.5">
            {formatNPR(summary.totalInventoryCostPaisa)}
          </p>
        </div>
      </div>

      {/* Filters & Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="stock-search"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Search Products
            </label>
            <input
              id="stock-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="SKU, barcode, product name, or brand..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="stock-category"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Category
            </label>
            <select
              id="stock-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            >
              <option value="ALL">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="stock-status"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Stock Status
            </label>
            <select
              id="stock-status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as StockStatusFilter)
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="IN_STOCK">In Stock</option>
              <option value="LOW_STOCK">Low Stock</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-2.5 px-3">Product</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3 text-right">Available Stock</th>
                <th className="py-2.5 px-3 text-right">Active Batches</th>
                <th className="py-2.5 px-3">Earliest Expiry</th>
                <th className="py-2.5 px-3 text-right">Avg Cost</th>
                <th className="py-2.5 px-3 text-right">MRP</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row) => {
                const status = getStockStatus(
                  row.availableQtyBase,
                  row.reorderLevelBase
                );

                return (
                  <tr key={row.productId} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900">{row.nameEn}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {row.skuCode}
                        {row.brand ? ` • ${row.brand}` : ""}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-700">
                      {row.category}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-extrabold text-slate-900">
                      {row.availableQtyBase} {row.baseUnitName}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-600">
                      {row.activeBatchCount} / {row.batchCount}
                    </td>
                    <td className="py-2.5 px-3 text-xs font-mono text-slate-600">
                      {row.earliestExpiryAd ?? "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right text-xs font-semibold text-slate-700">
                      {row.availableQtyBase > 0
                        ? formatNPR(row.weightedCostPaisa)
                        : "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                      {formatNPR(row.mrpPaisa)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold whitespace-nowrap ${status.badgeClass}`}
                      >
                        {status.label}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {filteredRows.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 text-center text-xs text-slate-400"
                  >
                    No products match the current filters.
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
