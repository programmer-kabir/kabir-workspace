import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, CreditCard, FileText, Printer, Smartphone } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { DELIVERY_STATUSES } from '../../../lib/sales-constants';

interface PosTotalsBarProps {
  offerSlot?: ReactNode;
  discType: 'fixed' | 'percentage';
  setDiscType: (t: 'fixed' | 'percentage') => void;
  discValue: string;
  setDiscValue: (v: string) => void;
  taxId: string;
  setTaxId: (v: string) => void;
  taxRates: { id: number; name: string; amount: string }[];
  shippingCharges: string;
  setShippingCharges: (v: string) => void;
  shippingStatus: string;
  setShippingStatus: (v: string) => void;
  saleNote: string;
  setSaleNote: (v: string) => void;
  advanceBalance: number;
  changeReturn: number;
  itemsCount: number;
  totalQty: number;
  investorDiscountAmt: number;
  grandTotal: number;
  saving: boolean;
  onSubmitDraft: () => void;
  onSubmitQuotation: () => void;
  onSubmitSuspend: () => void;
  onSubmitDue: () => void;
  onQuickPay: (method: 'cash' | 'card' | 'bkash' | 'nagad') => void;
  onOpenMultiPay: () => void;
}

export function PosTotalsBar({
  offerSlot,
  discType,
  setDiscType,
  discValue,
  setDiscValue,
  taxId,
  setTaxId,
  taxRates,
  shippingCharges,
  setShippingCharges,
  shippingStatus,
  setShippingStatus,
  saleNote,
  setSaleNote,
  advanceBalance,
  changeReturn,
  itemsCount,
  totalQty,
  investorDiscountAmt,
  grandTotal,
  saving,
  onSubmitDraft,
  onSubmitQuotation,
  onSubmitSuspend,
  onSubmitDue,
  onQuickPay,
  onOpenMultiPay,
}: PosTotalsBarProps) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  return (
    <div className="border-t border-slate-500/15 pt-3.5 space-y-3 text-xs">
      {offerSlot}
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
          <div className="flex items-center justify-between gap-2 text-[10px] opacity-80 whitespace-nowrap">
            <span>{itemsCount} items ({totalQty})</span>
            <span>Payable</span>
          </div>
          {investorDiscountAmt > 0 && (
            <div className="text-[10px] font-semibold text-emerald-300 ss-num">
              Investor Discount: -{formatBDT(investorDiscountAmt)}
            </div>
          )}
          <span className="text-lg font-bold tracking-tight ss-num">
            {formatBDT(grandTotal)}
          </span>
        </div>
      </div>

      {(advanceBalance > 0 || changeReturn > 0) && (
        <div className="flex flex-wrap gap-2 text-[11px] font-bold ss-num">
          {advanceBalance > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 border border-emerald-500/20">
              Advance Balance: {formatBDT(advanceBalance)}
            </span>
          )}
          {changeReturn > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-sky-500/12 text-sky-700 border border-sky-500/20">
              Cash Back (-): {formatBDT(changeReturn)}
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold opacity-65 mb-1">
            {isBn ? 'বিক্রয় নোট' : 'Sale Note'}
          </label>
          <input
            type="text"
            value={saleNote}
            onChange={(e) => setSaleNote(e.target.value)}
            placeholder={isBn ? 'এই বিলের জন্য ঐচ্ছিক নোট...' : 'Optional note for this invoice...'}
            className="w-full px-3 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold opacity-65 mb-1">
            {isBn ? 'ডেলিভারি অবস্থা' : 'Shipping Status'}
          </label>
          <select
            value={shippingStatus}
            onChange={(e) => setShippingStatus(e.target.value)}
            className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl text-xs"
          >
            <option value="">{isBn ? 'কিছু না' : 'None'}</option>
            {DELIVERY_STATUSES.map(([val, lbl]) => (
              <option key={val} value={val} className="text-slate-800">
                {isBn ? lbl : val.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Row 1: Secondary Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={onSubmitDraft}
          className="px-3 py-1.5 rounded-xl border border-slate-500/20 bg-slate-500/8 hover:bg-slate-500/15 font-semibold transition-colors cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5 inline mr-1 opacity-75" />
          Draft
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={onSubmitQuotation}
          className="px-3 py-1.5 rounded-xl border border-indigo-500/20 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 font-semibold transition-colors cursor-pointer"
        >
          Quotation
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={onSubmitSuspend}
          className="px-3 py-1.5 rounded-xl border border-amber-500/25 bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 font-semibold transition-colors cursor-pointer"
        >
          <Clock className="w-3.5 h-3.5 inline mr-1" />
          Suspend
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={onSubmitDue}
          className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold shadow-2xs transition-colors cursor-pointer ml-auto"
        >
          DUE Sell
        </button>
      </div>

      {/* Row 2: 1-Click Quick Pay & Multi-Pay (clean balanced grid — no orphan button wrap) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
        <button
          type="button"
          disabled={saving || itemsCount === 0}
          onClick={() => onQuickPay('cash')}
          className="px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold shadow-xs transition-colors whitespace-nowrap cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5 inline mr-1" />
          {isBn ? 'ক্যাশ' : 'Cash'}
        </button>
        <button
          type="button"
          disabled={saving || itemsCount === 0}
          onClick={() => onQuickPay('card')}
          className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white font-semibold shadow-xs transition-colors whitespace-nowrap cursor-pointer"
        >
          <CreditCard className="w-3.5 h-3.5 inline mr-1" />
          {isBn ? 'কার্ড' : 'Card'}
        </button>
        <button
          type="button"
          disabled={saving || itemsCount === 0}
          onClick={() => onQuickPay('bkash')}
          className="px-2.5 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-semibold shadow-xs transition-colors whitespace-nowrap cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 inline mr-1" />
          {isBn ? 'বিকাশ' : 'bKash'}
        </button>
        <button
          type="button"
          disabled={saving || itemsCount === 0}
          onClick={() => onQuickPay('nagad')}
          className="px-2.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-semibold shadow-xs transition-colors whitespace-nowrap cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 inline mr-1" />
          {isBn ? 'নগদ' : 'Nagad'}
        </button>
        <button
          type="button"
          disabled={saving || itemsCount === 0}
          onClick={onOpenMultiPay}
          style={{ backgroundColor: 'var(--ss-accent)' }}
          className="col-span-2 sm:col-span-1 px-2.5 py-2 rounded-xl hover:brightness-110 disabled:opacity-50 text-white font-semibold shadow-xs transition-all whitespace-nowrap cursor-pointer"
        >
          <CreditCard className="w-3.5 h-3.5 inline mr-1" />
          {isBn ? 'মাল্টি-পে' : 'Multi-Pay'}
        </button>
      </div>
    </div>
  );
}
