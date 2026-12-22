import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getBusinessById } from "#/server/businesses";

export const Route = createFileRoute("/businesses/$businessId/sync")({
  loader: ({ params }) => getBusinessById({ data: { id: params.businessId } }),
  component: BusinessSyncPage,
});

function BusinessSyncPage() {
  const business = Route.useLoaderData();
  const [copied, setCopied] = useState(false);

  if (!business) return null;

  const token = business.syncApiToken ?? "";

  const handleCopy = async () => {
    if (!token) return;
    await navigator.clipboard.writeText(token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
      <div>
        <h1 className="text-lg font-extrabold text-slate-900">
          Offline POS Sync &amp; API Tokens
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Use this token in your desktop <strong>nApp</strong> client so offline
          invoices, stock batches, and Khata entries sync to{" "}
          <strong>{business.name}</strong>.
        </p>
      </div>

      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
        <p className="text-xs font-bold text-slate-700">Bearer Sync Token</p>
        <div className="flex flex-wrap items-center gap-2">
          <code className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono text-slate-800 break-all">
            {token || "No token generated yet"}
          </code>
          <button
            type="button"
            disabled={!token}
            onClick={() => void handleCopy()}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-bold"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="p-3.5 rounded-xl border border-slate-200">
          <p className="font-bold text-slate-700">Push Endpoint</p>
          <p className="font-mono text-slate-600 mt-1">POST /api/sync/push</p>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200">
          <p className="font-bold text-slate-700">Pull Endpoint</p>
          <p className="font-mono text-slate-600 mt-1">
            GET /api/sync/pull?since=&lt;cursor&gt;
          </p>
        </div>
      </div>
    </div>
  );
}
