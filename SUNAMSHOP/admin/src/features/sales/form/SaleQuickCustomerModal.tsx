import type { FormEvent } from 'react';
import { Modal } from '../../../components/ui/Modal';

interface SaleQuickCustomerModalProps {
  isBn: boolean;
  open: boolean;
  onClose: () => void;
  newCustName: string;
  setNewCustName: (v: string) => void;
  newCustMobile: string;
  setNewCustMobile: (v: string) => void;
  newCustEmail: string;
  setNewCustEmail: (v: string) => void;
  onSubmit: (e: FormEvent) => Promise<void>;
}

export function SaleQuickCustomerModal({
  isBn,
  open,
  onClose,
  newCustName,
  setNewCustName,
  newCustMobile,
  setNewCustMobile,
  newCustEmail,
  setNewCustEmail,
  onSubmit,
}: SaleQuickCustomerModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isBn ? 'নতুন কাস্টমার Add' : 'Add New Customer'}
      maxWidth="max-w-sm"
    >
      <form onSubmit={(e) => void onSubmit(e)} className="space-y-3 text-xs">
        <div>
          <label className="block font-semibold opacity-75 mb-1">
            {isBn ? 'নাম *' : 'Name *'}
          </label>
          <input
            required
            value={newCustName}
            onChange={(e) => setNewCustName(e.target.value)}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
          />
        </div>
        <div>
          <label className="block font-semibold opacity-75 mb-1">
            {isBn ? 'মোবাইল' : 'Mobile'}
          </label>
          <input
            value={newCustMobile}
            onChange={(e) => setNewCustMobile(e.target.value)}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
          />
        </div>
        <div>
          <label className="block font-semibold opacity-75 mb-1">
            {isBn ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)'}
          </label>
          <input
            type="email"
            value={newCustEmail}
            onChange={(e) => setNewCustEmail(e.target.value)}
            placeholder="Optional"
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
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="px-4 py-2 rounded-xl hover:brightness-110 font-semibold cursor-pointer"
          >
            {isBn ? 'সেভ' : 'Save'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
