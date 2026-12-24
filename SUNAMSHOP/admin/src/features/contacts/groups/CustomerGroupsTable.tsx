import { Loader2, Pencil, Percent, Tag, Trash2 } from 'lucide-react';
import { Can } from '../../../lib/permissions';
import type { GroupRow } from './customerGroupsTypes';

interface CustomerGroupsTableProps {
  isBn: boolean;
  isLoading: boolean;
  pagedGroups: GroupRow[];
  isColVisible: (key: string) => boolean;
  onEdit: (g: GroupRow) => void;
  onDelete: (g: GroupRow) => void;
}

export function CustomerGroupsTable({
  isBn,
  isLoading,
  pagedGroups,
  isColVisible,
  onEdit,
  onDelete,
}: CustomerGroupsTableProps) {
  return (
    <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            {isColVisible('name') && (
              <th className="py-3.5 px-4 font-bold">
                {isBn ? 'কাস্টমার গ্রুপের নাম' : 'Customer Group Name'}
              </th>
            )}
            {isColVisible('type') && (
              <th className="py-3.5 px-4 font-bold">
                {isBn ? 'হিসাবের ধরন' : 'Calculation Type'}
              </th>
            )}
            {isColVisible('rate') && (
              <th className="py-3.5 px-4 font-bold">
                {isBn ? 'হিসাবের হার (%)' : 'Calculation Rate (%)'}
              </th>
            )}
            {isColVisible('spg') && (
              <th className="py-3.5 px-4 font-bold">
                {isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Group'}
              </th>
            )}
            {isColVisible('actions') && (
              <th className="py-3.5 px-4 font-bold text-right no-print">
                {isBn ? 'অ্যাকশন' : 'Actions'}
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={5} className="py-12 text-center opacity-60">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isBn ? 'তালিকা লোড হচ্ছে...' : 'Loading customer groups...'}
                </span>
              </td>
            </tr>
          ) : pagedGroups.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-12 text-center opacity-55">
                {isBn ? 'কোনো কাস্টমার গ্রুপ পাওয়া যায়নি।' : 'No customer groups found.'}
              </td>
            </tr>
          ) : (
            pagedGroups.map((g) => {
              const pct = Number(g.amount || 0);
              const isDiscount = pct < 0;
              const isMarkup = pct > 0;
              const initial = (g.name || 'G').trim().charAt(0).toUpperCase();
              return (
                <tr key={g.id} className="hover:bg-slate-500/5 transition-colors">
                  {isColVisible('name') && (
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div
                          style={{
                            backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
                            color: 'var(--ss-accent)',
                          }}
                          className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0"
                        >
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[13px] truncate max-w-[260px]">{g.name}</p>
                          <p className="text-[11px] opacity-55 font-mono ss-num">
                            CG-{String(g.id).padStart(3, '0')}
                          </p>
                        </div>
                      </div>
                    </td>
                  )}

                  {isColVisible('type') && (
                    <td className="py-3 px-4 whitespace-nowrap">
                      {g.price_calculation_type === 'percentage' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 text-[11px] font-semibold">
                          <Percent className="w-3 h-3" />
                          {isBn ? 'শতাংশ ভিত্তিক' : 'Percentage'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 border border-sky-500/20 text-[11px] font-semibold">
                          <Tag className="w-3 h-3" />
                          {isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Group'}
                        </span>
                      )}
                    </td>
                  )}

                  {isColVisible('rate') && (
                    <td className="py-3 px-4 whitespace-nowrap ss-num">
                      {g.price_calculation_type === 'percentage' ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                            isDiscount
                              ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20'
                              : isMarkup
                                ? 'bg-amber-500/10 text-amber-700 border-amber-500/20'
                                : 'bg-slate-500/10 opacity-75 border-slate-500/20'
                          }`}
                        >
                          {isMarkup ? `+${pct.toFixed(2)}%` : `${pct.toFixed(2)}%`}
                          <span className="font-medium opacity-75">
                            (
                            {isDiscount
                              ? isBn
                                ? 'ডিসকাউন্ট'
                                : 'Discount'
                              : isMarkup
                                ? isBn
                                  ? 'বাড়তি'
                                  : 'Markup'
                                : isBn
                                  ? 'সমান'
                                  : 'Base'}
                            )
                          </span>
                        </span>
                      ) : (
                        <span className="opacity-45">—</span>
                      )}
                    </td>
                  )}

                  {isColVisible('spg') && (
                    <td className="py-3 px-4 whitespace-nowrap">
                      {g.selling_price_group_name ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-500/10 border border-slate-500/15 font-semibold text-[11px]">
                          <Tag className="w-3 h-3 opacity-65" />
                          {g.selling_price_group_name}
                        </span>
                      ) : (
                        <span className="opacity-45">—</span>
                      )}
                    </td>
                  )}

                  {isColVisible('actions') && (
                    <td className="py-3 px-4 text-right no-print whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Can permission="customer.update">
                          <button
                            type="button"
                            onClick={() => onEdit(g)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 font-semibold transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>{isBn ? 'এডিট' : 'Edit'}</span>
                          </button>
                        </Can>
                        <Can permission="customer.delete">
                          <button
                            type="button"
                            onClick={() => onDelete(g)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 font-semibold transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isBn ? 'ডিলিট' : 'Delete'}</span>
                          </button>
                        </Can>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
