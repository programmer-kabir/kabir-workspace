import type { FormEvent } from 'react';
import { formatBDT } from '../../../lib/formatters';
import { PAYMENT_METHODS } from '../../../lib/sales-constants';
import { Modal } from '../../../components/ui/Modal';
import { SelectField } from '../../../components/ui/SelectField';
import { PaymentAccountSelect, type ActivePaymentAccount } from '../../accounts/usePaymentAccounts';
import type { SaleRow } from './salesListTypes';

interface SaleAddPaymentModalProps {
  isBn: boolean;
  payTarget: SaleRow;
  payAmount: string;
  setPayAmount: (val: string) => void;
  payMethod: string;
  setPayMethod: (val: string) => void;
  payAccountId: string;
  setPayAccountId: (val: string) => void;
  paymentAccounts: ActivePaymentAccount[];
  payNote: string;
  setPayNote: (val: string) => void;
  saving: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function SaleAddPaymentModal({
  isBn,
  payTarget,
  payAmount,
  setPayAmount,
  payMethod,
  setPayMethod,
  payAccountId,
  setPayAccountId,
  paymentAccounts,
  payNote,
  setPayNote,
  saving,
  onClose,
  onSubmit,
}: SaleAddPaymentModalProps) {
  return (
    <Modal
      open={true}
      onClose={onClose}
      title={isBn ? `পেমেন্ট Add (${payTarget.invoice_no})` : `Add Payment (${payTarget.invoice_no})`}
      maxWidth="max-w-md"
    >
      <form onSubmit={onSubmit} className="space-y-3 text-xs">
        <div className="bg-slate-500/8 p-3 rounded-xl border border-slate-500/15 flex justify-between items-center">
          <span>Sell Due:</span>
          <strong className="text-rose-600 ss-num">{formatBDT(payTarget.sell_due)}</strong>
        </div>
        <div>
          <label className="block font-semibold opacity-75 mb-1">
            {isBn ? 'টাকার পরিমাণ *' : 'Amount *'}
          </label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>
        <div>
          <label className="block font-semibold opacity-75 mb-1">
            {isBn ? 'পেমেন্টের মাধ্যম *' : 'Payment Method *'}
          </label>
          <SelectField
            value={payMethod}
            onChange={setPayMethod}
            options={PAYMENT_METHODS.map(([k, label]) => ({ value: k, label }))}
          />
        </div>
        {payMethod !== 'advance' && (
          <PaymentAccountSelect
            isBn={isBn}
            value={payAccountId}
            onChange={setPayAccountId}
            accounts={paymentAccounts}
          />
        )}
        <div>
          <label className="block font-semibold opacity-75 mb-1">{isBn ? 'নোট' : 'Note'}</label>
          <input
            value={payNote}
            onChange={(e) => setPayNote(e.target.value)}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
          />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 font-medium cursor-pointer"
          >
            {isBn ? 'বন্ধ করুন' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving}
            style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
            className="px-4 py-2 rounded-xl font-semibold hover:brightness-110 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : isBn ? 'সেভ' : 'Save Payment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
