import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  createBusinessCustomer,
  listBusinessCustomers,
  listCustomerKhataEntries,
  recordKhataEntry,
} from "#/server/customers";

export const Route = createFileRoute("/businesses/$businessId/customers")({
  loader: ({ params }) =>
    listBusinessCustomers({ data: { businessId: params.businessId } }),
  component: BusinessCustomersPage,
});

function formatNPR(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

type KhataEntryRow = Awaited<ReturnType<typeof listCustomerKhataEntries>>[number];

function BusinessCustomersPage() {
  const { businessId } = Route.useParams();
  const initialCustomers = Route.useLoaderData();

  const [customers, setCustomers] = useState(initialCustomers);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    initialCustomers[0]?.id ?? null
  );
  const [entries, setEntries] = useState<KhataEntryRow[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(false);

  // Add Customer state
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [panNumber, setPanNumber] = useState("");
  const [address, setAddress] = useState("");
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  // Khata entry state
  const [entryType, setEntryType] = useState<"CREDIT" | "PAYMENT">("CREDIT");
  const [amountNpr, setAmountNpr] = useState("");
  const [dateBs, setDateBs] = useState("2083-09-07");
  const [notes, setNotes] = useState("");
  const [savingEntry, setSavingEntry] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedCustomer =
    customers.find((c) => c.id === selectedCustomerId) ?? null;

  const loadLedger = async (customerId: string) => {
    setLoadingLedger(true);
    try {
      const rows = await listCustomerKhataEntries({
        data: { businessId, customerId },
      });
      setEntries(rows);
    } finally {
      setLoadingLedger(false);
    }
  };

  const handleSelectCustomer = async (customerId: string) => {
    setSelectedCustomerId(customerId);
    await loadLedger(customerId);
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCreatingCustomer(true);
    try {
      const created = await createBusinessCustomer({
        data: {
          businessId,
          fullName,
          phone: phone || undefined,
          email: email || undefined,
          panNumber: panNumber || undefined,
          address: address || undefined,
        },
      });
      const fresh = await listBusinessCustomers({ data: { businessId } });
      setCustomers(fresh);
      setSelectedCustomerId(created.id);
      setEntries([]);
      setFullName("");
      setPhone("");
      setEmail("");
      setPanNumber("");
      setAddress("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to add customer."
      );
    } finally {
      setCreatingCustomer(false);
    }
  };

  const handleRecordEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId) return;
    setErrorMsg(null);

    const amountPaisa = Math.round(Number(amountNpr) * 100);
    if (!Number.isFinite(amountPaisa) || amountPaisa <= 0) {
      setErrorMsg("Enter a valid positive amount in NPR.");
      return;
    }

    setSavingEntry(true);
    try {
      await recordKhataEntry({
        data: {
          businessId,
          customerId: selectedCustomerId,
          entryType,
          amountPaisa,
          dateBs,
          notes: notes || undefined,
        },
      });
      setAmountNpr("");
      setNotes("");
      const fresh = await listBusinessCustomers({ data: { businessId } });
      setCustomers(fresh);
      await loadLedger(selectedCustomerId);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to record Khata entry."
      );
    } finally {
      setSavingEntry(false);
    }
  };

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Add Customer */}
      <form
        onSubmit={handleCreateCustomer}
        className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3"
      >
        <h1 className="text-lg font-extrabold text-slate-900">
          Customers &amp; Udharo Khata
        </h1>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Customer Name *"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email (optional)"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="text"
            value={panNumber}
            onChange={(e) => setPanNumber(e.target.value)}
            placeholder="PAN (optional)"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Address"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <button
              type="submit"
              disabled={creatingCustomer}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold shrink-0"
            >
              {creatingCustomer ? "..." : "+ Add"}
            </button>
          </div>
        </div>
      </form>

      {/* Split Customer List + Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-2">
          <div className="flex items-center justify-between px-1 pb-1">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Customers ({customers.length})
            </h2>
          </div>

          <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
            {customers.map((c) => {
              const active = c.id === selectedCustomerId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void handleSelectCustomer(c.id)}
                  className={`w-full text-left px-3 py-3 rounded-xl transition flex items-center justify-between gap-2 ${
                    active ? "bg-slate-900 text-white" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{c.fullName}</p>
                    <p
                      className={`text-xs truncate ${
                        active ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      {c.phone ?? "No phone"}
                      {c.address ? ` • ${c.address}` : ""}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-extrabold shrink-0 ${
                      c.balancePaisa > 0
                        ? active
                          ? "text-amber-300"
                          : "text-amber-700"
                        : active
                          ? "text-emerald-300"
                          : "text-emerald-700"
                    }`}
                  >
                    {formatNPR(c.balancePaisa)}
                  </span>
                </button>
              );
            })}
            {customers.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-400">
                No customers added yet.
              </p>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          {selectedCustomer ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    {selectedCustomer.fullName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {selectedCustomer.phone ?? "No phone"}
                    {selectedCustomer.panNumber
                      ? ` • PAN ${selectedCustomer.panNumber}`
                      : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-bold text-slate-500">
                    Outstanding Udharo
                  </p>
                  <p className="text-lg font-black text-amber-700">
                    {formatNPR(selectedCustomer.balancePaisa)}
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleRecordEntry}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5"
              >
                <select
                  value={entryType}
                  onChange={(e) =>
                    setEntryType(e.target.value as "CREDIT" | "PAYMENT")
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                >
                  <option value="CREDIT">Udharo / Credit (+)</option>
                  <option value="PAYMENT">Payment Received (-)</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={amountNpr}
                  onChange={(e) => setAmountNpr(e.target.value)}
                  placeholder="Amount (NPR)"
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  value={dateBs}
                  onChange={(e) => setDateBs(e.target.value)}
                  placeholder="Date BS (YYYY-MM-DD)"
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
                />
                <button
                  type="submit"
                  disabled={savingEntry}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
                >
                  {savingEntry ? "Saving..." : "Record Entry"}
                </button>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Notes (optional)"
                  className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                />
              </form>

              <div className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Ledger History
                </h3>
                {loadingLedger ? (
                  <p className="text-xs text-slate-400 py-4">Loading...</p>
                ) : entries.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4">
                    Click a customer to refresh or record their first Khata
                    entry.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span
                            className={`px-2 py-0.5 rounded font-bold mr-2 ${
                              entry.entryType === "CREDIT"
                                ? "bg-amber-50 text-amber-800"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {entry.entryType}
                          </span>
                          <span className="font-mono text-slate-500">
                            {entry.dateBs}
                          </span>
                          {entry.notes && (
                            <span className="text-slate-700 ml-2">
                              {entry.notes}
                            </span>
                          )}
                        </div>
                        <span className="font-extrabold text-slate-900">
                          {entry.entryType === "CREDIT" ? "+" : "-"}
                          {formatNPR(entry.amountPaisa)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="py-12 text-center text-xs text-slate-400">
              Select or add a customer to view their Khata ledger.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
