import { createFileRoute, Link } from "@tanstack/react-router";
import { BusinessForm } from "../../components/BusinessForm";

export const Route = createFileRoute("/businesses/new")({
  component: NewBusinessPage,
});

function NewBusinessPage() {
  return (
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
  );
}
