import { createFileRoute, Outlet, notFound, redirect } from "@tanstack/react-router";
import { AppShell } from "#/components/AppShell";
import { getBusinessById } from "#/server/businesses";
import { getCurrentUser } from "#/server/auth";

export const Route = createFileRoute("/businesses/$businessId")({
  loader: async ({ params }) => {
    const user = await getCurrentUser();
    if (!user) throw redirect({ to: "/login" });
    const business = await getBusinessById({ data: { id: params.businessId } });
    if (!business) throw notFound();
    return {business, user};
  },
  component: BusinessLayoutRoute,
});

function BusinessLayoutRoute() {
  const { business, user } = Route.useLoaderData();

  return (
    <AppShell
      activeBusiness={{
        id: business.id,
        name: business.name,
        businessType: business.businessType,
        isActive: business.isActive,
      }}
      user={user}
    >
      <Outlet />
    </AppShell>
  );
}
