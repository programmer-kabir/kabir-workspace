import { Layers, Loader2, Pencil, Tag, Trash2 } from 'lucide-react';
import { Can } from '../../../lib/permissions';
import type { ExpenseCategoryRow } from '../types';

interface ExpenseCategoriesTableProps {
  isBn: boolean;
  isLoading: boolean;
  pagedRows: ExpenseCategoryRow[];
  isColVisible: (key: string) => boolean;
  onEdit: (row: ExpenseCategoryRow) => void;
  onDelete: (row: ExpenseCategoryRow) => void;
}

export function ExpenseCategoriesTable({
  isBn,
  isLoading,
  pagedRows,
  isColVisible,
  onEdit,
  onDelete,
}: ExpenseCategoriesTableProps) {
  return (
    <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            {isColVisible('name') && (
              <th className="py-3.5 px-4 font-bold">{isBn ? 'খরচের বিষয়ের নাম' : 'Category Name'}</th>
            )}
            {isColVisible('code') && (
              <th className="py-3.5 px-4 font-bold">{isBn ? 'ক্যাটাগরি কোড' : 'Category Code'}</th>
            )}
            {isColVisible('parent') && (
              <th className="py-3.5 px-4 font-bold">{isBn ? 'মূল ক্যাটাগরি' : 'Parent Category'}</th>
            )}
            {isColVisible('actions') && (
              <th className="py-3.5 px-4 font-bold text-right no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={4} className="py-12 text-center opacity-60">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isBn ? 'লোড হচ্ছে...' : 'Loading categories...'}
                </span>
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={4} className="py-12 text-center opacity-55">
                {isBn ? 'কোনো খরচের ক্যাটাগরি নেই।' : 'No expense categories found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((c) => {
              const isChild = c.parent_id > 0;
              return (
                <tr key={c.id} className="hover:bg-slate-500/5 transition-colors">
                  {isColVisible('name') && (
                    <td className="py-3 px-4">
                      <div className={`flex items-center gap-2.5 ${isChild ? 'pl-4' : ''}`}>
                        <div
                          style={
                            !isChild
                              ? {
                                  backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
                                  color: 'var(--ss-accent)',
                                }
                              : undefined
                          }
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            isChild ? 'bg-sky-500/10 text-sky-600' : ''
                          }`}
                        >
                          {isChild ? <Layers className="w-4 h-4" /> : <Tag className="w-4 h-4" />}
                        </div>
                        <div>
                          <p className="font-bold text-[13px]">{isChild ? `↳ ${c.name}` : c.name}</p>
                          <p className="text-[11px] opacity-55">
                            {isChild ? (isBn ? 'সাব-ক্যাটাগরি' : 'Sub-category') : isBn ? 'মূল ক্যাটাগরি' : 'Main Category'}
                          </p>
                        </div>
                      </div>
                    </td>
                  )}

                  {isColVisible('code') && (
                    <td className="py-3 px-4 whitespace-nowrap">
                      {c.code ? (
                        <code className="px-2.5 py-1 rounded-lg bg-slate-500/10 border border-slate-500/15 font-mono text-[11px] font-bold">
                          {c.code}
                        </code>
                      ) : (
                        <span className="opacity-45">—</span>
                      )}
                    </td>
                  )}

                  {isColVisible('parent') && (
                    <td className="py-3 px-4 whitespace-nowrap">
                      {c.parent_name ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 border border-sky-500/20 text-[11px] font-semibold">
                          {c.parent_name}
                        </span>
                      ) : (
                        <span className="opacity-45">—</span>
                      )}
                    </td>
                  )}

                  {isColVisible('actions') && (
                    <td className="py-3 px-4 text-right no-print whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Can permission="expense.update">
                          <button
                            type="button"
                            onClick={() => onEdit(c)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 font-semibold transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>{isBn ? 'এডিট' : 'Edit'}</span>
                          </button>
                        </Can>
                        <Can permission="expense.delete">
                          <button
                            type="button"
                            onClick={() => onDelete(c)}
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
