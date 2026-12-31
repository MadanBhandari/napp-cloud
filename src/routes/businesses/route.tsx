import { createFileRoute, Outlet, useMatches } from "@tanstack/react-router";
import { AppShell } from "#/components/AppShell";
import { requireAuthenticatedUser } from "#/lib/route-guards";

export const Route = createFileRoute("/businesses")({
  beforeLoad: async () => {
    const currentUser = await requireAuthenticatedUser();
    return { currentUser };
  },
  component: BusinessesLayoutRoute,
});

function BusinessesLayoutRoute() {
  const { currentUser } = Route.useRouteContext();
  const matches = useMatches();

  // Pick up activeBusiness from the deepest matched $businessId layout route
  const businessMatch = [...matches]
    .reverse()
    .find((m) => m.routeId === "/businesses/$businessId");

  const activeBusiness =
    (businessMatch?.context as { activeBusiness?: unknown } | undefined)
      ?.activeBusiness ?? null;

  return (
    <AppShell
      currentUser={currentUser}
      activeBusiness={activeBusiness as never}
    >
      <Outlet />
    </AppShell>
  );
}
