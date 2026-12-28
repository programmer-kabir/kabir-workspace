import { Link } from 'react-router-dom';
import { Modal } from '../../../components/ui/Modal';
import { PaymentAccountSelect, type ActivePaymentAccount } from '../../accounts/usePaymentAccounts';
import {
  CHECKOUT_METHODS,
  fmtBDT2,
  type OnlineOrderRow,
  type TaxRateOption,
} from './onlineOrdersTypes';

interface OnlineOrderApproveModalProps {
  approveOrder: OnlineOrderRow | null;
  onClose: () => void;
  modalError: string | null;
  taxRates: TaxRateOption[];
  discType: 'fixed' | 'percentage';
  setDiscType: (v: 'fixed' | 'percentage') => void;
  discAmount: string;
  setDiscAmount: (v: string) => void;
  shippingCharges: string;
  setShippingCharges: (v: string) => void;
  taxId: string;
  setTaxId: (v: string) => void;
  approveSummary: {
    subTotal: number; orderDisc: number; taxAmt: number;
    ship: number; invDisc: number; rcDisc?: number; finalTotal: number;
  };
  paidMode: 'full' | 'due' | 'custom';
  setPaidMode: (v: 'full' | 'due' | 'custom') => void;
  paidAmount: string;
  setPaidAmount: (v: string) => void;
  payMethod: string;
  setPayMethod: (v: string) => void;
  payAccountId: string;
  setPayAccountId: (v: string) => void;
  paymentAccounts: ActivePaymentAccount[];
  payRef: string;
  setPayRef: (v: string) => void;
  payNote: string;
  setPayNote: (v: string) => void;
  effectivePaidAmount: number;
  pending: boolean;
  onConfirm: (payload: Record<string, unknown>) => void;
}

