import { useState, type FormEvent } from 'react';
import { Banknote, Loader2 } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { formatBDT } from '../../../lib/formatters';
import { PAYMENT_METHODS } from '../../../lib/sales-constants';
import { Modal } from '../../../components/ui/Modal';
import { PaymentAccountSelect, usePaymentAccounts } from '../../accounts/usePaymentAccounts';
import type { ContactRow } from './contactsListTypes';

interface ContactPayModalProps {
  isBn: boolean;
  isSupplier: boolean;
  contact: ContactRow | null;
  onClose: () => void;
  onPaid: (msg: string) => void;
}

export function ContactPayModal({
  isBn,
  isSupplier,
  contact,
  onClose,
  onPaid,
}: ContactPayModalProps) {
  const openDue = contact
    ? Number((isSupplier ? contact.purchase_due : contact.sell_due) || 0)
    : 0;
  const openingBal = contact ? Math.max(0, Number(contact.opening_balance || 0)) : 0;
  const advanceBal = contact ? Math.max(0, Number(contact.advance_balance || 0)) : 0;

  const [amount, setAmount] = useState(openDue > 0 ? openDue.toFixed(2) : '');
  const [method, setMethod] = useState('cash');
  const [accountId, setAccountId] = useState('');
  const { data: paymentAccounts = [] } = usePaymentAccounts();
  const [paidOn, setPaidOn] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!contact) return null;

  const numAmt = Math.max(0, Number(amount || 0));
  const excess = Math.max(0, Math.round((numAmt - openDue) * 100) / 100);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (numAmt <= 0) {
      setErr(isBn ? 'সঠিক টাকার পরিমাণ লিখুন।' : 'Enter a valid positive amount.');
      return;
    }
    if (method === 'advance' && numAmt > advanceBal + 0.009) {
      setErr(
        isBn
          ? `অ্যাডভান্স ব্যালেন্স অপর্যাপ্ত (মোট আছে: ${formatBDT(advanceBal)})।`
          : `Insufficient advance balance (available: ${formatBDT(advanceBal)}).`
      );
      return;
    }
    setSaving(true);
    setErr(null);
    try {
      const res = await apiRequest<{
        message: string;
        allocated_amount: number;
        opening_balance_paid?: number;
        added_to_advance: number;
        invoices_updated: number;
      }>('/contacts/pay', {
        method: 'POST',
        body: JSON.stringify({
          contact_id: contact.id,
          side: isSupplier ? 'supplier' : 'customer',
          amount: numAmt,
          method,
          account_id: method !== 'advance' && accountId ? Number(accountId) : null,
          paid_on: paidOn,
          note: note.trim(),
        }),
      });
      onPaid(
        isBn
          ? `পেমেন্ট সম্পন্ন: ${formatBDT(res.allocated_amount)} (${res.invoices_updated}টি বিল সমন্বয়${(res.opening_balance_paid ?? 0) > 0 ? `, ওপেনিং ${formatBDT(res.opening_balance_paid ?? 0)}` : ''}${res.added_to_advance > 0 ? `, অগ্রিম ${formatBDT(res.added_to_advance)}` : ''})`
          : res.message
      );
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Payment failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(contact)}
      onClose={() => !saving && onClose()}
      title={`${isBn ? 'দ্রুত পেমেন্ট' : 'Quick Payment'} — ${contact.name} (${contact.contact_id})`}
      maxWidth="max-w-md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5 text-xs">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-500">
              {isSupplier
                ? isBn
                  ? 'মোট ক্রয় বকেয়া'
                  : 'Open Purchase Due'
                : isBn
                  ? 'মোট বিক্রয় বকেয়া'
                  : 'Open Sales Due'}
            </div>
            <div className="text-lg font-extrabold text-rose-600 ss-num">{formatBDT(openDue)}</div>
            <div className="mt-1 flex flex-wrap gap-2 text-[10px] text-slate-600 ss-num">
              {openingBal > 0 && <span>{isBn ? 'ওপেনিং:' : 'Opening:'} {formatBDT(openingBal)}</span>}
              {advanceBal > 0 && <span className="text-emerald-700 font-semibold">{isBn ? 'অ্যাডভান্স:' : 'Advance:'} {formatBDT(advanceBal)}</span>}
            </div>
          </div>
          {openDue > 0 && (
            <button
              type="button"
              onClick={() => setAmount(openDue.toFixed(2))}
              className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
            >
              {isBn ? 'পূর্ণ বাকি' : 'Full Due'}
            </button>
          )}
        </div>

        {err && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-medium">
            {err}
          </div>
        )}

        <div>
          <label className="block font-semibold opacity-75 mb-1">
            {isBn ? 'টাকার পরিমাণ *' : 'Amount *'}
          </label>
          <input
            type="number"
            min="0.01"
            step="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold ss-num"
          />
          {excess > 0 && method !== 'advance' && (
            <p className="mt-1 text-[11px] text-emerald-700 font-medium ss-num">
              {isBn
                ? openingBal > 0
                  ? `অতিরিক্ত ${formatBDT(excess)} প্রথমে ওপেনিং ব্যালেন্সে সমন্বয় হবে, বাকিটা অ্যাডভান্স ব্যালেন্সে যোগ হবে।`
                  : `অতিরিক্ত ${formatBDT(excess)} কন্টাক্টের অ্যাডভান্স ব্যালেন্সে যোগ হবে।`
                : openingBal > 0
                  ? `Excess ${formatBDT(excess)} settles Opening Balance first, then adds to Advance Balance.`
                  : `Excess ${formatBDT(excess)} will be added to Advance Balance.`}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'পেমেন্ট তারিখ *' : 'Paid On *'}
            </label>
            <input
              type="date"
              required
              value={paidOn}
              onChange={(e) => setPaidOn(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'পেমেন্ট মাধ্যম *' : 'Payment Method *'}
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
            >
              {PAYMENT_METHODS.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {method !== 'advance' && (
          <PaymentAccountSelect
            isBn={isBn}
            value={accountId}
            onChange={setAccountId}
            accounts={paymentAccounts}
            allowEmptyLabel={isBn ? '— অ্যাকাউন্ট নির্বাচন করুন (ঐচ্ছিক) —' : '— Select Account (Optional) —'}
          />
        )}

        <div>
          <label className="block font-semibold opacity-75 mb-1">
            {isBn ? 'পেমেন্ট নোট' : 'Payment Note'}
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={isBn ? 'ঐচ্ছিক নোট বা ট্রানজেকশন রেফারেন্স...' : 'Optional note or reference...'}
            className="w-full px-3 py-2 border border-slate-300 rounded-xl"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving || numAmt <= 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Banknote className="w-3.5 h-3.5" />}
            {isBn ? 'পেমেন্ট সেভ করুন' : 'Save Payment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
