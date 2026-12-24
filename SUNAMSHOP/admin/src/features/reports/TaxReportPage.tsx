import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Calculator, FileText, Receipt, Wallet } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import { exportRowsToCsv, useDataTableState } from '../../components/ui/DataTableToolbar';
import { ReportShell } from './ReportLayout';
import { TaxReportTableSection, type TaxTabKey } from './components/TaxReportTableSection';

export function TaxReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<TaxTabKey>('output');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);

  const { data, isLoading } = useQuery({
    queryKey: ['report-tax', locationId, startDate, endDate],
    queryFn: () =>
      apiRequest<{
        summary: { input_tax: number; output_tax: number; expense_tax: number; net_tax: number };
        input_rows: { transaction_date: string; ref_no: string; contact_name: string; tax_number: string; final_total: string; tax_amount: string; payment_methods: string }[];
        output_rows: { transaction_date: string; invoice_no: string; contact_name: string; tax_number: string; final_total: string; tax_amount: string; payment_methods: string }[];
        expense_rows: { transaction_date: string; ref_no: string; tax_number: string; final_total: string; tax_amount: string; payment_methods: string }[];
      }>(`/reports/tax?${qs.toString()}`),
  });

  const rawRows = useMemo(
    () =>
      (tab === 'input'
        ? data?.input_rows ?? []
        : tab === 'output'
          ? data?.output_rows ?? []
          : data?.expense_rows ?? []) as Record<string, unknown>[],
    [data, tab]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rawRows;
    return rawRows.filter((r) =>
      `${String(r.invoice_no ?? r.ref_no ?? '')} ${String(r.contact_name ?? '')}`.toLowerCase().includes(q)
    );
  }, [rawRows, search]);

  const pagedRows = paginateRows(filteredRows);

  return (
    <ReportShell
      title={isBn ? 'করের রিপোর্ট (Tax Report)' : 'Tax Report'}
      subtitle={
        isBn
          ? 'ক্রয় ইনপুট ট্যাক্স, বিক্রয় আউটপুট ট্যাক্স ও খরচের ট্যাক্স হিসাব'
          : 'Input tax, output tax & expense tax compliance breakdown'
      }
      locationId={locationId}
      onLocationChange={setLocationId}
      startDate={startDate}
      onStartDateChange={setStartDate}
      endDate={endDate}
      onEndDateChange={setEndDate}
      onExportCsv={() =>
        exportRowsToCsv(
          `tax-${tab}.csv`,
          ['Date', 'Ref', 'Contact', 'Tax', 'Total'],
          filteredRows.map((r) => [
            String(r.transaction_date ?? ''),
            String(r.invoice_no ?? r.ref_no ?? ''),
            String(r.contact_name ?? '-'),
            Number(r.tax_amount ?? 0),
            Number(r.final_total ?? 0),
          ])
        )
      }
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'ইনপুট ট্যাক্স' : 'Input Tax'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(data?.summary.input_tax ?? 0)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'আউটপুট ট্যাক্স' : 'Output Tax'}
            </p>
            <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">{formatBDT(data?.summary.output_tax ?? 0)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'খরচের ট্যাক্স' : 'Expense Tax'}
            </p>
            <p className="text-xl font-bold mt-1 text-sky-600 ss-num">{formatBDT(data?.summary.expense_tax ?? 0)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'নেট ট্যাক্স (Out - In - Exp)' : 'Net Tax'}
            </p>
            <p className="text-xl font-bold mt-1 text-indigo-600 ss-num">{formatBDT(data?.summary.net_tax ?? 0)}</p>
          </div>
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          >
            <Calculator className="w-5 h-5" />
          </div>
        </div>
      </div>

      <TaxReportTableSection
        isBn={isBn}
        isLoading={isLoading}
        tab={tab}
        onTabChange={(k) => {
          setTab(k);
          setPage(1);
        }}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        page={page}
        onPageChange={setPage}
        hiddenCols={hiddenCols}
        toggleColumn={toggleColumn}
        isColVisible={isColVisible}
        filteredRows={filteredRows}
        pagedRows={pagedRows}
      />
    </ReportShell>
  );
}
