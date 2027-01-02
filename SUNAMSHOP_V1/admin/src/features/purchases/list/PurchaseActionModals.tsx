import { formatBDT } from '../../../lib/formatters';
import { Modal } from '../../../components/ui/Modal';

interface PurchaseActionModalsProps {
  isBn: boolean;
  deleteConfirm: { id: number; ref: string } | null;
  onCloseDelete: () => void;
  delPending: boolean;
  onConfirmDelete: (id: number) => void;
  payModal: { id: number; ref: string; due: number } | null;
  onClosePay: () => void;
  payAmt: string;
  setPayAmt: (v: string) => void;
  payMethod: string;
  setPayMethod: (v: string) => void;
  payNote: string;
  setPayNote: (v: string) => void;
  payPending: boolean;
  onConfirmPay: (body: { transaction_id: number; amount: number; method: string; note: string }) => void;
}

export function PurchaseActionModals({
  isBn,
  deleteConfirm,
  onCloseDelete,
  delPending,
  onConfirmDelete,
  payModal,
  onClosePay,
  payAmt,
  setPayAmt,
  payMethod,
  setPayMethod,
  payNote,
  setPayNote,
  payPending,
  onConfirmPay,
}: PurchaseActionModalsProps) {
  return (
    <>
      <Modal
        open={deleteConfirm !== null}
        onClose={onCloseDelete}
        title={isBn ? 'ক্রয় অর্ডার ডিলিট নিশ্চিত করুন' : 'Confirm Delete Purchase'}
        maxWidth="max-w-md"
      >
        {deleteConfirm && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {isBn
                ? `আপনি কি ক্রয় অর্ডার "${deleteConfirm.ref}" ডিলিট করতে চান? ডিলিট করলে এর স্টক সমন্বয় হয়ে যাবে।`
                : `Are you sure you want to delete purchase "${deleteConfirm.ref}"?`}
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={onCloseDelete}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={delPending}
                onClick={() => {
                  onConfirmDelete(deleteConfirm.id);
                  onCloseDelete();
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                {isBn ? 'হ্যাঁ, ডিলিট করুন' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={payModal !== null}
        onClose={onClosePay}
        title={payModal ? `${isBn ? 'বাকি পরিশোধ' : 'Pay Due'} — ${payModal.ref}` : ''}
        maxWidth="max-w-md"
      >
        {payModal && (() => {
          const enteredAmt = Math.max(0, Number(payAmt || 0));
          const afterDue = Math.max(0, payModal.due - enteredAmt);
          return (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-rose-800 font-bold">
                <span>{isBn ? 'মোট বাকি:' : 'Remaining Due:'}</span>
                <span className="ss-num">{formatBDT(payModal.due)}</span>
              </div>
              {enteredAmt > 0 && (
                <>
                  <div className="flex items-center justify-between text-emerald-700 font-semibold">
                    <span>{isBn ? 'এখন পরিশোধ:' : 'Paying Now:'}</span>
                    <span className="ss-num">- {formatBDT(enteredAmt)}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-rose-200/80 font-extrabold text-slate-900">
                    <span>{isBn ? 'পরিশোধের পর বাকি:' : 'After Payment Due:'}</span>
                    <span className={`ss-num ${afterDue === 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {formatBDT(afterDue)}
                    </span>
                  </div>
                </>
              )}
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold opacity-75">
                  {isBn ? 'পরিশোধের পরিমাণ *' : 'Amount *'}
                </label>
                <button
                  type="button"
                  onClick={() => setPayAmt(String(payModal.due))}
                  className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                >
                  {isBn ? 'সম্পূর্ণ বাকি' : 'Full Due'}
                </button>
              </div>
              <input
                type="number"
                step="any"
                min={0.01}
                max={payModal.due}
                value={payAmt}
                onChange={(e) => setPayAmt(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl ss-num font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'পেমেন্ট মাধ্যম' : 'Method'}
              </label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold"
              >
                <option value="cash">Cash (নগদ)</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'নোট (ঐচ্ছিক)' : 'Note'}
              </label>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClosePay}
                className="rounded-xl border border-slate-300 px-4 py-2 font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={payPending || !(Number(payAmt) > 0)}
                onClick={() =>
                  onConfirmPay({
                    transaction_id: payModal.id,
                    amount: Number(payAmt),
                    method: payMethod,
                    note: payNote,
                  })
                }
                className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {isBn ? 'পেমেন্ট সেভ করুন' : 'Save Payment'}
              </button>
            </div>
          </div>
          );
        })()}
      </Modal>
    </>
  );
}
