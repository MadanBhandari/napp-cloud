import { createFileRoute } from "@tanstack/react-router";
import { BusinessForm } from "#/components/BusinessForm";
import type { BusinessType } from "#/lib/business-features";
import { getBusinessById } from "#/server/businesses";

export const Route = createFileRoute("/businesses/$businessId/")({
  loader: ({ params }) => getBusinessById({ data: { id: params.businessId } }),
  component: BusinessOverviewPage,
});

function BusinessOverviewPage() {
  const business = Route.useLoaderData();
  if (!business) return null;

  return (
    <BusinessForm
      mode="edit"
      initialData={{
        id: business.id,
        name: business.name,
        nameNp: business.nameNp,
        slug: business.slug,
        businessType: business.businessType as BusinessType,
        panNumber: business.panNumber,
        taxMode: (business.taxMode as "PAN" | "VAT") ?? "PAN",
        phone: business.phone,
        address: business.address,
        planTier:
          (business.planTier as "STARTER" | "PRO" | "ENTERPRISE") ?? "STARTER",
        isActive: business.isActive,
        features: business.features,
      }}
    />
  );
}
