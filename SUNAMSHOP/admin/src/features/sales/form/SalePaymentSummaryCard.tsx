import { useEffect, useRef, type ReactNode } from 'react';
import { CreditCard, Printer, Save } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { PAYMENT_METHODS } from '../../../lib/sales-constants';
import { SelectField } from '../../../components/ui/SelectField';
import {
  matchPaymentAccountId,
  PaymentAccountSelect,
  usePaymentAccounts,
} from '../../accounts/usePaymentAccounts';

interface SalePaymentSummaryCardProps {
  offerSlot?: ReactNode;
  couponDiscAmt?: number;
  couponCode?: string | null;
  rcDiscAmt?: number;
  rcApplied?: number;
  isBn: boolean;
  isEdit: boolean;
  initialStatus?: string;
  status: string;
  saving: boolean;
  itemsGross: number;
  productDiscountTotal: number;
  discTotal: number;
  lineTaxTotal: number;
  orderTaxAmt: number;
  shippingCharges: string;
  investorDiscountAmt: number;
  advanceBalance?: number;
  grandTotal: number;
  paidAmount: string;
  setPaidAmount: (v: string) => void;
  paidOn: string;
  setPaidOn: (v: string) => void;
  payMethod: string;
  setPayMethod: (v: string) => void;
  accountId: string;
  setAccountId: (v: string) => void;
  payNote: string;
  setPayNote: (v: string) => void;
  onSave: (mode: 'paid' | 'due' | 'print' | 'default') => Promise<void>;
}

