import type { Dispatch, SetStateAction } from 'react';
import { Layers } from 'lucide-react';
import { SelectField } from '../../../components/ui/SelectField';
import { ProductField } from './ProductField';
import { BARCODE_TYPES, type ProductMeta } from './productFormTypes';

interface ProductBasicInfoCardProps {
  isBn: boolean;
  meta?: ProductMeta;
  mainCategories: { id: number; name: string; parent_id: number }[];
  subCategories: { id: number; name: string; parent_id: number }[];
  name: string;
  setName: (v: string) => void;
  nameEn: string;
  setNameEn: (v: string) => void;
  sku: string;
  setSku: (v: string) => void;
  barcodeType: string;
  setBarcodeType: (v: string) => void;
  unitId: string;
  setUnitId: (v: string) => void;
  brandId: string;
  setBrandId: (v: string) => void;
  categoryId: string;
  setCategoryId: (v: string) => void;
  subCategoryId: string;
  setSubCategoryId: (v: string) => void;
  locationIds: number[];
  setLocationIds: Dispatch<SetStateAction<number[]>>;
  enableStock: boolean;
  setEnableStock: (v: boolean) => void;
  notForSelling: boolean;
  setNotForSelling: (v: boolean) => void;
  alertQty: string;
  setAlertQty: (v: string) => void;
  warrantyId: string;
  setWarrantyId: (v: string) => void;
}

