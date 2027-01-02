import { createFileRoute, Link } from "@tanstack/react-router";
import { escapeCsvCell, triggerFileDownload } from "#/lib/doc-download";
import { getInvoiceDetail } from "#/server/invoices";

export const Route = createFileRoute(
  "/businesses/$businessId/invoices/$invoiceId",
)({
  loader: async ({ params }) => {
    return getInvoiceDetail({
      data: { businessId: params.businessId, invoiceId: params.invoiceId },
    });
  },
  component: InvoiceDetailPage,
});

function formatNPR(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function InvoiceDetailPage() {
  const { businessId } = Route.useParams();
  const { business, invoice, customer, items } = Route.useLoaderData();

  const downloadJson = () => {
    triggerFileDownload(
      `invoice-${invoice.invoiceNumber}.json`,
      JSON.stringify({ business, invoice, customer, items }, null, 2),
      "application/json",
    );
  };

  const downloadCsv = () => {
    const headers = [
      "SKU",
      "Item",
      "Unit",
      "Qty",
      "Base Qty",
      "Unit Price (NPR)",
      "Discount (NPR)",
      "Line Total (NPR)",
    ];
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...items.map((it) =>
        [
          it.skuCode,
          it.productName,
          it.unitName,
          it.qtyUnit,
          it.qtyBase,
          (it.unitPricePaisa / 100).toFixed(2),
          (it.discountPaisa / 100).toFixed(2),
          (it.lineTotalPaisa / 100).toFixed(2),
        ]
          .map(escapeCsvCell)
          .join(","),
      ),
    ];
    triggerFileDownload(
      `invoice-${invoice.invoiceNumber}.csv`,
      lines.join("\n"),
      "text/csv;charset=utf-8",
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link
          to="/businesses/$businessId"
          params={{ businessId }}
          className="text-xs font-bold text-slate-600 hover:text-slate-900"
        >
          &larr; Back to Overview
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={downloadCsv}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            Download CSV
          </button>
          <button
            type="button"
            onClick={downloadJson}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            Download JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold hover:bg-slate-800"
          >
            Print / Save PDF
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-wrap justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-xl font-black text-slate-900">{business.name}</h1>
            <p className="text-xs text-slate-500">
              {[business.address, business.phone, business.panNumber && `PAN: ${business.panNumber}`]
                .filter(Boolean)
                .join(" • ")}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold uppercase text-slate-400">Tax Invoice</p>
            <p className="text-lg font-mono font-black text-slate-900">
              {invoice.invoiceNumber}
            </p>
            <p className="text-xs text-slate-600">
              BS: <span className="font-mono">{invoice.dateBs}</span> • FY:{" "}
              <span className="font-mono">{invoice.fiscalYear}</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <p className="font-extrabold uppercase text-slate-400 mb-1">Billed To</p>
            <p className="font-bold text-slate-900">
              {customer?.fullName ?? "Walk-in Customer"}
            </p>
            {customer?.phone && <p className="text-slate-600">{customer.phone}</p>}
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <p className="font-extrabold uppercase text-slate-400 mb-1">Payment &amp; Status</p>
            <p className="font-bold text-slate-900">
              {invoice.paymentMethod} • {invoice.status}
            </p>
            {invoice.notes && <p className="text-slate-600 mt-0.5">{invoice.notes}</p>}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-2.5 px-3">Item</th>
                <th className="py-2.5 px-3">Unit</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Rate</th>
                <th className="py-2.5 px-3 text-right">Discount</th>
                <th className="py-2.5 px-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it) => (
                <tr key={it.id}>
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-slate-900">{it.productName}</div>
                    <div className="text-[11px] font-mono text-slate-500">{it.skuCode}</div>
                  </td>
                  <td className="py-2.5 px-3 text-xs font-mono">{it.unitName}</td>
                  <td className="py-2.5 px-3 text-right font-mono">{it.qtyUnit}</td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {formatNPR(it.unitPricePaisa)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                    {formatNPR(it.discountPaisa)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                    {formatNPR(it.lineTotalPaisa)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <div className="w-full max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono">{formatNPR(invoice.subtotalPaisa)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Discount</span>
              <span className="font-mono">-{formatNPR(invoice.discountPaisa)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>VAT</span>
              <span className="font-mono">{formatNPR(invoice.vatAmountPaisa)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-black text-slate-900">
              <span>Grand Total</span>
              <span className="font-mono">{formatNPR(invoice.grandTotalPaisa)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
