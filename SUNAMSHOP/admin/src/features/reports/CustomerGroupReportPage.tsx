import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Layers, Loader2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import {
  DataTablePagination,
  DataTableToolbar,
  exportRowsToCsv,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { ReportShell } from './ReportLayout';

export function CustomerGroupReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);

  const { data, isLoading } = useQuery({
    queryKey: ['report-customer-group', locationId, startDate, endDate],
    queryFn: () =>
      apiRequest<{ groups: { id: number; group_name: string; invoice_count: number; total_sell: string }[] }>(
        `/reports/customer-group?${qs.toString()}`
      ),
  });

  const rows = useMemo(() => {
    const all = data?.groups ?? [];
    const q = search.trim().toLowerCase();
    return q ? all.filter((g) => g.group_name.toLowerCase().includes(q)) : all;
  }, [data, search]);

  const pagedRows = paginateRows(rows);

  const columns = [
    { key: 'group', label: isBn ? 'ক্রেতার গ্রুপ' : 'Customer Group' },
    { key: 'invoices', label: isBn ? 'ইনভয়েস সংখ্যা' : 'Invoices' },
    { key: 'total', label: isBn ? 'মোট বিক্রয়' : 'Total Sales' },
  ];

  return (
    <ReportShell
      title={isBn ? 'কাস্টমার গ্রুপ রিপোর্ট (Customer Group Report)' : 'Customer Group Report'}
      subtitle={
        isBn
          ? 'কাস্টমার গ্রুপ অনুযায়ী মোট ইনভয়েস ও বিক্রয়ের হিসাব'
          : 'Invoice volume & revenue grouped by customer segment'
      }
      locationId={locationId}
      onLocationChange={setLocationId}
      startDate={startDate}
      onStartDateChange={setStartDate}
      endDate={endDate}
      onEndDateChange={setEndDate}
      onExportCsv={() =>
        exportRowsToCsv(
          'customer-group-report.csv',
          ['Customer Group', 'Invoices', 'Total Sales'],
          rows.map((r) => [r.group_name, r.invoice_count, r.total_sell])
        )
      }
    >
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4 text-xs">
        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={columns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          searchPlaceholder={isBn ? 'গ্রুপের নাম খুঁজুন...' : 'Search customer group...'}
          exportConfig={{
            filename: 'customer-group-report',
            title: isBn ? 'কাস্টমার গ্রুপ রিপোর্ট' : 'Customer Group Report',
            headers: ['Customer Group', 'Invoices', 'Total Sales'],
            rows: rows.map((r) => [r.group_name, r.invoice_count, r.total_sell]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('group') && <th className="py-3.5 px-4 font-bold">{isBn ? 'ক্রেতার গ্রুপ' : 'Customer Group'}</th>}
                {isColVisible('invoices') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'ইনভয়েস সংখ্যা' : 'Invoices'}</th>}
                {isColVisible('total') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'মোট বিক্রয়' : 'Total Sales'}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={3} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'লোড হচ্ছে...' : 'Loading customer group report...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো ক্রেতার গ্রুপ পাওয়া যায়নি।' : 'No customer groups found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-500/5 transition-colors">
                    {isColVisible('group') && (
                      <td className="py-3 px-4 font-semibold flex items-center gap-2">
                        <Layers className="w-4 h-4 opacity-55" />
                        <span>{g.group_name}</span>
                      </td>
                    )}
                    {isColVisible('invoices') && <td className="py-3 px-4 text-right ss-num">{g.invoice_count}</td>}
                    {isColVisible('total') && (
                      <td className="py-3 px-4 text-right font-bold text-emerald-600 ss-num">
                        {formatBDT(Number(g.total_sell))}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <DataTablePagination
          total={rows.length}
          pageSize={pageSize}
          page={page}
          onPageChange={setPage}
        />
      </div>
    </ReportShell>
  );
}
