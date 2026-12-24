import { Clock, CreditCard, FileText, Printer } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';

interface PosTotalsBarProps {
  discType: 'fixed' | 'percentage';
  setDiscType: (t: 'fixed' | 'percentage') => void;
  discValue: string;
  setDiscValue: (v: string) => void;
  taxId: string;
  setTaxId: (v: string) => void;
  taxRates: { id: number; name: string; amount: string }[];
  shippingCharges: string;
  setShippingCharges: (v: string) => void;
  itemsCount: number;
  totalQty: number;
  investorDiscountAmt: number;
  grandTotal: number;
  saving: boolean;
  onSubmitDraft: () => void;
  onSubmitQuotation: () => void;
  onSubmitSuspend: () => void;
  onSubmitDue: () => void;
  onOpenMultiPay: () => void;
  onCashAndPrint: () => void;
}

export function PosTotalsBar({
  discType,
  setDiscType,
  discValue,
  setDiscValue,
  taxId,
  setTaxId,
  taxRates,
  shippingCharges,
  setShippingCharges,
  itemsCount,
  totalQty,
  investorDiscountAmt,
  grandTotal,
  saving,
  onSubmitDraft,
  onSubmitQuotation,
  onSubmitSuspend,
  onSubmitDue,
  onOpenMultiPay,
  onCashAndPrint,
}: PosTotalsBarProps) {
  return (
    <div className="border-t border-slate-500/15 pt-3.5 space-y-3.5 text-xs">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div>
          <label className="block text-[11px] font-semibold opacity-65 mb-1">Discount</label>
          <div className="flex gap-1">
            <select
              value={discType}
              onChange={(e) => setDiscType(e.target.value as 'fixed' | 'percentage')}
              className="px-2 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            >
              <option value="fixed" className="text-slate-800">৳</option>
              <option value="percentage" className="text-slate-800">%</option>
            </select>
            <input
              type="number"
              min="0"
              step="0.01"
              value={discValue}
              onChange={(e) => setDiscValue(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold opacity-65 mb-1">Order Tax</label>
          <select
            value={taxId}
            onChange={(e) => setTaxId(e.target.value)}
            className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl"
          >
            <option value="" className="text-slate-800">None</option>
            {taxRates.map((tr) => (
              <option key={tr.id} value={tr.id} className="text-slate-800">
                {tr.name} ({Number(tr.amount)}%)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold opacity-65 mb-1">Shipping</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={shippingCharges}
            onChange={(e) => setShippingCharges(e.target.value)}
            className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div
          style={{
            backgroundColor: 'var(--ss-sidebar-active-bg)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="rounded-xl px-3.5 py-2 flex flex-col justify-center text-right shadow-xs"
        >
          <div className="flex items-center justify-between text-[10px] opacity-80">
            <span>{itemsCount} items ({totalQty})</span>
            <span>Payable</span>
          </div>
          {investorDiscountAmt > 0 && (
            <div className="text-[10px] font-semibold text-emerald-300 ss-num">
              Investor 2%: -{formatBDT(investorDiscountAmt)}
            </div>
          )}
          <span className="text-lg font-bold tracking-tight ss-num">
            {formatBDT(grandTotal)}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={onSubmitDraft}
          className="px-3 py-2 rounded-xl border border-slate-500/20 bg-slate-500/8 hover:bg-slate-500/15 font-semibold transition-colors cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5 inline mr-1 opacity-75" />
          Draft
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={onSubmitQuotation}
          className="px-3 py-2 rounded-xl border border-indigo-500/20 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 font-semibold transition-colors cursor-pointer"
        >
          Quotation
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={onSubmitSuspend}
          className="px-3 py-2 rounded-xl border border-amber-500/25 bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 font-semibold transition-colors cursor-pointer"
        >
          <Clock className="w-3.5 h-3.5 inline mr-1" />
          Suspend
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={onSubmitDue}
          className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold shadow-2xs transition-colors cursor-pointer"
        >
          DUE Sell
        </button>
        <button
          type="button"
          disabled={saving || itemsCount === 0}
          onClick={onOpenMultiPay}
          style={{ backgroundColor: 'var(--ss-accent)' }}
          className="px-4 py-2 rounded-xl hover:brightness-110 disabled:opacity-50 text-white font-semibold shadow-xs transition-all ml-auto cursor-pointer"
        >
          <CreditCard className="w-3.5 h-3.5 inline mr-1.5" />
          Multi-Pay (F2)
        </button>
        <button
          type="button"
          disabled={saving || itemsCount === 0}
          onClick={onCashAndPrint}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold shadow-xs transition-colors cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5 inline mr-1.5" />
          Cash & Print
        </button>
      </div>
    </div>
  );
}
