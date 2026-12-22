import { createFileRoute } from "@tanstack/react-router";
import { listBusinessInvoices } from "#/server/invoices";

export const Route = createFileRoute("/businesses/$businessId/invoices")({
  loader: ({ params }) =>
    listBusinessInvoices({ data: { businessId: params.businessId } }),
  component: BusinessInvoicesPage,
});

function formatNPR(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function BusinessInvoicesPage() {
  const invoices = Route.useLoaderData();

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            Sales &amp; Invoices
          </h1>
          <p className="text-xs text-slate-500">
            Invoices issued from this dashboard or synced from offline nApp POS
            terminals.
          </p>
        </div>
        <span className="text-xs font-bold text-slate-500">
          {invoices.length} total
        </span>
      </div>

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
