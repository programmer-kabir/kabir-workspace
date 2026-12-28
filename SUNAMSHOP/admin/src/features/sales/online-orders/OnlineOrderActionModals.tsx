import { Modal } from '../../../components/ui/Modal';
import { PaymentAccountSelect, type ActivePaymentAccount } from '../../accounts/usePaymentAccounts';
import { CHECKOUT_METHODS, fmtBDT2, type OnlineOrderRow } from './onlineOrdersTypes';

interface OnlineOrderActionModalsProps {
  modalError: string | null;
  pending: boolean;
  collectOrder: OnlineOrderRow | null;
  onCloseCollect: () => void;
  collectMethod: string;
  setCollectMethod: (v: string) => void;
  collectAccountId: string;
  setCollectAccountId: (v: string) => void;
  paymentAccounts: ActivePaymentAccount[];
  collectAmount: string;
  setCollectAmount: (v: string) => void;
  collectRef: string;
  setCollectRef: (v: string) => void;
  collectNote: string;
  setCollectNote: (v: string) => void;
  onConfirmCollect: (payload: Record<string, unknown>) => void;
  rejectTarget: OnlineOrderRow | null;
  onCloseReject: () => void;
  onConfirmReject: (id: number) => void;
}

export function OnlineOrderActionModals({
  modalError,
  pending,
  collectOrder,
  onCloseCollect,
  collectMethod,
  setCollectMethod,
  collectAccountId,
  setCollectAccountId,
  paymentAccounts,
  collectAmount,
  setCollectAmount,
  collectRef,
  setCollectRef,
  collectNote,
  setCollectNote,
  onConfirmCollect,
  rejectTarget,
  onCloseReject,
  onConfirmReject,
}: OnlineOrderActionModalsProps) {
  return (
    <>
      <Modal
        open={Boolean(collectOrder)}
        onClose={onCloseCollect}
        title={collectOrder ? `Collect Payment — #${collectOrder.invoice_no}` : 'Collect Payment'}
        maxWidth="max-w-md"
      >
        {collectOrder && (
          <div className="space-y-3 text-xs">
            {modalError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {modalError}
              </div>
            )}
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex justify-between font-semibold text-amber-900">
              <span>Current Due</span>
              <span>{fmtBDT2(collectOrder.due_amount)}</span>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Payment Method</label>
              <select
                value={collectMethod}
                onChange={(e) => setCollectMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                {CHECKOUT_METHODS.map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            {collectMethod !== 'advance' && (
              <PaymentAccountSelect
                isBn={false}
                value={collectAccountId}
                onChange={setCollectAccountId}
                accounts={paymentAccounts}
              />
            )}
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Amount (৳)</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={collectAmount}
                onChange={(e) => setCollectAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">TxID / Ref (Optional)</label>
              <input
                type="text"
                value={collectRef}
                onChange={(e) => setCollectRef(e.target.value)}
                placeholder="bKash / Bank ref..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Note (Optional)</label>
              <input
                type="text"
                value={collectNote}
                onChange={(e) => setCollectNote(e.target.value)}
                placeholder="Payment note..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onCloseCollect}
                className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  onConfirmCollect({
                    id: collectOrder.id,
                    action: 'collect_payment',
                    paid_amount: Number(collectAmount || 0),
                    payment_method: collectMethod,
                    ...(collectMethod !== 'advance' && collectAccountId ? { account_id: Number(collectAccountId) } : {}),
                    payment_ref_no: collectRef,
                    payment_note: collectNote,
                  })
                }
                className="rounded-xl bg-amber-500 px-4 py-2 font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
              >
                {pending ? 'Saving...' : 'Save Payment'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={rejectTarget !== null}
        onClose={onCloseReject}
        title="Confirm Reject Order"
        maxWidth="max-w-md"
      >
        {rejectTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Are you sure you want to reject order #{rejectTarget.invoice_no}?
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={onCloseReject}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => onConfirmReject(rejectTarget.id)}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                Yes, Reject
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
