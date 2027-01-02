import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit2, Loader2, Trash2 } from 'lucide-react';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../../components/ui/DataTableToolbar';
import { DESIGN_LABELS, type LayoutRow } from './invoiceSettingsTypes';

interface InvoiceLayoutsTabCardProps {
  isBn: boolean;
  isLoading: boolean;
  layouts: LayoutRow[];
  onDeleteRequest: (target: { type: 'layout'; id: number; name: string }) => void;
}

export function InvoiceLayoutsTabCard({
  isBn,
  isLoading,
  layouts,
  onDeleteRequest,
}: InvoiceLayoutsTabCardProps) {
  const [layoutSearch, setLayoutSearch] = useState('');
  const layoutTable = useDataTableState(25);

  const filteredLayouts = useMemo(() => {
    const q = layoutSearch.trim().toLowerCase();
    if (!q) return layouts;
    return layouts.filter((l) => {
      const label = DESIGN_LABELS.find(([k]) => k === l.design)?.[1] ?? l.design;
      return `${l.name} ${label}`.toLowerCase().includes(q);
    });
  }, [layouts, layoutSearch]);

  const paginatedLayouts = layoutTable.paginateRows(filteredLayouts);

  const layoutColumns = [
    { key: 'name', label: 'Layout Name' },
    { key: 'design', label: 'Design' },
  ];

  return (
    <div className="space-y-4">
      <DataTableToolbar
        search={layoutSearch}
        onSearchChange={(val) => {
          setLayoutSearch(val);
          layoutTable.setPage(1);
        }}
        pageSize={layoutTable.pageSize}
        onPageSizeChange={(n) => {
          layoutTable.setPageSize(n);
          layoutTable.setPage(1);
        }}
        columns={layoutColumns}
        hiddenColumns={layoutTable.hiddenCols}
        onToggleColumn={layoutTable.toggleColumn}
        searchPlaceholder={
          isBn ? 'লেআউটের নাম বা ডিজাইন খুঁজুন...' : 'Search layout name or design...'
        }
        exportConfig={{
          filename: 'invoice-layouts',
          title: 'Invoice Layouts',
          headers: ['Layout Name', 'Design', 'Default'],
          rows: filteredLayouts.map((l) => [
            l.name,
            DESIGN_LABELS.find(([k]) => k === l.design)?.[1] ?? l.design,
            l.is_default ? 'Yes' : 'No',
          ]),
        }}
      />

      <div className="overflow-x-auto rounded-xl border border-slate-500/15">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-500/8 text-slate-600 border-b border-slate-500/15 uppercase tracking-wider text-[10px]">
              {layoutTable.isColVisible('name') && (
                <th className="py-3 px-3.5 font-semibold">Layout Name</th>
              )}
              {layoutTable.isColVisible('design') && (
                <th className="py-3 px-3 font-semibold">Design</th>
              )}
              <th className="py-3 px-3.5 font-semibold text-right no-print">
                {isBn ? 'অ্যাকশন' : 'Action'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={3} className="py-12 text-center text-slate-500">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isBn ? 'লোড হচ্ছে...' : 'Loading invoice layouts...'}</span>
                  </div>
                </td>
              </tr>
            ) : paginatedLayouts.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-12 text-center text-slate-500">
                  {isBn ? 'কোনো ইনভয়েস লেআউট পাওয়া যায়নি।' : 'No invoice layouts found.'}
                </td>
              </tr>
            ) : (
              paginatedLayouts.map((l) => {
                const designLabel =
                  DESIGN_LABELS.find(([k]) => k === l.design)?.[1] ?? l.design;
                return (
                  <tr key={l.id} className="hover:bg-slate-500/5 transition-colors">
                    {layoutTable.isColVisible('name') && (
                      <td className="py-3 px-3.5 font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <span>{l.name}</span>
                          {Boolean(l.is_default) && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 text-[10px] font-semibold">
                              {isBn ? 'ডিফল্ট' : 'Default'}
                            </span>
                          )}
                        </div>
                      </td>
                    )}
                    {layoutTable.isColVisible('design') && (
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-indigo-500/10 text-indigo-700 text-[11px] font-medium">
                          {designLabel}
                        </span>
                      </td>
                    )}
                    <td className="py-3 px-3.5 text-right no-print">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <Link
                          to={`/invoice-layouts/${l.id}/edit`}
                          aria-label={`Edit invoice layout ${l.name}`}
                          title={`Edit ${l.name}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-medium transition"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>{isBn ? 'এডিট' : 'Edit'}</span>
                        </Link>
                        {!l.is_default && (
                          <button
                            type="button"
                            onClick={() =>
                              onDeleteRequest({ type: 'layout', id: l.id, name: l.name })
                            }
                            aria-label={`Delete invoice layout ${l.name}`}
                            title={`Delete ${l.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 font-medium transition cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <DataTablePagination
        total={filteredLayouts.length}
        page={layoutTable.page}
        pageSize={layoutTable.pageSize}
        onPageChange={layoutTable.setPage}
      />
    </div>
  );
}