export function OnlineOrderApproveModal({
  approveOrder, onClose, modalError, taxRates,
  discType, setDiscType, discAmount, setDiscAmount,
  shippingCharges, setShippingCharges, taxId, setTaxId, approveSummary,
  paidMode, setPaidMode, paidAmount, setPaidAmount,
  payMethod, setPayMethod, payAccountId, setPayAccountId, paymentAccounts,
  payRef, setPayRef, payNote, setPayNote,
  effectivePaidAmount, pending, onConfirm,
}: OnlineOrderApproveModalProps) {
  return (
    <Modal
      open={Boolean(approveOrder)}
      onClose={onClose}
      title={approveOrder ? `Approve & Checkout — #${approveOrder.invoice_no}` : 'Approve'}
      maxWidth="max-w-lg"
    >
      {approveOrder && (
        <div className="space-y-4 text-xs">
          {modalError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {modalError}
            </div>
          )}
          {(approveOrder.coupon_code || approveOrder.free_shipping_applied || (approveOrder.reward_credits_redeemed ?? 0) > 0) && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-800 space-y-0.5">
              {approveOrder.coupon_code && (
                <div>Coupon <strong className="font-mono">{approveOrder.coupon_code}</strong> is applied & protected from staff discount caps.</div>
              )}
              {approveOrder.free_shipping_applied && (
                <div>Free delivery was unlocked (set Shipping Charge to ৳ 0 to keep it free).</div>
              )}
              {(approveOrder.reward_credits_redeemed ?? 0) > 0 && (
                <div className="text-amber-800">
                  Customer redeemed <strong>{approveOrder.reward_credits_redeemed} Reward Credit</strong> (-{fmtBDT2(approveOrder.reward_credit_discount ?? 0)}). Excess will be auto-refunded if manual discount lowers the bill.
                </div>
              )}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Order Discount</label>
              <div className="flex gap-1.5">
                <select
                  value={discType}
                  onChange={(e) => setDiscType(e.target.value as 'fixed' | 'percentage')}
                  className="rounded-xl border border-slate-200 px-2 py-2 bg-white"
                >
                  <option value="fixed">৳ Fixed</option>
                  <option value="percentage">% Pct</option>
                </select>
                <input
                  type="number" min="0" step="0.01" value={discAmount}
                  onChange={(e) => setDiscAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">Shipping Charge (৳)</label>
              <input
                type="number" min="0" step="0.01" value={shippingCharges}
                onChange={(e) => setShippingCharges(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-slate-700">Order Tax (Optional)</label>
              <select
                value={taxId} onChange={(e) => setTaxId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="">None</option>
                {taxRates.map((tr) => (
                  <option key={tr.id} value={tr.id}>{tr.name} ({tr.amount}%)</option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Subtotal</span>
              <span className="font-semibold">{fmtBDT2(approveSummary.subTotal)}</span>
            </div>
            {approveSummary.orderDisc > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>Order Discount (-)</span>
                <span>-{fmtBDT2(approveSummary.orderDisc)}</span>
              </div>
            )}
            {approveSummary.taxAmt > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">Tax (+)</span>
                <span>+{fmtBDT2(approveSummary.taxAmt)}</span>
              </div>
            )}
            {approveSummary.ship > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">Shipping (+)</span>
                <span>+{fmtBDT2(approveSummary.ship)}</span>
              </div>
            )}
            {approveSummary.invDisc > 0 && (
              <div className="flex justify-between font-semibold text-emerald-700">
                <span>Investor Extra Discount</span>
                <span>-{fmtBDT2(approveSummary.invDisc)}</span>
              </div>
            )}
            {(approveSummary.rcDisc ?? 0) > 0 && (
              <div className="flex justify-between font-semibold text-amber-700">
                <span>Reward Credit Used (-)</span>
                <span>-{fmtBDT2(approveSummary.rcDisc ?? 0)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
              <span>Final Payable</span>
              <span className="text-indigo-700">{fmtBDT2(approveSummary.finalTotal)}</span>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">Payment</span>
              <div className="flex gap-1.5">
                <button
                  type="button" onClick={() => setPaidMode('full')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    paidMode === 'full' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Full Paid
                </button>
                <button
                  type="button" onClick={() => setPaidMode('due')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    paidMode === 'due' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Due Only
                </button>
                <button
                  type="button"
                  onClick={() => { setPaidMode('custom'); setPaidAmount(approveSummary.finalTotal.toFixed(2)); }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    paidMode === 'custom' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Partial
                </button>
              </div>
            </div>

            {paidMode !== 'due' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Payment Method</label>
                  <select
                    value={payMethod} onChange={(e) => setPayMethod(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                  >
                    {CHECKOUT_METHODS.map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Paid Amount (৳)</label>
                  <input
                    type="number" min="0" step="0.01" disabled={paidMode === 'full'}
                    value={paidMode === 'full' ? approveSummary.finalTotal.toFixed(2) : paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 disabled:bg-slate-100"
                  />
                </div>
                {payMethod !== 'advance' && (
                  <PaymentAccountSelect
                    isBn={false}
                    className="sm:col-span-2"
                    value={payAccountId}
                    onChange={setPayAccountId}
                    accounts={paymentAccounts}
                  />
                )}
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">TxID / Ref (Optional)</label>
                  <input
                    type="text" value={payRef} onChange={(e) => setPayRef(e.target.value)}
                    placeholder="bKash / Bank ref..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Note (Optional)</label>
                  <input
                    type="text" value={payNote} onChange={(e) => setPayNote(e.target.value)}
                    placeholder="Payment note..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-2">
            <Link to={`/sells/${approveOrder.id}/edit`} className="text-[11px] font-semibold text-indigo-600 hover:underline">
              Need product-level edits? Open in Add Sale →
            </Link>
            <div className="flex gap-2">
              <button
                type="button" onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button" disabled={pending}
                onClick={() =>
                  onConfirm({
                    id: approveOrder.id, action: 'approve', discount_type: discType,
                    discount_amount: Number(discAmount || 0), tax_id: taxId ? Number(taxId) : null,
                    shipping_charges: Number(shippingCharges || 0), paid_amount: effectivePaidAmount,
                    payment_method: payMethod,
                    ...(payMethod !== 'advance' && payAccountId ? { account_id: Number(payAccountId) } : {}),
                    payment_ref_no: payRef, payment_note: payNote,
                  })
                }
                className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {pending ? 'Saving...' : 'Confirm & Deduct Stock'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
