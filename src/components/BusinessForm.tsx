import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import type { BusinessFeatureFlags } from "../db/schema";
import { BUSINESS_TYPE_META, type BusinessType } from "../lib/business-features";
import { createBusiness, updateBusiness } from "../server/businesses";

export interface ExistingBusinessData {
  id: string;
  name: string;
  nameNp: string | null;
  slug: string;
  businessType: BusinessType;
  panNumber: string | null;
  taxMode: "PAN" | "VAT";
  phone: string;
  address: string;
  planTier: "STARTER" | "PRO" | "ENTERPRISE";
  isActive: boolean;
  features: BusinessFeatureFlags;
}

interface BusinessFormProps {
  mode: "create" | "edit";
  initialData?: ExistingBusinessData;
}

const FEATURE_LABELS: Record<keyof BusinessFeatureFlags, string> = {
  inventoryTracking: "Inventory Tracking",
  fefoBatches: "FEFO Batch Expiry",
  barcodeScanning: "Barcode Scanning",
  udharoKhata: "Udharo / Khata Ledger",
  tableManagement: "Table Management",
  kitchenTickets: "Kitchen Order Tickets (KOT)",
  timeTracking: "Time & Hour Tracking",
  recurringRetainers: "Recurring Retainers",
  subscriptionAccess: "Subscription / Memberships",
  offlinePosSync: "Offline POS Sync (nApp)",
};

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function BusinessForm({ mode, initialData }: BusinessFormProps) {
  const navigate = useNavigate();

  const [name, setName] = useState(initialData?.name ?? "");
  const [nameNp, setNameNp] = useState(initialData?.nameNp ?? "");
  const [slug, setSlug] = useState(initialData?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [businessType, setBusinessType] = useState<BusinessType>(
    initialData?.businessType ?? "RETAIL_POS"
  );
  const [panNumber, setPanNumber] = useState(initialData?.panNumber ?? "");
  const [taxMode, setTaxMode] = useState<"PAN" | "VAT">(
    initialData?.taxMode ?? "PAN"
  );
  const [phone, setPhone] = useState(initialData?.phone ?? "");
  const [address, setAddress] = useState(initialData?.address ?? "");
  const [planTier, setPlanTier] = useState<"STARTER" | "PRO" | "ENTERPRISE">(
    initialData?.planTier ?? "STARTER"
  );
  const [isActive, setIsActive] = useState(initialData?.isActive ?? true);
  const [features, setFeatures] = useState<BusinessFeatureFlags>(
    initialData?.features ?? BUSINESS_TYPE_META.RETAIL_POS.defaultFeatures
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugTouched && mode === "create") {
      setSlug(toSlug(val));
    }
  };

  const handleTypeChange = (nextType: BusinessType) => {
    setBusinessType(nextType);
    // Reset feature toggles to the new business type defaults
    setFeatures(BUSINESS_TYPE_META[nextType].defaultFeatures);
  };

  const toggleFeature = (key: keyof BusinessFeatureFlags) => {
    setFeatures((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanName = name.trim();
    const cleanSlug = toSlug(slug);
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();

    if (cleanName.length < 2 || cleanSlug.length < 2) {
      setErrorMsg("Business name and a valid slug are required.");
      return;
    }
    if (cleanPhone.length < 7 || cleanAddress.length < 2) {
      setErrorMsg("Valid phone number and address are required.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === "create") {
        const created = await createBusiness({
          data: {
            name: cleanName,
            nameNp: nameNp.trim() || undefined,
            slug: cleanSlug,
            businessType,
            panNumber: panNumber.trim() || undefined,
            taxMode,
            phone: cleanPhone,
            address: cleanAddress,
            planTier,
          },
        });

        await navigate({
          to: "/businesses/$businessId",
          params: { businessId: created.id },
        });
      } else if (initialData) {
        await updateBusiness({
          data: {
            id: initialData.id,
            name: cleanName,
            nameNp: nameNp.trim() || undefined,
            slug: cleanSlug,
            businessType,
            panNumber: panNumber.trim() || undefined,
            taxMode,
            phone: cleanPhone,
            address: cleanAddress,
            planTier,
            isActive,
            features: features as unknown as Record<string, boolean>,
          },
        });
        setSuccessMsg("Business settings and feature flags saved.");
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save business."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            {mode === "create" ? "Add New Business" : `Edit ${initialData?.name}`}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {mode === "create"
              ? "Select a business type to auto-configure its modules and billing rules."
              : "Update profile details, tax mode, plan tier, or override active modules."}
          </p>
        </div>

        {mode === "edit" && (
          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            {isActive ? "Tenant Active" : "Tenant Paused"}
          </label>
        )}
      </div>

      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700">
          {successMsg}
        </div>
      )}

      {/* Business Identity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Business Name (English) *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="e.g. Ghorahi Fresh Mart"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Business Name (Nepali)
          </label>
          <input
            type="text"
            value={nameNp}
            onChange={(e) => setNameNp(e.target.value)}
            placeholder="e.g. घोराही फ्रेस मार्ट"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            URL Slug *
          </label>
          <input
            type="text"
            required
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            placeholder="ghorahi-fresh-mart"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Phone Number *
          </label>
          <input
            type="text"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="98XXXXXXXX"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Address *
          </label>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Sahid Gate, Ghorahi, Dang"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Business Type & Tax / Plan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Business Type *
          </label>
          <select
            value={businessType}
            onChange={(e) => handleTypeChange(e.target.value as BusinessType)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {(Object.keys(BUSINESS_TYPE_META) as BusinessType[]).map((type) => (
              <option key={type} value={type}>
                {BUSINESS_TYPE_META[type].label}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-500 mt-1">
            {BUSINESS_TYPE_META[businessType].description}
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Tax Mode
          </label>
          <select
            value={taxMode}
            onChange={(e) => setTaxMode(e.target.value as "PAN" | "VAT")}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="PAN">PAN (0% VAT)</option>
            <option value="VAT">VAT (13%)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            SaaS Plan Tier
          </label>
          <select
            value={planTier}
            onChange={(e) =>
              setPlanTier(e.target.value as "STARTER" | "PRO" | "ENTERPRISE")
            }
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="STARTER">Starter</option>
            <option value="PRO">Pro</option>
            <option value="ENTERPRISE">Enterprise</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-slate-700 mb-1">
            PAN / VAT Number (optional)
          </label>
          <input
            type="text"
            value={panNumber}
            onChange={(e) => setPanNumber(e.target.value)}
            placeholder="e.g. 601234567"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Feature Flags */}
      <div className="space-y-2.5 pt-2 border-t border-slate-200">
        <div>
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
            Enabled Modules ({BUSINESS_TYPE_META[businessType].label})
          </h2>
          <p className="text-[11px] text-slate-500">
            {mode === "create"
              ? "Defaults are applied automatically from the selected business type."
              : "Toggle individual features for this tenant."}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {(Object.keys(FEATURE_LABELS) as (keyof BusinessFeatureFlags)[]).map(
            (key) => (
              <label
                key={key}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                  features[key]
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-slate-50 border-slate-200 text-slate-600"
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(features[key])}
                  disabled={mode === "create"}
                  onChange={() => toggleFeature(key)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 disabled:opacity-60"
                />
                <span>{FEATURE_LABELS[key]}</span>
              </label>
            )
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
        <button
          type="button"
          onClick={() => void navigate({ to: "/" })}
          className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold transition"
        >
          {isSubmitting
            ? mode === "create"
              ? "Creating..."
              : "Saving..."
            : mode === "create"
              ? "Create Business"
              : "Save Changes"}
        </button>
      </div>
    </form>
  );
}
