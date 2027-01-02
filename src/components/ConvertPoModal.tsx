import { useMemo, useState } from "react";
import { convertPurchaseOrderToStockIn } from "#/server/purchase-orders";

export interface PoProductOption {
  id: string;
  skuCode: string;
  nameEn: string;
  baseUnitName: string;
}

export interface PoSupplierOption {
  id: string;
  name: string;
}

export interface EditablePoLine {
  rowId: string;
  productId: string;
  unitName: string;
  conversionFactor: number;
  qtyOrdered: string;
  unitCostNpr: string;
  batchNumber: string;
  expiryDateAd: string;
}

interface ConvertPoModalProps {
  businessId: string;
  po: {
    id: string;
    poNumber: string;
    docKind: string;
    supplierId: string | null;
    discountPaisa: number;
    notes: string | null;
  };
  initialItems: {
    productId: string;
    unitName: string;
    conversionFactor: number;
    qtyOrdered: number;
    unitCostPaisa: number;
  }[];
  products: PoProductOption[];
  suppliers: PoSupplierOption[];
  onClose: () => void;
  onConverted: (summary: { batchCount: number; grandTotalPaisa: number }) => void;
}

type PaymentMethod = "CREDIT" | "CASH" | "BANK" | "FONEPAY" | "CHEQUE";

