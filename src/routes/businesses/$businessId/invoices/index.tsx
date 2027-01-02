import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { listBusinessCustomers } from "#/server/customers";
import {
  createBusinessInvoice,
  listBusinessInvoices,
} from "#/server/invoices";
import { listBusinessProducts } from "#/server/products";

export const Route = createFileRoute("/businesses/$businessId/invoices/")({
  loader: async ({ params }) => {
    const [invoices, customers, products] = await Promise.all([
      listBusinessInvoices({ data: { businessId: params.businessId } }),
      listBusinessCustomers({ data: { businessId: params.businessId } }),
      listBusinessProducts({ data: { businessId: params.businessId } }),
    ]);
    return { invoices, customers, products };
  },
  component: BusinessInvoicesPage,
});

interface DraftLine {
  productId: string;
  description: string;
  qtyBase: number;
  unitPricePaisa: number;
}

function formatNPR(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function BusinessInvoicesPage() {
  const { businessId } = Route.useParams();
  const initialData = Route.useLoaderData();

  const [invoices, setInvoices] = useState(initialData.invoices);
  const customers = initialData.customers;
  const products = initialData.products;

  const [showBilling, setShowBilling] = useState(false);
  const [customerId, setCustomerId] = useState<string>("");
  const [dateBs, setDateBs] = useState("2083-09-07");
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH" | "FONEPAY_QR" | "BANK_TRANSFER" | "UDHARO"
  >("CASH");
  const [discountNpr, setDiscountNpr] = useState("0");
  const [notes, setNotes] = useState("");

  const [selectedProductId, setSelectedProductId] = useState(
    products[0]?.id ?? ""
  );
  const [lines, setLines] = useState<DraftLine[]>([]);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const subtotalPaisa = lines.reduce(
    (sum, l) => sum + l.qtyBase * l.unitPricePaisa,
    0
  );
  const discountPaisa = Math.max(0, Math.round(Number(discountNpr) * 100) || 0);
  const estimatedTotalPaisa = Math.max(0, subtotalPaisa - discountPaisa);

  const addProductLine = () => {
    const prod = products.find((p) => p.id === selectedProductId);
    if (!prod) return;

    setLines((prev) => {
      const existing = prev.find((l) => l.productId === prod.id);
      if (existing) {
        return prev.map((l) =>
          l.productId === prod.id ? { ...l, qtyBase: l.qtyBase + 1 } : l
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          description: `${prod.skuCode} — ${prod.nameEn}`,
          qtyBase: 1,
          unitPricePaisa: prod.mrpPaisa,
        },
      ];
    });
  };

  const updateLineQty = (productId: string, qtyBase: number) => {
    if (qtyBase <= 0) {
      setLines((prev) => prev.filter((l) => l.productId !== productId));
      return;
    }
    setLines((prev) =>
      prev.map((l) => (l.productId === productId ? { ...l, qtyBase } : l))
    );
  };

  const handleIssueInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (lines.length === 0) {
      setErrorMsg("Add at least one line item before issuing an invoice.");
      return;
    }
    if (paymentMethod === "UDHARO" && !customerId) {
      setErrorMsg("Select a customer for Udharo (credit) invoices.");
      return;
    }

    setSaving(true);
    try {
      await createBusinessInvoice({
        data: {
          businessId,
          customerId: customerId || null,
          dateBs,
          discountPaisa,
          paymentMethod,
          notes: notes || undefined,
          items: lines.map((l) => ({
            productId: l.productId,
            description: l.description,
            qtyBase: l.qtyBase,
            unitPricePaisa: l.unitPricePaisa,
          })),
        },
      });

      const fresh = await listBusinessInvoices({ data: { businessId } });
      setInvoices(fresh);
      setLines([]);
      setDiscountNpr("0");
      setNotes("");
      setCustomerId("");
      setShowBilling(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to create invoice."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            Sales &amp; Invoices
          </h1>
          <p className="text-xs text-slate-500">
            Issue cloud invoices or review sales synced from offline nApp POS
            terminals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowBilling((v) => !v)}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
        >
          {showBilling ? "Close Billing" : "+ New Invoice"}
        </button>
      </div>

      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      )}

      {showBilling && (
        <form
          onSubmit={handleIssueInvoice}
          className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            >
              <option value="">Walk-in Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({formatNPR(c.balancePaisa)})
                </option>
              ))}
            </select>

            <input
              type="text"
              required
              value={dateBs}
              onChange={(e) => setDateBs(e.target.value)}
              placeholder="Date BS (YYYY-MM-DD)"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
            />

            <select
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(
                  e.target.value as
                    | "CASH"
                    | "FONEPAY_QR"
                    | "BANK_TRANSFER"
                    | "UDHARO"
                )
              }
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
            >
              <option value="CASH">Cash</option>
              <option value="FONEPAY_QR">Fonepay QR</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="UDHARO">Udharo (Khata)</option>
            </select>

            <input
              type="number"
              step="0.01"
              min="0"
              value={discountNpr}
              onChange={(e) => setDiscountNpr(e.target.value)}
              placeholder="Discount (NPR)"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.skuCode} — {p.nameEn} ({formatNPR(p.mrpPaisa)})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addProductLine}
              disabled={products.length === 0}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-extrabold"
            >
              + Add Item
            </button>
          </div>

          {lines.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {lines.map((line) => (
                <div
                  key={line.productId}
                  className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <span className="font-bold text-slate-900">
                    {line.description}
                  </span>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min="1"
                      value={line.qtyBase}
                      onChange={(e) =>
                        updateLineQty(line.productId, Number(e.target.value))
                      }
                      className="w-20 px-2 py-1 rounded-lg border border-slate-300 text-right font-mono"
                    />
                    <span className="font-extrabold text-slate-900 w-24 text-right">
                      {formatNPR(line.qtyBase * line.unitPricePaisa)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Invoice notes (optional)"
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
            />
            <div className="flex items-center gap-4">
              <div className="text-right text-xs">
                <span className="text-slate-500 mr-2">Est. Subtotal:</span>
                <span className="font-black text-slate-900">
                  {formatNPR(estimatedTotalPaisa)}
                </span>
              </div>
              <button
                type="submit"
                disabled={saving || lines.length === 0}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
              >
                {saving ? "Issuing..." : "Issue Invoice"}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <th className="py-2.5 px-3">Invoice #</th>
              <th className="py-2.5 px-3">Date (BS)</th>
              <th className="py-2.5 px-3">Customer</th>
              <th className="py-2.5 px-3">Method</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoices.map((inv) => (
              <tr key={inv.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-3 font-mono font-bold text-xs text-slate-900">
                  {inv.invoiceNumber}
                </td>
                <td className="py-2.5 px-3 text-xs text-slate-600">
                  {inv.dateBs}
                </td>
                <td className="py-2.5 px-3 text-xs text-slate-800">
                  {inv.customerName ?? "Walk-in Customer"}
                </td>
                <td className="py-2.5 px-3 text-xs font-semibold text-slate-700">
                  {inv.paymentMethod}
                </td>
                <td className="py-2.5 px-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      inv.status === "PAID"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {inv.status}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-right font-extrabold text-slate-900">
                  {formatNPR(inv.grandTotalPaisa)}
                </td>
              </tr>
            ))}

            {invoices.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="py-8 text-center text-xs text-slate-400"
                >
                  No invoices recorded for this business yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
