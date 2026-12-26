import { useState } from "react";
import { createBusinessCategory } from "#/server/categories";
import { createBusinessSupplier } from "#/server/suppliers";

export interface CategoryOption {
  id: string;
  name: string;
  nameNp: string | null;
}

export interface SupplierOption {
  id: string;
  name: string;
  phone: string | null;
}

export function QuickCategoryModal({
  businessId,
  open,
  onClose,
  onCreated,
}: {
  businessId: string;
  open: boolean;
  onClose: () => void;
  onCreated: (cat: CategoryOption) => void;
}) {
  const [name, setName] = useState("");
  const [nameNp, setNameNp] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const created = await createBusinessCategory({
        data: { businessId, name, nameNp: nameNp || undefined },
      });
      onCreated(created);
      setName("");
      setNameNp("");
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to create category.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-slate-900">
            New Category
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold text-slate-500 hover:text-slate-900"
          >
            Close
          </button>
        </div>

        {err && (
          <div className="px-3 py-2 rounded-lg bg-rose-50 text-xs font-bold text-rose-700">
            {err}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Category Name * (e.g. Beverages)"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="text"
            value={nameNp}
            onChange={(e) => setNameNp(e.target.value)}
            placeholder="Nepali Name (optional)"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
            >
              {saving ? "Saving..." : "Create & Select"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function QuickSupplierModal({
  businessId,
  open,
  onClose,
  onCreated,
}: {
  businessId: string;
  open: boolean;
  onClose: () => void;
  onCreated: (sup: SupplierOption) => void;
}) {
  const [name, setName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [panNumber, setPanNumber] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const created = await createBusinessSupplier({
        data: {
          businessId,
          name,
          contactPerson: contactPerson || undefined,
          phone: phone || undefined,
          panNumber: panNumber || undefined,
          address: address || undefined,
        },
      });
      onCreated(created);
      setName("");
      setContactPerson("");
      setPhone("");
      setPanNumber("");
      setAddress("");
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to create supplier.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-slate-900">
            New Supplier
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold text-slate-500 hover:text-slate-900"
          >
            Close
          </button>
        </div>

        {err && (
          <div className="px-3 py-2 rounded-lg bg-rose-50 text-xs font-bold text-rose-700">
            {err}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Supplier / Distributor Name *"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="text"
            value={contactPerson}
            onChange={(e) => setContactPerson(e.target.value)}
            placeholder="Contact Person (optional)"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="text"
              value={panNumber}
              onChange={(e) => setPanNumber(e.target.value)}
              placeholder="PAN Number"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
            />
          </div>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Address"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
            >
              {saving ? "Saving..." : "Create & Select"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
