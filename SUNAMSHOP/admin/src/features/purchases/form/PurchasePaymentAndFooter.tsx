import { useEffect, useRef } from 'react';
import { CheckCircle2, Clock, CreditCard, Loader2 } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { SelectField } from '../../../components/ui/SelectField';
import {
  matchPaymentAccountId,
  PaymentAccountSelect,
  usePaymentAccounts,
} from '../../accounts/usePaymentAccounts';
import { PAYMENT_METHODS } from './purchaseFormTypes';

interface PurchasePaymentAndFooterProps {
  isBn: boolean;
  isEdit: boolean;
  saving: boolean;
  linesCount: number;
  activeReturnCredit: number;
  useReturnCredit: boolean;
  setUseReturnCredit: (v: boolean) => void;
  advanceBalance: number;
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
  dueAmount: number;
  totalBill: number;
  onSubmit: (mode: 'paid' | 'due') => Promise<void>;
}

export function PurchasePaymentAndFooter({
  isBn,
  isEdit,
  saving,
  linesCount,
  activeReturnCredit,
  useReturnCredit,
  setUseReturnCredit,
  advanceBalance,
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
  dueAmount,
  totalBill,
  onSubmit,
}: PurchasePaymentAndFooterProps) {
  const { data: paymentAccounts = [] } = usePaymentAccounts();
  const didAutoMatchRef = useRef(false);
  useEffect(() => {
    if (!isEdit && !didAutoMatchRef.current && paymentAccounts.length > 0 && !accountId) {
      didAutoMatchRef.current = true;
      const matched = matchPaymentAccountId(paymentAccounts, payMethod);
      if (matched) setAccountId(matched);
    }
  }, [isEdit, paymentAccounts, payMethod, accountId, setAccountId]);
  return (
    <>
      {!isEdit && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-500/12">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/12 text-emerald-600 flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold">
                  {isBn ? 'পেমেন্ট যোগ করুন (Add Payment)' : 'Add Payment'}
                </h2>
                <p className="text-[11px] opacity-55">
                  {isBn
                    ? 'নগদ বা বাকি পেমেন্ট তথ্য সেট করুন'
                    : 'Enter initial supplier payment or leave 0 for Due'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeReturnCredit > 0 && (
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 font-bold text-indigo-800 cursor-pointer ss-num">
                  <input
                    type="checkbox"
                    checked={useReturnCredit}
                    onChange={(e) => setUseReturnCredit(e.target.checked)}
                    className="rounded"
                  />
                  <span>
                    {isBn ? 'রিটার্ন ক্রেডিট ব্যবহার:' : 'Use Return Credit:'}{' '}
                    {formatBDT(activeReturnCredit)}
                  </span>
                </label>
              )}
              <div className="px-3 py-1.5 rounded-xl bg-slate-500/8 border border-slate-500/15 font-semibold ss-num">
                {isBn ? 'অ্যাডভান্স ব্যালেন্স:' : 'Advance Balance:'}{' '}
                <span className="text-emerald-600">{formatBDT(advanceBalance)}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'টাকার পরিমাণ *' : 'Paid Amount *'}
              </label>
              <input
                type="number"
                step="any"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
            </div>

            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'পরিশোধের তারিখ ও সময় *' : 'Paid On *'}
              </label>
              <input
                type="datetime-local"
                value={paidOn}
                onChange={(e) => setPaidOn(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
            </div>

            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'পেমেন্টের মাধ্যম *' : 'Payment Method *'}
              </label>
              <SelectField
                value={payMethod}
                onChange={(m) => {
                  setPayMethod(m);
                  setAccountId(matchPaymentAccountId(paymentAccounts, m));
                }}
                searchable={false}
                options={PAYMENT_METHODS.map(([k, lbl]) => ({ value: k, label: lbl }))}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'বকেয়া (Due)' : 'Balance Due'}
              </label>
              <div className="px-3 py-2 text-xs font-bold text-rose-600 bg-rose-500/10 rounded-xl border border-rose-500/20 ss-num">
                {formatBDT(dueAmount)}
              </div>
            </div>
          </div>

          {payMethod !== 'advance' && (
            <PaymentAccountSelect
              isBn={isBn}
              value={accountId}
              onChange={setAccountId}
              accounts={paymentAccounts}
            />
          )}

          <input
            type="text"
            value={payNote}
            onChange={(e) => setPayNote(e.target.value)}
            placeholder={isBn ? 'পেমেন্ট নোট (ঐচ্ছিক)...' : 'Payment note (optional)...'}
            className="w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl"
          />
        </div>
      )}

      {/* Action Footer */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs ss-num">
          <span className="opacity-65">{isBn ? 'মোট প্রদেয় বিল:' : 'Payable Total:'}</span>{' '}
          <strong className="text-base">{formatBDT(totalBill)}</strong>
          {!isEdit && dueAmount > 0 && (
            <span className="ml-3 text-rose-600 font-semibold">
              ({isBn ? 'বকেয়া:' : 'Due:'} {formatBDT(dueAmount)})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isEdit ? (
            <button
              type="button"
              disabled={saving || linesCount === 0}
              onClick={() => void onSubmit('due')}
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-45 text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>{isBn ? 'ক্রয় আপডেট করুন' : 'Update Purchase'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={saving || linesCount === 0}
                onClick={() => void onSubmit('due')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500/15 text-amber-700 border border-amber-500/25 hover:bg-amber-500/25 disabled:opacity-45 text-xs font-bold transition-colors cursor-pointer"
              >
                <Clock className="w-4 h-4" />
                <span>{isBn ? 'পুরো বাকি (৳ 0 Paid)' : 'Save Full Due (৳ 0 Paid)'}</span>
              </button>
              <button
                type="button"
                disabled={saving || linesCount === 0}
                onClick={() => void onSubmit('paid')}
                style={{
                  backgroundColor: 'var(--ss-accent)',
                  color: 'var(--ss-sidebar-active-text)',
                }}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-45 text-xs font-bold shadow-xs transition-all cursor-pointer"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>
                  {Number(paidAmount || 0) <= 0
                    ? isBn
                      ? 'ক্রয় সেভ করুন (Save)'
                      : 'Save Purchase'
                    : dueAmount > 0.009
                      ? isBn
                        ? `আংশিক পরিশোধসহ সেভ (${formatBDT(Number(paidAmount || 0))})`
                        : `Save Partial Paid (${formatBDT(Number(paidAmount || 0))})`
                      : isBn
                        ? 'পরিশোধসহ সেভ করুন (Paid)'
                        : 'Save Purchase (Paid)'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
