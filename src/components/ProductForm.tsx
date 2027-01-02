import { useEffect, useState } from "react";
import type { CategoryConfig } from "#/db/schema";

export interface ProductCategoryItem {
  id: string;
  name: string;
  config?: CategoryConfig | null;
}

export interface ProductSupplierItem {
  id: string;
  name: string;
}

export interface BulkUnitDraft {
  unitName: string;
  conversionFactor: number;
  bulkBarcode: string;
  bulkSellingPriceNpr: string;
}

export interface ProductFormValues {
  skuCode: string;
  barcode: string;
  nameEn: string;
  nameNp: string;
  categoryId: string;
  categoryName: string;
  supplierId: string;
  brand: string;
  baseUnitName: string;
  mrpPaisa: number;
  reorderLevelBase: number;
  isVatExempt: boolean;
  variantValues: Record<string, string>;
  bulkUnits: {
    unitName: string;
    conversionFactor: number;
    bulkBarcode?: string;
    bulkSellingPricePaisa?: number;
  }[];
}

export interface EditableProductSeed {
  id: string;
  skuCode: string;
  barcode?: string | null;
  nameEn: string;
  nameNp?: string | null;
  categoryId?: string | null;
  category: string;
  supplierId?: string | null;
  brand?: string | null;
  baseUnitName: string;
  mrpPaisa: number;
  reorderLevelBase?: number | null;
  isVatExempt?: boolean | null;
  variantValues?: Record<string, string> | null;
  bulkUnits?:
    | {
        unitName: string;
        conversionFactor: number;
        bulkBarcode?: string | null;
        bulkSellingPricePaisa?: number | null;
      }[]
    | null;
}

interface ProductFormProps {
  mode: "create" | "edit";
  initialProduct?: EditableProductSeed | null;
  categories: ProductCategoryItem[];
  suppliers: ProductSupplierItem[];
  saving: boolean;
  onSubmit: (values: ProductFormValues) => Promise<void> | void;
  onCancel?: () => void;
}

export function ProductForm({
  mode,
  initialProduct,
  categories,
  suppliers,
  saving,
  onSubmit,
  onCancel,
}: ProductFormProps) {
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
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setFormError(null);
    if (mode === "edit" && initialProduct) {
      setSkuCode(initialProduct.skuCode);
      setBarcode(initialProduct.barcode ?? "");
      setNameEn(initialProduct.nameEn);
      setNameNp(initialProduct.nameNp ?? "");
      const matchedCat =
        categories.find((c) => c.id === initialProduct.categoryId) ??
        categories.find((c) => c.name === initialProduct.category);
      setCategoryId(matchedCat?.id ?? initialProduct.categoryId ?? "");
      setSupplierId(initialProduct.supplierId ?? "");
      setBrand(initialProduct.brand ?? "");
      setBaseUnitName(initialProduct.baseUnitName || "pcs");
      setMrpNpr((initialProduct.mrpPaisa / 100).toString());
      setReorderLevelBase(String(initialProduct.reorderLevelBase ?? 10));
      setIsVatExempt(Boolean(initialProduct.isVatExempt));
      setVariantValues(initialProduct.variantValues ?? {});
      setBulkUnits(
        (initialProduct.bulkUnits ?? []).map((u) => ({
          unitName: u.unitName,
          conversionFactor: u.conversionFactor,
          bulkBarcode: u.bulkBarcode ?? "",
          bulkSellingPriceNpr:
            u.bulkSellingPricePaisa != null
              ? (u.bulkSellingPricePaisa / 100).toString()
              : "",
        })),
      );
    } else {
      setSkuCode("");
      setBarcode("");
      setNameEn("");
      setNameNp("");
      setCategoryId("");
      setSupplierId("");
      setBrand("");
      setBaseUnitName("pcs");
      setMrpNpr("");
      setReorderLevelBase("10");
      setIsVatExempt(false);
      setVariantValues({});
      setBulkUnits([]);
    }
  }, [mode, initialProduct, categories]);

  const selectedCategory = categories.find((c) => c.id === categoryId) ?? null;
  const variantAttributes = selectedCategory?.config?.hasVariants
    ? (selectedCategory.config.variantAttributes ?? [])
    : [];

  const handleCategoryChange = (nextId: string) => {
    setCategoryId(nextId);
    setVariantValues({});

    const cat = categories.find((c) => c.id === nextId);
    if (!cat?.config) return;

    if (cat.config.defaultBaseUnit) {
      setBaseUnitName(cat.config.defaultBaseUnit);
    }

    if (mode === "create") {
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
    }

    if (cat.config.hasVariants && cat.config.variantAttributes?.length) {
      const defaults: Record<string, string> = {};
      for (const attr of cat.config.variantAttributes) {
        if (attr.options[0]) defaults[attr.key] = attr.options[0];
      }
      setVariantValues(defaults);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const categoryName =
      selectedCategory?.name ?? initialProduct?.category ?? "";
    if (!categoryId || !categoryName) {
      setFormError("Please select a category.");
      return;
    }

    for (const attr of variantAttributes) {
      if (attr.required && !variantValues[attr.key]) {
        setFormError(`Please select ${attr.label} for this category.`);
        return;
      }
    }

    const mrpPaisa = Math.round(Number(mrpNpr) * 100);
    if (!Number.isFinite(mrpPaisa) || mrpPaisa <= 0) {
      setFormError("Enter a valid selling price / MRP.");
      return;
    }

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

    await onSubmit({
      skuCode: skuCode.trim(),
      barcode: barcode.trim(),
      nameEn: nameEn.trim(),
      nameNp: nameNp.trim(),
      categoryId,
      categoryName,
      supplierId,
      brand: brand.trim(),
      baseUnitName: baseUnitName.trim() || "pcs",
      mrpPaisa,
      reorderLevelBase: Math.max(0, Number(reorderLevelBase) || 0),
      isVatExempt,
      variantValues,
      bulkUnits: validBulkUnits,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-slate-900">
          {mode === "edit"
            ? `Update Product — ${initialProduct?.skuCode ?? ""}`
            : "New Product"}
        </h2>
        {mode === "edit" && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-bold text-slate-500 hover:text-slate-900"
          >
            Cancel Edit
          </button>
        )}
      </div>

      {formError && (
        <div className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
          {formError}
        </div>
      )}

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
            disabled={mode === "edit"}
            value={skuCode}
            onChange={(e) => setSkuCode(e.target.value)}
            placeholder="e.g. IP16-256"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 disabled:bg-slate-100 disabled:text-slate-500 text-sm font-mono"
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

      <div className="flex justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
        >
          {saving
            ? "Saving..."
            : mode === "edit"
              ? "Save Changes"
              : "+ Add Product"}
        </button>
      </div>
    </form>
  );
}
