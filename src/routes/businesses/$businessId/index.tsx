import { createFileRoute, Link } from "@tanstack/react-router";
import { BUSINESS_TYPE_META, type BusinessType } from "#/lib/business-features";
import { getBusinessOverview } from "#/server/overview";

export const Route = createFileRoute("/businesses/$businessId/")({
  loader: async ({ params }) => {
    return getBusinessOverview({ data: { businessId: params.businessId } });
  },
  component: BusinessOverviewPage,
});

function formatNPR(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "emerald" | "amber" | "rose" | "sky";
}) {
  const toneClasses = {
    default: "text-slate-900",
    emerald: "text-emerald-700",
    amber: "text-amber-700",
    rose: "text-rose-700",
    sky: "text-sky-700",
  }[tone];

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p className={`text-2xl font-black mt-1 ${toneClasses}`}>{value}</p>
      {hint && <p className="text-[11px] text-slate-500 mt-1">{hint}</p>}
    </div>
  );
}

function BusinessOverviewPage() {
  const { businessId } = Route.useParams();
  const data = Route.useLoaderData();
  const biz = data.business;
  const bizType = biz.businessType as BusinessType;
  const meta = BUSINESS_TYPE_META[bizType];

  return (
    <div className="space-y-6">
      {/* Business Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-extrabold text-slate-900">
              {biz.name}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold">
              {meta?.label ?? bizType}
            </span>
            {biz.panNumber && (
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-mono font-bold">
                PAN: {biz.panNumber}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            {[biz.address, biz.phone, biz.email ?? ''].filter(Boolean).join(" • ") ||
              `Slug: ${biz.slug}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/businesses/$businessId/settings"
            params={{ businessId }}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800"
          >
            Settings
          </Link>
          {bizType === "CONTENT" ? (
            <Link
              to="/businesses/$businessId/ideas"
              params={{ businessId }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
            >
              + Content Idea
            </Link>
          ) : (
            <Link
              to="/businesses/$businessId/pos"
              params={{ businessId }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
            >
              Open POS
            </Link>
          )}
        </div>
      </div>

      {/* Type-Specific KPI Cards */}
      {bizType === "RETAIL_POS" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Sales"
            value={formatNPR(data.retail.totalSalesPaisa)}
            hint={`${data.retail.invoiceCount} invoice(s)`}
            tone="emerald"
          />
          <StatCard
            label="Current Stock Value"
            value={formatNPR(data.retail.stockValueCostPaisa)}
            hint={`${data.retail.productCount} catalog SKU(s)`}
          />
          <StatCard
            label="Udharo Khata Receivable"
            value={formatNPR(data.retail.udharoBalancePaisa)}
            hint={`${data.retail.customerCount} customer account(s)`}
            tone={data.retail.udharoBalancePaisa > 0 ? "amber" : "default"}
          />
          <StatCard
            label="Low / Out of Stock"
            value={`${data.retail.lowStockCount} / ${data.retail.outOfStockCount}`}
            hint="Reorder alerts / zero stock"
            tone={data.retail.outOfStockCount > 0 ? "rose" : "default"}
          />
        </div>
      )}

      {bizType === "RESTAURANT" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Order Sales"
            value={formatNPR(data.retail.totalSalesPaisa)}
            hint={`${data.retail.invoiceCount} bill(s)`}
            tone="emerald"
          />
          <StatCard
            label="Kitchen Stock Value"
            value={formatNPR(data.retail.stockValueCostPaisa)}
            hint={`${data.retail.productCount} ingredient/item(s)`}
          />
          <StatCard
            label="Low / Out Ingredients"
            value={`${data.retail.lowStockCount} / ${data.retail.outOfStockCount}`}
            hint="Check FEFO batches"
            tone={data.retail.outOfStockCount > 0 ? "rose" : "amber"}
          />
          <StatCard
            label="Credit / Tab Balance"
            value={formatNPR(data.retail.udharoBalancePaisa)}
            hint={`${data.retail.customerCount} guest ledger(s)`}
          />
        </div>
      )}

      {bizType === "CONSULTING" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Billed"
            value={formatNPR(data.consulting.billedPaisa)}
            hint={`${data.retail.invoiceCount} invoice(s)`}
          />
          <StatCard
            label="Collected"
            value={formatNPR(data.consulting.collectedPaisa)}
            tone="emerald"
          />
          <StatCard
            label="Open Receivables"
            value={formatNPR(data.consulting.openReceivablesPaisa)}
            tone={
              data.consulting.openReceivablesPaisa > 0 ? "amber" : "default"
            }
          />
          <StatCard
            label="Active Clients"
            value={data.consulting.clientCount}
            hint="Client & Khata records"
            tone="sky"
          />
        </div>
      )}

      {bizType === "CONTENT" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Content Ideas"
            value={data.content.totalIdeas}
            hint={`${data.content.readyIdeas} ready to produce`}
            tone="sky"
          />
          <StatCard
            label="Scheduled Posts"
            value={data.content.scheduledPosts}
            hint={`YT: ${data.content.youtubePosts} • FB: ${data.content.facebookPosts}`}
            tone="emerald"
          />
          <StatCard
            label="Published Posts"
            value={data.content.publishedPosts}
            hint="Across connected channels"
          />
          <StatCard
            label="Articles & Blog"
            value={data.content.totalArticles}
            hint="Long-form drafts & posts"
          />
        </div>
      )}

      {/* Type-Specific Activity Panel */}
      {bizType === "CONTENT" ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">
              Recent Social &amp; Video Queue
            </h2>
            <Link
              to="/businesses/$businessId/calendar"
              params={{ businessId }}
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              Open Calendar &rarr;
            </Link>
          </div>
          <div className="divide-y divide-slate-100 text-sm">
            {data.upcomingPosts.map((post) => (
              <div
                key={post.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 truncate">
                    {post.title}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {post.platform} • {post.status}
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500 shrink-0">
                  {post.scheduledFor
                    ? new Date(post.scheduledFor).toLocaleDateString()
                    : "Unscheduled"}
                </span>
              </div>
            ))}
            {data.upcomingPosts.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-400">
                No scheduled or drafted posts yet.
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">
              Recent Invoices &amp; Bills
            </h2>
            <div className="flex items-center gap-3 text-xs font-bold">
              <Link
                to="/businesses/$businessId/stocks"
                params={{ businessId }}
                className="text-slate-700 hover:text-emerald-700"
              >
                Stocks
              </Link>
              <Link
                to="/businesses/$businessId/customers"
                params={{ businessId }}
                className="text-emerald-700 hover:underline"
              >
                Customers's Khata &rarr;
              </Link>
            </div>
          </div>
          <div className="divide-y divide-slate-100 text-sm">
            {data.recentInvoices.map((inv) => (
              <div
                key={inv.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-mono font-bold text-slate-900">
                    {inv.invoiceNumber}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {inv.dateBs} &bull; {inv.paymentMethod} &bull; {inv.status}
                  </p>
                </div>
                <span className="font-extrabold text-slate-900">
                  {formatNPR(inv.grandTotalPaisa)}
                </span>
              </div>
            ))}
            {data.recentInvoices.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-400">
                No invoices recorded yet.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
