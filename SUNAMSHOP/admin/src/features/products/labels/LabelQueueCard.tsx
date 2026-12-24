import type { Dispatch, SetStateAction } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { SelectField } from '../../../components/ui/SelectField';
import type { LabelCandidate, LabelRow } from './printLabelsTypes';

interface LabelQueueCardProps {
  isBn: boolean;
  q: string;
  setQ: (val: string) => void;
  searchItems: LabelCandidate[];
  priceGroups: { id: number; name: string }[];
  rows: LabelRow[];
  setRows: Dispatch<SetStateAction<LabelRow[]>>;
  onAddItem: (item: LabelCandidate) => void;
}

export function LabelQueueCard({
  isBn,
  q,
  setQ,
  searchItems,
  priceGroups,
  rows,
  setRows,
  onAddItem,
}: LabelQueueCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <div className="relative">
        <Search className="w-4 h-4 opacity-45 absolute left-3.5 top-3" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={
            isBn
              ? 'লেবেল প্রিন্ট করতে পণ্যের নাম বা SKU কোড লিখুন...'
              : 'Search product name or SKU to add to label queue...'
          }
          className="w-full pl-10 pr-4 py-2.5 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl focus:outline-none"
        />

        {q && searchItems.length > 0 && (
          <div
            style={{
              backgroundColor: 'var(--ss-card-bg)',
              color: 'var(--ss-text-primary)',
            }}
            className="absolute left-0 right-0 top-full mt-1.5 z-30 border border-slate-500/20 rounded-xl shadow-lg divide-y divide-slate-500/12 max-h-56 overflow-y-auto ss-thin-scroll text-xs"
          >
            {searchItems.map((item) => (
              <button
                key={item.variation_id}
                type="button"
                onClick={() => onAddItem(item)}
                className="w-full text-left px-3.5 py-2.5 hover:bg-slate-500/8 flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <span className="font-semibold">{item.product_name}</span>{' '}
                  <code className="px-1.5 py-0.5 rounded bg-slate-500/10 font-mono text-[11px] opacity-80">
                    {item.sub_sku}
                  </code>
                </div>
                <span
                  style={{ color: 'var(--ss-accent)' }}
                  className="inline-flex items-center gap-1 font-bold shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              <th className="py-3 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>
              <th className="py-3 px-3.5 font-bold w-48">
                {isBn ? 'স্টিকার সংখ্যা (Qty)' : 'No. of Labels'}
              </th>
              <th className="py-3 px-3.5 font-bold w-64">
                {isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Group'}
              </th>
              <th className="py-3 px-3.5 font-bold text-right w-20">
                {isBn ? 'অপসারণ' : 'Remove'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-10 text-center opacity-50">
                  {isBn
                    ? 'উপরের সার্চ বক্স থেকে পণ্য খুঁজে লেবেল লিস্টে যোগ করুন।'
                    : 'Search and select products above to build your label queue.'}
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr
                  key={r.variation_id}
                  className="even:bg-slate-500/[0.025] hover:bg-slate-500/5 transition-colors"
                >
                  <td className="py-3 px-4">
                    <div className="font-semibold">{r.product_name}</div>
                    <code className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[11px] opacity-75">
                      {r.sub_sku}
                    </code>
                  </td>
                  <td className="py-3 px-3.5">
                    <input
                      type="number"
                      min={1}
                      value={r.qty}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((x) =>
                            x.variation_id === r.variation_id
                              ? { ...x, qty: Math.max(1, Number(e.target.value || 1)) }
                              : x
                          )
                        )
                      }
                      className="w-28 px-3 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num font-semibold"
                    />
                  </td>
                  <td className="py-3 px-3.5">
                    <SelectField
                      size="sm"
                      searchable={false}
                      value={r.price_group_id}
                      onChange={(val) =>
                        setRows((prev) =>
                          prev.map((x) =>
                            x.variation_id === r.variation_id ? { ...x, price_group_id: val } : x
                          )
                        )
                      }
                      options={[
                        {
                          value: '',
                          label: isBn ? 'ডিফল্ট বিক্রয়মূল্য' : 'Default Selling Price',
                        },
                        ...priceGroups.map((pg) => ({
                          value: String(pg.id),
                          label: pg.name,
                        })),
                      ]}
                    />
                  </td>
                  <td className="py-3 px-3.5 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setRows((prev) => prev.filter((x) => x.variation_id !== r.variation_id))
                      }
                      className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                      title={isBn ? 'সরান' : 'Remove'}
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
    </div>
  );
}
