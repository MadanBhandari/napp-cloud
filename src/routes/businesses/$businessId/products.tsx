import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { listBusinessCategories } from "#/server/categories";
import { createBusinessProduct, listBusinessProducts } from "#/server/products";
import { listBusinessSuppliers } from "#/server/suppliers";

export const Route = createFileRoute("/businesses/$businessId/products")({
  loader: async ({ params }) => {
    const [products, categories, suppliers] = await Promise.all([
      listBusinessProducts({ data: { businessId: params.businessId } }),
      listBusinessCategories({ data: { businessId: params.businessId } }),
      listBusinessSuppliers({ data: { businessId: params.businessId } }),
    ]);
    return { products, categories, suppliers };
  },
  component: BusinessProductsPage,
});

interface BulkUnitDraft {
  unitName: string;
  conversionFactor: number;
  bulkBarcode: string;
  bulkSellingPriceNpr: string;
}

function formatNPR(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function BusinessProductsPage() {
  const { businessId } = Route.useParams();
  const initialData = Route.useLoaderData();

  const [products, setProducts] = useState(initialData.products);
  const categories = initialData.categories;
  const suppliers = initialData.suppliers;

  // Form fields
  const [skuCode, setSkuCode] = useState("");
  const [barcode, setBarcode] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [nameNp, setNameNp] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [brand, setBrand] = useState("");
  const [baseUnitName, setBaseUnitName] = useState("pcs");
  const [mrpNpr, setMrpNpr] = useState("");
  const [reorderLevelBase, setReorderLevelBase] = useState("10");
  const [isVatExempt, setIsVatExempt] = useState(false);
  const [variantValues, setVariantValues] = useState<Record<string, string>>(
    {},
  );
  const [bulkUnits, setBulkUnits] = useState<BulkUnitDraft[]>([]);

  // Catalog search & filter
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const selectedCategory = categories.find((c) => c.id === categoryId) ?? null;
  const variantAttributes = selectedCategory?.config?.hasVariants
    ? (selectedCategory.config.variantAttributes ?? [])
    : [];

  const categoryFilterOptions = useMemo(() => {
    const names = new Set<string>();
    for (const c of categories) names.add(c.name);
    for (const p of products) {
      if (p.category) names.add(p.category);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [categories, products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "ALL" && p.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const hay = [
        p.skuCode,
        p.barcode ?? "",
        p.nameEn,
        p.nameNp ?? "",
        p.brand ?? "",
        p.category,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [products, searchQuery, categoryFilter]);

  const handleCategoryChange = (nextId: string) => {
    setCategoryId(nextId);
    setVariantValues({});

    const cat = categories.find((c) => c.id === nextId);
    if (!cat?.config) return;

    if (cat.config.defaultBaseUnit) {
      setBaseUnitName(cat.config.defaultBaseUnit);
    }

    if (cat.config.bulkUnitPresets?.length) {
      setBulkUnits(
        cat.config.bulkUnitPresets.map((p) => ({
          unitName: p.unitName,
          conversionFactor: p.conversionFactor,
          bulkBarcode: "",
          bulkSellingPriceNpr: "",
        })),
      );
    } else {
      setBulkUnits([]);
    }

    if (cat.config.hasVariants && cat.config.variantAttributes?.length) {
      const defaults: Record<string, string> = {};
      for (const attr of cat.config.variantAttributes) {
        if (attr.options[0]) defaults[attr.key] = attr.options[0];
      }
      setVariantValues(defaults);
    }
  };

  const reloadProducts = async () => {
    const fresh = await listBusinessProducts({ data: { businessId } });
    setProducts(fresh);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    if (!categoryId || !selectedCategory) {
      setBanner({ type: "err", text: "Please select a category." });
      return;
    }

    for (const attr of variantAttributes) {
      if (attr.required && !variantValues[attr.key]) {
        setBanner({
          type: "err",
          text: `Please select ${attr.label} for this category.`,
        });
        return;
      }
    }

    const mrpPaisa = Math.round(Number(mrpNpr) * 100);
    if (!Number.isFinite(mrpPaisa) || mrpPaisa <= 0) {
      setBanner({ type: "err", text: "Enter a valid selling price / MRP." });
      return;
    }

    setSaving(true);
    try {
      const validBulkUnits = bulkUnits
        .filter((u) => u.unitName.trim() && u.conversionFactor > 0)
        .map((u) => ({
          unitName: u.unitName.trim(),
          conversionFactor: u.conversionFactor,
          bulkBarcode: u.bulkBarcode.trim() || undefined,
          bulkSellingPricePaisa: u.bulkSellingPriceNpr
            ? Math.round(Number(u.bulkSellingPriceNpr) * 100)
            : undefined,
        }));

      await createBusinessProduct({
        data: {
          businessId,
          skuCode,
          barcode: barcode || undefined,
          nameEn,
          nameNp: nameNp || undefined,
          categoryId: selectedCategory.id,
          category: selectedCategory.name,
          supplierId: supplierId || null,
          brand: brand || undefined,
          baseUnitName,
          mrpPaisa,
          isVatExempt,
          reorderLevelBase: Math.max(0, Number(reorderLevelBase) || 0),
          variantValues,
          bulkUnits: validBulkUnits,
        } as never,
      });

      setSkuCode("");
      setBarcode("");
      setNameEn("");
      setNameNp("");
      setBrand("");
      setMrpNpr("");
      setVariantValues({});
      setBulkUnits([]);
      setBanner({ type: "ok", text: "Product added to catalog." });
      await reloadProducts();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to add product.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
        <h1 className="text-xl font-extrabold text-slate-900">
          Products &amp; Bulk Units
        </h1>
        <p className="text-xs text-slate-500">
          Categories auto-apply base units, bulk presets, and variant selectors
          (RAM, Storage, Size).
        </p>
      </div>

      {banner && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-bold border ${
            banner.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Add Product Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
      >
        <h2 className="text-sm font-extrabold text-slate-900">New Product</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="product-sku"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              SKU Code *
            </label>
            <input
              id="product-sku"
              type="text"
              required
              value={skuCode}
              onChange={(e) => setSkuCode(e.target.value)}
              placeholder="e.g. IP16-256"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
            />
          </div>

          <div>
            <label
              htmlFor="product-barcode"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Barcode
            </label>
            <input
              id="product-barcode"
              type="text"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
            />
          </div>

          <div>
            <label
              htmlFor="product-name-en"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Product Name (EN) *
            </label>
            <input
              id="product-name-en"
              type="text"
              required
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="Product name in English"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="product-name-np"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Product Name (Nepali)
            </label>
            <input
              id="product-name-np"
              type="text"
              value={nameNp}
              onChange={(e) => setNameNp(e.target.value)}
              placeholder="नेपाली नाम"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="product-category"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Category *
            </label>
            <select
              id="product-category"
              required
              value={categoryId}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            >
              <option value="">Select category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="product-supplier"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Default Supplier
            </label>
            <select
              id="product-supplier"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            >
              <option value="">None</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="product-brand"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Brand
            </label>
            <input
              id="product-brand"
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="product-base-unit"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Base Unit *
            </label>
            <input
              id="product-base-unit"
              type="text"
              required
              value={baseUnitName}
              onChange={(e) => setBaseUnitName(e.target.value)}
              placeholder="pcs, pkt, kg"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
            />
          </div>

          <div>
            <label
              htmlFor="product-mrp"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Selling Price / MRP (NPR) *
            </label>
            <input
              id="product-mrp"
              type="number"
              required
              min="0.01"
              step="0.01"
              value={mrpNpr}
              onChange={(e) => setMrpNpr(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="product-reorder"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Reorder Alert Qty
            </label>
            <input
              id="product-reorder"
              type="number"
              min="0"
              value={reorderLevelBase}
              onChange={(e) => setReorderLevelBase(e.target.value)}
              placeholder="10"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
            />
          </div>

          <div className="sm:col-span-2 flex items-end">
            <label className="w-full flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isVatExempt}
                onChange={(e) => setIsVatExempt(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600"
              />
              VAT Exempt Item
            </label>
          </div>
        </div>

        {/* Category-Driven Variants */}
        {variantAttributes.length > 0 && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              {selectedCategory?.name} Variants
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {variantAttributes.map((attr) => (
                <div key={attr.key}>
                  <label
                    htmlFor={`variant-${attr.key}`}
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    {attr.label} {attr.required ? "*" : ""}
                  </label>
                  <select
                    id={`variant-${attr.key}`}
                    required={attr.required}
                    value={variantValues[attr.key] ?? ""}
                    onChange={(e) =>
                      setVariantValues((prev) => ({
                        ...prev,
                        [attr.key]: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    <option value="">Select {attr.label}</option>
                    {attr.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Bulk Units */}
        {bulkUnits.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Bulk Units
            </p>
            {bulkUnits.map((bu, idx) => (
              <div
                key={`${bu.unitName}-${idx}`}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50"
              >
                <div>
                  <label
                    htmlFor={`bulk-name-${idx}`}
                    className="block text-[11px] font-bold text-slate-600 mb-1"
                  >
                    Unit Name
                  </label>
                  <input
                    id={`bulk-name-${idx}`}
                    type="text"
                    value={bu.unitName}
                    onChange={(e) =>
                      setBulkUnits((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, unitName: e.target.value } : row,
                        ),
                      )
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`bulk-factor-${idx}`}
                    className="block text-[11px] font-bold text-slate-600 mb-1"
                  >
                    Conversion Factor
                  </label>
                  <input
                    id={`bulk-factor-${idx}`}
                    type="number"
                    min="1"
                    value={bu.conversionFactor}
                    onChange={(e) =>
                      setBulkUnits((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? {
                                ...row,
                                conversionFactor: Math.max(
                                  1,
                                  Number(e.target.value) || 1,
                                ),
                              }
                            : row,
                        ),
                      )
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`bulk-price-${idx}`}
                    className="block text-[11px] font-bold text-slate-600 mb-1"
                  >
                    Bulk Price (NPR)
                  </label>
                  <input
                    id={`bulk-price-${idx}`}
                    type="number"
                    min="0"
                    step="0.01"
                    value={bu.bulkSellingPriceNpr}
                    onChange={(e) =>
                      setBulkUnits((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? { ...row, bulkSellingPriceNpr: e.target.value }
                            : row,
                        ),
                      )
                    }
                    placeholder="Optional"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`bulk-barcode-${idx}`}
                    className="block text-[11px] font-bold text-slate-600 mb-1"
                  >
                    Bulk Barcode
                  </label>
                  <input
                    id={`bulk-barcode-${idx}`}
                    type="text"
                    value={bu.bulkBarcode}
                    onChange={(e) =>
                      setBulkUnits((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? { ...row, bulkBarcode: e.target.value }
                            : row,
                        ),
                      )
                    }
                    placeholder="Optional"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
          >
            {saving ? "Saving..." : "+ Add Product"}
          </button>
        </div>
      </form>

      {/* Catalog Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="catalog-search"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Search Catalog
              </label>
              <input
                id="catalog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by SKU, barcode, name, or brand..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="catalog-category-filter"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Filter by Category
              </label>
              <select
                id="catalog-category-filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="ALL">All Categories</option>
                {categoryFilterOptions.map((catName) => (
                  <option key={catName} value={catName}>
                    {catName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span>
              Showing <strong className="text-slate-900">{filteredProducts.length}</strong>{" "}
              of <strong className="text-slate-900">{products.length}</strong>
            </span>
            {(searchQuery || categoryFilter !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setCategoryFilter("ALL");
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
                <th className="py-2.5 px-3">SKU / Product</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Unit</th>
                <th className="py-2.5 px-3 text-right">MRP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-slate-900">{p.nameEn}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {p.skuCode}
                      {p.brand ? ` • ${p.brand}` : ""}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-700">
                    {p.category}
                  </td>
                  <td className="py-2.5 px-3 text-xs font-mono text-slate-600">
                    {p.baseUnitName}
                  </td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-slate-900">
                    {formatNPR(p.mrpPaisa)}
                  </td>
                </tr>
              ))}
              {filteredProducts.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="py-8 text-center text-xs text-slate-400"
                  >
                    No matching products in catalog.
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
