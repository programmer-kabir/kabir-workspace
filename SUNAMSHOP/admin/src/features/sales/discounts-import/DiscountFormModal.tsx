import type { FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import { SelectField } from '../../../components/ui/SelectField';
import { DiscountProductPicker } from './DiscountProductPicker';
import type { DiscountProductItem } from './discountsImportTypes';

interface DiscountFormModalProps {
  isBn: boolean;
  open: boolean;
  onClose: () => void;
  editId: number | null;
  name: string;
  setName: (v: string) => void;
  locationId: string;
  setLocationId: (v: string) => void;
  locations: { id: number; name: string }[];
  products: DiscountProductItem[];
  productIds: number[];
  setProductIds: (ids: number[]) => void;
  productSearch: string;
  setProductSearch: (v: string) => void;
  onToggleProductId: (pid: number) => void;
  brandId: string;
  setBrandId: (v: string) => void;
  brands: { id: number; name: string }[];
  categoryId: string;
  setCategoryId: (v: string) => void;
  categories: { id: number; name: string }[];
  priority: string;
  setPriority: (v: string) => void;
  discType: 'fixed' | 'percentage';
  setDiscType: (v: 'fixed' | 'percentage') => void;
  discAmt: string;
  setDiscAmt: (v: string) => void;
  spg: string;
  setSpg: (v: string) => void;
  priceGroups: { id: number; name: string }[];
  startsAt: string;
  setStartsAt: (v: string) => void;
  endsAt: string;
  setEndsAt: (v: string) => void;
  applyCg: boolean;
  setApplyCg: (v: boolean) => void;
  isActive: boolean;
  setIsActive: (v: boolean) => void;
  saving: boolean;
  onSave: (e: FormEvent) => Promise<void>;
}

export function DiscountFormModal({
  isBn,
  open,
  onClose,
  editId,
  name,
  setName,
  locationId,
  setLocationId,
  locations,
  products,
  productIds,
  setProductIds,
  productSearch,
  setProductSearch,
  onToggleProductId,
  brandId,
  setBrandId,
  brands,
  categoryId,
  setCategoryId,
  categories,
  priority,
  setPriority,
  discType,
  setDiscType,
  discAmt,
  setDiscAmt,
  spg,
  setSpg,
  priceGroups,
  startsAt,
  setStartsAt,
  endsAt,
  setEndsAt,
  applyCg,
  setApplyCg,
  isActive,
  setIsActive,
  saving,
  onSave,
}: DiscountFormModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        editId
          ? isBn
            ? 'ডিসকাউন্ট এডিট করুন'
            : 'Edit Discount'
          : isBn
            ? 'নতুন ডিসকাউন্ট যোগ করুন'
            : 'Add Discount'
      }
      maxWidth="max-w-2xl"
    >
      <form onSubmit={(e) => void onSave(e)} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'নাম *' : 'Discount Name *'}
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isBn ? 'যেমন: উইন্টার সুপার অফার (৫%)' : 'e.g., Winter Super Offer'}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'শাখা *' : 'Location *'}
            </label>
            <SelectField
              value={locationId}
              onChange={setLocationId}
              searchable={false}
              options={locations.map((l) => ({ value: String(l.id), label: l.name }))}
            />
          </div>
        </div>

        <DiscountProductPicker
          isBn={isBn}
          products={products}
          productIds={productIds}
          setProductIds={setProductIds}
          productSearch={productSearch}
          setProductSearch={setProductSearch}
          onToggleProductId={onToggleProductId}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'ব্র্যান্ড' : 'Brand'}
            </label>
            <SelectField
              value={brandId}
              onChange={setBrandId}
              options={[
                { value: '', label: isBn ? 'বাছাই করুন' : 'Any Brand' },
                ...brands.map((b) => ({ value: String(b.id), label: b.name })),
              ]}
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'ক্যাটাগরি' : 'Category'}
            </label>
            <SelectField
              value={categoryId}
              onChange={setCategoryId}
              options={[
                { value: '', label: isBn ? 'বাছাই করুন' : 'Any Category' },
                ...categories.map((c) => ({ value: String(c.id), label: c.name })),
              ]}
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">Priority</label>
            <input
              type="number"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'ছাড়ের ধরন *' : 'Discount Type *'}
            </label>
            <SelectField
              value={discType}
              onChange={(val) => setDiscType(val as 'fixed' | 'percentage')}
              searchable={false}
              options={[
                { value: 'percentage', label: isBn ? 'শতকরা (%)' : 'Percentage (%)' },
                { value: 'fixed', label: isBn ? 'নির্দিষ্ট (৳)' : 'Fixed (৳)' },
              ]}
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'ডিসকাউন্টের পরিমাণ *' : 'Discount Amount *'}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={discAmt}
              onChange={(e) => setDiscAmt(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Group'}
            </label>
            <SelectField
              value={spg}
              onChange={setSpg}
              searchable={false}
              options={[
                { value: 'all', label: isBn ? 'সব গ্রুপ' : 'All' },
                { value: 'default', label: isBn ? 'ডিফল্ট বিক্রয়মূল্য' : 'Default Selling Price' },
                ...priceGroups.map((pg) => ({ value: String(pg.id), label: pg.name })),
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold opacity-75 mb-1">Starts At</label>
            <input
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">Ends At</label>
            <input
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
            <input type="checkbox" checked={applyCg} onChange={(e) => setApplyCg(e.target.checked)} />
            <span>{isBn ? 'কাস্টমার গ্রুপেও প্রযোজ্য' : 'Apply in customer groups'}</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span>{isBn ? 'সক্রিয় (Is active)' : 'Is active'}</span>
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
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
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 font-semibold disabled:opacity-60 cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save Rule'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
