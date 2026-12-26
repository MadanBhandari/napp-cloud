import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { listBusinessCustomers } from "#/server/customers";
import { createBusinessInvoice } from "#/server/invoices";
import { listBusinessProducts } from "#/server/products";

export const Route = createFileRoute("/businesses/$businessId/pos")({
  loader: async ({ params }) => {
    const [products, customers] = await Promise.all([
      listBusinessProducts({ data: { businessId: params.businessId } }),
      listBusinessCustomers({ data: { businessId: params.businessId } }),
    ]);
    return { products: products.filter((p) => p.isActive), customers };
  },
  component: CloudPosPage,
});

interface CartItem {
  productId: string;
  skuCode: string;
  name: string;
  qtyBase: number;
  unitPricePaisa: number;
}

function formatNPR(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function CloudPosPage() {
  const { businessId } = Route.useParams();
  const { products, customers } = Route.useLoaderData();

  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH" | "FONEPAY_QR" | "BANK_TRANSFER" | "UDHARO"
  >("CASH");
  const [discountNpr, setDiscountNpr] = useState("0");
  const [cashTenderedNpr, setCashTenderedNpr] = useState("");
  const [dateBs, setDateBs] = useState("2083-09-11");
  const [checkingOut, setCheckingOut] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const q = query.trim().toLowerCase();
  const visibleProducts = q
    ? products.filter(
        (p) =>
          p.nameEn.toLowerCase().includes(q) ||
          (p.nameNp ?? "").toLowerCase().includes(q) ||
          p.skuCode.toLowerCase().includes(q) ||
          (p.barcode ?? "").toLowerCase().includes(q)
      )
    : products;

  const subtotalPaisa = cart.reduce(
    (sum, item) => sum + item.qtyBase * item.unitPricePaisa,
    0
  );
  const discountPaisa = Math.max(0, Math.round(Number(discountNpr) * 100) || 0);
  const grandTotalPaisa = Math.max(0, subtotalPaisa - discountPaisa);
  const cashTenderedPaisa = Math.round(Number(cashTenderedNpr) * 100) || 0;
  const changePaisa = Math.max(0, cashTenderedPaisa - grandTotalPaisa);

  const addToCart = (prod: (typeof products)[number]) => {
    setStatusMsg(null);
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === prod.id);
      if (existing) {
        return prev.map((c) =>
          c.productId === prod.id ? { ...c, qtyBase: c.qtyBase + 1 } : c
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          skuCode: prod.skuCode,
          name: prod.nameEn,
          qtyBase: 1,
          unitPricePaisa: prod.mrpPaisa,
        },
      ];
    });
  };

  const setQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((c) => c.productId !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((c) => (c.productId === productId ? { ...c, qtyBase: qty } : c))
    );
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (paymentMethod === "UDHARO" && !customerId) {
      setStatusMsg({
        type: "err",
        text: "Select a customer for Udharo checkout.",
      });
      return;
    }

    setCheckingOut(true);
    setStatusMsg(null);
    try {
      const created = await createBusinessInvoice({
        data: {
          businessId,
          customerId: customerId || null,
          dateBs,
          discountPaisa,
          paymentMethod,
          items: cart.map((c) => ({
            productId: c.productId,
            description: `${c.skuCode} — ${c.name}`,
            qtyBase: c.qtyBase,
            unitPricePaisa: c.unitPricePaisa,
          })),
        },
      });

      setCart([]);
      setDiscountNpr("0");
      setCashTenderedNpr("");
      setCustomerId("");
      setStatusMsg({
        type: "ok",
        text: `Invoice ${created.invoiceNumber} issued (${formatNPR(created.grandTotalPaisa)}).`,
      });
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Checkout failed.",
      });
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Product Picker */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">Cloud POS</h1>
            <p className="text-xs text-slate-500">
              Tap or search products to build a bill directly in PostgreSQL.
            </p>
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search SKU, barcode, name..."
            className="w-60 px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[560px] overflow-y-auto">
          {visibleProducts.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => addToCart(p)}
              className="text-left p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/40 transition flex flex-col justify-between gap-2"
            >
              <div>
                <p className="text-[10px] font-mono text-slate-500">
                  {p.skuCode}
                </p>
                <p className="text-xs font-bold text-slate-900 line-clamp-2 mt-0.5">
                  {p.nameEn}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                <span className="text-[10px] text-slate-500">
                  {p.baseUnitName}
                </span>
                <span className="font-extrabold text-emerald-700">
                  {formatNPR(p.mrpPaisa)}
                </span>
              </div>
            </button>
          ))}
          {visibleProducts.length === 0 && (
            <p className="col-span-full py-10 text-center text-xs text-slate-400">
              No active products match your search.
            </p>
          )}
        </div>
      </div>

      {/* Cart & Payment */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900">
            Current Bill ({cart.length})
          </h2>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => setCart([])}
              className="text-xs font-bold text-rose-600 hover:underline"
            >
              Clear
            </button>
          )}
        </div>

        {statusMsg && (
          <div
            className={`px-3 py-2 rounded-xl text-xs font-bold border ${
              statusMsg.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-700"
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <div className="flex-1 min-h-[160px] max-h-[260px] overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl">
          {cart.map((item) => (
            <div
              key={item.productId}
              className="p-2.5 flex items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <p className="font-bold text-slate-900 truncate">{item.name}</p>
                <p className="text-[11px] text-slate-500">
                  {formatNPR(item.unitPricePaisa)} each
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setQty(item.productId, item.qtyBase - 1)}
                  className="h-6 w-6 rounded-md bg-slate-100 hover:bg-slate-200 font-bold"
                >
                  -
                </button>
                <span className="w-7 text-center font-mono font-bold">
                  {item.qtyBase}
                </span>
                <button
                  type="button"
                  onClick={() => setQty(item.productId, item.qtyBase + 1)}
                  className="h-6 w-6 rounded-md bg-slate-100 hover:bg-slate-200 font-bold"
                >
                  +
                </button>
                <span className="w-20 text-right font-extrabold text-slate-900">
                  {formatNPR(item.qtyBase * item.unitPricePaisa)}
                </span>
              </div>
            </div>
          ))}
          {cart.length === 0 && (
            <p className="py-12 text-center text-xs text-slate-400">
              Cart is empty. Tap a product to add.
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 bg-white"
          >
            <option value="">Walk-in Customer</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName} ({formatNPR(c.balancePaisa)})
              </option>
            ))}
          </select>

          <select
            value={paymentMethod}
            onChange={(e) =>
              setPaymentMethod(
                e.target.value as
                  | "CASH"
                  | "FONEPAY_QR"
                  | "BANK_TRANSFER"
                  | "UDHARO"
              )
            }
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
          >
            <option value="CASH">Cash</option>
            <option value="FONEPAY_QR">Fonepay QR</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="UDHARO">Udharo (Khata)</option>
          </select>

          <input
            type="text"
            value={dateBs}
            onChange={(e) => setDateBs(e.target.value)}
            placeholder="Date BS"
            className="px-3 py-2 rounded-xl border border-slate-300 font-mono"
          />

          <input
            type="number"
            min="0"
            step="0.01"
            value={discountNpr}
            onChange={(e) => setDiscountNpr(e.target.value)}
            placeholder="Discount (NPR)"
            className="px-3 py-2 rounded-xl border border-slate-300"
          />

          {paymentMethod === "CASH" && (
            <input
              type="number"
              min="0"
              step="0.01"
              value={cashTenderedNpr}
              onChange={(e) => setCashTenderedNpr(e.target.value)}
              placeholder="Cash Tendered"
              className="px-3 py-2 rounded-xl border border-slate-300"
            />
          )}
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>{formatNPR(subtotalPaisa)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Discount</span>
            <span>-{formatNPR(discountPaisa)}</span>
          </div>
          <div className="flex justify-between text-sm font-black text-slate-900 pt-1 border-t border-slate-200">
            <span>Total</span>
            <span>{formatNPR(grandTotalPaisa)}</span>
          </div>
          {paymentMethod === "CASH" && cashTenderedPaisa > 0 && (
            <div className="flex justify-between text-emerald-700 font-bold">
              <span>Change Return</span>
              <span>{formatNPR(changePaisa)}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={checkingOut || cart.length === 0}
          onClick={() => void handleCheckout()}
          className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-extrabold transition"
        >
          {checkingOut ? "Processing..." : `Complete Sale • ${formatNPR(grandTotalPaisa)}`}
        </button>
      </div>
    </div>
  );
}
