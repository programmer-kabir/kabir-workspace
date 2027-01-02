import React from 'react';
import { Layers, Plus, Trash2 } from 'lucide-react';
import { SelectField } from '../../../components/ui/SelectField';
import type { ExpenseCategoryRow, ExpenseDetailLine } from '../types';

interface ExpenseLinesSectionProps {
  isBn: boolean;
  lines: ExpenseDetailLine[];
  setLines: React.Dispatch<React.SetStateAction<ExpenseDetailLine[]>>;
  parents: ExpenseCategoryRow[];
  subs: ExpenseCategoryRow[];
}

export function ExpenseLinesSection({
  isBn,
  lines,
  setLines,
  parents,
  subs,
}: ExpenseLinesSectionProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 p-4 sm:p-5 shadow-2xs space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 opacity-70" />
          <h2 className="text-sm font-bold">{isBn ? 'খরচের বিস্তারিত সারি' : 'Expense Details'}</h2>
        </div>
        <button
          type="button"
          onClick={() =>
            setLines((prev) => [
              ...prev,
              { expense_category_id: '', sub_category_id: '', note: '', amount: '0' },
            ])
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/10 text-sky-700 font-semibold hover:bg-sky-500/20 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isBn ? 'নতুন সারি যোগ করুন' : 'Add Expense Line'}</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-500/15">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              <th className="py-3 px-3 font-bold min-w-[170px]">{isBn ? 'খরচের ক্যাটাগরি' : 'Expense Category'}</th>
              <th className="py-3 px-3 font-bold min-w-[160px]">{isBn ? 'সাব-ক্যাটাগরি' : 'Sub Category'}</th>
              <th className="py-3 px-3 font-bold min-w-[160px]">{isBn ? 'নোট' : 'Note'}</th>
              <th className="py-3 px-3 font-bold w-36">{isBn ? 'টাকার পরিমাণ' : 'Amount'}</th>
              <th className="py-3 px-2 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {lines.map((line, idx) => {
              const filteredSubs = subs.filter(
                (s) => !line.expense_category_id || String(s.parent_id) === line.expense_category_id
              );
              return (
                <tr key={idx} className="align-top">
                  <td className="py-2.5 px-2.5">
                    <SelectField
                      size="sm"
                      value={line.expense_category_id}
                      onChange={(val) =>
                        setLines((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, expense_category_id: val, sub_category_id: '' } : x
                          )
                        )
                      }
                      placeholder={isBn ? 'বাছাই করুন' : 'Select category'}
                      options={[
                        { value: '', label: isBn ? '— বাছাই করুন —' : '— Select —' },
                        ...parents.map((p) => ({ value: String(p.id), label: p.name })),
                      ]}
                    />
                  </td>
                  <td className="py-2.5 px-2.5">
                    <SelectField
                      size="sm"
                      value={line.sub_category_id}
                      onChange={(val) =>
                        setLines((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, sub_category_id: val } : x))
                        )
                      }
                      placeholder={isBn ? 'কোনোটিই নয়' : 'None'}
                      options={[
                        { value: '', label: isBn ? 'কোনোটিই নয়' : 'None' },
                        ...filteredSubs.map((s) => ({ value: String(s.id), label: s.name })),
                      ]}
                    />
                  </td>
                  <td className="py-2.5 px-2.5">
                    <input
                      value={line.note}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, note: e.target.value } : x))
                        )
                      }
                      placeholder={isBn ? 'সংক্ষিপ্ত বিবরণ...' : 'Line note...'}
                      className="w-full px-3 py-2 border border-slate-500/20 rounded-xl text-xs"
                    />
                  </td>
                  <td className="py-2.5 px-2.5">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={line.amount}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, amount: e.target.value } : x))
                        )
                      }
                      className="w-full px-3 py-2 border border-slate-500/20 rounded-xl font-bold text-right ss-num text-xs"
                    />
                  </td>
                  <td className="py-2.5 px-2 text-right">
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        title={isBn ? 'সারি মুছুন' : 'Remove row'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
