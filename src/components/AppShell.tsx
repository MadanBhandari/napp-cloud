import { useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { logoutUser, getCurrentUser } from "#/server/auth";

export interface NavBusinessContext {
  id: string;
  name: string;
  businessType: string;
  isActive?: boolean;
}

interface AppShellProps {
  children: ReactNode;
  activeBusiness?: NavBusinessContext | null;
  userRole?: "SUPER_ADMIN" | "OWNER" | "STAFF" | "CASHIER";
  currentUser?: Awaited<ReturnType<typeof getCurrentUser>>;
}

interface NavItem {
  key: string;
  label: string;
  to: string;
  params?: Record<string, string>;
  badge?: string;
  exact?: boolean;
}

export function AppShell({
  children,
  activeBusiness,
  currentUser,
}: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // console.log("AppShell userRole:", currentUser?.role);
  const globalNav: NavItem[] = [
    ...(currentUser?.role === "SUPER_ADMIN"
      ? [
          {
            key: "businesses",
            label: "Businesses",
            to: "/businesses",
            exact: true,
          },
          { key: "features", label: "Features", to: "/businesses/features" },
          { key: "users", label: "All Users", to: "/businesses/users" },
          {
            key: "categories",
            label: "Categories",
            to: "/businesses/categories",
          },
          { key: "new-biz", label: "Onboard Business", to: "/businesses/new" },
        ]
      : [{ key: "home", label: "Back to Home", to: "/" }]),
  ];

  const businessNav: NavItem[] = activeBusiness
    ? [
        {
          key: "biz-overview",
          label: "Overview",
          to: "/businesses/$businessId",
          params: { businessId: activeBusiness.id },
          exact: true,
        },
        // Content-type only
        ...(activeBusiness.businessType === "CONTENT"
          ? [
              {
                key: "ideas",
                label: "Content Ideas",
                to: "/businesses/$businessId/ideas",
                params: { businessId: activeBusiness.id },
              },
              {
                key: "content",
                label: "Content & Socials",
                to: "/businesses/$businessId/content",
                params: { businessId: activeBusiness.id },
              },
              {
                key: "articles",
                label: "Articles & Blog",
                to: "/businesses/$businessId/articles",
                params: { businessId: activeBusiness.id },
              },
              {
                key: "calendar",
                label: "Content Calendar",
                to: "/businesses/$businessId/calender",
                params: { businessId: activeBusiness.id },
              },
            ]
          : []),
        // Business-type RETAIL_POS
        ...(activeBusiness.businessType === "RETAIL_POS"
          ? [
              {
                key: "stocks",
                label: "Stocks",
                to: "/businesses/$businessId/stocks",
                params: { businessId: activeBusiness.id },
              },

              {
                key: "pos",
                label: "POS Checkout",
                to: "/businesses/$businessId/pos",
                params: { businessId: activeBusiness.id },
              },
              {
                key: "invoices",
                label: "Sales / Invoices",
                to: "/businesses/$businessId/invoices",
                params: { businessId: activeBusiness.id },
              },
              {
                key: "products",
                label: "Products & Units",
                to: "/businesses/$businessId/products",
                params: { businessId: activeBusiness.id },
              },
              {
                key: 'purchase-orders',
                label: 'Purchase Orders',
                to: '/businesses/$businessId/purchase-orders',
                params: { businessId: activeBusiness.id },
              },
              {
                key: "purchases",
                label: "Purchases / Stock",
                to: "/businesses/$businessId/purchases",
                params: { businessId: activeBusiness.id },
              },
              {
                key: "suppliers",
                label: "Suppliers",
                to: "/businesses/$businessId/suppliers",
                params: { businessId: activeBusiness.id },
              },
              {
                key: "customers",
                label: "Customers / Khata",
                to: "/businesses/$businessId/customers",
                params: { businessId: activeBusiness.id },
              },
            ]
          : []),
        {
          key: "users",
          label: "Users & Staff",
          to: "/businesses/$businessId/users",
          params: { businessId: activeBusiness.id },
        },
        {
          key: "sync",
          label: "Sync & Tokens",
          to: "/businesses/$businessId/sync",
          params: { businessId: activeBusiness.id },
        },
        {
          key: "settings",
          label: "Business Settings",
          to: "/businesses/$businessId/settings",
          params: { businessId: activeBusiness.id },
        },
      ]
    : [];

  const isPathActive = (
    to: string,
    params?: Record<string, string>,
    exact?: boolean,
  ) => {
    const resolved = to.replace(
      /\$(\w+)/g,
      (_, key) => params?.[key] ?? `$${key}`,
    );
    if (exact || resolved === "/") return pathname === resolved;
    return pathname === resolved || pathname.startsWith(`${resolved}/`);
  };

  const logout = async () => {
    try {
      await logoutUser();
      window.location.href = "/login";
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-3 lg:px-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Toggle navigation"
            className="lg:hidden px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Menu
          </button>

          <Link to="/" className="flex items-center gap-2 shrink-0">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white text-xs font-black">
              nA
            </span>
            <span className="font-extrabold text-sm tracking-tight text-slate-900">
              nApp Cloud
            </span>
          </Link>

          {activeBusiness && (
            <>
              <span className="text-slate-300">/</span>
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-xs sm:text-sm text-slate-800 truncate">
                  {activeBusiness.name}
                </span>
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {activeBusiness.businessType}
                </span>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold">
            {currentUser?.role}
          </span>
          <span
            className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold"
            onClick={logout}
          >
            Logout
          </span>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed lg:static inset-y-14 left-0 z-40 w-64 shrink-0 bg-white border-r border-slate-200 p-3 flex flex-col gap-5 overflow-y-auto transition-transform lg:translate-x-0 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="space-y-1">
            <p className="px-2.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Workspace
            </p>
            {globalNav.map((item) => {
              const active = isPathActive(item.to, item.params, item.exact);
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  params={item.params}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition ${
                    active
                      ? "bg-emerald-600 text-white"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          {activeBusiness && (
            <div className="space-y-1 pt-3 border-t border-slate-100">
              <p className="px-2.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Business Modules
              </p>
              {businessNav.map((item) => {
                const active = isPathActive(item.to, item.params, item.exact);
                return (
                  <Link
                    key={item.key}
                    to={item.to}
                    params={item.params}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition ${
                      active
                        ? "bg-slate-900 text-white"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 lg:p-6 overflow-y-auto">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