function formatNPR(paisa: number): string {
  return `Rs. ${(paisa / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ConvertPoModal({
  businessId,
  po,
  initialItems,
  products,
  suppliers,
  onClose,
  onConverted,
}: ConvertPoModalProps) {
  const [supplierId, setSupplierId] = useState(po.supplierId ?? "");
  const [receivedDateBs, setReceivedDateBs] = useState("2083-09-19");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CREDIT");
  const [recordSupplierBill, setRecordSupplierBill] = useState(
    Boolean(po.supplierId),
  );
  const [discountNpr, setDiscountNpr] = useState(
    (po.discountPaisa / 100).toFixed(2),
  );
  const [vatRatePct, setVatRatePct] = useState("13");
  const [notes, setNotes] = useState(po.notes ?? "");

  const [rows, setRows] = useState<EditablePoLine[]>(() =>
    initialItems.length > 0
      ? initialItems.map((it) => ({
          rowId: crypto.randomUUID(),
          productId: it.productId,
          unitName: it.unitName,
          conversionFactor: it.conversionFactor,
          qtyOrdered: String(it.qtyOrdered),
          unitCostNpr: (it.unitCostPaisa / 100).toFixed(2),
          batchNumber: po.poNumber,
          expiryDateAd: "",
        }))
      : [
          {
            rowId: crypto.randomUUID(),
            productId: products[0]?.id ?? "",
            unitName: products[0]?.baseUnitName ?? "pcs",
            conversionFactor: 1,
            qtyOrdered: "1",
            unitCostNpr: "0.00",
            batchNumber: po.poNumber,
            expiryDateAd: "",
          },
        ],
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totals = useMemo(() => {
    const subtotalPaisa = rows.reduce((sum, r) => {
      const qty = Number(r.qtyOrdered);
      const cost = Number(r.unitCostNpr);
      if (!Number.isFinite(qty) || !Number.isFinite(cost) || qty <= 0 || cost < 0)
        return sum;
      return sum + Math.round(qty * cost * 100);
    }, 0);
    const discountPaisa = Math.max(0, Math.round((Number(discountNpr) || 0) * 100));
    const vatPct = Math.max(0, Number(vatRatePct) || 0);
    const taxablePaisa = Math.max(0, subtotalPaisa - discountPaisa);
    const vatAmountPaisa = Math.round((taxablePaisa * vatPct) / 100);
    return {
      subtotalPaisa,
      discountPaisa,
      vatAmountPaisa,
      grandTotalPaisa: taxablePaisa + vatAmountPaisa,
    };
  }, [rows, discountNpr, vatRatePct]);

  const updateRow = (rowId: string, patch: Partial<EditablePoLine>) => {
    setRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)),
    );
  };

  const addRow = () => {
    const first = products[0];
    setRows((prev) => [
      ...prev,
      {
        rowId: crypto.randomUUID(),
        productId: first?.id ?? "",
        unitName: first?.baseUnitName ?? "pcs",
        conversionFactor: 1,
        qtyOrdered: "1",
        unitCostNpr: "0.00",
        batchNumber: po.poNumber,
        expiryDateAd: "",
      },
    ]);
  };

  const removeRow = (rowId: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.rowId !== rowId) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedItems = rows.map((r, i) => {
      const qty = Number(r.qtyOrdered);
      const unitCostPaisa = Math.round(Number(r.unitCostNpr) * 100);
      if (!r.productId) throw new Error(`Row ${i + 1}: Select a product.`);
      if (!Number.isInteger(qty) || qty <= 0)
        throw new Error(`Row ${i + 1}: Enter a valid positive quantity.`);
      if (!Number.isFinite(unitCostPaisa) || unitCostPaisa < 0)
        throw new Error(`Row ${i + 1}: Enter a valid unit cost.`);
      return {
        productId: r.productId,
        unitName: r.unitName.trim() || "pcs",
        conversionFactor: Math.max(1, Number(r.conversionFactor) || 1),
        qtyOrdered: qty,
        unitCostPaisa,
        batchNumber: r.batchNumber.trim() || undefined,
        expiryDateAd: r.expiryDateAd || undefined,
      };
    });

    setSaving(true);
    try {
      const res = await convertPurchaseOrderToStockIn({
        data: {
          businessId,
          purchaseOrderId: po.id,
          supplierId: supplierId || null,
          receivedDateBs: receivedDateBs.trim(),
          paymentMethod,
          recordSupplierBill: Boolean(supplierId && recordSupplierBill),
          discountPaisa: totals.discountPaisa,
          vatRatePct: Math.max(0, Number(vatRatePct) || 0),
          notes: notes.trim() || undefined,
          items: parsedItems,
        },
      });
      onConverted({
        batchCount: res.batchCount,
        grandTotalPaisa: res.grandTotalPaisa,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Conversion failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-5xl max-h-[92vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-slate-900">
              Convert {po.docKind === "ESTIMATE" ? "Estimate" : "PO"} {po.poNumber} &rarr; Stock-In
            </h2>
            <p className="text-xs text-slate-500">
              Adjust quantities, rates, batches, or add/remove products before receiving stock.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600"
          >
            Close
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Supplier
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">None / Walk-in</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Received Date (BS) *
              </label>
              <input
                type="text"
                required
                value={receivedDateBs}
                onChange={(e) => setReceivedDateBs(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="CREDIT">Credit (Adds to Payable)</option>
                <option value="CASH">Cash</option>
                <option value="BANK">Bank Transfer</option>
                <option value="FONEPAY">Fonepay / QR</option>
                <option value="CHEQUE">Cheque</option>
              </select>
            </div>

            <div className="flex items-end">
              <label className="w-full flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  disabled={!supplierId}
                  checked={Boolean(supplierId && recordSupplierBill)}
                  onChange={(e) => setRecordSupplierBill(e.target.checked)}
                />
                Post to Supplier Ledger
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase text-slate-500">
                Received Items ({rows.length})
              </h3>
              <button
                type="button"
                onClick={addRow}
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
              >
                + Add Product
              </button>
            </div>

            {rows.map((row, idx) => (
              <div
                key={row.rowId}
                className="grid grid-cols-1 lg:grid-cols-12 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 items-end"
              >
                <div className="lg:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Product #{idx + 1}
                  </label>
                  <select
                    value={row.productId}
                    onChange={(e) => {
                      const prod = products.find((p) => p.id === e.target.value);
                      updateRow(row.rowId, {
                        productId: e.target.value,
                        unitName: prod?.baseUnitName ?? "pcs",
                        conversionFactor: 1,
                      });
                    }}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.skuCode} — {p.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-1">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Qty
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={row.qtyOrdered}
                    onChange={(e) =>
                      updateRow(row.rowId, { qtyOrdered: e.target.value })
                    }
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Unit &times; Factor
                  </label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={row.unitName}
                      onChange={(e) =>
                        updateRow(row.rowId, { unitName: e.target.value })
                      }
                      className="w-16 px-2 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                    />
                    <input
                      type="number"
                      min="1"
                      value={row.conversionFactor}
                      onChange={(e) =>
                        updateRow(row.rowId, {
                          conversionFactor: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-14 px-2 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Unit Cost (NPR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={row.unitCostNpr}
                    onChange={(e) =>
                      updateRow(row.rowId, { unitCostNpr: e.target.value })
                    }
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Batch / Expiry
                  </label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={row.batchNumber}
                      onChange={(e) =>
                        updateRow(row.rowId, { batchNumber: e.target.value })
                      }
                      placeholder="Batch"
                      className="w-1/2 px-1.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                    />
                    <input
                      type="date"
                      value={row.expiryDateAd}
                      onChange={(e) =>
                        updateRow(row.rowId, { expiryDateAd: e.target.value })
                      }
                      className="w-1/2 px-1 py-2 rounded-lg border border-slate-300 bg-white text-[11px]"
                    />
                  </div>
                </div>

                <div className="lg:col-span-1 flex justify-end pb-1">
                  <button
                    type="button"
                    disabled={rows.length === 1}
                    onClick={() => removeRow(row.rowId)}
                    className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-40 text-xs font-bold"
                  >
                    &times;
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Discount (NPR)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={discountNpr}
                onChange={(e) => setDiscountNpr(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                VAT Rate (%)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={vatRatePct}
                onChange={(e) => setVatRatePct(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs space-x-4">
            <span>Subtotal: <strong>{formatNPR(totals.subtotalPaisa)}</strong></span>
            <span>VAT: <strong>{formatNPR(totals.vatAmountPaisa)}</strong></span>
            <span className="text-sm">
              Grand Total: <strong className="text-slate-900">{formatNPR(totals.grandTotalPaisa)}</strong>
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold"
            >
              {saving ? "Converting..." : "Confirm Stock-In"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
