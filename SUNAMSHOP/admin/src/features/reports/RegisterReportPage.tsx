import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { MonitorSmartphone, TrendingUp, Wallet } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDDateTime, formatBDT } from '../../lib/formatters';
import {
  DataTablePagination,
  DataTableToolbar,
  exportRowsToCsv,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { SelectField } from '../../components/ui/SelectField';
import { ReportShell } from './ReportLayout';
import { RegisterDetailModal, type RegisterDetailPayload } from './components/RegisterDetailModal';
import { RegisterReportTable, type RegisterRow } from './components/RegisterReportTable';

export function RegisterReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [detailId, setDetailId] = useState<number | null>(null);

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (statusFilter) qs.set('status', statusFilter);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);

  const { data, isLoading } = useQuery({
    queryKey: ['report-register', statusFilter, startDate, endDate],
    queryFn: () => apiRequest<{ registers: RegisterRow[] }>(`/reports/register?${qs.toString()}`),
  });

  const { data: modalData } = useQuery({
    queryKey: ['report-register-detail', detailId],
    queryFn: () => apiRequest<RegisterDetailPayload>(`/reports/register?id=${detailId}`),
    enabled: detailId !== null,
  });

  const allRows = useMemo(() => data?.registers ?? [], [data]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter(
      (r) =>
        r.location_name.toLowerCase().includes(q) ||
        r.user_name.toLowerCase().includes(q) ||
        String(r.id).includes(q)
    );
  }, [allRows, search]);

  const pagedRows = paginateRows(filteredRows);

  const stats = useMemo(() => {
    let totalSell = 0;
    let openCount = 0;
    for (const r of filteredRows) {
      totalSell += Number(r.total_sell || 0);
      if (r.status === 'open') openCount++;
    }
    return { count: filteredRows.length, totalSell, openCount };
  }, [filteredRows]);

  const columns = [
    { key: 'opened', label: isBn ? 'খোলার সময়' : 'Opened At' },
    { key: 'closed', label: isBn ? 'বন্ধের সময়' : 'Closed At' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'user', label: isBn ? 'ব্যবহারকারী' : 'User' },
    { key: 'cash', label: 'Cash' },
    { key: 'card', label: 'Card' },
    { key: 'bank', label: 'Bank Transfer' },
    { key: 'total', label: isBn ? 'মোট বিক্রয়' : 'Total Sell' },
    { key: 'action', label: isBn ? 'অ্যাকশন' : 'Actions' },
  ];

  return (
    <ReportShell
      title={isBn ? 'ক্যাশ রেজিস্টার রিপোর্ট (Cash Register Report)' : 'Cash Register Report'}
      subtitle={
        isBn
          ? 'ক্যাশ ড্রয়ার শিফট, পেমেন্ট মাধ্যম অনুযায়ী ক্যাশ মিলানো ও আইটেম সামারি'
          : 'POS register shifts, payment tender summaries & drawer balances'
      }
      hideLocation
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
      extraFilters={
        <div className="min-w-[150px]">
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'স্ট্যাটাস' : 'Status'}</label>
          <SelectField
            size="sm"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            searchable={false}
            placeholder={isBn ? 'সব রেজিস্টার' : 'All'}
            options={[
              { value: '', label: isBn ? 'সব রেজিস্টার' : 'All Status' },
              { value: 'open', label: 'Open' },
              { value: 'close', label: 'Closed' },
            ]}
          />
        </div>
      }
      onExportCsv={() =>
        exportRowsToCsv(
          'register-report.csv',
          ['Opened', 'Closed', 'Location', 'User', 'Cash in hand', 'Cash', 'Card', 'Bank', 'Total'],
          filteredRows.map((r) => [
            r.created_at,
            r.closed_at ?? 'Open',
            r.location_name,
            r.user_name,
            r.cash_in_hand,
            r.by_method?.cash ?? 0,
            r.by_method?.card ?? 0,
            r.by_method?.bank_transfer ?? 0,
            r.total_sell,
          ])
        )
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট শিফট' : 'Total Shifts'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{stats.count}</p>
          </div>
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          >
            <MonitorSmartphone className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সর্বমোট রেজিস্টার বিক্রয়' : 'Total Register Sales'}
            </p>
            <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">{formatBDT(stats.totalSell)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'বর্তমানে খোলা' : 'Currently Open'}
            </p>
            <p className="text-xl font-bold mt-1 text-sky-600 ss-num">{stats.openCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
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
          searchPlaceholder={isBn ? 'শাখা বা ব্যবহারকারী খুঁজুন...' : 'Search location or user...'}
          exportConfig={{
            filename: 'register-report',
            title: isBn ? 'ক্যাশ রেজিস্টার রিপোর্ট' : 'Cash Register Report',
            headers: ['Opened', 'Closed', 'Location', 'User', 'Cash', 'Card', 'Bank', 'Total'],
            rows: filteredRows.map((r) => [
              formatBDDateTime(r.created_at).full,
              r.closed_at ? formatBDDateTime(r.closed_at).full : 'Open',
              r.location_name,
              r.user_name,
              r.by_method?.cash ?? 0,
              r.by_method?.card ?? 0,
              r.by_method?.bank_transfer ?? 0,
              r.total_sell,
            ]),
          }}
        />

        <RegisterReportTable
          isBn={isBn}
          isLoading={isLoading}
          pagedRows={pagedRows}
          isColVisible={isColVisible}
          onViewDetail={setDetailId}
        />

        <DataTablePagination
          total={filteredRows.length}
          pageSize={pageSize}
          page={page}
          onPageChange={setPage}
        />
      </div>

      {detailId !== null && modalData && (
        <RegisterDetailModal
          isBn={isBn}
          modalData={modalData}
          onClose={() => setDetailId(null)}
        />
      )}
    </ReportShell>
  );
}
