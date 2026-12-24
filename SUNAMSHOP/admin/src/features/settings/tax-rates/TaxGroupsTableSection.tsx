import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';
import { buildGroupExportConfig, getGroupColumns, type TaxRow } from './taxRatesTypes';

interface TaxGroupsTableSectionProps {
  isBn: boolean;
  isLoading: boolean;
  filteredGroups: TaxRow[];
  paginatedGroups: TaxRow[];
  search: string;
  onSearchChange: (val: string) => void;
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (n: number) => void;
  hiddenCols: string[];
  toggleColumn: (k: string) => void;
  isColVisible: (k: string) => boolean;
  onAdd: () => void;
  onEdit: (g: TaxRow) => void;
  onDelete: (g: TaxRow) => void;
}

export function TaxGroupsTableSection({
  isBn,
  isLoading,
  filteredGroups,
  paginatedGroups,
  search,
  onSearchChange,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  hiddenCols,
  toggleColumn,
  isColVisible,
  onAdd,
  onEdit,
  onDelete,
}: TaxGroupsTableSectionProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-500/12 pb-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Tax groups (Combination of multiple taxes)</h2>
          <p className="text-[11px] text-slate-500">
            {isBn
              ? 'একাধিক করের সমন্বয়ে গঠিত কম্বো ট্যাক্স গ্রুপ'
              : 'Combined tax rates composed of multiple sub-taxes'}
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-2xs hover:opacity-95 transition cursor-pointer"
          style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
        >
          <Plus className="w-3.5 h-3.5" /> {isBn ? 'যোগ করুন' : 'Add'}
        </button>
      </div>

      <DataTableToolbar
        search={search}
        onSearchChange={onSearchChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        columns={getGroupColumns(isBn)}
        hiddenColumns={hiddenCols}
        onToggleColumn={toggleColumn}
        searchPlaceholder={isBn ? 'গ্রুপ নাম বা সাব-ট্যাক্স খুঁজুন...' : 'Search tax group or sub-tax...'}
        exportConfig={buildGroupExportConfig(filteredGroups)}
      />

      <div className="overflow-x-auto rounded-xl border border-slate-500/15">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-500/15 bg-slate-500/8 text-slate-600 uppercase tracking-wider text-[10px]">
              {isColVisible('name') && <th className="py-3 px-3.5 font-semibold">{isBn ? 'নাম' : 'Name'}</th>}
              {isColVisible('rate') && <th className="py-3 px-3 font-semibold">Tax Rate %</th>}
              {isColVisible('sub_taxes') && <th className="py-3 px-3 font-semibold">Sub taxes</th>}
              <th className="py-3 px-3.5 font-semibold text-right no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={4} className="py-10 text-center text-slate-500">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isBn ? 'লোড হচ্ছে...' : 'Loading tax groups...'}</span>
                  </div>
                </td>
              </tr>
            ) : paginatedGroups.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-10 text-center text-slate-500">
                  {isBn ? 'এখনো কোনো ট্যাক্স গ্রুপ তৈরি করা হয়নি।' : 'No tax groups configured yet.'}
                </td>
              </tr>
            ) : (
              paginatedGroups.map((g) => (
                <tr key={g.id} className="hover:bg-slate-500/5 transition-colors">
                  {isColVisible('name') && <td className="py-3 px-3.5 font-semibold text-slate-900">{g.name}</td>}
                  {isColVisible('rate') && (
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-indigo-500/12 text-indigo-700 font-semibold text-[11px]">
                        {Number(g.amount)}%
                      </span>
                    </td>
                  )}
                  {isColVisible('sub_taxes') && (
                    <td className="py-3 px-3">
                      {g.sub_tax_names.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {g.sub_tax_names.map((subName) => (
                            <span
                              key={subName}
                              className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-700 text-[11px] font-medium"
                            >
                              {subName}
                            </span>
                          ))}
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                  )}
                  <td className="py-3 px-3.5 text-right no-print">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEdit(g)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-medium transition cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" /> {isBn ? 'এডিট' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(g)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 font-medium transition cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> {isBn ? 'ডিলিট' : 'Delete'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <DataTablePagination total={filteredGroups.length} page={page} pageSize={pageSize} onPageChange={onPageChange} />
    </div>
  );
}