export function SalePaymentSummaryCard({
  offerSlot,
  couponDiscAmt = 0,
  couponCode = null,
  rcDiscAmt = 0,
  rcApplied = 0,
  isBn,
  isEdit,
  initialStatus = 'final',
  status,
  saving,
  itemsGross,
  productDiscountTotal,
  discTotal,
  lineTaxTotal,
  orderTaxAmt,
  shippingCharges,
  investorDiscountAmt,
  advanceBalance = 0,
  grandTotal,
  paidAmount,
  setPaidAmount,
  paidOn,
  setPaidOn,
  payMethod,
  setPayMethod,
  accountId,
  setAccountId,
  payNote,
  setPayNote,
  onSave,
}: SalePaymentSummaryCardProps) {
  const { data: paymentAccounts = [] } = usePaymentAccounts();
  const canPayInline = status === 'final' && (!isEdit || initialStatus !== 'final');
  const didAutoMatchRef = useRef(false);
  useEffect(() => {
    if (canPayInline && !didAutoMatchRef.current && paymentAccounts.length > 0 && !accountId) {
      didAutoMatchRef.current = true;
      const matched = matchPaymentAccountId(paymentAccounts, payMethod);
      if (matched) setAccountId(matched);
    }
  }, [canPayInline, paymentAccounts, payMethod, accountId, setAccountId]);
  return (
    <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <h2 className="text-sm font-bold flex items-center gap-2">
        <CreditCard className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
        <span>{isBn ? 'পেমেন্ট ও বিল সারসংক্ষেপ' : 'Payment & Bill Summary'}</span>
      </h2>

      {offerSlot}

      <div className="rounded-xl bg-slate-500/5 border border-slate-500/12 p-3.5 space-y-1.5 text-xs">
        <div className="flex justify-between">
          <span className="opacity-70">{isBn ? 'পণ্যের মোট দাম (Item Total)' : 'Item Total'}</span>
          <span className="font-semibold ss-num">{formatBDT(itemsGross)}</span>
        </div>
        <div className="flex justify-between">
          <span className="opacity-70">{isBn ? 'প্রোডাক্ট ডিসকাউন্ট (-)' : 'Product Discount (-)'}</span>
          <span className={`font-semibold ss-num ${productDiscountTotal > 0 ? 'text-rose-600' : 'opacity-60'}`}>
            -{formatBDT(productDiscountTotal)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="opacity-70">{isBn ? 'অর্ডার ডিসকাউন্ট (-)' : 'Order Discount (-)'}</span>
          <span className={`font-semibold ss-num ${discTotal > 0 ? 'text-rose-600' : 'opacity-60'}`}>
            -{formatBDT(discTotal)}
          </span>
        </div>
        {couponDiscAmt > 0 && (
          <div className="flex justify-between text-emerald-700 font-semibold">
            <span>{isBn ? `কুপন ছাড় (${couponCode ?? ''})` : `Coupon (${couponCode ?? ''})`}</span>
            <span className="ss-num">-{formatBDT(couponDiscAmt)}</span>
          </div>
        )}
        {rcDiscAmt > 0 && (
          <div className="flex justify-between text-amber-700 font-semibold">
            <span>{isBn ? `রিওয়ার্ড ক্রেডিট (${rcApplied} cr)` : `Reward Credit (${rcApplied} cr)`}</span>
            <span className="ss-num">-{formatBDT(rcDiscAmt)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="opacity-70">{isBn ? 'ট্যাক্স (+)' : 'Tax (+)'}</span>
          <span className="font-semibold ss-num">{formatBDT(lineTaxTotal + orderTaxAmt)}</span>
        </div>
        <div className="flex justify-between">
          <span className="opacity-70">{isBn ? 'ডেলিভারি চার্জ (+)' : 'Shipping (+)'}</span>
          <span className="font-semibold ss-num">{formatBDT(Number(shippingCharges || 0))}</span>
        </div>
        {investorDiscountAmt > 0 && (
          <div className="flex justify-between text-emerald-700 font-semibold">
            <span>{isBn ? 'ইনভেস্টর এক্সট্রা ডিসকাউন্ট' : 'Investor Extra Discount'}</span>
            <span className="ss-num">-{formatBDT(investorDiscountAmt)}</span>
          </div>
        )}
        <div className="flex justify-between items-center pt-2 border-t border-slate-500/15 text-sm">
          <span className="font-bold">{isBn ? 'সর্বমোট বিল' : 'Total Payable'}</span>
          <span className="text-lg font-bold ss-num" style={{ color: 'var(--ss-accent)' }}>
            {formatBDT(grandTotal)}
          </span>
        </div>
      </div>

      {canPayInline && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'পরিশোধিত টাকা *' : 'Paid Amount *'}
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl font-bold ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'পেমেন্টের তারিখ ও সময় *' : 'Paid On *'}
            </label>
            <input
              type="datetime-local"
              value={paidOn}
              onChange={(e) => setPaidOn(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'পেমেন্ট মাধ্যম *' : 'Payment Method *'}
            </label>
            <SelectField
              value={payMethod}
              onChange={(m) => {
                setPayMethod(m);
                setAccountId(matchPaymentAccountId(paymentAccounts, m));
              }}
              options={PAYMENT_METHODS.map(([k, label]) => ({ value: k, label }))}
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'পেমেন্ট নোট' : 'Payment Note'}
            </label>
            <input
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder={isBn ? 'ঐচ্ছিক নোট...' : 'Optional note...'}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          {payMethod !== 'advance' && paymentAccounts.length > 0 && (
            <div className="sm:col-span-2">
              <PaymentAccountSelect
                isBn={isBn}
                value={accountId}
                onChange={setAccountId}
                accounts={paymentAccounts}
              />
            </div>
          )}
          {advanceBalance > 0 && (
            <div className="sm:col-span-2 flex items-center justify-between px-3 py-1.5 rounded-xl bg-emerald-500/8 border border-emerald-500/20 text-emerald-700">
              <span className="font-semibold">{isBn ? 'কাস্টমার অ্যাডভান্স ব্যালেন্স:' : 'Customer Advance Balance:'}</span>
              <strong className="ss-num">{formatBDT(advanceBalance)}</strong>
            </div>
          )}
          {Number(paidAmount || 0) > grandTotal + 0.009 ? (
            <div className="sm:col-span-2 flex items-center justify-between px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-500/25">
              <span className="font-semibold text-sky-700">{isBn ? 'ফেরত টাকা (Change Return):' : 'Change Return:'}</span>
              <strong className="text-sky-700 ss-num">
                {formatBDT(Number(paidAmount || 0) - grandTotal)}
              </strong>
            </div>
          ) : (
            <div className="sm:col-span-2 flex items-center justify-between px-3 py-2 rounded-xl bg-rose-500/8 border border-rose-500/15">
              <span className="font-medium text-rose-600">{isBn ? 'বকেয়া (Due):' : 'Balance Due:'}</span>
              <strong className="text-rose-600 ss-num">
                {formatBDT(Math.max(0, grandTotal - Number(paidAmount || 0)))}
              </strong>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-500/12">
        {canPayInline && (
          <>
            <button
              type="button"
              disabled={saving}
              onClick={() => void onSave('due')}
              className="px-3.5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold disabled:opacity-60 transition-colors cursor-pointer"
            >
              DUE Sell
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void onSave('print')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isBn ? 'সেভ ও প্রিন্ট' : 'Save & Print'}</span>
            </button>
          </>
        )}
        <button
          type="button"
          disabled={saving}
          onClick={() => void onSave('default')}
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl hover:brightness-110 font-semibold disabled:opacity-60 shadow-xs transition-all cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>
            {saving
              ? isBn ? 'সেভ হচ্ছে...' : 'Saving...'
              : isEdit
                ? isBn ? 'আপডেট করুন' : 'Update'
                : isBn ? 'সেভ করুন' : 'Save'}
          </span>
        </button>
      </div>
    </div>
  );
}
