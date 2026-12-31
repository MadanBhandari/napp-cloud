import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { requireSuperAdmin } from "#/lib/route-guards";
import {
  createGlobalCategory,
  listGlobalCategories,
  updateGlobalCategory,
} from "#/server/categories";

export const Route = createFileRoute("/businesses/categories")({
  beforeLoad: () => requireSuperAdmin(),
  loader: () => listGlobalCategories(),
  component: GlobalCategoriesPage,
});

function GlobalCategoriesPage() {
  const initialCategories = Route.useLoaderData();

  const [items, setItems] = useState(initialCategories);
  const [name, setName] = useState("");
  const [nameNp, setNameNp] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const reload = async () => {
    const fresh = await listGlobalCategories();
    setItems(fresh);
  };

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setNameNp("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      if (editingId) {
        await updateGlobalCategory({
          data: {
            id: editingId,
            name,
            nameNp: nameNp || null,
          },
        });
      } else {
        await createGlobalCategory({
          data: {
            name,
            nameNp: nameNp || undefined,
            isActive: true,
          },
        });
      }
      resetForm();
      await reload();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save category."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (cat: (typeof items)[number]) => {
    setErrorMsg(null);
    try {
      await updateGlobalCategory({
        data: { id: cat.id, isActive: !cat.isActive },
      });
      await reload();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update status."
      );
    }
  };

  const startEdit = (cat: (typeof items)[number]) => {
    setEditingId(cat.id);
    setName(cat.name);
    setNameNp(cat.nameNp ?? "");
  };

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="max-w-5xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Global Categories
          </h1>
          <p className="text-xs text-slate-500">
            Manage platform-wide categories shared across all businesses.
          </p>
        </div>

        {errorMsg && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-4"
        >
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Category Name (EN) *"
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
          />
          <input
            type="text"
            value={nameNp}
            onChange={(e) => setNameNp(e.target.value)}
            placeholder="Category Name (Nepali)"
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Update Category"
                  : "+ Add Category"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-2.5 px-3">Name (EN)</th>
                <th className="py-2.5 px-3">Name (NP)</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((cat) => (
                <tr key={cat.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-bold text-slate-900">
                    {cat.name}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600">
                    {cat.nameNp ?? "—"}
                  </td>
                  <td className="py-2.5 px-3">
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
                  <td className="py-2.5 px-3 text-right space-x-3 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => startEdit(cat)}
                      className="text-slate-700 hover:text-emerald-700"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(cat)}
                      className="text-amber-700 hover:underline"
                    >
                      {cat.isActive ? "Disable" : "Enable"}
                    </button>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="py-8 text-center text-xs text-slate-400"
                  >
                    No global categories yet.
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
