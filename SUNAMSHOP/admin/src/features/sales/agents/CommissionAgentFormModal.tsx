import type { FormEvent } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';

interface CommissionAgentFormModalProps {
  isBn: boolean;
  open: boolean;
  editId: number | null;
  modalError: string | null;
  prefix: string;
  setPrefix: (val: string) => void;
  firstName: string;
  setFirstName: (val: string) => void;
  lastName: string;
  setLastName: (val: string) => void;
  email: string;
  setEmail: (val: string) => void;
  contactNo: string;
  setContactNo: (val: string) => void;
  address: string;
  setAddress: (val: string) => void;
  cmmsnPercent: string;
  setCmmsnPercent: (val: string) => void;
  saving: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function CommissionAgentFormModal({
  isBn,
  open,
  editId,
  modalError,
  prefix,
  setPrefix,
  firstName,
  setFirstName,
  lastName,
  setLastName,
  email,
  setEmail,
  contactNo,
  setContactNo,
  address,
  setAddress,
  cmmsnPercent,
  setCmmsnPercent,
  saving,
  onClose,
  onSubmit,
}: CommissionAgentFormModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        editId
          ? isBn
            ? 'কমিশন এজেন্ট এডিট করুন'
            : 'Edit Sales Commission Agent'
          : isBn
            ? 'নতুন কমিশন এজেন্ট যোগ করুন'
            : 'Add Sales Commission Agent'
      }
      maxWidth="max-w-lg"
    >
      <form onSubmit={onSubmit} className="space-y-4 text-xs">
        {modalError && (
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{modalError}</span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Prefix</label>
            <input
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              placeholder="Mr / Ms"
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'প্রথম নাম *' : 'First Name *'}
            </label>
            <input
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'শেষ নাম' : 'Last Name'}
            </label>
            <input
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'ইমেইল' : 'Email'}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'যোগাযোগ নম্বর' : 'Contact Number'}
            </label>
            <input
              value={contactNo}
              onChange={(e) => setContactNo(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'ঠিকানা' : 'Address'}
            </label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Sales Commission Percentage (%)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={cmmsnPercent}
              onChange={(e) => setCmmsnPercent(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer"
          >
            {isBn ? 'বন্ধ করুন' : 'Close'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ' : 'Save'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
