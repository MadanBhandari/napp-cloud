import { useState, useEffect, useCallback } from "react";
import {
  addBusinessUser,
  listBusinessUsers,
  updateBusinessUser,
} from "../server/users";
import { resetUserPassword } from "#/server/auth";

interface StaffMember {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: "SUPER_ADMIN" | "OWNER" | "STAFF" | "CASHIER";
  isActive: boolean;
}

// TODO: Get user role from session and disable certain actions for non-super-admins (e.g., reset password)
export function BusinessUsersPanel({
  businessId,
  currentUserRole = "SUPER_ADMIN",
}: {
  businessId: string;
  currentUserRole?: "SUPER_ADMIN" | "OWNER" | "STAFF" | "CASHIER";
}) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"OWNER" | "STAFF" | "CASHIER">("CASHIER");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<StaffMember | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);

  const loadStaff = useCallback(async () => {
    const rows = await listBusinessUsers({ data: { businessId } });
    setStaff(rows);
  }, [businessId]);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      await addBusinessUser({
        data: {
          businessId,
          fullName,
          email,
          phone: phone || undefined,
          role,
          password,
          pin: pin || undefined,
        },
      });
      setFullName("");
      setEmail("");
      setPhone("");
      setPassword("");
      setPin("");
      await loadStaff();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add user.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (member: StaffMember) => {
    await updateBusinessUser({
      data: { id: member.id, businessId, isActive: !member.isActive },
    });
    await loadStaff();
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    setErrorMsg(null);
    try {
      await resetUserPassword({
        data: { userId: resetTarget.id, newPassword },
      });
      setResetTarget(null);
      setNewPassword("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to reset password.",
      );
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
      <div>
        <h2 className="text-base font-extrabold text-slate-900">
          Business Users &amp; Staff
        </h2>
        <p className="text-xs text-slate-500">
          Owners and staff can only view and manage data belonging to this
          business.
        </p>
      </div>

      {errorMsg && (
        <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleAdd}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4"
      >
        <input
          type="text"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Full Name *"
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email *"
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
        />
        <input
          type="text"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone (optional)"
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
        />
        <select
          value={role}
          onChange={(e) =>
            setRole(e.target.value as "OWNER" | "STAFF" | "CASHIER")
          }
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold"
        >
          <option value="OWNER">Owner</option>
          <option value="STAFF">Staff</option>
          <option value="CASHIER">Cashier (POS)</option>
        </select>
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Web Password *"
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
        />
        <input
          type="text"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="POS PIN (4-6 digits)"
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono"
        />
        <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
          >
            {saving ? "Adding..." : "+ Add User to Business"}
          </button>
        </div>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <th className="py-2 px-3">Name</th>
              <th className="py-2 px-3">Email</th>
              <th className="py-2 px-3">Role</th>
              <th className="py-2 px-3">Status</th>
              <th className="py-2 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {staff.map((m) => (
              <tr key={m.id}>
                <td className="py-2.5 px-3 font-bold text-slate-900">
                  {m.fullName}
                </td>
                <td className="py-2.5 px-3 text-xs text-slate-600">
                  {m.email}
                </td>
                <td className="py-2.5 px-3">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">
                    {m.role}
                  </span>
                </td>
                <td className="py-2.5 px-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      m.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {m.isActive ? "Active" : "Disabled"}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-right space-x-3">
                  {currentUserRole === "SUPER_ADMIN" && (
                    <div className="flex justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(m)}
                        className="text-xs font-bold text-slate-700 hover:text-emerald-700"
                      >
                        {m.isActive ? "Disable" : "Enable"} User
                      </button>
                      <button
                        type="button"
                        onClick={() => setResetTarget(m)}
                        className="text-xs font-bold text-amber-700 hover:underline"
                      >
                        Reset Password
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {staff.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="py-6 text-center text-xs text-slate-400"
                >
                  No users added to this business yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {/* Reset Password Modal */}
      {resetTarget && currentUserRole === "SUPER_ADMIN" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl space-y-4"
          >
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Reset Password
              </h3>
              <p className="text-xs text-slate-500">
                Set a new login password for{" "}
                <strong>{resetTarget.fullName}</strong> ({resetTarget.email}).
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
                disabled={resetting}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
              >
                {resetting ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
