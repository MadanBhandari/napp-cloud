import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getShopSettings, saveShopSettings } from "#/server/settings";

export const Route = createFileRoute("/businesses/$businessId/settings")({
  loader: ({ params }) =>
    getShopSettings({ data: { businessId: params.businessId } }),
  component: ShopSettingsPage,
});

function ShopSettingsPage() {
  const { businessId } = Route.useParams();
  const initial = Route.useLoaderData();

  const [shopNameEn, setShopNameEn] = useState(initial?.shopNameEn ?? "");
  const [shopNameNp, setShopNameNp] = useState(initial?.shopNameNp ?? "");
  const [panVatNumber, setPanVatNumber] = useState(initial?.panVatNumber ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [currentFiscalYear, setCurrentFiscalYear] = useState(
    initial?.currentFiscalYear ?? "2083/84"
  );
  const [receiptFooter, setReceiptFooter] = useState(
    initial?.receiptFooter ?? ""
  );
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);

    try {
      await saveShopSettings({
        data: {
          businessId,
          shopNameEn,
          shopNameNp: shopNameNp || undefined,
          panVatNumber: panVatNumber || undefined,
          address: address || undefined,
          phone: phone || undefined,
          currentFiscalYear,
          receiptFooter: receiptFooter || undefined,
        },
      });
      setSavedMsg("Receipt & shop settings saved.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save settings."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5"
    >
      <div>
        <h1 className="text-lg font-extrabold text-slate-900">
          Shop &amp; Receipt Settings
        </h1>
        <p className="text-xs text-slate-500">
          Configure printed bill headers, PAN/VAT number, fiscal year, and
          footer text synced with your offline nApp terminal.
        </p>
      </div>

      {savedMsg && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700">
          {savedMsg}
        </div>
      )}
      {errorMsg && (
        <div className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Shop Name (English) *
          </label>
          <input
            type="text"
            required
            value={shopNameEn}
            onChange={(e) => setShopNameEn(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Shop Name (Nepali)
          </label>
          <input
            type="text"
            value={shopNameNp}
            onChange={(e) => setShopNameNp(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            PAN / VAT Number
          </label>
          <input
            type="text"
            value={panVatNumber}
            onChange={(e) => setPanVatNumber(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Current Fiscal Year *
          </label>
          <input
            type="text"
            required
            value={currentFiscalYear}
            onChange={(e) => setCurrentFiscalYear(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Phone
          </label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Address
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Receipt Footer Message
          </label>
          <input
            type="text"
            value={receiptFooter}
            onChange={(e) => setReceiptFooter(e.target.value)}
            placeholder="Thank you for shopping with us!"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
        >
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>
    </form>
  );
}
