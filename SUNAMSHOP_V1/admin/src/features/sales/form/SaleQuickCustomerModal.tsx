import { useState, type FormEvent } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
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
  newCustAddress: string;
  setNewCustAddress: (v: string) => void;
  newCustMore: { businessName: string; taxNo: string; creditLimit: string; openingBalance: string };
  setNewCustMore: (v: { businessName: string; taxNo: string; creditLimit: string; openingBalance: string }) => void;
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
  newCustAddress,
  setNewCustAddress,
  newCustMore,
  setNewCustMore,
  onSubmit,
}: SaleQuickCustomerModalProps) {
  const [showMore, setShowMore] = useState(false);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isBn ? 'নতুন কাস্টমার Add' : 'Add New Customer'}
      maxWidth="max-w-md"
    >
      <form onSubmit={(e) => void onSubmit(e)} className="space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'নাম' : 'Name'}
            </label>
            <input
              value={newCustName}
              onChange={(e) => setNewCustName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'মোবাইল *' : 'Mobile *'}
            </label>
            <input
              required
              value={newCustMobile}
              onChange={(e) => setNewCustMobile(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
        </div>
        <div>
          <label className="block font-semibold opacity-75 mb-1">
            {isBn ? 'ঠিকানা (Address)' : 'Address'}
          </label>
          <input
            value={newCustAddress}
            onChange={(e) => setNewCustAddress(e.target.value)}
            placeholder={isBn ? 'বাসা / রাস্তা / এলাকা' : 'Street / area / address'}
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

        <button
          type="button"
          onClick={() => setShowMore((s) => !s)}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
        >
          {showMore ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{isBn ? 'আরও তথ্য (More Info)' : 'More Info'}</span>
        </button>

        {showMore && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl border border-slate-500/15 bg-slate-500/[0.04]">
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ব্যবসার নাম' : 'Business Name'}
              </label>
              <input
                value={newCustMore.businessName}
                onChange={(e) => setNewCustMore({ ...newCustMore, businessName: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-500/20 bg-white rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ট্যাক্স নম্বর' : 'Tax Number'}
              </label>
              <input
                value={newCustMore.taxNo}
                onChange={(e) => setNewCustMore({ ...newCustMore, taxNo: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-500/20 bg-white rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ক্রেডিট লিমিট' : 'Credit Limit'}
              </label>
              <input
                type="number"
                step="any"
                value={newCustMore.creditLimit}
                onChange={(e) => setNewCustMore({ ...newCustMore, creditLimit: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-500/20 bg-white rounded-lg ss-num"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ওপেনিং ব্যালেন্স' : 'Opening Balance'}
              </label>
              <input
                type="number"
                step="any"
                value={newCustMore.openingBalance}
                onChange={(e) => setNewCustMore({ ...newCustMore, openingBalance: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-500/20 bg-white rounded-lg ss-num"
              />
            </div>
          </div>
        )}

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
