import type { Dispatch, SetStateAction } from 'react';
import { Trash2 } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { ProductSearchBox, type SearchProductItem } from '../../../components/ui/ProductSearchBox';
import type { StockTransferLine } from './stockTransfersTypes';

interface StockTransferItemsCardProps {
  isBn: boolean;
  fromLoc: string;
  lines: StockTransferLine[];
  setLines: Dispatch<SetStateAction<StockTransferLine[]>>;
  onAddItem: (item: SearchProductItem) => void;
  shipping: string;
  setShipping: (val: string) => void;
  note: string;
  setNote: (val: string) => void;
  itemsSubTotal: number;
  total: number;
}

export function StockTransferItemsCard({
  isBn,
  fromLoc,
  lines,
  setLines,
  onAddItem,
  shipping,
  setShipping,
  note,
  setNote,
  itemsSubTotal,
  total,
}: StockTransferItemsCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4 text-xs">
      <ProductSearchBox
        locationId={Number(fromLoc || 0)}
        disabled={!fromLoc}
        placeholder={
          fromLoc
            ? isBn
              ? 'ট্রান্সফারের জন্য পণ্যের নাম বা SKU লিখুন...'
              : 'Search products by name or SKU...'
            : isBn
              ? 'প্রথমে উৎস শাখা সিলেক্ট করুন'
              : 'Select source location first'
        }
        onSelect={onAddItem}
      />

      <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80">
            <tr>
              <th className="py-3 px-4 font-bold">{isBn ? 'পণ্য' : 'Product'}</th>
              <th className="py-3 px-3.5 font-bold w-32">{isBn ? 'পরিমাণ' : 'Quantity'}</th>
              <th className="py-3 px-3.5 font-bold w-36">{isBn ? 'একক মূল্য' : 'Unit Cost'}</th>
              <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'সাবটোটাল' : 'Subtotal'}</th>
              <th className="py-3 px-3 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {lines.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center opacity-50">
                  {isBn
                    ? 'উপরের সার্চ বক্স থেকে পণ্য খুঁজে ট্রান্সফার লিস্টে যোগ করুন'
                    : 'Search and select products above to add transfer items'}
                </td>
              </tr>
            ) : (
              lines.map((l) => (
                <tr
                  key={l.variation_id}
                  className="even:bg-slate-500/[0.025] hover:bg-slate-500/5 transition-colors"
                >
                  <td className="py-2.5 px-4 font-semibold">{l.name}</td>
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
                      className="w-24 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                    />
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
                  <td className="py-2.5 px-3.5 text-right font-bold ss-num">
                    {formatBDT(l.quantity * l.unit_price)}
                  </td>
                  <td className="py-2.5 px-3 text-right">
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
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-3 border-t border-slate-500/12 items-end">
        <div className="md:col-span-3">
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ডেলিভারি / পরিবহন খরচ' : 'Shipping Charges'}
          </label>
          <input
            type="number"
            step="any"
            value={shipping}
            onChange={(e) => setShipping(e.target.value)}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div className="md:col-span-5">
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'অতিরিক্ত নোট' : 'Additional Notes'}
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={isBn ? 'ট্রান্সফার সংক্রান্ত নোট...' : 'Optional transfer remarks...'}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
          />
        </div>

        <div className="md:col-span-4 rounded-xl bg-slate-500/6 border border-slate-500/15 p-3.5 flex items-center justify-between ss-num">
          <div>
            <span className="block text-[11px] opacity-60">
              {isBn ? 'আইটেম মোট:' : 'Items Subtotal:'} {formatBDT(itemsSubTotal)}
            </span>
            <span className="font-bold text-sm">{isBn ? 'সর্বমোট:' : 'Grand Total:'}</span>
          </div>
          <span style={{ color: 'var(--ss-accent)' }} className="text-lg font-extrabold">
            {formatBDT(total)}
          </span>
        </div>
      </div>
    </div>
  );
}
