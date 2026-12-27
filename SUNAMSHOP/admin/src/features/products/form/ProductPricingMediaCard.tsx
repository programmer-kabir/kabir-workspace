import { useState, type Dispatch, type SetStateAction } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { formatBDT } from '../../../lib/formatters';
import { SelectField } from '../../../components/ui/SelectField';
import { ProductField } from './ProductField';
import type { ProductMeta, VariationRow } from './productFormTypes';

interface ProductPricingMediaCardProps {
  isBn: boolean;
  isEdit: boolean;
  enableStock: boolean;
  meta?: ProductMeta;
  type: string;
  setType: (v: string) => void;
  taxId: string;
  setTaxId: (v: string) => void;
  taxType: string;
  setTaxType: (v: string) => void;
  taxRate: number;
  unitProfit: number;
  variations: VariationRow[];
  setVariations: Dispatch<SetStateAction<VariationRow[]>>;
  onUpdateVar: (idx: number, patch: Partial<VariationRow>) => void;
  purchasePrice: string;
  setPurchasePrice: (v: string) => void;
  marginPercent: string;
  setMarginPercent: (v: string) => void;
  sellPrice: string;
  setSellPrice: (v: string) => void;
  openingStock: string;
  setOpeningStock: (v: string) => void;
  recalcSellFromMargin: (pp: string, m: string) => void;
  recalcMarginFromSell: (pp: string, sp: string) => void;
  description: string;
  setDescription: (v: string) => void;
  descriptionEn: string;
  setDescriptionEn: (v: string) => void;
  previewUrl: string | null;
  imageFile: File | null;
  setImageFile: (f: File | null) => void;
  isDraggingImage: boolean;
  setIsDraggingImage: (v: boolean) => void;
}

