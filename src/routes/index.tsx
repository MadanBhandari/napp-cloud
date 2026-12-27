import { createFileRoute, Link } from "@tanstack/react-router";
export const Route = createFileRoute("/")({
  component: SaaSDashboardPage,
});

function SaaSDashboardPage() {
  return (
    <div className="min-h-screen bg-slate-100 p-6">
      Welcome to nApp Cloud SaaS Dashboard. This is a multi-tenant dashboard for
      managing businesses, their features, and users.
      <div className="max-w-6xl mx-auto space-y-6">
        <Link
          to="/businesses"
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
        >
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
