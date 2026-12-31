import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { requireBusinessAccess } from "#/lib/route-guards";
import { getBusinessById } from "#/server/businesses";

export const Route = createFileRoute("/businesses/$businessId")({
  beforeLoad: async ({ params }) => {
    const currentUser = await requireBusinessAccess(params.businessId);
    const activeBusiness = await getBusinessById({
      data: { id: params.businessId },
    });

    if (!activeBusiness) {
      throw notFound();
    }

    return { currentUser, activeBusiness };
  },
  component: BusinessScopeLayout,
});

function BusinessScopeLayout() {
  return <Outlet />;
}
