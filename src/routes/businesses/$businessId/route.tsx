import { createFileRoute, Outlet, notFound } from "@tanstack/react-router";
import { AppShell } from "#/components/AppShell";
import { getBusinessById } from "#/server/businesses";

export const Route = createFileRoute("/businesses/$businessId")({
  loader: async ({ params }) => {
    const business = await getBusinessById({ data: { id: params.businessId } });
    if (!business) throw notFound();
    return business;
  },
  component: BusinessLayoutRoute,
});

function BusinessLayoutRoute() {
  const business = Route.useLoaderData();

  return (
    <AppShell
      activeBusiness={{
        id: business.id,
        name: business.name,
        businessType: business.businessType,
        isActive: business.isActive,
      }}
    >
      <Outlet />
    </AppShell>
  );
}
