import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { BusinessForm } from "../../components/BusinessForm";
import { getBusinessById } from "../../server/businesses";
import type { BusinessType } from "../../lib/business-features";
import { BusinessUsersPanel } from "#/components/BusinessUsersPanel";

export const Route = createFileRoute("/businesses/$businessId")({
  loader: async ({ params }) => {
    const business = await getBusinessById({ data: { id: params.businessId } });
    if (!business) throw notFound();
    return business;
  },
  component: EditBusinessPage,
});

function EditBusinessPage() {
  const business = Route.useLoaderData();

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="max-w-4xl mx-auto space-y-4">
        <Link
          to="/"
          className="inline-flex items-center text-xs font-bold text-slate-600 hover:text-emerald-700"
        >
          &larr; Back to Businesses
        </Link>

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
              (business.planTier as "STARTER" | "PRO" | "ENTERPRISE") ??
              "STARTER",
            isActive: business.isActive,
            features: business.features,
          }}
        />
        <BusinessUsersPanel businessId={business.id} />
      </div>
    </div>
  );
}
