import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ProductForm,
  type EditableProductSeed,
  type ProductFormValues,
} from "#/components/ProductForm";
import { listBusinessCategories } from "#/server/categories";
import {
  createBusinessProduct,
  deleteBusinessProduct,
  listBusinessProducts,
  updateBusinessProduct,
} from "#/server/products";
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

  const [editingProduct, setEditingProduct] =
    useState<EditableProductSeed | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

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

  const reloadProducts = async () => {
    const fresh = await listBusinessProducts({ data: { businessId } });
    setProducts(fresh);
  };

  const handleFormSubmit = async (values: ProductFormValues) => {
    setSaving(true);
    setBanner(null);
    try {
      if (editingProduct) {
        await updateBusinessProduct({
          data: {
            id: editingProduct.id,
            businessId,
            skuCode: values.skuCode,
            barcode: values.barcode || null,
            nameEn: values.nameEn,
            nameNp: values.nameNp || null,
            categoryId: values.categoryId || null,
            category: values.categoryName,
            supplierId: values.supplierId || null,
            brand: values.brand || null,
            baseUnitName: values.baseUnitName,
            mrpPaisa: values.mrpPaisa,
            isVatExempt: values.isVatExempt,
            reorderLevelBase: values.reorderLevelBase,
            variantValues: values.variantValues,
            bulkUnits: values.bulkUnits,
          },
        });
        setEditingProduct(null);
        setFormKey((k) => k + 1);
        setBanner({ type: "ok", text: "Product updated." });
      } else {
        await createBusinessProduct({
          data: {
            businessId,
            skuCode: values.skuCode,
            barcode: values.barcode || undefined,
            nameEn: values.nameEn,
            nameNp: values.nameNp || undefined,
            categoryId: values.categoryId || null,
            category: values.categoryName,
            supplierId: values.supplierId || null,
            brand: values.brand || undefined,
            baseUnitName: values.baseUnitName,
            mrpPaisa: values.mrpPaisa,
            isVatExempt: values.isVatExempt,
            reorderLevelBase: values.reorderLevelBase,
            variantValues: values.variantValues,
            bulkUnits: values.bulkUnits,
          } as never,
        });
        setFormKey((k) => k + 1);
        setBanner({ type: "ok", text: "Product added to catalog." });
      }
      await reloadProducts();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save product.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: (typeof products)[number]) => {
    const confirmed = window.confirm(
      `Delete "${product.nameEn}" (${product.skuCode})? This cannot be undone.`,
    );
    if (!confirmed) return;

    setDeletingId(product.id);
    setBanner(null);
    try {
      await deleteBusinessProduct({
        data: { id: product.id, businessId },
      });
      if (editingProduct?.id === product.id) {
        setEditingProduct(null);
        setFormKey((k) => k + 1);
      }
      setBanner({ type: "ok", text: `Deleted ${product.nameEn}.` });
      await reloadProducts();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to delete product.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const startEdit = (product: (typeof products)[number]) => {
    setEditingProduct(product as EditableProductSeed);
    setBanner(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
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

      <ProductForm
        key={`${editingProduct?.id ?? "new"}-${formKey}`}
        mode={editingProduct ? "edit" : "create"}
        initialProduct={editingProduct}
        categories={categories}
        suppliers={suppliers}
        saving={saving}
        onSubmit={handleFormSubmit}
        onCancel={
          editingProduct
            ? () => {
                setEditingProduct(null);
                setFormKey((k) => k + 1);
              }
            : undefined
        }
      />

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
              Showing{" "}
              <strong className="text-slate-900">
                {filteredProducts.length}
              </strong>{" "}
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
                <th className="py-2.5 px-3 text-right">Actions</th>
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
                  <td className="py-2.5 px-3 text-right space-x-2 text-xs font-bold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => startEdit(p)}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === p.id}
                      onClick={() => void handleDelete(p)}
                      className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      {deletingId === p.id ? "Deleting..." : "Delete"}
                    </button>
                  </td>
                </tr>
              ))}
              {filteredProducts.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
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
