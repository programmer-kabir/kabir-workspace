import type { FormEvent } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import { SelectField } from '../../../components/ui/SelectField';
import type { GroupRow } from './customerGroupsTypes';

interface CustomerGroupFormModalProps {
  isBn: boolean;
  open: boolean;
  editing: GroupRow | null;
  errorMsg: string | null;
  name: string;
  setName: (val: string) => void;
  calcType: 'percentage' | 'selling_price_group';
  setCalcType: (val: 'percentage' | 'selling_price_group') => void;
  amount: string;
  setAmount: (val: string) => void;
  spgId: string;
  setSpgId: (val: string) => void;
  sellingPriceGroups: { id: number; name: string }[];
  saving: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function CustomerGroupFormModal({
  isBn,
  open,
  editing,
  errorMsg,
  name,
  setName,
  calcType,
  setCalcType,
  amount,
  setAmount,
  spgId,
  setSpgId,
  sellingPriceGroups,
  saving,
  onClose,
  onSubmit,
}: CustomerGroupFormModalProps) {
  return (
    <Modal
      open={open}
      title={
        editing
          ? isBn
            ? 'কাস্টমার গ্রুপ এডিট করুন'
            : 'Edit Customer Group'
          : isBn
            ? 'নতুন কাস্টমার গ্রুপ যোগ করুন'
            : 'Add Customer Group'
      }
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold opacity-80 mb-1.5">
            {isBn ? 'কাস্টমার গ্রুপের নাম *' : 'Customer Group Name *'}
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isBn ? 'যেমন: হোলসেল দোকানদার' : 'e.g. Wholesale Retailers'}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-500/25 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/25"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold opacity-80 mb-1.5">
            {isBn ? 'মূল্য হিসাবের ধরন' : 'Price Calculation Type'}
          </label>
          <SelectField
            value={calcType}
            onChange={(val) => setCalcType(val as 'percentage' | 'selling_price_group')}
            options={[
              { value: 'percentage', label: isBn ? 'শতাংশ ভিত্তিক (Percentage)' : 'Percentage' },
              {
                value: 'selling_price_group',
                label: isBn ? 'বিক্রয় মূল্যের গ্রুপ (Selling Price Group)' : 'Selling Price Group',
              },
            ]}
            searchable={false}
          />
        </div>

        {calcType === 'percentage' ? (
          <div>
            <label className="block text-xs font-semibold opacity-80 mb-1.5">
              {isBn ? 'হিসাবের হার (%)' : 'Calculation Percentage (%)'}
            </label>
            <input
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-500/25 rounded-xl ss-num focus:outline-none focus:ring-2 focus:ring-sky-500/25"
            />
            <p className="text-[11px] opacity-60 mt-1.5">
              {isBn
                ? 'ডিসকাউন্ট দিতে মাইনাস (-) দিন (যেমন -5 মানে ৫% ছাড়), বাড়তি মূল্যের জন্য প্লাস (+) দিন।'
                : 'Use negative for discount (e.g. -5 for 5% off) or positive for markup.'}
            </p>
          </div>
        ) : (
          <div>
            <label className="block text-xs font-semibold opacity-80 mb-1.5">
              {isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Group'}
            </label>
            <SelectField
              value={spgId}
              onChange={setSpgId}
              placeholder={isBn ? 'বিক্রয় মূল্যের গ্রুপ বাছাই করুন' : 'Select selling price group'}
              options={[
                { value: '', label: isBn ? '— বাছাই করুন —' : '— Select —' },
                ...sellingPriceGroups.map((s) => ({ value: String(s.id), label: s.name })),
              ]}
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/12">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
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
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isBn ? 'সেভ করুন' : 'Save Group'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
