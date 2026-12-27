import React from 'react';
import { Plus, Printer, Trash2 } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { PAYMENT_METHODS } from '../../../lib/sales-constants';
import { Modal } from '../../../components/ui/Modal';
import { usePaymentAccounts } from '../../accounts/usePaymentAccounts';
import type { PaymentLineDraft } from './usePosTerminalData';

interface PosCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  payAmountRef: React.RefObject<HTMLInputElement | null>;
  itemsGross: number;
  productDiscountTotal: number;
  orderDiscount: number;
  lineTaxTotal: number;
  orderTaxAmt: number;
  shippingCharges: string;
  investorDiscountAmt: number;
  grandTotal: number;
  payments: PaymentLineDraft[];
  setPayments: React.Dispatch<React.SetStateAction<PaymentLineDraft[]>>;
  totalTendered: number;
  changeReturn: number;
  saving: boolean;
  onSaveOnly: () => void;
  onFinalizeAndPrint: () => void;
}

export function PosCheckoutModal({
  open,
  onClose,
  payAmountRef,
  itemsGross,
  productDiscountTotal,
  orderDiscount,
  lineTaxTotal,
  orderTaxAmt,
  shippingCharges,
  investorDiscountAmt,
  grandTotal,
  payments,
  setPayments,
  totalTendered,
  changeReturn,
  saving,
  onSaveOnly,
  onFinalizeAndPrint,
}: PosCheckoutModalProps) {
  const { data: paymentAccounts = [] } = usePaymentAccounts();
  return (
    <Modal open={open} onClose={onClose} title="পেমেন্ট ও প্রিন্ট (POS Checkout)" maxWidth="max-w-xl">
      <div className="space-y-3.5 text-xs">
        <div
          style={{
            backgroundColor: 'var(--ss-sidebar-active-bg)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="rounded-xl p-3.5 shadow-xs space-y-1"
        >
          <div className="flex justify-between items-center text-[11px] opacity-80">
            <span>Item Total</span>
            <span className="ss-num">{formatBDT(itemsGross)}</span>
          </div>
          {productDiscountTotal > 0 && (
            <div className="flex justify-between items-center text-[11px] text-rose-200">
              <span>Product Discount (-)</span>
              <span className="ss-num">-{formatBDT(productDiscountTotal)}</span>
            </div>
          )}
          {orderDiscount > 0 && (
            <div className="flex justify-between items-center text-[11px] text-rose-200">
              <span>Order Discount (-)</span>
              <span className="ss-num">-{formatBDT(orderDiscount)}</span>
            </div>
          )}
          {(lineTaxTotal + orderTaxAmt) > 0 && (
            <div className="flex justify-between items-center text-[11px] opacity-80">
              <span>Tax (+)</span>
              <span className="ss-num">{formatBDT(lineTaxTotal + orderTaxAmt)}</span>
            </div>
          )}
          {Number(shippingCharges || 0) > 0 && (
            <div className="flex justify-between items-center text-[11px] opacity-80">
              <span>Shipping (+)</span>
              <span className="ss-num">{formatBDT(Number(shippingCharges || 0))}</span>
            </div>
          )}
          {investorDiscountAmt > 0 && (
            <div className="flex justify-between items-center text-[11px] text-emerald-300 font-semibold">
              <span>Extra Investor Discount</span>
              <span className="ss-num">-{formatBDT(investorDiscountAmt)}</span>
            </div>
          )}
          <div className="flex justify-between items-center pt-1.5 border-t border-white/15">
            <span className="font-medium opacity-85">Total Payable</span>
            <span className="text-xl font-bold ss-num">{formatBDT(grandTotal)}</span>
          </div>
        </div>

        <div className="space-y-2">
          {payments.map((p, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-center border border-slate-200 rounded-lg p-2">
              <div className="col-span-4">
                <label className="block text-[10px] text-slate-500">টাকার পরিমাণ *</label>
                <input
                  ref={idx === 0 ? payAmountRef : undefined}
                  type="number"
                  min="0"
                  step="0.01"
                  value={p.amount}
                  onChange={(e) =>
                    setPayments((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, amount: e.target.value } : x))
                    )
                  }
                  className="w-full px-2 py-1.5 border border-slate-300 rounded font-semibold"
                />
              </div>
              <div className="col-span-4">
                <label className="block text-[10px] text-slate-500">পেমেন্টের মাধ্যম *</label>
                <select
                  value={p.method}
                  onChange={(e) =>
                    setPayments((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, method: e.target.value } : x))
                    )
                  }
                  className="w-full px-2 py-1.5 border border-slate-300 rounded"
                >
                  {PAYMENT_METHODS.map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-3">
                <label className="block text-[10px] text-slate-500">নোট</label>
                <input
                  type="text"
                  value={p.note}
                  onChange={(e) =>
                    setPayments((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, note: e.target.value } : x))
                    )
                  }
                  className="w-full px-2 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div className="col-span-1 text-right">
                {payments.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setPayments((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-rose-600 mt-3"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              {p.method !== 'advance' && paymentAccounts.length > 0 && (
                <div className="col-span-12">
                  <select
                    aria-label="Payment account"
                    value={p.account_id ?? ''}
                    onChange={(e) =>
                      setPayments((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, account_id: e.target.value } : x))
                      )
                    }
                    className="w-full px-2 py-1.5 border border-slate-300 rounded bg-slate-50 text-[11px]"
                  >
                    <option value="">— শাখার ডিফল্ট অ্যাকাউন্ট (Default Account) —</option>
                    {paymentAccounts.map((acc) => (
                      <option key={acc.id} value={String(acc.id)}>
                        {acc.name}
                        {acc.account_number ? ` (${acc.account_number})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setPayments((prev) => [...prev, { amount: '0', method: 'card', note: '' }])}
          className="inline-flex items-center gap-1 text-sky-700 font-semibold hover:underline"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Payment Row
        </button>

        <div className="grid grid-cols-3 gap-2.5 bg-slate-500/8 p-3.5 rounded-xl border border-slate-500/15">
          <div>
            <div className="text-[11px] opacity-65">Total Paying</div>
            <div className="text-sm font-bold ss-num mt-0.5">{formatBDT(totalTendered)}</div>
          </div>
          <div>
            <div className="text-[11px] opacity-65">ফেরত টাকা (Change)</div>
            <div className="text-sm font-bold text-emerald-600 ss-num mt-0.5">{formatBDT(changeReturn)}</div>
          </div>
          <div>
            <div className="text-[11px] opacity-65">ব্যালেন্স (Due)</div>
            <div className="text-sm font-bold text-rose-600 ss-num mt-0.5">
              {formatBDT(Math.max(0, grandTotal - totalTendered))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={onSaveOnly}
            style={{ backgroundColor: 'var(--ss-accent)' }}
            className="px-4 py-2 rounded-xl hover:brightness-110 text-white font-semibold cursor-pointer"
          >
            সেভ
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onFinalizeAndPrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Finalize & Print'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
