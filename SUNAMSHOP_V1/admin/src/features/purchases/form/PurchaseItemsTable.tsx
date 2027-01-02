import type { Dispatch, SetStateAction } from 'react';
import { Trash2 } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import type { PurchaseLine } from './purchaseFormTypes';

interface PurchaseItemsTableProps {
  isBn: boolean;
  status: string;
  lines: PurchaseLine[];
  setLines: Dispatch<SetStateAction<PurchaseLine[]>>;
}

export function PurchaseItemsTable({ isBn, status, lines, setLines }: PurchaseItemsTableProps) {
  const updateField = (variationId: number, field: keyof PurchaseLine, value: number | string) => {
    setLines((p) => p.map((x) => (x.variation_id === variationId ? { ...x, [field]: value } : x)));
  };

  return (
    <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            <th className="py-3 px-3 font-bold w-10">#</th>
            <th className="py-3 px-3.5 font-bold">{isBn ? 'পণ্যের নাম' : 'Product Name'}</th>
            <th className="py-3 px-3.5 font-bold">{isBn ? 'ক্রয়ের পরিমাণ' : 'Quantity'}</th>
            <th className="py-3 px-3.5 font-bold">{isBn ? 'ক্রয় মূল্য' : 'Unit Cost'}</th>
            <th className="py-3 px-3.5 font-bold">{isBn ? 'ডিসকাউন্ট (%)' : 'Discount (%)'}</th>
            <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'সারির মোট' : 'Line Total'}</th>
            <th className="py-3 px-3.5 font-bold">{isBn ? 'বিক্রয় মূল্য' : 'Sell Price'}</th>
            <th className="py-3 px-3.5 font-bold">{isBn ? 'লট / বক্স / কোড' : 'Lot / Box / Code'}</th>
            <th className="py-3 px-2.5 w-10"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {lines.length === 0 ? (
            <tr>
              <td colSpan={9} className="py-10 text-center opacity-50">
                {isBn
                  ? 'উপরের সার্চ বক্স থেকে পণ্য খুঁজে যোগ করুন অথবা + New Product ব্যবহার করুন।'
                  : 'Search products above or click New Product to add items.'}
              </td>
            </tr>
          ) : (
            lines.map((l, idx) => {
              const netUnit = l.purchase_price * (1 - l.discount_percent / 100);
              const rowTotal = l.quantity * netUnit;
              return (
                <tr
                  key={l.variation_id}
                  className="even:bg-slate-500/[0.025] hover:bg-slate-500/5 transition-colors"
                >
                  <td className="py-2.5 px-3 opacity-60 ss-num">{idx + 1}</td>
                  <td className="py-2.5 px-3.5">
                    <div className="font-semibold">{l.name}</div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] opacity-85 ss-num mt-0.5">
                      <span className="opacity-65">{l.sku}</span>
                      {l.current_stock !== undefined && (
                        <>
                          <span className="rounded bg-slate-200/80 px-1.5 py-0.2 font-semibold text-slate-700">
                            {isBn ? `আগের স্টক: ${l.current_stock}` : `In Stock: ${l.current_stock}`}
                          </span>
                          {status === 'received' && (
                            <span className="rounded bg-emerald-100 px-1.5 py-0.2 font-bold text-emerald-800">
                              {isBn
                                ? `মোট হবে: ${l.current_stock + Number(l.quantity || 0)}`
                                : `After: ${l.current_stock + Number(l.quantity || 0)}`}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3.5">
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={l.quantity}
                      onChange={(e) => updateField(l.variation_id, 'quantity', Number(e.target.value))}
                      className="w-24 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                    />
                  </td>
                  <td className="py-2.5 px-3.5">
                    <input
                      type="number"
                      step="any"
                      value={l.purchase_price}
                      onChange={(e) =>
                        updateField(l.variation_id, 'purchase_price', Number(e.target.value))
                      }
                      className="w-28 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                    />
                  </td>
                  <td className="py-2.5 px-3.5">
                    <input
                      type="number"
                      step="any"
                      value={l.discount_percent}
                      onChange={(e) =>
                        updateField(l.variation_id, 'discount_percent', Number(e.target.value))
                      }
                      className="w-20 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                    />
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                    {formatBDT(rowTotal)}
                  </td>
                  <td className="py-2.5 px-3.5">
                    <input
                      type="number"
                      step="any"
                      value={l.sell_price}
                      onChange={(e) => updateField(l.variation_id, 'sell_price', Number(e.target.value))}
                      className="w-28 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                    />
                  </td>
                  <td className="py-2.5 px-3.5">
                    <input
                      type="text"
                      value={l.lot_number ?? ''}
                      onChange={(e) => updateField(l.variation_id, 'lot_number', e.target.value)}
                      placeholder={isBn ? 'ঐচ্ছিক' : 'Lot #'}
                      className="w-28 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                    />
                  </td>
                  <td className="py-2.5 px-2.5 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setLines((p) => p.filter((x) => x.variation_id !== l.variation_id))
                      }
                      className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                      title={isBn ? 'সরান' : 'Remove item'}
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
  );
}
