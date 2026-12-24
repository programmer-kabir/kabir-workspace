import { formatBDT } from '../../../lib/formatters';
import { Modal } from '../../../components/ui/Modal';

interface PurchaseReturnsModalsProps {
  isBn: boolean;
  refundModal: { id: number; ref: string; due: number } | null;
  onCloseRefund: () => void;
  refundAmt: string;
  setRefundAmt: (v: string) => void;
  refundMethod: string;
  setRefundMethod: (v: string) => void;
  refundNote: string;
  setRefundNote: (v: string) => void;
  refundPending: boolean;
  onConfirmRefund: (body: { transaction_id: number; amount: number; method: string; note: string }) => void;
  deleteConfirm: { id: number; ref: string } | null;
  onCloseDelete: () => void;
  delPending: boolean;
  onConfirmDelete: (id: number) => void;
}

export function PurchaseReturnsModals({
  isBn,
  refundModal,
  onCloseRefund,
  refundAmt,
  setRefundAmt,
  refundMethod,
  setRefundMethod,
  refundNote,
  setRefundNote,
  refundPending,
  onConfirmRefund,
  deleteConfirm,
  onCloseDelete,
  delPending,
  onConfirmDelete,
}: PurchaseReturnsModalsProps) {
  return (
    <>
      <Modal
        open={refundModal !== null}
        onClose={onCloseRefund}
        title={refundModal ? `${isBn ? 'রিফান্ড রিসিভ' : 'Receive Refund'} — ${refundModal.ref}` : ''}
        maxWidth="max-w-md"
      >
        {refundModal && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-amber-800 font-bold">
              {isBn ? 'পাওনা টাকা:' : 'Pending Recovery:'} {formatBDT(refundModal.due)}
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ফেরত পাওয়ার পরিমাণ *' : 'Refund Amount *'}
              </label>
              <input
                type="number"
                step="any"
                min={0.01}
                max={refundModal.due}
                value={refundAmt}
                onChange={(e) => setRefundAmt(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl ss-num font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">{isBn ? 'মাধ্যম' : 'Method'}</label>
              <select
                value={refundMethod}
                onChange={(e) => setRefundMethod(e.target.value)}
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
                value={refundNote}
                onChange={(e) => setRefundNote(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onCloseRefund}
                className="rounded-xl border border-slate-300 px-4 py-2 font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={refundPending || !(Number(refundAmt) > 0)}
                onClick={() =>
                  onConfirmRefund({
                    transaction_id: refundModal.id,
                    amount: Number(refundAmt),
                    method: refundMethod,
                    note: refundNote,
                  })
                }
                className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {isBn ? 'সেভ করুন' : 'Save Refund'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={deleteConfirm !== null}
        onClose={onCloseDelete}
        title={isBn ? 'ক্রয় ফেরত ডিলিট নিশ্চিত করুন' : 'Confirm Delete Return'}
        maxWidth="max-w-md"
      >
        {deleteConfirm && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {isBn
                ? `আপনি কি ক্রয় ফেরত "${deleteConfirm.ref}" ডিলিট করতে চান?`
                : `Are you sure you want to delete purchase return "${deleteConfirm.ref}"?`}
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
    </>
  );
}
