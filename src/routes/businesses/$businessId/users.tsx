import { createFileRoute } from "@tanstack/react-router";
import { BusinessUsersPanel } from "#/components/BusinessUsersPanel";

export const Route = createFileRoute("/businesses/$businessId/users")({
  component: BusinessUsersPage,
});

function BusinessUsersPage() {
  const { businessId } = Route.useParams();
  return <BusinessUsersPanel businessId={businessId} />;
}
