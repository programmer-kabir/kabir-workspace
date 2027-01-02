import type { Dispatch, SetStateAction } from 'react';
import { FileUp, Layers, PackagePlus, Trash2, X } from 'lucide-react';
import { API_ORIGIN } from '../../../lib/api';
import { formatBDT } from '../../../lib/formatters';
import { ProductSearchBox, type SearchProductItem } from '../../../components/ui/ProductSearchBox';
import type { ComboItemRow, ProductMeta } from './productFormTypes';

interface ProductExtraAndComboSectionProps {
  isBn: boolean;
  type: string;
  meta?: ProductMeta;
  unitId: string;
  subUnitIds: number[];
  setSubUnitIds: Dispatch<SetStateAction<number[]>>;
  enableImei: boolean;
  setEnableImei: (v: boolean) => void;
  weight: string;
  setWeight: (v: string) => void;
  rack: string;
  setRack: (v: string) => void;
  rowPos: string;
  setRowPos: (v: string) => void;
  position: string;
  setPosition: (v: string) => void;
  expiryPeriod: string;
  setExpiryPeriod: (v: string) => void;
  expiryPeriodType: string;
  setExpiryPeriodType: (v: string) => void;
  customFields: Record<string, string>;
  setCustomFields: Dispatch<SetStateAction<Record<string, string>>>;
  brochureFile: File | null;
  setBrochureFile: (f: File | null) => void;
  existingBrochure: string | null;
  removeBrochure: boolean;
  setRemoveBrochure: (v: boolean) => void;
  comboItems: ComboItemRow[];
  setComboItems: Dispatch<SetStateAction<ComboItemRow[]>>;
  onApplyComboTotals: (purchaseSum: number, sellSum: number) => void;
}

