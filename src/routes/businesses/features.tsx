import { createFileRoute, Link } from "@tanstack/react-router";
import { BUSINESS_TYPE_META, type BusinessType } from "#/lib/business-features";
import { requireSuperAdmin } from "#/lib/route-guards";
import { listBusinesses } from "#/server/businesses";

export const Route = createFileRoute("/businesses/features")({
  beforeLoad: () => requireSuperAdmin(),
  loader: () => listBusinesses(),
  component: GlobalFeaturesPage,
});

function GlobalFeaturesPage() {
  const allBusinesses = Route.useLoaderData();

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="max-w-6xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Tenant Features Overview
          </h1>
          <p className="text-xs text-slate-500">
            Review enabled modules by business type and open any tenant to
            toggle features.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-2.5 px-3">Business</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Enabled Modules</th>
                <th className="py-2.5 px-3 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allBusinesses.map((biz) => {
                const meta =
                  BUSINESS_TYPE_META[biz.businessType as BusinessType];
                const enabledKeys = Object.entries(biz.features ?? {})
                  .filter(([, enabled]) => Boolean(enabled))
                  .map(([key]) => key);

                return (
                  <tr key={biz.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">{biz.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {biz.slug}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold text-slate-700">
                      {meta?.label ?? biz.businessType}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap gap-1.5">
                        {enabledKeys.map((key) => (
                          <span
                            key={key}
                            className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold"
                          >
                            {key}
                          </span>
                        ))}
                        {enabledKeys.length === 0 && (
                          <span className="text-xs text-slate-400">None</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Link
                        to="/businesses/$businessId"
                        params={{ businessId: biz.id }}
                        className="text-xs font-extrabold text-emerald-700 hover:underline"
                      >
                        Configure &rarr;
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
