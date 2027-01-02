import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { formatBDT } from '../../../lib/formatters';
import { PAYMENT_METHODS } from '../../../lib/sales-constants';
import { Modal } from '../../../components/ui/Modal';
import { SelectField } from '../../../components/ui/SelectField';
import type { ExpenseRow } from '../types';

interface ExpenseListModalsProps {
  isBn: boolean;
  payTarget: ExpenseRow | null;
  deleteTarget: ExpenseRow | null;
  onClosePay: () => void;
  onCloseDelete: () => void;
  onRefresh: () => Promise<void>;
}

export function ExpenseListModals({
  isBn,
  payTarget,
  deleteTarget,
  onClosePay,
  onCloseDelete,
  onRefresh,
}: ExpenseListModalsProps) {
  const [payAmt, setPayAmt] = useState('0');
  const [payMethod, setPayMethod] = useState('cash');
  const [payNote, setPayNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!payTarget) return;
    setPayAmt(payTarget.payment_due.toFixed(2));
    setPayMethod('cash');
    setPayNote('');
    setPayError(null);
  }, [payTarget]);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSaving(true);
    setPayError(null);
    try {
      await apiRequest(`/expenses/update?id=${payTarget.id}`, {
        method: 'POST',
        body: JSON.stringify({
          add_payment: true,
          amount: Number(payAmt || 0),
          method: payMethod,
          note: payNote,
        }),
      });
      onClosePay();
      await onRefresh();
    } catch (err) {
      setPayError(
        err instanceof Error ? err.message : isBn ? 'পেমেন্ট সেভ করতে সমস্যা হয়েছে।' : 'Failed to record payment.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/expenses/delete?id=${deleteTarget.id}`, { method: 'DELETE' });
      onCloseDelete();
      await onRefresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      {payTarget && (
        <Modal
          open={true}
          onClose={onClosePay}
          title={isBn ? `পেমেন্ট যোগ করুন (${payTarget.ref_no})` : `Add Payment (${payTarget.ref_no})`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handlePay} className="space-y-4 text-xs">
            {payError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{payError}</span>
              </div>
            )}

            <div className="rounded-xl bg-rose-500/8 border border-rose-500/20 px-3.5 py-2.5 flex items-center justify-between">
              <span className="font-medium opacity-80">{isBn ? 'বাকি পেমেন্ট:' : 'Remaining Due:'}</span>
              <strong className="text-sm text-rose-600 ss-num">{formatBDT(payTarget.payment_due)}</strong>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-semibold opacity-80">{isBn ? 'টাকার পরিমাণ *' : 'Payment Amount *'}</label>
                <button
                  type="button"
                  onClick={() => setPayAmt(payTarget.payment_due.toFixed(2))}
                  className="text-[11px] font-semibold text-sky-600 hover:underline cursor-pointer"
                >
                  {isBn ? 'পুরো বাকি বসান' : 'Fill Full Due'}
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={payAmt}
                onChange={(e) => setPayAmt(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-500/25 rounded-xl font-semibold ss-num"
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

            <div>
              <label className="block font-semibold opacity-80 mb-1.5">{isBn ? 'নোট' : 'Payment Note'}</label>
              <input
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder={isBn ? 'ঐচ্ছিক নোট লিখুন...' : 'Optional payment note...'}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-500/25 rounded-xl"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/12">
              <button
                type="button"
                onClick={onClosePay}
                className="px-4 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 font-semibold cursor-pointer"
              >
                {isBn ? 'বন্ধ করুন' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                style={{
                  backgroundColor: 'var(--ss-accent)',
                  color: 'var(--ss-sidebar-active-text)',
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold disabled:opacity-60 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'পেমেন্ট সেভ করুন' : 'Save Payment'}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        title={isBn ? 'খরচ ডিলিট নিশ্চিত করুন' : 'Confirm Delete Expense'}
        onClose={onCloseDelete}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs">
          <p className="leading-relaxed opacity-80">
            {isBn ? (
              <>
                আপনি কি নিশ্চিতভাবে <strong className="font-bold">{deleteTarget?.ref_no}</strong> খরচটি মুছে ফেলতে চান?
              </>
            ) : (
              <>
                Are you sure you want to delete expense <strong className="font-bold">{deleteTarget?.ref_no}</strong>?
              </>
            )}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onCloseDelete}
              className="px-4 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 font-semibold cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-60 cursor-pointer"
            >
              {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isBn ? 'ডিলিট করুন' : 'Delete'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
