import type { Dispatch, SetStateAction } from 'react';
import { CheckCircle2, Loader2, Plus, Trash2 } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { ProductSearchBox, type SearchProductItem } from '../../../components/ui/ProductSearchBox';
import {
  filterInStockReturnLines,
  type PurchaseReturnLine,
  type ReturnCatalogProduct,
} from './purchaseReturnsTypes';

interface AddPurchaseReturnItemsCardProps {
  isBn: boolean;
  locationId: string;
  bulkCatId: string;
  setBulkCatId: (v: string) => void;
  categories: { id: number; name: string; parent_id: number }[];
  products: ReturnCatalogProduct[];
  lines: PurchaseReturnLine[];
  setLines: Dispatch<SetStateAction<PurchaseReturnLine[]>>;
  onAddItem: (item: SearchProductItem) => void;
  taxRates?: { id: number; name: string; amount: string }[];
  taxId?: string;
  setTaxId?: (v: string) => void;
  taxAmount: string;
  setTaxAmount: (v: string) => void;
  total: number;
  saving: boolean;
}

export function AddPurchaseReturnItemsCard({
  isBn,
  locationId,
  bulkCatId,
  setBulkCatId,
  categories,
  products,
  lines,
  setLines,
  onAddItem,
  taxRates = [],
  taxId = '',
  setTaxId,
  taxAmount,
  setTaxAmount,
  total,
  saving,
}: AddPurchaseReturnItemsCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4 text-xs">
      <div className="flex flex-wrap gap-2.5 items-center">
        <div className="flex-1 min-w-[240px]">
          <ProductSearchBox
            locationId={Number(locationId || 0)}
            placeholder={isBn ? 'ফেরত দেওয়ার জন্য পণ্য খুঁজুন...' : 'Search products to return...'}
            onSelect={onAddItem}
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <select
            value={bulkCatId}
            onChange={(e) => setBulkCatId(e.target.value)}
            className="px-2.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 text-xs font-semibold"
          >
            <option value="all">{isBn ? 'সব ক্যাটাগরি (স্টক আছে)' : 'All In-Stock Categories'}</option>
            {categories
              .filter((c) => c.parent_id === 0)
              .map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
          </select>
          <button
            type="button"
            onClick={() => setLines((prev) => filterInStockReturnLines(products, prev, bulkCatId))}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isBn ? 'লোড' : 'Load'}</span>
          </button>
          {lines.length > 0 && (
            <button
              type="button"
              onClick={() => setLines([])}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 text-xs font-bold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isBn ? 'খালি করুন' : 'Clear'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80">
            <tr>
              <th className="py-3 px-3.5 font-bold">{isBn ? 'পণ্য' : 'Product'}</th>
              <th className="py-3 px-3.5 font-bold w-28">{isBn ? 'পরিমাণ' : 'Quantity'}</th>
              <th className="py-3 px-3.5 font-bold w-32">{isBn ? 'একক মূল্য' : 'Unit Cost'}</th>
              <th className="py-3 px-3.5 font-bold w-32">{isBn ? 'লট নং' : 'Lot Number'}</th>
              <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'সাবটোটাল' : 'Subtotal'}</th>
              <th className="py-3 px-2.5 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {lines.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center opacity-50">
                  {isBn ? 'উপরের সার্চ বক্স থেকে পণ্য নির্বাচন করুন' : 'Search and select products above'}
                </td>
              </tr>
            ) : (
              lines.map((l) => {
                const overStock = l.current_stock !== undefined && Number(l.quantity) > l.current_stock;
                return (
                  <tr
                    key={l.variation_id}
                    className={
                      overStock
                        ? 'bg-rose-50/90 hover:bg-rose-100/70 transition-colors'
                        : 'even:bg-slate-500/[0.025] hover:bg-slate-500/5 transition-colors'
                    }
                  >
                    <td className="py-2.5 px-3.5">
                      <div className="font-semibold">{l.name}</div>
                      {l.current_stock !== undefined && (
                        <span className="inline-block mt-0.5 rounded bg-slate-200/80 px-1.5 py-0.2 text-[10px] font-semibold text-slate-700">
                          {isBn ? `স্টক আছে: ${l.current_stock}` : `In Stock: ${l.current_stock}`}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3.5">
                      <input
                        type="number"
                        step="any"
                        min={0.01}
                        value={l.quantity}
                        onChange={(e) =>
                          setLines((p) =>
                            p.map((x) =>
                              x.variation_id === l.variation_id
                                ? { ...x, quantity: Number(e.target.value) }
                                : x
                            )
                          )
                        }
                        className={`w-24 px-2.5 py-1.5 border rounded-lg ss-num font-semibold ${
                          overStock
                            ? 'border-rose-500 bg-rose-50 text-rose-700'
                            : 'border-slate-500/20 bg-slate-500/5'
                        }`}
                      />
                      {overStock && (
                        <div className="mt-0.5 text-[10px] font-bold text-rose-600">
                          {isBn ? 'স্টকের বেশি!' : 'Exceeds stock!'}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3.5">
                      <input
                        type="number"
                        step="any"
                        value={l.unit_price}
                        onChange={(e) =>
                          setLines((p) =>
                            p.map((x) =>
                              x.variation_id === l.variation_id
                                ? { ...x, unit_price: Number(e.target.value) }
                                : x
                            )
                          )
                        }
                        className="w-28 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                      />
                    </td>
                    <td className="py-2.5 px-3.5">
                      <input
                        type="text"
                        value={l.lot_number ?? ''}
                        onChange={(e) =>
                          setLines((p) =>
                            p.map((x) =>
                              x.variation_id === l.variation_id
                                ? { ...x, lot_number: e.target.value }
                                : x
                            )
                          )
                        }
                        placeholder={isBn ? 'ঐচ্ছিক' : 'Lot #'}
                        className="w-28 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                      />
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-bold ss-num">
                      {formatBDT(l.quantity * l.unit_price)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setLines((p) => p.filter((x) => x.variation_id !== l.variation_id))
                        }
                        className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-500/12">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="font-semibold opacity-75">
            {isBn ? 'ক্রয়ের ট্যাক্স:' : 'Purchase Tax:'}
          </label>
          {setTaxId && (
            <select
              value={taxId}
              onChange={(e) => setTaxId(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl text-xs font-semibold"
            >
              <option value="">{isBn ? 'কাস্টম / কোনোটি নয়' : 'Custom / None'}</option>
              {taxRates.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.name} ({t.amount}%)
                </option>
              ))}
            </select>
          )}
          <input
            type="number"
            step="any"
            value={taxAmount}
            onChange={(e) => setTaxAmount(e.target.value)}
            className="w-28 px-3 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div className="flex items-center gap-4">
          <div className="text-sm font-bold ss-num">
            {isBn ? 'মোট ফেরত:' : 'Return Total:'}{' '}
            <span style={{ color: 'var(--ss-accent)' }}>{formatBDT(total)}</span>
          </div>
          <button
            type="submit"
            disabled={
              saving ||
              lines.length === 0 ||
              lines.some((l) => l.current_stock !== undefined && Number(l.quantity) > l.current_stock)
            }
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl hover:brightness-110 text-xs font-bold shadow-xs disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{saving ? (isBn ? 'সাবমিট হচ্ছে...' : 'Submitting...') : isBn ? 'সাবমিট করুন' : 'Submit Return'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
