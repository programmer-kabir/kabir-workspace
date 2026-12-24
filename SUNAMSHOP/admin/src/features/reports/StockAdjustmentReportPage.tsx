import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Package, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDDateTime, formatBDT } from '../../lib/formatters';
import {
  DataTablePagination,
  DataTableToolbar,
  exportRowsToCsv,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { ReportShell } from './ReportLayout';
import { StockAdjustmentTable, type StockAdjustmentRow } from './components/StockAdjustmentTable';

export function StockAdjustmentReportPage() {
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
    queryKey: ['report-stock-adj', locationId, startDate, endDate],
    queryFn: () =>
      apiRequest<{
        summary: { total_normal: number; total_abnormal: number; total_adjustment: number; total_recovered: number };
        rows: StockAdjustmentRow[];
      }>(`/reports/stock-adjustment?${qs.toString()}`),
  });

  const allRows = useMemo(() => data?.rows ?? [], [data]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter(
      (r) =>
        r.ref_no.toLowerCase().includes(q) ||
        (r.additional_notes ?? '').toLowerCase().includes(q) ||
        r.location_name.toLowerCase().includes(q)
    );
  }, [allRows, search]);

  const pagedRows = paginateRows(filteredRows);

  const columns = [
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Ref No' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'type', label: isBn ? 'ধরন' : 'Type' },
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total Amount' },
    { key: 'recovered', label: isBn ? 'ফেরত পাওয়া টাকা' : 'Recovered' },
    { key: 'reason', label: isBn ? 'কারণ' : 'Reason' },
    { key: 'added_by', label: isBn ? 'যোগ করেছেন' : 'Added By' },
  ];

  return (
    <ReportShell
      title={isBn ? 'স্টক অ্যাডজাস্টমেন্ট রিপোর্ট (Stock Adjustment Report)' : 'Stock Adjustment Report'}
      subtitle={
        isBn
          ? 'ক্ষতিগ্রস্ত, হারানো বা সমন্বয়কৃত স্টকের হিসাব ও রিকভারি রিপোর্ট'
          : 'Normal & abnormal stock write-offs and recovered amounts'
      }
      locationId={locationId}
      onLocationChange={(v) => {
        setLocationId(v);
        setPage(1);
      }}
      startDate={startDate}
      onStartDateChange={(v) => {
        setStartDate(v);
        setPage(1);
      }}
      endDate={endDate}
      onEndDateChange={(v) => {
        setEndDate(v);
        setPage(1);
      }}
      onExportCsv={() =>
        exportRowsToCsv(
          'stock-adjustment-report.csv',
          ['Date', 'Ref No', 'Location', 'Type', 'Total', 'Recovered', 'Reason'],
          filteredRows.map((r) => [
            r.transaction_date,
            r.ref_no,
            r.location_name,
            r.adjustment_type,
            r.final_total,
            r.total_amount_recovered,
            r.additional_notes,
          ])
        )
      }
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'স্বাভাবিক (Normal)' : 'Total Normal'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(data?.summary.total_normal ?? 0)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'অস্বাভাবিক (Abnormal)' : 'Total Abnormal'}
            </p>
            <p className="text-xl font-bold mt-1 text-rose-600 ss-num">{formatBDT(data?.summary.total_abnormal ?? 0)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট অ্যাডজাস্টমেন্ট' : 'Total Adjustment'}
            </p>
            <p className="text-xl font-bold mt-1 text-amber-600 ss-num">{formatBDT(data?.summary.total_adjustment ?? 0)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-500/20 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              {isBn ? 'মোট ফেরত পাওয়া টাকা' : 'Total Recovered'}
            </p>
            <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">{formatBDT(data?.summary.total_recovered ?? 0)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
        </div>
      </div>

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
          searchPlaceholder={isBn ? 'রেফারেন্স নং বা কারণ খুঁজুন...' : 'Search ref no or reason...'}
          exportConfig={{
            filename: 'stock-adjustment-report',
            title: isBn ? 'স্টক অ্যাডজাস্টমেন্ট রিপোর্ট' : 'Stock Adjustment Report',
            headers: ['Date', 'Ref No', 'Location', 'Type', 'Total', 'Recovered', 'Reason', 'Added By'],
            rows: filteredRows.map((r) => [
              formatBDDateTime(r.transaction_date).full,
              r.ref_no,
              r.location_name,
              r.adjustment_type,
              r.final_total,
              r.total_amount_recovered,
              r.additional_notes,
              r.added_by_name,
            ]),
          }}
        />

        <StockAdjustmentTable
          isBn={isBn}
          isLoading={isLoading}
          pagedRows={pagedRows}
          isColVisible={isColVisible}
        />

        <DataTablePagination
          total={filteredRows.length}
          pageSize={pageSize}
          page={page}
          onPageChange={setPage}
        />
      </div>
    </ReportShell>
  );
}
