import { createFileRoute, Link } from "@tanstack/react-router";
import { getCurrentUser } from "#/server/auth";

export const Route = createFileRoute("/")({
  loader: () => getCurrentUser(),
  component: LandingPage,
});

const MODULES = [
  {
    badge: "RETAIL_POS",
    title: "Offline-First POS & FEFO Inventory",
    description:
      "Ring bills in SQLite on the Tauri desktop app without internet, track carton/unit conversions, receive FEFO batches, and sync idempotently.",
    highlights: [
      "Barcode & SKU search",
      "Carton × base unit math",
      "Outbox push/pull sync",
    ],
  },
  {
    badge: "KHATA & TAX",
    title: "Udharo Khata & BS Fiscal Billing",
    description:
      "Maintain customer credit ledgers, cash/Fonepay/bank settlements, and Nepal PAN/VAT fiscal-year invoice numbering in integer paisa.",
    highlights: [
      "Atomic CREDIT & PAYMENT",
      "PAN & VAT modes",
      "Receipt & shop settings",
    ],
  },
  {
    badge: "RESTAURANT",
    title: "Kitchen & Cloud POS Parity",
    description:
      "Run the exact same billing, customer, and settings workflows from the browser or desktop counter with tenant-scoped isolation.",
    highlights: [
      "Live cart & discounts",
      "Staff PIN & role access",
      "Multi-branch readiness",
    ],
  },
  {
    badge: "CONTENT & MEDIA",
    title: "Newsroom CMS & Social Scheduler",
    description:
      "Publish news articles, blogs, cover images, and video embeds alongside connected social pages and scheduled cross-platform posts.",
    highlights: [
      "Draft, review & schedule",
      "Media gallery support",
      "Facebook, YT, IG & more",
    ],
  },
];

const SYNC_FLOW = [
  {
    step: "01",
    title: "Sell & Edit Offline",
    detail:
      "Tauri + SQLite records invoices, batches, and Khata entries into sync_outbox.",
  },
  {
    step: "02",
    title: "Push via sync_uid",
    detail:
      "POST /api/sync/push validates tenant tokens and applies idempotent upserts.",
  },
  {
    step: "03",
    title: "Pull & Reconcile",
    detail:
      "GET /api/sync/pull brings cloud catalog, pricing, and staff updates back to POS.",
  },
];

function LandingPage() {
  const currentUser = Route.useLoaderData();

  const workspaceHref =
    currentUser?.role === "SUPER_ADMIN"
      ? "/businesses"
      : currentUser?.businessId
        ? "/businesses/$businessId"
        : "/login";

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white text-sm font-black">
              nA
            </span>
            <div className="leading-tight">
              <span className="font-extrabold text-sm tracking-tight text-slate-900 block">
                nApp Cloud
              </span>
              <span className="text-[10px] font-semibold text-slate-500 block">
                Multi-Tenant Commerce &amp; Media
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-bold text-slate-600">
            <a href="#modules" className="hover:text-slate-900 transition">
              Modules
            </a>
            <a href="#sync" className="hover:text-slate-900 transition">
              Sync Engine
            </a>
            <a href="#tenants" className="hover:text-slate-900 transition">
              Business Types
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {currentUser ? (
              currentUser.role === "SUPER_ADMIN" ? (
                <Link
                  to="/businesses"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition"
                >
                  Open SaaS Dashboard
                </Link>
              ) : currentUser.businessId ? (
                <Link
                  to="/businesses/$businessId"
                  params={{ businessId: currentUser.businessId }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition"
                >
                  Open Workspace
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold transition"
                >
                  Sign In
                </Link>
              )
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold transition"
                >
                  Sign In
                </Link>
                <a
                  href={workspaceHref}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition"
                >
                  Get Started
                </a>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-10">
        <div className="bg-white border border-slate-200 rounded-3xl p-7 sm:p-12 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold">
              TanStack Start &bull; PostgreSQL &bull; Tauri v2 Offline POS
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 leading-[1.08]">
              One cloud control plane. Every counter stays online—even offline.
            </h1>

            <p className="text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed">
              Manage multi-tenant retail marts, cafes, consulting firms, and
              digital newsrooms from <strong>nApp Cloud</strong>, while keeping
              checkout fast on local SQLite terminals with idempotent outbox
              synchronization.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/login"
                className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold transition"
              >
                Sign In to Workspace
              </Link>
              <a
                href="#sync"
                className="px-5 py-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-bold transition"
              >
                How Sync Works
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-900 text-slate-100 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between text-[11px] font-mono text-emerald-400">
              <span>ARCHITECTURE SNAPSHOT</span>
              <span>business_id ISOLATED</span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-800/90 border border-slate-700">
                <p className="font-bold text-white">napp-cloud (Web SaaS)</p>
                <p className="text-slate-400 mt-0.5">
                  Drizzle ORM, PostgreSQL, Zod v4, RBAC &amp; Super-Admin
                  controls
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/90 border border-slate-700">
                <p className="font-bold text-white">napp (Desktop POS)</p>
                <p className="text-slate-400 mt-0.5">
                  Rust, Tauri v2, sqlx SQLite, FEFO batches, sync_outbox
                </p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-700/60">
                <p className="font-bold text-emerald-300">
                  Idempotent Contract
                </p>
                <p className="text-emerald-100/80 mt-0.5 font-mono text-[11px]">
                  SyncChange &bull; SyncPushRequest &bull; SyncPullResponse
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Modules */}
      <section id="modules" className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-wrap items-end justify-between gap-2 mb-5">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
              Core Capabilities
            </p>
            <h2 className="text-2xl font-black text-slate-900">
              Built for real daily operations
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Same screens available in cloud and desktop where tenants need them.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {MODULES.map((mod) => (
            <div
              key={mod.badge}
              className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3"
            >
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-extrabold tracking-wide">
                {mod.badge}
              </span>
              <h3 className="text-base font-extrabold text-slate-900">
                {mod.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {mod.description}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {mod.highlights.map((item) => (
                  <span
                    key={item}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-[11px] font-semibold"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Sync Flow */}
      <section id="sync" className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
              Reliability
            </p>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              Outbox-backed cloud &amp; SQLite sync
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {SYNC_FLOW.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-2"
              >
                <span className="text-xs font-black font-mono text-emerald-700">
                  STEP {item.step}
                </span>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Business Types */}
      <section
        id="tenants"
        className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-14"
      >
        <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-xl font-black">
              Ready to onboard a tenant or sign into your counter?
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              Super admins manage all businesses and password resets; owners,
              staff, and cashiers stay scoped to their own workspace.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/login"
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition"
            >
              Sign In
            </Link>
            <Link
              to="/businesses"
              className="px-5 py-2.5 rounded-xl border border-slate-700 hover:bg-slate-800 text-white text-xs font-bold transition"
            >
              Admin Directory
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
