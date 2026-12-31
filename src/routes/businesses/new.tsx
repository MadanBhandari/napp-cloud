import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { BusinessForm } from "../../components/BusinessForm";
import { getCurrentUser } from "#/server/auth";
import { AppShell } from "#/components/AppShell";

export const Route = createFileRoute("/businesses/new")({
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
  component: NewBusinessPage,
});

function NewBusinessPage() {
  const user = Route.useRouteContext().currentUser;
  return (
    <AppShell user={user}>
      <div className="min-h-screen bg-slate-100 p-6">
        <div className="max-w-4xl mx-auto space-y-4">
          <Link
            to="/businesses"
            className="inline-flex items-center text-xs font-bold text-slate-600 hover:text-emerald-700"
          >
            &larr; Back to Businesses
          </Link>
          <BusinessForm mode="create" />
        </div>
      </div>
    </AppShell>
  );
}
