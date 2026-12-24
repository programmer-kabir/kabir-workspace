import { useMemo, useState } from 'react';
import { Edit2, Loader2, Trash2 } from 'lucide-react';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../../components/ui/DataTableToolbar';
import { formatSchemePreview, type SchemeRow } from './invoiceSettingsTypes';

interface InvoiceSchemesTableCardProps {
  isBn: boolean;
  isLoading: boolean;
  schemes: SchemeRow[];
  onEdit: (scheme: SchemeRow) => void;
  onDeleteRequest: (target: { type: 'scheme'; id: number; name: string }) => void;
}

export function InvoiceSchemesTableCard({
  isBn,
  isLoading,
  schemes,
  onEdit,
  onDeleteRequest,
}: InvoiceSchemesTableCardProps) {
  const [schemeSearch, setSchemeSearch] = useState('');
  const schemeTable = useDataTableState(25);

  const filteredSchemes = useMemo(() => {
    const q = schemeSearch.trim().toLowerCase();
    if (!q) return schemes;
    return schemes.filter((s) =>
      `${s.name} ${s.prefix} ${formatSchemePreview(s)}`.toLowerCase().includes(q)
    );
  }, [schemes, schemeSearch]);

  const paginatedSchemes = schemeTable.paginateRows(filteredSchemes);

  const schemeColumns = [
    { key: 'name', label: isBn ? 'নাম' : 'Name' },
    { key: 'prefix', label: 'Prefix' },
    { key: 'preview', label: isBn ? 'নমুনা' : 'Preview' },
    { key: 'start_from', label: 'Start from' },
    { key: 'invoice_count', label: 'Invoice Count' },
    { key: 'digits', label: 'Number of digits' },
  ];

  return (
    <div className="space-y-4">
      <DataTableToolbar
        search={schemeSearch}
        onSearchChange={(val) => {
          setSchemeSearch(val);
          schemeTable.setPage(1);
        }}
        pageSize={schemeTable.pageSize}
        onPageSizeChange={(n) => {
          schemeTable.setPageSize(n);
          schemeTable.setPage(1);
        }}
        columns={schemeColumns}
        hiddenColumns={schemeTable.hiddenCols}
        onToggleColumn={schemeTable.toggleColumn}
        searchPlaceholder={
          isBn ? 'স্কিমের নাম বা প্রিফিক্স খুঁজুন...' : 'Search scheme name or prefix...'
        }
        exportConfig={{
          filename: 'invoice-schemes',
          title: 'Invoice Schemes',
          headers: ['Name', 'Prefix', 'Preview', 'Start from', 'Invoice Count', 'Digits', 'Default'],
          rows: filteredSchemes.map((s) => [
            s.name,
            s.scheme_type === 'year' ? `${new Date().getFullYear()}-` : s.prefix || '-',
            `#${formatSchemePreview(s)}`,
            s.start_number,
            s.invoice_count,
            s.total_digits,
            s.is_default ? 'Yes' : 'No',
          ]),
        }}
      />

      <div className="overflow-x-auto rounded-xl border border-slate-500/15">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-500/8 text-slate-600 border-b border-slate-500/15 uppercase tracking-wider text-[10px]">
              {schemeTable.isColVisible('name') && (
                <th className="py-3 px-3.5 font-semibold">{isBn ? 'নাম' : 'Name'}</th>
              )}
              {schemeTable.isColVisible('prefix') && (
                <th className="py-3 px-3 font-semibold">Prefix</th>
              )}
              {schemeTable.isColVisible('preview') && (
                <th className="py-3 px-3 font-semibold">{isBn ? 'নমুনা' : 'Preview'}</th>
              )}
              {schemeTable.isColVisible('start_from') && (
                <th className="py-3 px-3 font-semibold">Start from</th>
              )}
              {schemeTable.isColVisible('invoice_count') && (
                <th className="py-3 px-3 font-semibold">Invoice Count</th>
              )}
              {schemeTable.isColVisible('digits') && (
                <th className="py-3 px-3 font-semibold">Number of digits</th>
              )}
              <th className="py-3 px-3.5 font-semibold text-right no-print">
                {isBn ? 'অ্যাকশন' : 'Action'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-500">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isBn ? 'লোড হচ্ছে...' : 'Loading invoice schemes...'}</span>
                  </div>
                </td>
              </tr>
            ) : paginatedSchemes.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-500">
                  {isBn ? 'কোনো ইনভয়েস স্কিম পাওয়া যায়নি।' : 'No invoice schemes found.'}
                </td>
              </tr>
            ) : (
              paginatedSchemes.map((s) => (
                <tr key={s.id} className="hover:bg-slate-500/5 transition-colors">
                  {schemeTable.isColVisible('name') && (
                    <td className="py-3 px-3.5 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <span>{s.name}</span>
                        {Boolean(s.is_default) && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 text-[10px] font-semibold">
                            {isBn ? 'ডিফল্ট' : 'Default'}
                          </span>
                        )}
                      </div>
                    </td>
                  )}
                  {schemeTable.isColVisible('prefix') && (
                    <td className="py-3 px-3 font-mono text-slate-700">
                      {s.scheme_type === 'year'
                        ? `${new Date().getFullYear()}-`
                        : s.prefix || '—'}
                    </td>
                  )}
                  {schemeTable.isColVisible('preview') && (
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-semibold">
                        #{formatSchemePreview(s)}
                      </span>
                    </td>
                  )}
                  {schemeTable.isColVisible('start_from') && (
                    <td className="py-3 px-3 text-slate-700">{s.start_number}</td>
                  )}
                  {schemeTable.isColVisible('invoice_count') && (
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-800 font-semibold text-[11px]">
                        {s.invoice_count}
                      </span>
                    </td>
                  )}
                  {schemeTable.isColVisible('digits') && (
                    <td className="py-3 px-3 text-slate-700">{s.total_digits}</td>
                  )}
                  <td className="py-3 px-3.5 text-right no-print">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEdit(s)}
                        aria-label={`Edit invoice scheme ${s.name}`}
                        title={`Edit ${s.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-medium transition cursor-pointer"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>{isBn ? 'এডিট' : 'Edit'}</span>
                      </button>
                      {!s.is_default && (
                        <button
                          type="button"
                          onClick={() =>
                            onDeleteRequest({ type: 'scheme', id: s.id, name: s.name })
                          }
                          aria-label={`Delete invoice scheme ${s.name}`}
                          title={`Delete ${s.name}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 font-medium transition cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <DataTablePagination
        total={filteredSchemes.length}
        page={schemeTable.page}
        pageSize={schemeTable.pageSize}
        onPageChange={schemeTable.setPage}
      />
    </div>
  );
}