export function ProductBasicInfoCard({
  isBn, meta, mainCategories, subCategories,
  name, setName, nameEn, setNameEn, sku, setSku, barcodeType, setBarcodeType,
  unitId, setUnitId, brandId, setBrandId, categoryId, setCategoryId,
  subCategoryId, setSubCategoryId, locationIds, setLocationIds,
  enableStock, setEnableStock, notForSelling, setNotForSelling,
  alertQty, setAlertQty, warrantyId, setWarrantyId,
}: ProductBasicInfoCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-5 text-xs">
      <div className="flex items-center gap-2 pb-3 border-b border-slate-500/12">
        <div className="w-7 h-7 rounded-lg bg-sky-500/12 text-sky-600 flex items-center justify-center">
          <Layers className="w-4 h-4" />
        </div>
        <h2 className="text-sm font-bold">{isBn ? 'মূল তথ্য ও ক্যাটাগরি' : 'Product Info & Classification'}</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <ProductField
          label={isBn ? 'পণ্যের নাম (বাংলা / মূল) *' : 'Product Name (Primary / BN) *'}
          value={name}
          onChange={setName}
          placeholder={isBn ? 'যেমন: মিনিকেট চাল (৫ কেজি)' : 'e.g., মিনিকেট চাল (৫ কেজি)'}
          required
        />
        <ProductField
          label={isBn ? 'পণ্যের নাম (ইংরেজি - ঐচ্ছিক)' : 'Product Name (English - Optional)'}
          value={nameEn}
          onChange={setNameEn}
          placeholder="e.g., Miniket Rice (5 Kg Pack)"
        />
        <ProductField
          label={isBn ? 'SKU / সিরিয়াল কোড' : 'SKU / Barcode'}
          value={sku}
          onChange={setSku}
          placeholder={isBn ? 'ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে তৈরি হবে' : 'Blank to auto-generate'}
        />
        <div>
          <label className="block text-xs font-semibold opacity-75 mb-1.5">
            {isBn ? 'বারকোড ধরন (Barcode Type)' : 'Barcode Type *'}
          </label>
          <SelectField
            value={barcodeType}
            onChange={setBarcodeType}
            searchable={false}
            options={BARCODE_TYPES.map(([val, label]) => ({ value: val, label }))}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold opacity-75 mb-1.5">{isBn ? 'ইউনিট *' : 'Unit *'}</label>
          <SelectField
            value={unitId}
            onChange={setUnitId}
            searchable={true}
            options={(meta?.units ?? []).map((u) => ({ value: String(u.id), label: `${u.actual_name} (${u.short_name})` }))}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold opacity-75 mb-1.5">{isBn ? 'ব্র্যান্ড' : 'Brand'}</label>
          <SelectField
            value={brandId}
            onChange={setBrandId}
            searchable={true}
            options={[
              { value: '', label: isBn ? 'বাছাই করুন' : 'Select Brand' },
              ...(meta?.brands ?? []).map((b) => ({ value: String(b.id), label: b.name })),
            ]}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold opacity-75 mb-1.5">{isBn ? 'ক্যাটাগরি' : 'Category'}</label>
          <SelectField
            value={categoryId}
            onChange={(val) => { setCategoryId(val); setSubCategoryId(''); }}
            searchable={true}
            options={[
              { value: '', label: isBn ? 'বাছাই করুন' : 'Select Category' },
              ...mainCategories.map((c) => ({ value: String(c.id), label: c.name })),
            ]}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold opacity-75 mb-1.5">{isBn ? 'সাব-ক্যাটাগরি' : 'Sub-Category'}</label>
          <SelectField
            value={subCategoryId}
            onChange={setSubCategoryId}
            searchable={true}
            disabled={!categoryId || subCategories.length === 0}
            options={[
              { value: '', label: isBn ? 'বাছাই করুন' : 'Select Sub-Category' },
              ...subCategories.map((c) => ({ value: String(c.id), label: c.name })),
            ]}
          />
        </div>
      </div>

      {/* Locations & Stock Controls */}
      <div className="pt-4 border-t border-slate-500/12 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        <div className="lg:col-span-4">
          <div className="text-xs font-semibold opacity-75 mb-2">{isBn ? 'ব্যবসার শাখা' : 'Business Locations'}</div>
          <div className="flex flex-wrap gap-2">
            {(meta?.locations ?? []).map((loc) => {
              const checked = locationIds.includes(loc.id);
              return (
                <label
                  key={loc.id}
                  style={checked ? { borderColor: 'var(--ss-accent)', backgroundColor: 'rgba(59, 130, 246, 0.08)' } : undefined}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 text-xs font-medium cursor-pointer transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setLocationIds((prev) =>
                        prev.includes(loc.id) ? prev.filter((x) => x !== loc.id) : [...prev, loc.id]
                      )
                    }
                  />
                  <span>
                    {loc.name} <span className="opacity-60 ss-num">({loc.location_id})</span>
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-3 flex flex-wrap gap-3 pb-1">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-500/15 bg-slate-500/5 text-xs font-semibold cursor-pointer">
            <input type="checkbox" checked={enableStock} onChange={(e) => setEnableStock(e.target.checked)} />
            <span>{isBn ? 'স্টক হিসাব রাখবেন?' : 'Manage Stock'}</span>
          </label>

          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-500/15 bg-slate-500/5 text-xs font-semibold cursor-pointer">
            <input type="checkbox" checked={notForSelling} onChange={(e) => setNotForSelling(e.target.checked)} />
            <span>{isBn ? 'বিক্রয়ের জন্য নয়' : 'Not for selling'}</span>
          </label>
        </div>

        <div className="lg:col-span-2">
          <ProductField
            label={isBn ? 'সতর্কতার পরিমাণ' : 'Alert Quantity'}
            type="number"
            value={alertQty}
            onChange={setAlertQty}
          />
        </div>

        <div className="lg:col-span-3">
          <label className="block text-xs font-semibold opacity-75 mb-1.5">
            {isBn ? 'ওয়ারেন্টি (Warranty)' : 'Warranty'}
          </label>
          <SelectField
            value={warrantyId}
            onChange={setWarrantyId}
            searchable={false}
            options={[
              { value: '', label: isBn ? 'বাছাই করুন' : 'None' },
              ...(meta?.warranties ?? []).map((w) => ({ value: String(w.id), label: w.name })),
            ]}
          />
        </div>
      </div>
    </div>
  );
}
