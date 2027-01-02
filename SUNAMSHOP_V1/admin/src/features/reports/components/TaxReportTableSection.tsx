import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';

export type TaxTabKey = 'input' | 'output' | 'expense';

interface TaxReportTableSectionProps {
  isBn: boolean;
  isLoading: boolean;
  tab: TaxTabKey;
  onTabChange: (tab: TaxTabKey) => void;
  search: string;
  onSearchChange: (val: string) => void;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  page: number;
  onPageChange: (page: number) => void;
  hiddenCols: string[];
  toggleColumn: (key: string) => void;
  isColVisible: (key: string) => boolean;
  filteredRows: Record<string, unknown>[];
  pagedRows: Record<string, unknown>[];
}

export function TaxReportTableSection({
  isBn,
  isLoading,
  tab,
  onTabChange,
  search,
  onSearchChange,
  pageSize,
  onPageSizeChange,
  page,
  onPageChange,
  hiddenCols,
  toggleColumn,
  isColVisible,
  filteredRows,
  pagedRows,
}: TaxReportTableSectionProps) {
  const columns = [
    { key: 'date', label: isBn ? 'তারিখ' : 'Date' },
    { key: 'ref', label: isBn ? 'রেফারেন্স / চালান নং' : 'Ref / Invoice' },
    { key: 'contact', label: isBn ? 'কন্টাক্ট' : 'Contact' },
    { key: 'method', label: isBn ? 'পেমেন্টের মাধ্যম' : 'Payment Method' },
    { key: 'tax', label: isBn ? 'ট্যাক্স' : 'Tax' },
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4 text-xs">
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/12">
        {(
          [
            ['output', isBn ? 'আউটপুট ট্যাক্স (বিক্রয়)' : 'Output Tax (Sales)'],
            ['input', isBn ? 'ইনপুট ট্যাক্স (ক্রয়)' : 'Input Tax (Purchase)'],
            ['expense', isBn ? 'খরচের ট্যাক্স' : 'Expense Tax'],
          ] as const
        ).map(([k, label]) => {
          const active = tab === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => onTabChange(k)}
              style={
                active
                  ? {
                      backgroundColor: 'var(--ss-accent)',
                      color: 'var(--ss-sidebar-active-text)',
                    }
                  : undefined
              }
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                active ? 'shadow-2xs' : 'opacity-70 hover:opacity-100 hover:bg-slate-500/10'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <DataTableToolbar
        search={search}
        onSearchChange={onSearchChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        columns={columns}
        hiddenColumns={hiddenCols}
        onToggleColumn={toggleColumn}
        searchPlaceholder={isBn ? 'চালান নং বা কন্টাক্ট খুঁজুন...' : 'Search ref or contact...'}
        exportConfig={{
          filename: `tax-${tab}`,
          title: isBn ? 'করের রিপোর্ট' : 'Tax Report',
          headers: ['Date', 'Ref / Invoice', 'Contact', 'Method', 'Tax', 'Total'],
          rows: filteredRows.map((r) => [
            formatBDDateTime(String(r.transaction_date ?? '')).full,
            String(r.invoice_no ?? r.ref_no ?? '-'),
            String(r.contact_name ?? '-'),
            String(r.payment_methods ?? '-'),
            Number(r.tax_amount ?? 0),
            Number(r.final_total ?? 0),
          ]),
        }}
      />

      <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              {isColVisible('date') && <th className="py-3.5 px-4 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
              {isColVisible('ref') && <th className="py-3.5 px-4 font-bold">{isBn ? 'রেফারেন্স / চালান নং' : 'Ref / Invoice No'}</th>}
              {isColVisible('contact') && <th className="py-3.5 px-4 font-bold">{isBn ? 'কন্টাক্ট' : 'Contact'}</th>}
              {isColVisible('method') && <th className="py-3.5 px-4 font-bold">{isBn ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}</th>}
              {isColVisible('tax') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'ট্যাক্স' : 'Tax'}</th>}
              {isColVisible('total') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="py-12 text-center opacity-60">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {isBn ? 'লোড হচ্ছে...' : 'Loading tax entries...'}
                  </span>
                </td>
              </tr>
            ) : pagedRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center opacity-55">
                  {isBn ? 'কোনো ট্যাক্স এন্ট্রি নেই।' : 'No tax entries found.'}
                </td>
              </tr>
            ) : (
              pagedRows.map((r, idx) => {
                const dt = formatBDDateTime(String(r.transaction_date ?? ''));
                return (
                  <tr key={idx} className="hover:bg-slate-500/5 transition-colors">
                    {isColVisible('date') && (
                      <td className="py-3 px-4 whitespace-nowrap ss-num">
                        <div className="font-semibold">{dt.date}</div>
                        {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                      </td>
                    )}
                    {isColVisible('ref') && (
                      <td className="py-3 px-4 whitespace-nowrap">
                        <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                          {String(r.invoice_no ?? r.ref_no ?? '-')}
                        </code>
                      </td>
                    )}
                    {isColVisible('contact') && (
                      <td className="py-3 px-4 font-semibold">
                        {r.contact_id ? (
                          <Link
                            to={`/contacts/${String(r.contact_type) === 'supplier' ? 'suppliers' : 'customers'}?details=${String(r.contact_id)}`}
                            style={{ color: 'var(--ss-accent)' }}
                            className="hover:underline"
                          >
                            {String(r.contact_name ?? '—')}
                          </Link>
                        ) : (
                          String(r.contact_name ?? '—')
                        )}
                      </td>
                    )}
                    {isColVisible('method') && <td className="py-3 px-4">{String(r.payment_methods ?? '—')}</td>}
                    {isColVisible('tax') && (
                      <td className="py-3 px-4 text-right font-bold ss-num">
                        {formatBDT(Number(r.tax_amount ?? 0))}
                      </td>
                    )}
                    {isColVisible('total') && (
                      <td className="py-3 px-4 text-right ss-num">{formatBDT(Number(r.final_total ?? 0))}</td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <DataTablePagination
        total={filteredRows.length}
        pageSize={pageSize}
        page={page}
        onPageChange={onPageChange}
      />
    </div>
  );
}