export function ProductPricingMediaCard({
  isBn, isEdit, enableStock, meta, type, setType, taxId, setTaxId, taxType, setTaxType, taxRate,
  unitProfit, variations, setVariations, onUpdateVar,
  purchasePrice, setPurchasePrice, marginPercent, setMarginPercent,
  sellPrice, setSellPrice, openingStock, setOpeningStock,
  recalcSellFromMargin, recalcMarginFromSell,
  description, setDescription, descriptionEn, setDescriptionEn,
  previewUrl, imageFile, setImageFile, isDraggingImage, setIsDraggingImage,
}: ProductPricingMediaCardProps) {
  const [ppIncDraft, setPpIncDraft] = useState<string | null>(null);
  const [spIncDraft, setSpIncDraft] = useState<string | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const { data: varTplRes } = useQuery({
    queryKey: ['admin-variation-templates'],
    queryFn: () =>
      apiRequest<{ variations: Array<{ id: number; name: string; values: Array<{ id: number; name: string }> }> }>(
        '/products/variations'
      ),
    enabled: type === 'variable',
  });
  const varTemplates = varTplRes?.variations ?? [];
  const applyVariationTemplate = (tid: string) => {
    setSelectedTemplateId(tid);
    const tpl = varTemplates.find((t) => String(t.id) === tid);
    if (!tpl || tpl.values.length === 0) return;
    setVariations(
      tpl.values.map((val) => ({
        name: val.name,
        sub_sku: '',
        default_purchase_price: '0',
        profit_percent: '25.00',
        default_sell_price: '0',
        opening_stock: '0',
      }))
    );
  };
  const ppIncComputed = (Number(purchasePrice || 0) * (1 + taxRate / 100)).toFixed(2);
  const spIncComputed = (
    taxType === 'inclusive' ? Number(sellPrice || 0) : Number(sellPrice || 0) * (1 + taxRate / 100)
  ).toFixed(2);

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-500/12">
        <h2 className="text-sm font-bold">{isBn ? 'মূল্য, ট্যাক্স ও পণ্যের ছবি' : 'Pricing, Tax & Media'}</h2>
        {type !== 'variable' && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 text-emerald-700 font-bold ss-num">
            {isBn ? 'প্রতি ইউনিটে লাভ:' : 'Unit Profit:'} {formatBDT(unitProfit)}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold opacity-75 mb-1.5">{isBn ? 'পণ্যের ধরন *' : 'Product Type *'}</label>
          <SelectField
            value={type}
            disabled={isEdit}
            onChange={setType}
            searchable={false}
            options={[
              { value: 'single', label: isBn ? 'একক (Single)' : 'Single' },
              { value: 'variable', label: isBn ? 'ভ্যারিয়েশন (Variable)' : 'Variable' },
              { value: 'combo', label: 'Combo' },
            ]}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold opacity-75 mb-1.5">{isBn ? 'প্রযোজ্য ট্যাক্স' : 'Applicable Tax'}</label>
          <SelectField
            value={taxId}
            onChange={setTaxId}
            searchable={false}
            options={[
              { value: '', label: isBn ? 'কোনোটিই নয়' : 'None' },
              ...(meta?.tax_rates ?? []).map((t) => ({ value: String(t.id), label: `${t.name} (${t.amount}%)` })),
            ]}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold opacity-75 mb-1.5">{isBn ? 'বিক্রয়মূল্যে ট্যাক্সের ধরন *' : 'Selling Price Tax Type *'}</label>
          <SelectField
            value={taxType}
            onChange={setTaxType}
            searchable={false}
            options={[
              { value: 'exclusive', label: isBn ? 'আলাদা (Exclusive)' : 'Exclusive' },
              { value: 'inclusive', label: isBn ? 'সহ (Inclusive)' : 'Inclusive' },
            ]}
          />
        </div>
      </div>

      {type === 'variable' ? (
        <div className="space-y-3 pt-2 border-t border-slate-500/12">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold">{isBn ? 'পণ্যের ভ্যারিয়েশন' : 'Product Variations'}</span>
            <div className="flex flex-wrap items-center gap-2">
              {varTemplates.length > 0 && !isEdit && (
                <div className="w-48">
                  <SelectField
                    ariaLabel={isBn ? 'ভ্যারিয়েশন টেমপ্লেট' : 'Variation Template'}
                    size="sm"
                    value={selectedTemplateId}
                    placeholder={isBn ? 'টেমপ্লেট বাছাই করুন...' : 'Apply template...'}
                    onChange={applyVariationTemplate}
                    searchable={false}
                    options={varTemplates.map((t) => ({
                      value: String(t.id),
                      label: `${t.name} (${t.values.length})`,
                    }))}
                  />
                </div>
              )}
              <button
                type="button"
                onClick={() =>
                  setVariations((p) => [
                    ...p,
                    { name: '', sub_sku: '', default_purchase_price: '0', profit_percent: '25.00', default_sell_price: '0', opening_stock: '0' },
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/12 text-sky-700 hover:bg-sky-500/20 font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isBn ? 'ভ্যারিয়েশন যোগ করুন' : 'Add Variation Row'}</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
                <tr>
                  <th className="py-2.5 px-3 font-bold">Variation Name</th>
                  <th className="py-2.5 px-3 font-bold">Sub SKU</th>
                  <th className="py-2.5 px-3 font-bold">Purchase Price</th>
                  <th className="py-2.5 px-3 font-bold">Margin (%)</th>
                  <th className="py-2.5 px-3 font-bold">Sell Price</th>
                  {!isEdit && enableStock && <th className="py-2.5 px-3 font-bold">Opening Stock</th>}
                  <th className="py-2.5 px-2 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/12">
                {variations.map((v, idx) => (
                  <tr key={idx} className="even:bg-slate-500/[0.025]">
                    <td className="py-2 px-3">
                      <input type="text" required placeholder="e.g. Red / XL" value={v.name} onChange={(e) => onUpdateVar(idx, { name: e.target.value })} className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg" />
                    </td>
                    <td className="py-2 px-3">
                      <input type="text" placeholder="Auto" value={v.sub_sku} onChange={(e) => onUpdateVar(idx, { sub_sku: e.target.value })} className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num" />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number" step="any" value={v.default_purchase_price}
                        onChange={(e) => {
                          const pp = Number(e.target.value || 0);
                          const m = Number(v.profit_percent || 0);
                          onUpdateVar(idx, { default_purchase_price: e.target.value, default_sell_price: (pp * (1 + m / 100)).toFixed(2) });
                        }}
                        className="w-24 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number" step="any" value={v.profit_percent}
                        onChange={(e) => {
                          const pp = Number(v.default_purchase_price || 0);
                          const m = Number(e.target.value || 0);
                          onUpdateVar(idx, { profit_percent: e.target.value, default_sell_price: (pp * (1 + m / 100)).toFixed(2) });
                        }}
                        className="w-20 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="any"
                        value={v.default_sell_price}
                        onChange={(e) => {
                          const spVal = e.target.value;
                          const pp = Number(v.default_purchase_price || 0);
                          const sp = Number(spVal || 0);
                          const margin = pp > 0 ? (((sp - pp) / pp) * 100).toFixed(2) : v.profit_percent;
                          onUpdateVar(idx, { default_sell_price: spVal, profit_percent: margin });
                        }}
                        className="w-24 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                      />
                    </td>
                    {!isEdit && enableStock && (
                      <td className="py-2 px-3">
                        <input type="number" step="any" value={v.opening_stock} onChange={(e) => onUpdateVar(idx, { opening_stock: e.target.value })} className="w-20 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num" />
                      </td>
                    )}
                    <td className="py-2 px-2 text-right">
                      {variations.length > 1 && !v.id && (
                        <button type="button" onClick={() => setVariations((p) => p.filter((_, i) => i !== idx))} className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 p-4 rounded-xl bg-slate-500/5 border border-slate-500/12">
          <ProductField label={isBn ? 'ক্রয়মূল্য (ট্যাক্স ছাড়া) *' : 'Purchase (Excl. Tax) *'} type="number" value={purchasePrice} onChange={(v) => { setPpIncDraft(null); setPurchasePrice(v); recalcSellFromMargin(v, marginPercent); }} required />
          <div>
            <label className="block text-xs font-semibold opacity-75 mb-1.5">
              {isBn ? 'ক্রয়মূল্য (ট্যাক্সসহ)' : 'Purchase (Inc. Tax)'}
            </label>
            <input
              type="number"
              step="any"
              value={ppIncDraft ?? ppIncComputed}
              onFocus={() => setPpIncDraft(ppIncComputed)}
              onBlur={() => setPpIncDraft(null)}
              onChange={(e) => {
                const v = e.target.value;
                setPpIncDraft(v);
                if (v === '' || Number.isNaN(Number(v))) return;
                const excl = taxRate > 0 ? String(Number((Number(v) / (1 + taxRate / 100)).toFixed(4))) : v;
                setPurchasePrice(excl);
                recalcSellFromMargin(excl, marginPercent);
              }}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>
          <ProductField label={isBn ? 'Margin (%)' : 'Margin (%)'} type="number" value={marginPercent} onChange={(v) => { setSpIncDraft(null); setMarginPercent(v); recalcSellFromMargin(purchasePrice, v); }} />
          <ProductField
            label={
              taxType === 'inclusive'
                ? isBn
                  ? 'বিক্রয়মূল্য (ট্যাক্সসহ) *'
                  : 'Sell (Inc. Tax) *'
                : isBn
                  ? 'বিক্রয়মূল্য (ট্যাক্স ছাড়া) *'
                  : 'Sell (Excl. Tax) *'
            }
            type="number"
            value={sellPrice}
            onChange={(v) => { setSpIncDraft(null); setSellPrice(v); recalcMarginFromSell(purchasePrice, v); }}
            required
          />
          <div>
            <label className="block text-xs font-semibold opacity-75 mb-1.5">
              {taxType === 'inclusive'
                ? isBn
                  ? 'বিক্রয়মূল্য (ট্যাক্স ছাড়া)'
                  : 'Sell (Excl. Tax)'
                : isBn
                  ? 'বিক্রয়মূল্য (ট্যাক্সসহ)'
                  : 'Sell (Inc. Tax)'}
            </label>
            <input
              type="number"
              step="any"
              value={
                spIncDraft ??
                (taxType === 'inclusive' && taxRate > 0
                  ? (Number(sellPrice || 0) / (1 + taxRate / 100)).toFixed(2)
                  : spIncComputed)
              }
              onFocus={() =>
                setSpIncDraft(
                  taxType === 'inclusive' && taxRate > 0
                    ? (Number(sellPrice || 0) / (1 + taxRate / 100)).toFixed(2)
                    : spIncComputed
                )
              }
              onBlur={() => setSpIncDraft(null)}
              onChange={(e) => {
                const v = e.target.value;
                setSpIncDraft(v);
                if (v === '' || Number.isNaN(Number(v))) return;
                const nextSell =
                  taxRate <= 0
                    ? v
                    : taxType === 'inclusive'
                      ? String(Number((Number(v) * (1 + taxRate / 100)).toFixed(4)))
                      : String(Number((Number(v) / (1 + taxRate / 100)).toFixed(4)));
                setSellPrice(nextSell);
                recalcMarginFromSell(purchasePrice, nextSell);
              }}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>
          {!isEdit && enableStock && (
            <ProductField label={isBn ? 'Opening Stock' : 'Opening Stock'} type="number" value={openingStock} onChange={setOpeningStock} />
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start pt-2 border-t border-slate-500/12">
        <div className="space-y-3">
          <div>
            <label htmlFor="prod_description" className="block text-xs font-semibold opacity-75 mb-1.5">{isBn ? 'পণ্যের বিবরণ (বাংলা / মূল)' : 'Description (Primary / BN)'}</label>
            <textarea id="prod_description" name="description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={isBn ? 'পণ্যের বিস্তারিত নোট বা স্পেসিফিকেশন...' : 'Product notes or specifications...'} className="w-full p-3 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl" />
          </div>
          <div>
            <label htmlFor="prod_description_en" className="block text-xs font-semibold opacity-75 mb-1.5">{isBn ? 'পণ্যের বিবরণ (ইংরেজি - ঐচ্ছিক)' : 'Description (English - Optional)'}</label>
            <textarea id="prod_description_en" name="description_en" rows={3} value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} placeholder="English product description or specifications (optional)..." className="w-full p-3 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl" />
          </div>
        </div>

        <div>
          <label htmlFor="prod_image_file" className="block text-xs font-semibold opacity-75 mb-1.5">{isBn ? 'পণ্যের ছবি (Product Image)' : 'Product Image'}</label>
          <div className="flex items-center gap-3">
            {previewUrl && (
              <div className="relative shrink-0">
                <img src={previewUrl} alt="Preview" className="w-16 h-16 rounded-xl object-cover border border-slate-500/20" />
                {imageFile && (
                  <button type="button" onClick={() => setImageFile(null)} className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}

            <label
              htmlFor="prod_image_file"
              onDragOver={(e) => { e.preventDefault(); setIsDraggingImage(true); }}
              onDragLeave={() => setIsDraggingImage(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingImage(false);
                const file = e.dataTransfer.files?.[0];
                if (file && file.type.startsWith('image/')) setImageFile(file);
              }}
              className={`flex-1 flex items-center gap-3 px-4 py-3.5 rounded-xl border border-dashed cursor-pointer transition-colors ${
                isDraggingImage ? 'border-indigo-500 bg-indigo-500/10' : 'border-slate-500/30 bg-slate-500/5 hover:bg-slate-500/10'
              }`}
            >
              <ImagePlus className="w-5 h-5 opacity-60 shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold truncate">
                  {imageFile ? imageFile.name : isBn ? 'ছবি ড্র্যাগ করে ছাড়ুন অথবা ক্লিক করুন' : 'Drag & drop or click to upload image'}
                </p>
                <p className="text-[11px] opacity-55">PNG, JPG, WEBP</p>
              </div>
              <input id="prod_image_file" name="image" type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files?.[0] ?? null)} className="hidden" />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
