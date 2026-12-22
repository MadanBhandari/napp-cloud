import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/businesses/$businessId/purchases")({
  component: BusinessPurchasesPage,
});

function BusinessPurchasesPage() {
  const { businessId } = Route.useParams();

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            Purchases &amp; Stock Batches (FEFO)
          </h1>
          <p className="text-xs text-slate-500">
            Receive distributor stock batches, cost prices, and expiry dates for{" "}
            <span className="font-mono">{businessId}</span>.
          </p>
        </div>
        <button
          type="button"
          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
        >
          + Stock-In Batch
        </button>
      </div>
      <div className="pt-4 text-xs text-slate-400">
        Connect this view to <code>stockBatches</code> filtered by{" "}
        <code>businessId</code>.
      </div>
    </div>
  );
}
