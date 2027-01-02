import { CalendarClock, Loader2, Save } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { PAYMENT_METHODS, amountInWords } from '../../../lib/sales-constants';
import { SelectField } from '../../../components/ui/SelectField';
import { PaymentAccountSelect, usePaymentAccounts } from '../../accounts/usePaymentAccounts';

interface ExpenseRecurringNotesProps {
  isBn: boolean;
  isRecurring: boolean;
  setIsRecurring: (v: boolean) => void;
  recurInterval: string;
  setRecurInterval: (v: string) => void;
  recurType: string;
  setRecurType: (v: string) => void;
  recurRep: string;
  setRecurRep: (v: string) => void;
  notes: string;
  setNotes: (v: string) => void;
}

export function ExpenseRecurringNotes({
  isBn,
  isRecurring,
  setIsRecurring,
  recurInterval,
  setRecurInterval,
  recurType,
  setRecurType,
  recurRep,
  setRecurRep,
  notes,
  setNotes,
}: ExpenseRecurringNotesProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 p-4 sm:p-5 shadow-2xs grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
      <div className="space-y-3 rounded-xl border border-slate-500/15 bg-slate-500/4 p-3.5">
        <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
          <input
            type="checkbox"
            checked={isRecurring}
            onChange={(e) => setIsRecurring(e.target.checked)}
          />
          <CalendarClock className="w-4 h-4 text-indigo-600" />
          <span>{isBn ? 'এটি কি রিকারিং (পুনরাবৃত্তি) খরচ?' : 'Is Recurring Expense?'}</span>
        </label>

        {isRecurring ? (
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div>
              <span className="block text-[10px] opacity-60 mb-1">{isBn ? 'ব্যবধান' : 'Interval'}</span>
              <input
                type="number"
                min="1"
                value={recurInterval}
                onChange={(e) => setRecurInterval(e.target.value)}
                placeholder="1"
                className="w-full px-2.5 py-2 border border-slate-500/20 rounded-xl ss-num bg-white"
              />
            </div>
            <div>
              <span className="block text-[10px] opacity-60 mb-1">{isBn ? 'সময়কাল' : 'Period'}</span>
              <SelectField
                size="sm"
                value={recurType}
                onChange={setRecurType}
                searchable={false}
                options={[
                  { value: 'days', label: isBn ? 'দিন' : 'Days' },
                  { value: 'months', label: isBn ? 'মাস' : 'Months' },
                  { value: 'years', label: isBn ? 'বছর' : 'Years' },
                ]}
              />
            </div>
            <div>
              <span className="block text-[10px] opacity-60 mb-1">{isBn ? 'কতবার' : 'Repetitions'}</span>
              <input
                type="number"
                min="1"
                value={recurRep}
                onChange={(e) => setRecurRep(e.target.value)}
                placeholder="∞"
                className="w-full px-2.5 py-2 border border-slate-500/20 rounded-xl ss-num bg-white"
              />
            </div>
          </div>
        ) : (
          <p className="text-[11px] opacity-60">
            {isBn
              ? 'মাসিক ভাড়া বা বিল অটোমেটিক রিমাইন্ডারের জন্য চালু করুন।'
              : 'Enable for recurring rent, utility bills or subscriptions.'}
          </p>
        )}
      </div>

      <div>
        <label className="block font-semibold opacity-80 mb-1.5">
          {isBn ? 'অতিরিক্ত নোট (Additional Notes)' : 'Additional Notes'}
        </label>
        <textarea
          rows={3}
          placeholder={isBn ? 'খরচের বিস্তারিত নোট লিখুন...' : 'Write extra details about this expense...'}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl text-xs"
        />
      </div>
    </div>
  );
}

interface ExpenseSummaryPaymentProps {
  isBn: boolean;
  taxId: string;
  setTaxId: (v: string) => void;
  taxRates: { id: number; name: string; amount: string }[];
  subtotal: number;
  taxPct: number;
  taxAmount: number;
  totalExpense: number;
  dueAmount: number;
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
  saving: boolean;
}

