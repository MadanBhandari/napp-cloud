import { createFileRoute, Link, redirect } from "@tanstack/react-router";
// import { eq } from "drizzle-orm";
import { BUSINESS_TYPE_META, type BusinessType } from "#/lib/business-features";
// import { requireSuperAdmin } from "#/lib/route-guards";
import { getCurrentUser } from "#/server/auth";
import { listBusinesses } from "#/server/businesses";
import { AppShell } from "#/components/AppShell";

export const Route = createFileRoute("/businesses/")({
  beforeLoad: async () => {
    const user = await getCurrentUser();
    if (!user) {
      throw redirect({ to: "/login" });
    }
    if (user.role !== "SUPER_ADMIN") {
      if (user.businessId) {
        throw redirect({
          to: "/businesses/$businessId",
          params: { businessId: user.businessId },
        });
      }
      throw redirect({ to: "/login" });
    }
    return { currentUser: user };
  },
  loader: async () => {
    const allBusinesses = await listBusinesses();
    return allBusinesses;
  },
  component: SaaSDashboardPage,
});

function SaaSDashboardPage() {
  const allBusinesses = Route.useLoaderData();
  const activeCount = allBusinesses.filter((b) => b.isActive).length;
  const user = Route.useRouteContext().currentUser;
  console.log("SaaSDashboardPage user:", user);
  return (
    // <AppShell user={user}>
      <div className="min-h-screen bg-slate-100 p-6">
        <div className="max-w-6xl mx-auto space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                nApp Cloud — Multi-Business SaaS Dashboard
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Onboard businesses, toggle type-specific modules, and issue
                tenant-isolated invoices.
              </p>
            </div>
            <Link
              to="/businesses/new"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
            >
              + Add Business
            </Link>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs font-bold text-slate-500">
                Total Businesses
              </p>
              <p className="text-2xl font-black text-slate-900 mt-1">
                {allBusinesses.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs font-bold text-slate-500">Active Tenants</p>
              <p className="text-2xl font-black text-emerald-700 mt-1">
                {activeCount}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs font-bold text-slate-500">Business Types</p>
              <p className="text-2xl font-black text-slate-900 mt-1">
                {Object.keys(BUSINESS_TYPE_META).length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allBusinesses.map((biz) => {
              const meta = BUSINESS_TYPE_META[biz.businessType as BusinessType];
              const enabledCount = Object.values(biz.features ?? {}).filter(
                Boolean,
              ).length;

              return (
                <Link
                  key={biz.id}
                  to="/businesses/$businessId"
                  params={{ businessId: biz.id }}
                  className="bg-white border border-slate-200 hover:border-emerald-500 rounded-2xl p-5 shadow-sm transition space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-extrabold text-sm text-slate-900">
                        {biz.name}
                      </h2>
                      <p className="text-xs text-slate-500">{meta?.label}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        biz.isActive
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-500 border border-slate-200"
                      }`}
                    >
                      {biz.isActive ? "ACTIVE" : "PAUSED"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-100">
                    <span>
                      {biz.taxMode} &bull; FY {biz.currentFiscalYear}
                    </span>
                    <span className="font-bold text-emerald-700">
                      {enabledCount} features on
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    // {/* </AppShell> */}
  );
}
