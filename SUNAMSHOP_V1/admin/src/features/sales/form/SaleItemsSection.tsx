import type { Dispatch, SetStateAction } from 'react';
import { Package, Plus, Trash2 } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { ProductSearchBox, type SearchProductItem } from '../../../components/ui/ProductSearchBox';
import {
  calcSaleLineTotal,
  filterSaleBulkLines,
  type SaleCatalogCategory,
  type SaleCatalogProduct,
  type SaleLine,
  type SaleTaxRate,
} from './saleFormTypes';

interface SaleItemsSectionProps {
  isBn: boolean;
  locationId: number;
  bulkCatId: string;
  setBulkCatId: (v: string) => void;
  categories: SaleCatalogCategory[];
  products: SaleCatalogProduct[];
  taxRates: SaleTaxRate[];
  taxMap: Record<string, number>;
  lines: SaleLine[];
  setLines: Dispatch<SetStateAction<SaleLine[]>>;
  onAddLine: (item: SearchProductItem) => void;
}

export function SaleItemsSection({
  isBn,
  locationId,
  bulkCatId,
  setBulkCatId,
  categories,
  products,
  taxRates,
  taxMap,
  lines,
  setLines,
  onAddLine,
}: SaleItemsSectionProps) {
  const updateLine = (idx: number, patch: Partial<SaleLine>) => {
    setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, ...patch } : x)));
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Package className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
          <span>{isBn ? 'পণ্যের তালিকা' : 'Sale Line Items'}</span>
        </h2>
        <span className="text-[11px] opacity-60 ss-num">
          {lines.length} {isBn ? 'টি পণ্য যুক্ত' : 'items'}
        </span>
      </div>

      <div className="flex flex-wrap gap-2.5 items-center">
        <div className="flex-1 min-w-[240px]">
          <ProductSearchBox locationId={locationId} onSelect={onAddLine} />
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
            onClick={() => setLines((prev) => filterSaleBulkLines(products, prev, bulkCatId))}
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

      <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              <th className="py-3 px-3 font-bold w-10">#</th>
              <th className="py-3 px-3.5 font-bold">{isBn ? 'পণ্যের নাম' : 'Item Name'}</th>
              <th className="py-3 px-3 w-28 font-bold">{isBn ? 'পরিমাণ' : 'Quantity'}</th>
              <th className="py-3 px-3 w-32 font-bold">{isBn ? 'একক মূল্য (৳)' : 'Unit Price (৳)'}</th>
              <th className="py-3 px-3 w-36 font-bold">{isBn ? 'ডিসকাউন্ট' : 'Discount'}</th>
              <th className="py-3 px-3 w-32 font-bold">{isBn ? 'ট্যাক্স' : 'Tax'}</th>
              <th className="py-3 px-4 text-right font-bold">{isBn ? 'সাবটোটাল' : 'Subtotal'}</th>
              <th className="py-3 px-3 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {lines.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center opacity-50">
                  {isBn
                    ? 'উপরের সার্চ বক্স থেকে পণ্য খুঁজে যোগ করুন বা ক্যাটাগরি লোড ব্যবহার করুন'
                    : 'Search products above or use Load by Category'}
                </td>
              </tr>
            ) : (
              lines.map((l, idx) => (
                <tr key={l.variation_id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                  <td className="py-2.5 px-3 opacity-60 ss-num">{idx + 1}</td>
                  <td className="py-2.5 px-3.5 min-w-[220px]">
                    <div className="font-semibold">{l.name}</div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px]">
                      {l.sku && <span className="opacity-60 font-mono">{l.sku}</span>}
                      {l.current_stock !== undefined && (
                        <span
                          className={`rounded px-1.5 py-0.2 font-semibold ss-num ${
                            l.current_stock <= 0 || l.quantity > l.current_stock
                              ? 'bg-rose-100 text-rose-700 border border-rose-200'
                              : 'bg-slate-200/80 text-slate-700'
                          }`}
                        >
                          {isBn ? `স্টক: ${l.current_stock}` : `Stock: ${l.current_stock}`}
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder={isBn ? 'লাইন নোট / সিরিয়াল...' : 'Line note / serial...'}
                      value={l.sell_line_note}
                      onChange={(e) => updateLine(idx, { sell_line_note: e.target.value })}
                      className="mt-1.5 w-full max-w-[260px] px-2.5 py-1 text-[11px] border border-slate-500/15 bg-slate-500/5 rounded-lg"
                    />
                  </td>
                  <td className="py-3 px-3">
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={l.quantity}
                      onChange={(e) => updateLine(idx, { quantity: Math.max(0.01, Number(e.target.value || 1)) })}
                      className={`w-full px-2.5 py-1.5 border rounded-lg ss-num font-semibold ${
                        l.current_stock !== undefined && (l.current_stock <= 0 || l.quantity > l.current_stock)
                          ? 'border-rose-400 bg-rose-50 text-rose-700'
                          : 'border-slate-500/20 bg-slate-500/5'
                      }`}
                    />
                  </td>
                  <td className="py-3 px-3">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={l.unit_price_before_discount}
                      onChange={(e) =>
                        updateLine(idx, { unit_price_before_discount: Math.max(0, Number(e.target.value || 0)) })
                      }
                      className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num font-medium"
                    />
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex gap-1">
                      <select
                        value={l.line_discount_type}
                        onChange={(e) =>
                          updateLine(idx, { line_discount_type: e.target.value as 'fixed' | 'percentage' })
                        }
                        className="px-1.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg"
                      >
                        <option value="fixed" className="text-slate-800">৳</option>
                        <option value="percentage" className="text-slate-800">%</option>
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={l.line_discount_amount}
                        onChange={(e) =>
                          updateLine(idx, { line_discount_amount: Math.max(0, Number(e.target.value || 0)) })
                        }
                        className="w-full px-2 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                      />
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <select
                      value={l.tax_id}
                      onChange={(e) => updateLine(idx, { tax_id: e.target.value })}
                      className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg"
                    >
                      <option value="" className="text-slate-800">None</option>
                      {taxRates.map((tr) => (
                        <option key={tr.id} value={tr.id} className="text-slate-800">
                          {tr.name} ({Number(tr.amount)}%)
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right font-bold ss-num whitespace-nowrap">
                    {formatBDT(calcSaleLineTotal(l, taxMap))}
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove item"
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