export function ExpenseSummaryPayment({
  isBn,
  taxId,
  setTaxId,
  taxRates,
  subtotal,
  taxPct,
  taxAmount,
  totalExpense,
  dueAmount,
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
  saving,
}: ExpenseSummaryPaymentProps) {
  const { data: paymentAccounts = [] } = usePaymentAccounts();
  return (
    <div className="xl:col-span-4 space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 sm:p-5 shadow-2xs space-y-3 text-xs">
        <h2 className="text-sm font-bold">{isBn ? 'ট্যাক্স ও মোট হিসাব' : 'Tax & Summary'}</h2>

        <div>
          <label className="block font-semibold opacity-80 mb-1.5">
            {isBn ? 'প্রযোজ্য ট্যাক্স (Applicable Tax)' : 'Applicable Tax'}
          </label>
          <SelectField
            value={taxId}
            onChange={setTaxId}
            placeholder="None"
            searchable={false}
            options={[
              { value: '', label: isBn ? 'ট্যাক্স নেই (None)' : 'None' },
              ...taxRates.map((tr) => ({
                value: String(tr.id),
                label: `${tr.name} (${Number(tr.amount)}%)`,
              })),
            ]}
          />
        </div>

        <div className="rounded-xl bg-slate-500/6 border border-slate-500/12 p-3.5 space-y-2">
          <div className="flex justify-between opacity-75">
            <span>{isBn ? 'উপ-মোট (Subtotal)' : 'Subtotal'}</span>
            <span className="font-semibold ss-num">{formatBDT(subtotal)}</span>
          </div>
          <div className="flex justify-between opacity-75">
            <span>{isBn ? 'ট্যাক্স' : 'Tax'} ({taxPct}%)</span>
            <span className="font-semibold ss-num">{formatBDT(taxAmount)}</span>
          </div>
          <div className="pt-2 border-t border-slate-500/15 flex justify-between items-baseline">
            <span className="font-bold">{isBn ? 'সর্বমোট খরচ' : 'Total Expense'}</span>
            <span style={{ color: 'var(--ss-accent)' }} className="text-lg font-extrabold ss-num">
              {formatBDT(totalExpense)}
            </span>
          </div>
          <div className="pt-1 text-[11px] font-medium opacity-75">{amountInWords(totalExpense)}</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 sm:p-5 shadow-2xs space-y-3.5 text-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">{isBn ? 'পেমেন্ট তথ্য' : 'Payment Info'}</h2>
          {totalExpense > 0 && (
            <button
              type="button"
              onClick={() => setPaidAmount(totalExpense.toFixed(2))}
              className="text-[11px] font-semibold text-sky-600 hover:underline cursor-pointer"
            >
              {isBn ? 'সম্পূর্ণ পরিশোধ' : 'Pay Full'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3">
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              {isBn ? 'পরিশোধিত টাকা *' : 'Paid Amount *'}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl font-bold ss-num text-sm"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              {isBn ? 'পরিশোধের তারিখ ও সময় *' : 'Paid On *'}
            </label>
            <input
              type="datetime-local"
              value={paidOn}
              onChange={(e) => setPaidOn(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl text-xs"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              {isBn ? 'পেমেন্টের মাধ্যম *' : 'Payment Method *'}
            </label>
            <SelectField
              value={payMethod}
              onChange={setPayMethod}
              searchable={false}
              options={PAYMENT_METHODS.map(([k, l]) => ({ value: k, label: l }))}
            />
          </div>
          {payMethod !== 'advance' && (
            <PaymentAccountSelect
              isBn={isBn}
              value={accountId}
              onChange={setAccountId}
              accounts={paymentAccounts}
            />
          )}
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              {isBn ? 'পেমেন্ট নোট' : 'Payment Note'}
            </label>
            <input
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder={isBn ? 'ঐচ্ছিক নোট...' : 'Optional note...'}
              className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl text-xs"
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-rose-500/8 border border-rose-500/20 px-3.5 py-2.5">
          <span className="font-semibold opacity-80">{isBn ? 'বাকি পেমেন্ট:' : 'Payment Due:'}</span>
          <span className="font-extrabold text-sm text-rose-600 ss-num">{formatBDT(dueAmount)}</span>
        </div>

        <button
          type="submit"
          disabled={saving}
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs font-bold shadow-sm hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'খরচ সেভ করুন' : 'Save Expense'}</span>
        </button>
      </div>
    </div>
  );
}
