import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import type {
  CategoryBulkUnitPreset,
  CategoryConfig,
  CategoryVariantAttribute,
} from "#/db/schema";
import { BUSINESS_TYPE_META, type BusinessType } from "#/lib/business-features";
import { requireSuperAdmin } from "#/lib/route-guards";
import {
  listGlobalCategoriesWithAssignments,
  saveGlobalCategoryConfig,
  setCategoryAssignments,
} from "#/server/categories";

export const Route = createFileRoute("/businesses/categories")({
  beforeLoad: () => requireSuperAdmin(),
  loader: () => listGlobalCategoriesWithAssignments(),
  component: GlobalCategoriesPage,
});

const BUSINESS_TYPES: BusinessType[] = [
  "RETAIL_POS",
  "RESTAURANT",
  "CONSULTING",
  "CONTENT",
];

const DEFAULT_CONFIG: CategoryConfig = {
  defaultBaseUnit: "pcs",
  bulkUnitPresets: [],
  hasVariants: false,
  variantAttributes: [],
  applicableBusinessTypes: ["RETAIL_POS"],
};

function slugKey(label: string): string {
  return label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function parseCsv(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function GlobalCategoriesPage() {
  const initialData = Route.useLoaderData();

  const [categories, setCategories] = useState(initialData.categories);
  const [businesses] = useState(initialData.businesses);
  const [assignments, setAssignments] = useState(initialData.assignments);

  // Category editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [nameNp, setNameNp] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [defaultBaseUnit, setDefaultBaseUnit] = useState("pcs");
  const [applicableTypes, setApplicableTypes] = useState<BusinessType[]>([
    "RETAIL_POS",
  ]);
  const [bulkPresets, setBulkPresets] = useState<CategoryBulkUnitPreset[]>([]);
  const [hasVariants, setHasVariants] = useState(false);
  const [variantAttrs, setVariantAttrs] = useState<CategoryVariantAttribute[]>(
    []
  );

  // Bulk preset builder inputs
  const [presetUnitName, setPresetUnitName] = useState("");
  const [presetFactor, setPresetFactor] = useState("12");

  // Variant attribute builder inputs
  const [attrLabel, setAttrLabel] = useState("");
  const [attrOptionsCsv, setAttrOptionsCsv] = useState("");
  const [attrRequired, setAttrRequired] = useState(true);

  // Assignment modal state
  const [assignTargetId, setAssignTargetId] = useState<string | null>(null);
  const [assignTypes, setAssignTypes] = useState<BusinessType[]>([]);
  const [assignBizIds, setAssignBizIds] = useState<string[]>([]);
  const [savingAssign, setSavingAssign] = useState(false);

  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const assignmentCountByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of assignments) {
      if (a.isEnabled) {
        map.set(a.categoryId, (map.get(a.categoryId) ?? 0) + 1);
      }
    }
    return map;
  }, [assignments]);

  const reloadAll = async () => {
    const fresh = await listGlobalCategoriesWithAssignments();
    setCategories(fresh.categories);
    setAssignments(fresh.assignments);
  };

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setNameNp("");
    setIsActive(true);
    setDefaultBaseUnit(DEFAULT_CONFIG.defaultBaseUnit);
    setApplicableTypes([...DEFAULT_CONFIG.applicableBusinessTypes]);
    setBulkPresets([]);
    setHasVariants(false);
    setVariantAttrs([]);
    setPresetUnitName("");
    setPresetFactor("12");
    setAttrLabel("");
    setAttrOptionsCsv("");
    setAttrRequired(true);
  };

  const loadIntoForm = (cat: (typeof categories)[number]) => {
    const cfg = cat.config ?? DEFAULT_CONFIG;
    setEditingId(cat.id);
    setName(cat.name);
    setNameNp(cat.nameNp ?? "");
    setIsActive(cat.isActive);
    setDefaultBaseUnit(cfg.defaultBaseUnit || "pcs");
    setApplicableTypes(
      cfg.applicableBusinessTypes?.length
        ? cfg.applicableBusinessTypes
        : ["RETAIL_POS"]
    );
    setBulkPresets(cfg.bulkUnitPresets ?? []);
    setHasVariants(Boolean(cfg.hasVariants));
    setVariantAttrs(cfg.variantAttributes ?? []);
    setBanner(null);
  };

  const applyTemplate = (
    template: "SMARTPHONE" | "TSHIRT" | "FMCG"
  ) => {
    resetForm();
    if (template === "SMARTPHONE") {
      setName("Smartphones");
      setNameNp("स्मार्टफोन");
      setDefaultBaseUnit("pcs");
      setApplicableTypes(["RETAIL_POS"]);
      setHasVariants(true);
      setVariantAttrs([
        {
          key: "ram",
          label: "RAM",
          options: ["6GB", "8GB", "12GB", "16GB"],
          required: true,
        },
        {
          key: "storage",
          label: "Storage",
          options: ["128GB", "256GB", "512GB"],
          required: true,
        },
        {
          key: "color",
          label: "Color",
          options: ["Black", "Silver", "Blue"],
          required: false,
        },
      ]);
    } else if (template === "TSHIRT") {
      setName("T-Shirts & Apparel");
      setNameNp("टी-सर्ट तथा कपडा");
      setDefaultBaseUnit("pcs");
      setApplicableTypes(["RETAIL_POS"]);
      setBulkPresets([{ unitName: "Bale (50)", conversionFactor: 50 }]);
      setHasVariants(true);
      setVariantAttrs([
        {
          key: "size",
          label: "Size",
          options: ["XS", "S", "M", "L", "XL", "XXL"],
          required: true,
        },
        {
          key: "color",
          label: "Color",
          options: ["White", "Black", "Navy", "Olive"],
          required: false,
        },
      ]);
    } else {
      setName("Packaged Grocery");
      setNameNp("प्याकेज्ड किराना");
      setDefaultBaseUnit("pkt");
      setApplicableTypes(["RETAIL_POS", "RESTAURANT"]);
      setBulkPresets([{ unitName: "Carton (30)", conversionFactor: 30 }]);
      setHasVariants(false);
    }
  };

  const addBulkPreset = () => {
    const factor = Number(presetFactor);
    if (!presetUnitName.trim() || !Number.isFinite(factor) || factor <= 0) {
      return;
    }
    setBulkPresets((prev) => [
      ...prev,
      { unitName: presetUnitName.trim(), conversionFactor: Math.round(factor) },
    ]);
    setPresetUnitName("");
    setPresetFactor("12");
  };

  const addVariantAttr = () => {
    const options = parseCsv(attrOptionsCsv);
    if (!attrLabel.trim() || options.length === 0) return;
    const key = slugKey(attrLabel) || `attr_${variantAttrs.length + 1}`;
    setVariantAttrs((prev) => [
      ...prev,
      {
        key,
        label: attrLabel.trim(),
        options,
        required: attrRequired,
      },
    ]);
    setAttrLabel("");
    setAttrOptionsCsv("");
    setAttrRequired(true);
  };

  const toggleType = (list: BusinessType[], t: BusinessType): BusinessType[] =>
    list.includes(t) ? list.filter((x) => x !== t) : [...list, t];

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      await saveGlobalCategoryConfig({
        data: {
          id: editingId ?? undefined,
          name,
          nameNp: nameNp || undefined,
          isActive,
          config: {
            defaultBaseUnit: defaultBaseUnit.trim() || "pcs",
            bulkUnitPresets: bulkPresets,
            hasVariants: hasVariants && variantAttrs.length > 0,
            variantAttributes: hasVariants ? variantAttrs : [],
            applicableBusinessTypes:
              applicableTypes.length > 0 ? applicableTypes : ["RETAIL_POS"],
          },
        },
      });
      await reloadAll();
      resetForm();
      setBanner({ type: "ok", text: "Global category saved." });
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save category.",
      });
    } finally {
      setSaving(false);
    }
  };

  const openAssignModal = (cat: (typeof categories)[number]) => {
    setAssignTargetId(cat.id);
    setAssignTypes(cat.config?.applicableBusinessTypes ?? ["RETAIL_POS"]);
    const currentBizIds = assignments
      .filter((a) => a.categoryId === cat.id && a.isEnabled)
      .map((a) => a.businessId);
    setAssignBizIds(currentBizIds);
  };

  const handleSaveAssignments = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTargetId) return;
    setSavingAssign(true);
    setBanner(null);
    try {
      await setCategoryAssignments({
        data: {
          categoryId: assignTargetId,
          applicableBusinessTypes: assignTypes,
          businessIds: assignBizIds,
        },
      });
      await reloadAll();
      setAssignTargetId(null);
      setBanner({
        type: "ok",
        text: "Category assignments updated for business types & tenants.",
      });
    } catch (err) {
      setBanner({
        type: "err",
        text:
          err instanceof Error ? err.message : "Failed to update assignments.",
      });
    } finally {
      setSavingAssign(false);
    }
  };

  const assignTarget = categories.find((c) => c.id === assignTargetId) ?? null;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Global Categories &amp; Variant Schemas
          </h1>
          <p className="text-xs text-slate-500">
            Define default units, bulk presets, variant attributes (RAM, Storage,
            Size), and assign categories to business types or tenants.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyTemplate("SMARTPHONE")}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700"
          >
            + Smartphone Preset
          </button>
          <button
            type="button"
            onClick={() => applyTemplate("TSHIRT")}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700"
          >
            + T-Shirt Preset
          </button>
          <button
            type="button"
            onClick={() => applyTemplate("FMCG")}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700"
          >
            + FMCG Preset
          </button>
        </div>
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

      {/* Editor Form */}
      <form
        onSubmit={handleSaveCategory}
        className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900">
            {editingId ? "Edit Global Category" : "Create Global Category"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-slate-500 hover:text-slate-900"
            >
              Reset to New
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Category Name (EN) *"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
          />
          <input
            type="text"
            value={nameNp}
            onChange={(e) => setNameNp(e.target.value)}
            placeholder="Category Name (Nepali)"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="text"
            required
            value={defaultBaseUnit}
            onChange={(e) => setDefaultBaseUnit(e.target.value)}
            placeholder="Base Unit (e.g. pcs, pkt, kg)"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
          />
          <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600"
            />
            Active Category
          </label>
        </div>

        {/* Business Type Defaults */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            Default Business Types
          </p>
          <div className="flex flex-wrap gap-2">
            {BUSINESS_TYPES.map((t) => (
              <label
                key={t}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={applicableTypes.includes(t)}
                  onChange={() =>
                    setApplicableTypes((prev) => toggleType(prev, t))
                  }
                  className="rounded border-slate-300 text-emerald-600"
                />
                {BUSINESS_TYPE_META[t]?.label ?? t}
              </label>
            ))}
          </div>
        </div>

        {/* Bulk Unit Presets */}
        <div className="pt-4 border-t border-slate-100 space-y-2.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            Bulk Unit Presets ({bulkPresets.length})
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={presetUnitName}
              onChange={(e) => setPresetUnitName(e.target.value)}
              placeholder="Bulk unit name (e.g. Carton (30))"
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <input
              type="number"
              min="1"
              value={presetFactor}
              onChange={(e) => setPresetFactor(e.target.value)}
              placeholder="Qty in base unit"
              className="w-36 px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
            />
            <button
              type="button"
              onClick={addBulkPreset}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
            >
              + Add Bulk Unit
            </button>
          </div>
          {bulkPresets.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {bulkPresets.map((bp, i) => (
                <span
                  key={`${bp.unitName}-${i}`}
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-100 text-xs font-semibold text-slate-800"
                >
                  {bp.unitName} &times; {bp.conversionFactor} {defaultBaseUnit}
                  <button
                    type="button"
                    onClick={() =>
                      setBulkPresets((prev) =>
                        prev.filter((_, idx) => idx !== i)
                      )
                    }
                    className="text-rose-600 font-bold"
                  >
                    &times;
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Variants Config */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <label className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-900 cursor-pointer">
            <input
              type="checkbox"
              checked={hasVariants}
              onChange={(e) => setHasVariants(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600"
            />
            Enable Product Variants (e.g. RAM, Storage, Size, Color)
          </label>

          {hasVariants && (
            <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-2xl p-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  value={attrLabel}
                  onChange={(e) => setAttrLabel(e.target.value)}
                  placeholder="Attribute (e.g. RAM, Storage, Size)"
                  className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                />
                <input
                  type="text"
                  value={attrOptionsCsv}
                  onChange={(e) => setAttrOptionsCsv(e.target.value)}
                  placeholder="Options CSV (e.g. 8GB, 12GB, 16GB)"
                  className="sm:col-span-5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                />
                <label className="sm:col-span-2 flex items-center gap-1.5 px-2 text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={attrRequired}
                    onChange={(e) => setAttrRequired(e.target.checked)}
                  />
                  Required
                </label>
                <button
                  type="button"
                  onClick={addVariantAttr}
                  className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                >
                  + Add Attr
                </button>
              </div>

              {variantAttrs.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {variantAttrs.map((va, i) => (
                    <div
                      key={`${va.key}-${i}`}
                      className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs flex items-center gap-2"
                    >
                      <span className="font-extrabold text-slate-900">
                        {va.label}
                        {va.required ? "*" : ""}:
                      </span>
                      <span className="text-slate-600">
                        {va.options.join(", ")}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setVariantAttrs((prev) =>
                            prev.filter((_, idx) => idx !== i)
                          )
                        }
                        className="text-rose-600 font-bold"
                      >
                        &times;
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2">
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
          >
            {saving
              ? "Saving..."
              : editingId
                ? "Update Category"
                : "Save Global Category"}
          </button>
        </div>
      </form>

      {/* Categories Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <th className="py-2.5 px-3">Category</th>
              <th className="py-2.5 px-3">Base &amp; Bulk Units</th>
              <th className="py-2.5 px-3">Variants</th>
              <th className="py-2.5 px-3">Assignments</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {categories.map((cat) => {
              const cfg = cat.config ?? DEFAULT_CONFIG;
              const explicitCount = assignmentCountByCat.get(cat.id) ?? 0;

              return (
                <tr key={cat.id} className="hover:bg-slate-50">
                  <td className="py-3 px-3">
                    <div className="font-bold text-slate-900">{cat.name}</div>
                    {cat.nameNp && (
                      <div className="text-xs text-slate-500">{cat.nameNp}</div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-700">
                    <span className="font-mono font-bold">
                      {cfg.defaultBaseUnit}
                    </span>
                    {cfg.bulkUnitPresets?.length > 0 && (
                      <div className="text-[11px] text-slate-500">
                        {cfg.bulkUnitPresets
                          .map((b) => `${b.unitName} (${b.conversionFactor})`)
                          .join(", ")}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-xs">
                    {cfg.hasVariants && cfg.variantAttributes?.length ? (
                      <div className="flex flex-wrap gap-1">
                        {cfg.variantAttributes.map((a) => (
                          <span
                            key={a.key}
                            className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-bold"
                          >
                            {a.label} ({a.options.length})
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-400">None</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-700">
                    <div className="font-semibold">
                      {(cfg.applicableBusinessTypes ?? []).join(", ") || "—"}
                    </div>
                    <div className="text-[11px] text-emerald-700 font-bold">
                      {explicitCount} explicit business(es)
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        cat.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {cat.isActive ? "ACTIVE" : "DISABLED"}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right space-x-3 text-xs font-bold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openAssignModal(cat)}
                      className="text-sky-700 hover:underline"
                    >
                      Assign
                    </button>
                    <button
                      type="button"
                      onClick={() => loadIntoForm(cat)}
                      className="text-slate-700 hover:text-emerald-700"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              );
            })}
            {categories.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="py-8 text-center text-xs text-slate-400"
                >
                  No global categories yet. Create one or click a preset above.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Assign Business Types & Tenants Modal */}
      {assignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSaveAssignments}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Assign Category: {assignTarget.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Select default business types and/or specific tenants.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignTargetId(null)}
                className="text-xs font-bold text-slate-500"
              >
                Close
              </button>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase text-slate-500">
                Business Types
              </p>
              <div className="grid grid-cols-2 gap-2">
                {BUSINESS_TYPES.map((t) => (
                  <label
                    key={t}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={assignTypes.includes(t)}
                      onChange={() =>
                        setAssignTypes((prev) => toggleType(prev, t))
                      }
                    />
                    {BUSINESS_TYPE_META[t]?.label ?? t}
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase text-slate-500">
                Explicit Businesses ({assignBizIds.length} selected)
              </p>
              <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                {businesses.map((biz) => {
                  const checked = assignBizIds.includes(biz.id);
                  return (
                    <label
                      key={biz.id}
                      className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 font-bold text-slate-900">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setAssignBizIds((prev) =>
                              prev.includes(biz.id)
                                ? prev.filter((id) => id !== biz.id)
                                : [...prev, biz.id]
                            )
                          }
                        />
                        {biz.name}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">
                        {biz.businessType}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAssignTargetId(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAssign}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
              >
                {savingAssign ? "Saving..." : "Save Assignments"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