export function ProductExtraAndComboSection({
  isBn,
  type,
  meta,
  unitId,
  subUnitIds,
  setSubUnitIds,
  enableImei,
  setEnableImei,
  weight,
  setWeight,
  rack,
  setRack,
  rowPos,
  setRowPos,
  position,
  setPosition,
  expiryPeriod,
  setExpiryPeriod,
  expiryPeriodType,
  setExpiryPeriodType,
  customFields,
  setCustomFields,
  brochureFile,
  setBrochureFile,
  existingBrochure,
  removeBrochure,
  setRemoveBrochure,
  comboItems,
  setComboItems,
  onApplyComboTotals,
}: ProductExtraAndComboSectionProps) {
  const otherUnits = (meta?.units ?? []).filter((u) => String(u.id) !== unitId);

  const handleAddComboItem = (item: SearchProductItem) => {
    setComboItems((prev) => {
      if (prev.some((x) => x.component_variation_id === item.variation_id)) return prev;
      return [
        ...prev,
        {
          component_product_id: item.product_id,
          component_variation_id: item.variation_id,
          product_name: item.product_name,
          variation_name: item.variation_name,
          sku: item.sub_sku || item.sku || '',
          quantity: '1',
          unit_purchase_price: Number(item.default_purchase_price || 0),
          unit_sell_price: Number(item.default_sell_price || 0),
        },
      ];
    });
  };

  const comboPurchaseTotal = comboItems.reduce(
    (s, c) => s + Number(c.quantity || 0) * c.unit_purchase_price,
    0
  );
  const comboSellTotal = comboItems.reduce(
    (s, c) => s + Number(c.quantity || 0) * c.unit_sell_price,
    0
  );

  const brochureHref = existingBrochure
    ? existingBrochure.startsWith('http')
      ? existingBrochure
      : `${API_ORIGIN}${existingBrochure.startsWith('/') ? '' : '/'}${existingBrochure}`
    : null;

  return (
    <div className="space-y-4 text-xs">
      {/* Combo Product Component Picker */}
      {type === 'combo' && (
        <div className="bg-white rounded-2xl border border-indigo-200 shadow-2xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-indigo-100">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-indigo-500/12 text-indigo-600 flex items-center justify-center">
                <PackagePlus className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold text-indigo-900">
                {isBn ? 'কম্বো পণ্যের উপাদানসমূহ (Combo Items)' : 'Combo Product Components'}
              </h2>
            </div>
            {comboItems.length > 0 && (
              <button
                type="button"
                onClick={() => onApplyComboTotals(comboPurchaseTotal, comboSellTotal)}
                className="rounded-xl bg-indigo-600 px-3 py-1.5 font-bold text-white hover:bg-indigo-700 cursor-pointer"
              >
                {isBn
                  ? `মোট দাম বসান (${formatBDT(comboPurchaseTotal)} / ${formatBDT(comboSellTotal)})`
                  : `Apply Totals (${formatBDT(comboPurchaseTotal)} / ${formatBDT(comboSellTotal)})`}
              </button>
            )}
          </div>

          <ProductSearchBox
            locationId={meta?.locations?.[0]?.id ?? 1}
            onSelect={handleAddComboItem}
            placeholder={
              isBn
                ? 'কম্বোতে যোগ করতে পণ্যের নাম বা SKU লিখুন...'
                : 'Search product name or SKU to add to combo...'
            }
          />

          {comboItems.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="py-2 px-3 font-bold">{isBn ? 'পণ্য' : 'Product'}</th>
                    <th className="py-2 px-3 font-bold">SKU</th>
                    <th className="py-2 px-3 font-bold w-24">{isBn ? 'পরিমাণ' : 'Qty'}</th>
                    <th className="py-2 px-3 font-bold text-right">{isBn ? 'ক্রয়মূল্য' : 'Cost'}</th>
                    <th className="py-2 px-3 font-bold text-right">{isBn ? 'বিক্রয়মূল্য' : 'Sell'}</th>
                    <th className="py-2 px-2 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {comboItems.map((ci) => (
                    <tr key={ci.component_variation_id}>
                      <td className="py-2 px-3 font-semibold text-slate-800">
                        {ci.product_name}
                        {ci.variation_name && ci.variation_name !== 'DUMMY' && (
                          <span className="ml-1 text-[10.5px] text-slate-500">({ci.variation_name})</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-500 ss-num">{ci.sku}</td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min="0.0001"
                          step="any"
                          value={ci.quantity}
                          onChange={(e) =>
                            setComboItems((prev) =>
                              prev.map((x) =>
                                x.component_variation_id === ci.component_variation_id
                                  ? { ...x, quantity: e.target.value }
                                  : x
                              )
                            )
                          }
                          className="w-20 px-2 py-1 border border-slate-300 rounded-lg ss-num"
                        />
                      </td>
                      <td className="py-2 px-3 text-right ss-num">
                        {formatBDT(Number(ci.quantity || 0) * ci.unit_purchase_price)}
                      </td>
                      <td className="py-2 px-3 text-right ss-num">
                        {formatBDT(Number(ci.quantity || 0) * ci.unit_sell_price)}
                      </td>
                      <td className="py-2 px-2 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setComboItems((prev) =>
                              prev.filter((x) => x.component_variation_id !== ci.component_variation_id)
                            )
                          }
                          className="p-1 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Extra Details: Sub-units, IMEI, Weight, Rack/Row/Position, Expiry, Brochure & Custom Fields */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-500/12">
          <div className="w-7 h-7 rounded-lg bg-violet-500/12 text-violet-600 flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-bold">
            {isBn
              ? 'অতিরিক্ত তথ্য (সাব-ইউনিট, IMEI, র‍্যাক, মেয়াদ, ব্রোশিওর ও কাস্টম ফিল্ড)'
              : 'Extra Details (Sub-Units, IMEI, Rack, Expiry, Brochure & Custom Fields)'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'ওজন (Weight)' : 'Weight'}
            </label>
            <input
              type="text"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder={isBn ? 'যেমন: 500g / 1.5kg' : 'e.g., 500g / 1.5kg'}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'র‍্যাক (Rack)' : 'Rack'}
            </label>
            <input
              type="text"
              value={rack}
              onChange={(e) => setRack(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'সারি (Row)' : 'Row'}
            </label>
            <input
              type="text"
              value={rowPos}
              onChange={(e) => setRowPos(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'অবস্থান (Position)' : 'Position'}
            </label>
            <input
              type="text"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'মেয়াদ (Expiry Period)' : 'Expiry Period'}
            </label>
            <div className="flex gap-1.5">
              <input
                type="number"
                min="0"
                step="any"
                value={expiryPeriod}
                onChange={(e) => setExpiryPeriod(e.target.value)}
                placeholder="e.g. 6"
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
              <select
                value={expiryPeriodType}
                onChange={(e) => setExpiryPeriodType(e.target.value)}
                className="px-2.5 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
              >
                <option value="">{isBn ? 'ধরন' : 'Type'}</option>
                <option value="days">{isBn ? 'দিন' : 'Days'}</option>
                <option value="months">{isBn ? 'মাস' : 'Months'}</option>
              </select>
            </div>
          </div>

          <div className="pb-1">
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-500/15 bg-slate-500/5 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={enableImei}
                onChange={(e) => setEnableImei(e.target.checked)}
              />
              <span>{isBn ? 'IMEI / Serial ট্র্যাকিং' : 'IMEI / Serial Tracking'}</span>
            </label>
          </div>

          <div className="lg:col-span-2">
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'প্রোডাক্ট ব্রোশিওর (PDF / ছবি)' : 'Product Brochure (PDF / Image)'}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-400 bg-slate-500/5 hover:bg-slate-500/10 cursor-pointer font-semibold">
                <FileUp className="w-4 h-4 opacity-60" />
                <span className="truncate max-w-[200px]">
                  {brochureFile ? brochureFile.name : isBn ? 'ফাইল বাছাই করুন' : 'Choose Brochure'}
                </span>
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const next = e.target.files?.[0] ?? null;
                    setBrochureFile(next);
                    if (next) setRemoveBrochure(false);
                  }}
                  className="hidden"
                />
              </label>
              {brochureFile && (
                <button
                  type="button"
                  onClick={() => setBrochureFile(null)}
                  className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {!brochureFile && brochureHref && !removeBrochure && (
                <div className="inline-flex items-center gap-2">
                  <a
                    href={brochureHref}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-600 font-semibold hover:underline"
                  >
                    {isBn ? 'বর্তমান ব্রোশিওর দেখুন' : 'View Current Brochure'}
                  </a>
                  <button
                    type="button"
                    onClick={() => setRemoveBrochure(true)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 font-semibold cursor-pointer"
                    title={isBn ? 'ব্রোশিওর মুছে ফেলুন' : 'Remove brochure'}
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{isBn ? 'মুছুন' : 'Remove'}</span>
                  </button>
                </div>
              )}
              {!brochureFile && brochureHref && removeBrochure && (
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  <span>{isBn ? 'সেভ করলে ব্রোশিওর মুছে যাবে' : 'Will remove on save'}</span>
                  <button
                    type="button"
                    onClick={() => setRemoveBrochure(false)}
                    className="underline hover:text-rose-900 cursor-pointer"
                  >
                    {isBn ? 'বাতিল' : 'Undo'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {otherUnits.length > 0 && (
          <div className="pt-3 border-t border-slate-500/12">
            <div className="font-semibold opacity-75 mb-2">
              {isBn ? 'সংশ্লিষ্ট সাব-ইউনিট (Related Sub Units)' : 'Related Sub Units'}
            </div>
            <div className="flex flex-wrap gap-2">
              {otherUnits.map((u) => {
                const checked = subUnitIds.includes(u.id);
                return (
                  <label
                    key={u.id}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border cursor-pointer font-medium ${
                      checked
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSubUnitIds((prev) =>
                          prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id]
                        )
                      }
                    />
                    <span>
                      {u.actual_name} ({u.short_name})
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-500/12">
          {[1, 2, 3, 4].map((num) => {
            const key = `custom_field_${num}`;
            return (
              <div key={key}>
                <label className="block font-semibold opacity-75 mb-1">
                  Custom Field {num}
                </label>
                <input
                  type="text"
                  value={customFields[key] ?? ''}
                  onChange={(e) =>
                    setCustomFields((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
