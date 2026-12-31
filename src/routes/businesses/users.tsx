import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { desc, eq } from "drizzle-orm";
import { db } from "#/db";
import { businesses, users } from "#/db/schema";
import { getSessionUser } from "#/lib/auth";
import { requireSuperAdmin } from "#/lib/route-guards";
import { resetUserPassword } from "#/server/auth";

export const listAllUsers = createServerFn({ method: "GET" }).handler(
  async () => {
    const session = getSessionUser();
    if (!session || session.role !== "SUPER_ADMIN") {
      throw new Error("Forbidden: SUPER_ADMIN access required.");
    }

    return db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        role: users.role,
        isActive: users.isActive,
        businessId: users.businessId,
        businessName: businesses.name,
      })
      .from(users)
      .leftJoin(businesses, eq(users.businessId, businesses.id))
      .orderBy(desc(users.createdAt));
  }
);

export const Route = createFileRoute("/businesses/users")({
  beforeLoad: () => requireSuperAdmin(),
  loader: () => listAllUsers(),
  component: AllUsersPage,
});

function AllUsersPage() {
  const allUsers = Route.useLoaderData();

  const [resetTarget, setResetTarget] = useState<
    (typeof allUsers)[number] | null
  >(null);
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setSaving(true);
    setMsg(null);
    try {
      await resetUserPassword({
        data: { userId: resetTarget.id, newPassword },
      });
      setMsg(`Password updated for ${resetTarget.email}.`);
      setResetTarget(null);
      setNewPassword("");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed to reset password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="max-w-6xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">All Users</h1>
          <p className="text-xs text-slate-500">
            Platform-wide directory of Super Admins, Owners, Staff, and Cashiers.
          </p>
        </div>

        {msg && (
          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
            {msg}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-2.5 px-3">Name &amp; Email</th>
                <th className="py-2.5 px-3">Business</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allUsers.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-slate-900">{u.fullName}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-700">
                    {u.businessName ?? "Platform (Global)"}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold">
                      {u.role}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-xs font-bold text-emerald-700">
                    {u.isActive ? "Active" : "Disabled"}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => setResetTarget(u)}
                      className="text-xs font-bold text-amber-700 hover:underline"
                    >
                      Reset Password
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleReset}
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl space-y-4"
          >
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Reset Password
              </h3>
              <p className="text-xs text-slate-500">
                {resetTarget.fullName} ({resetTarget.email})
              </p>
            </div>
            <input
              type="password"
              required
              minLength={6}
              autoFocus
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 6 chars)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setResetTarget(null);
                  setNewPassword("");
                }}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
              >
                {saving ? "Saving..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
