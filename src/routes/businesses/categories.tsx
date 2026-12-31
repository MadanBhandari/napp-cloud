import { AppShell } from "#/components/AppShell";
import { getCurrentUser } from "#/server/auth";
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/businesses/categories")({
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
  component: RouteComponent,
});

function RouteComponent() {
  const user = Route.useRouteContext().currentUser;
  return (
    <AppShell user={user}>
      <div>Hello "/businesses/categories"!</div>
    </AppShell>
  );
}
