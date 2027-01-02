import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  createBusinessSupplier,
  listBusinessSuppliers,
  listSupplierTransactions,
  recordSupplierTransaction,
  updateBusinessSupplier,
} from "#/server/suppliers";

export const Route = createFileRoute("/businesses/$businessId/suppliers")({
  loader: async ({ params }) => {
    return listBusinessSuppliers({ data: { businessId: params.businessId } });
  },
  component: BusinessSuppliersPage,
});

type TxType = "PURCHASE_BILL" | "PAYMENT" | "RETURN" | "ADJUSTMENT";
type PaymentMethod = "CASH" | "BANK" | "FONEPAY" | "CHEQUE" | "CREDIT";

const TX_BADGE: Record<TxType, string> = {
  PURCHASE_BILL: "bg-amber-50 text-amber-800 border-amber-200",
  PAYMENT: "bg-emerald-50 text-emerald-700 border-emerald-200",
  RETURN: "bg-sky-50 text-sky-700 border-sky-200",
  ADJUSTMENT: "bg-slate-100 text-slate-700 border-slate-300",
};

function formatNPR(paisa: number): string {
  const sign = paisa < 0 ? "-" : "";
  return `${sign}Rs. ${(Math.abs(paisa) / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function BusinessSuppliersPage() {
  const { businessId } = Route.useParams();
  const initialSuppliers = Route.useLoaderData();

  const [suppliers, setSuppliers] = useState(initialSuppliers);
  const [searchQuery, setSearchQuery] = useState("");
  const [balanceFilter, setBalanceFilter] = useState<"ALL" | "PAYABLE" | "SETTLED">("ALL");

  // Add / Edit Supplier form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [panNumber, setPanNumber] = useState("");
  const [openingBalanceNpr, setOpeningBalanceNpr] = useState("");
  const [savingSupplier, setSavingSupplier] = useState(false);

  // Transactions / Payments drawer
  const [activeSupplier, setActiveSupplier] = useState<
    (typeof suppliers)[number] | null
  >(null);
  const [transactions, setTransactions] = useState<
    Awaited<ReturnType<typeof listSupplierTransactions>>
  >([]);
  const [loadingTx, setLoadingTx] = useState(false);

  // Record Transaction form
  const [txType, setTxType] = useState<TxType>("PAYMENT");
  const [txAmountNpr, setTxAmountNpr] = useState("");
  const [txMethod, setTxMethod] = useState<PaymentMethod>("CASH");
  const [txRefNo, setTxRefNo] = useState("");
  const [txDateBs, setTxDateBs] = useState("2083-09-17");
  const [txNotes, setTxNotes] = useState("");
  const [savingTx, setSavingTx] = useState(false);

  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const summary = useMemo(() => {
    let totalPayablePaisa = 0;
    let payableCount = 0;
    for (const s of suppliers) {
      if (s.balancePaisa > 0) {
        totalPayablePaisa += s.balancePaisa;
        payableCount++;
      }
    }
    return { totalSuppliers: suppliers.length, totalPayablePaisa, payableCount };
  }, [suppliers]);

  const filteredSuppliers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (balanceFilter === "PAYABLE" && s.balancePaisa <= 0) return false;
      if (balanceFilter === "SETTLED" && s.balancePaisa > 0) return false;
      if (!q) return true;
      const hay = [
        s.name,
        s.contactPerson ?? "",
        s.phone ?? "",
        s.email ?? "",
        s.address ?? "",
        s.panNumber ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [suppliers, searchQuery, balanceFilter]);

  const reloadSuppliers = async () => {
    const fresh = await listBusinessSuppliers({ data: { businessId } });
    setSuppliers(fresh);
    if (activeSupplier) {
      const updated = fresh.find((s) => s.id === activeSupplier.id) ?? null;
      setActiveSupplier(updated);
    }
  };

  const resetSupplierForm = () => {
    setEditingId(null);
    setName("");
    setContactPerson("");
    setPhone("");
    setEmail("");
    setAddress("");
    setPanNumber("");
    setOpeningBalanceNpr("");
    setShowForm(false);
  };

  const openEditSupplier = (s: (typeof suppliers)[number]) => {
    setEditingId(s.id);
    setName(s.name);
    setContactPerson(s.contactPerson ?? "");
    setPhone(s.phone ?? "");
    setEmail(s.email ?? "");
    setAddress(s.address ?? "");
    setPanNumber(s.panNumber ?? "");
    setOpeningBalanceNpr("");
    setShowForm(true);
    setBanner(null);
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSupplier(true);
    setBanner(null);
    try {
      if (editingId) {
        await updateBusinessSupplier({
          data: {
            id: editingId,
            businessId,
            name,
            contactPerson: contactPerson || null,
            phone: phone || null,
            email: email || null,
            address: address || null,
            panNumber: panNumber || null,
          },
        });
        setBanner({ type: "ok", text: "Supplier details updated." });
      } else {
        const openingPaisa = openingBalanceNpr
          ? Math.round(Number(openingBalanceNpr) * 100)
          : 0;
        await createBusinessSupplier({
          data: {
            businessId,
            name,
            contactPerson: contactPerson || undefined,
            phone: phone || undefined,
            email: email || undefined,
            address: address || undefined,
            panNumber: panNumber || undefined,
            openingBalancePaisa: Number.isFinite(openingPaisa)
              ? openingPaisa
              : 0,
          },
        });
        setBanner({ type: "ok", text: "Supplier added." });
      }
      resetSupplierForm();
      await reloadSuppliers();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save supplier.",
      });
    } finally {
      setSavingSupplier(false);
    }
  };

  const openLedgerDrawer = async (s: (typeof suppliers)[number]) => {
    setActiveSupplier(s);
    setLoadingTx(true);
    setBanner(null);
    try {
      const txs = await listSupplierTransactions({
        data: { businessId, supplierId: s.id },
      });
      setTransactions(txs);
    } catch (err) {
      setBanner({
        type: "err",
        text:
          err instanceof Error ? err.message : "Failed to load transactions.",
      });
    } finally {
      setLoadingTx(false);
    }
  };

  const handleRecordTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSupplier) return;

    const amountPaisa = Math.round(Number(txAmountNpr) * 100);
    if (!Number.isFinite(amountPaisa) || amountPaisa === 0) {
      setBanner({ type: "err", text: "Enter a valid non-zero amount in NPR." });
      return;
    }

    setSavingTx(true);
    setBanner(null);
    try {
      await recordSupplierTransaction({
        data: {
          businessId,
          supplierId: activeSupplier.id,
          txType,
          amountPaisa,
          paymentMethod: txMethod,
          referenceNo: txRefNo || undefined,
          dateBs: txDateBs,
          notes: txNotes || undefined,
        },
      });

      setTxAmountNpr("");
      setTxRefNo("");
      setTxNotes("");
      const [freshTxs] = await Promise.all([
        listSupplierTransactions({
          data: { businessId, supplierId: activeSupplier.id },
        }),
        reloadSuppliers(),
      ]);
      setTransactions(freshTxs);
    } catch (err) {
      setBanner({
        type: "err",
        text:
          err instanceof Error ? err.message : "Failed to record transaction.",
      });
    } finally {
      setSavingTx(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            Suppliers &amp; Payment Ledger
          </h1>
          <p className="text-xs text-slate-500">
            Manage distributors, contact details, PAN numbers, payable balances,
            and payment history.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showForm && !editingId) resetSupplierForm();
            else {
              resetSupplierForm();
              setShowForm(true);
            }
          }}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
        >
          {showForm ? "Close Form" : "+ Add Supplier"}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold text-slate-500">Total Suppliers</p>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {summary.totalSuppliers}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold text-slate-500">
            Total Payable Balance
          </p>
          <p
            className={`text-2xl font-black mt-1 ${
              summary.totalPayablePaisa > 0 ? "text-amber-700" : "text-emerald-700"
            }`}
          >
            {formatNPR(summary.totalPayablePaisa)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold text-slate-500">
            Suppliers With Dues
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {summary.payableCount}
          </p>
        </div>
      </div>

      {banner && (
        <div
          className={`px-4 py-2.5 rounded-xl text-xs font-bold border ${
            banner.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Add / Edit Supplier Form */}
      {showForm && (
        <form
          onSubmit={handleSaveSupplier}
          className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
        >
          <h2 className="text-sm font-extrabold text-slate-900">
            {editingId ? "Update Supplier" : "New Supplier"}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="sup-name"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Supplier / Company Name *
              </label>
              <input
                id="sup-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rapti Distributors"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
              />
            </div>

            <div>
              <label
                htmlFor="sup-contact"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Contact Person
              </label>
              <input
                id="sup-contact"
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="Sales rep or owner"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="sup-phone"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Phone
              </label>
              <input
                id="sup-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98XXXXXXXX"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>

            <div>
              <label
                htmlFor="sup-email"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Email
              </label>
              <input
                id="sup-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="sup-pan"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                PAN / VAT Number
              </label>
              <input
                id="sup-pan"
                type="text"
                value={panNumber}
                onChange={(e) => setPanNumber(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>

            <div>
              <label
                htmlFor="sup-address"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Address
              </label>
              <input
                id="sup-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="City / Market"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            {!editingId && (
              <div>
                <label
                  htmlFor="sup-opening"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Opening Payable Balance (NPR)
                </label>
                <input
                  id="sup-opening"
                  type="number"
                  step="0.01"
                  value={openingBalanceNpr}
                  onChange={(e) => setOpeningBalanceNpr(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetSupplierForm}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingSupplier}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
            >
              {savingSupplier
                ? "Saving..."
                : editingId
                  ? "Update Supplier"
                  : "Save Supplier"}
            </button>
          </div>
        </form>
      )}

      {/* Search & Supplier Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="sup-search"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Search Suppliers
            </label>
            <input
              id="sup-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, contact, phone, PAN, or address..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="sup-balance-filter"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              Balance Filter
            </label>
            <select
              id="sup-balance-filter"
              value={balanceFilter}
              onChange={(e) =>
                setBalanceFilter(
                  e.target.value as "ALL" | "PAYABLE" | "SETTLED"
                )
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            >
              <option value="ALL">All Suppliers</option>
              <option value="PAYABLE">Payable Due</option>
              <option value="SETTLED">Settled / Zero</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-2.5 px-3">Supplier</th>
                <th className="py-2.5 px-3">Contact</th>
                <th className="py-2.5 px-3">PAN / Address</th>
                <th className="py-2.5 px-3 text-right">Balance Due</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSuppliers.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="py-3 px-3">
                    <div className="font-bold text-slate-900">{s.name}</div>
                    {s.contactPerson && (
                      <div className="text-xs text-slate-500">
                        {s.contactPerson}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-700">
                    <div className="font-mono">{s.phone ?? "—"}</div>
                    {/* {s.email && (
                      <div className="text-[11px] text-slate-500">{s.email}</div>
                    )} */}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600">
                    <div className="font-mono">{s.panNumber ?? "—"}</div>
                    {s.address && (
                      <div className="text-[11px] text-slate-500">
                        {s.address}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-extrabold">
                    <span
                      className={
                        s.balancePaisa > 0
                          ? "text-amber-700"
                          : "text-emerald-700"
                      }
                    >
                      {formatNPR(s.balancePaisa)}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right space-x-2 text-xs font-bold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => void openLedgerDrawer(s)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white"
                    >
                      Payments / Ledger
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditSupplier(s)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
              {filteredSuppliers.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-xs text-slate-400"
                  >
                    No suppliers match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transactions & Payments Slide-Over Drawer */}
      {activeSupplier && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50">
          <div className="h-full w-full max-w-2xl bg-white shadow-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  {activeSupplier.name} — Ledger
                </h2>
                <p className="text-xs text-slate-500">
                  Current Payable Balance:{" "}
                  <strong
                    className={
                      activeSupplier.balancePaisa > 0
                        ? "text-amber-700"
                        : "text-emerald-700"
                    }
                  >
                    {formatNPR(activeSupplier.balancePaisa)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSupplier(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Record Transaction Form */}
              <form
                onSubmit={handleRecordTransaction}
                className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
              >
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  Record Payment / Transaction
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="tx-type"
                      className="block text-[11px] font-bold text-slate-600 mb-1"
                    >
                      Type *
                    </label>
                    <select
                      id="tx-type"
                      value={txType}
                      onChange={(e) => setTxType(e.target.value as TxType)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                    >
                      <option value="PAYMENT">Payment Made (Reduces Due)</option>
                      <option value="PURCHASE_BILL">
                        Purchase Bill (Increases Due)
                      </option>
                      <option value="RETURN">Stock Return (Reduces Due)</option>
                      <option value="ADJUSTMENT">Manual Adjustment (+/-)</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="tx-amount"
                      className="block text-[11px] font-bold text-slate-600 mb-1"
                    >
                      Amount (NPR) *
                    </label>
                    <input
                      id="tx-amount"
                      type="number"
                      step="0.01"
                      required
                      value={txAmountNpr}
                      onChange={(e) => setTxAmountNpr(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="tx-method"
                      className="block text-[11px] font-bold text-slate-600 mb-1"
                    >
                      Payment Method
                    </label>
                    <select
                      id="tx-method"
                      value={txMethod}
                      onChange={(e) =>
                        setTxMethod(e.target.value as PaymentMethod)
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    >
                      <option value="CASH">Cash</option>
                      <option value="BANK">Bank Transfer</option>
                      <option value="FONEPAY">Fonepay / QR</option>
                      <option value="CHEQUE">Cheque</option>
                      <option value="CREDIT">Credit</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="tx-date"
                      className="block text-[11px] font-bold text-slate-600 mb-1"
                    >
                      Date (BS) *
                    </label>
                    <input
                      id="tx-date"
                      type="text"
                      required
                      value={txDateBs}
                      onChange={(e) => setTxDateBs(e.target.value)}
                      placeholder="YYYY-MM-DD"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="tx-ref"
                      className="block text-[11px] font-bold text-slate-600 mb-1"
                    >
                      Bill / Cheque / Ref #
                    </label>
                    <input
                      id="tx-ref"
                      type="text"
                      value={txRefNo}
                      onChange={(e) => setTxRefNo(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="tx-notes"
                      className="block text-[11px] font-bold text-slate-600 mb-1"
                    >
                      Notes
                    </label>
                    <input
                      id="tx-notes"
                      type="text"
                      value={txNotes}
                      onChange={(e) => setTxNotes(e.target.value)}
                      placeholder="Optional remarks"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingTx}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
                  >
                    {savingTx ? "Recording..." : "Save Entry"}
                  </button>
                </div>
              </form>

              {/* Transaction History */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Transaction History ({transactions.length})
                </h3>

                {loadingTx ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    Loading transactions...
                  </p>
                ) : transactions.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    No transactions recorded for this supplier yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                    {transactions.map((tx) => (
                      <div
                        key={tx.id}
                        className="p-3.5 bg-white flex items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                                TX_BADGE[tx.txType as TxType]
                              }`}
                            >
                              {tx.txType.replace("_", " ")}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500">
                              {tx.dateBs}
                            </span>
                            <span className="text-[11px] font-bold text-slate-600">
                              {tx.paymentMethod}
                            </span>
                          </div>
                          {(tx.referenceNo || tx.notes) && (
                            <p className="text-xs text-slate-600 truncate">
                              {[tx.referenceNo && `Ref: ${tx.referenceNo}`, tx.notes]
                                .filter(Boolean)
                                .join(" • ")}
                            </p>
                          )}
                        </div>
                        <span
                          className={`text-sm font-extrabold font-mono shrink-0 ${
                            tx.txType === "PURCHASE_BILL"
                              ? "text-amber-700"
                              : tx.txType === "PAYMENT" || tx.txType === "RETURN"
                                ? "text-emerald-700"
                                : "text-slate-900"
                          }`}
                        >
                          {tx.txType === "PURCHASE_BILL" ? "+" : tx.txType === "ADJUSTMENT" ? "" : "-"}
                          {formatNPR(tx.amountPaisa)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
