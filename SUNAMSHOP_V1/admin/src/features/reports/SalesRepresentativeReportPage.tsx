import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api';
import { formatBDDateTime } from '../../lib/formatters';
import {
  DataTablePagination,
  DataTableToolbar,
  exportRowsToCsv,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { SelectField } from '../../components/ui/SelectField';
import { ReportShell } from './ReportLayout';
import { getSalesRepColumns, SalesRepKpiStrip } from './components/SalesRepSummary';
import { SalesRepTable, type SalesRepTab } from './components/SalesRepTable';

export function SalesRepresentativeReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [userId, setUserId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'partial' | 'due'>('all');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<SalesRepTab>('sales_added');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (userId) qs.set('user_id', userId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);

  const { data, isLoading } = useQuery({
    queryKey: ['report-sales-rep', locationId, userId, startDate, endDate],
    queryFn: () =>
      apiRequest<{
        summary: { sell_minus_return: number; total_expense: number; total_commission: number };
        users?: { id: number; first_name: string }[];
        sales_added: Record<string, unknown>[];
        sales_with_commission: Record<string, unknown>[];
        expenses: Record<string, unknown>[];
      }>(`/reports/sales-representative?${qs.toString()}`),
  });

  const rawRows = useMemo(() => data?.[tab] ?? [], [data, tab]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rawRows.filter((r) => {
      const st = String(r.payment_status ?? '').toLowerCase();
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return [r.invoice_no, r.ref_no, r.customer_name, r.agent_name, r.category_name, r.location_name, r.added_by_name]
        .map((x) => String(x ?? ''))
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [rawRows, search, statusFilter]);

  const pagedRows = paginateRows(filteredRows);

  const tabTotals = useMemo(() => {
    let total = 0;
    let paid = 0;
    let due = 0;
    let commission = 0;
    for (const r of filteredRows) {
      const f = Number(r.final_total ?? 0);
      const p = Number(r.paid_amount ?? 0);
      const d = tab === 'sales_added' ? Number(r.due_amount ?? Math.max(0, f - p)) : Math.max(0, f - p);
      total += f;
      paid += p;
      due += d;
      commission += Number(r.commission_amount ?? 0);
    }
    return { total, paid, due, commission };
  }, [filteredRows, tab]);

  const columns = getSalesRepColumns(tab, isBn);

  return (
    <ReportShell
      title={isBn ? 'বিক্রয় প্রতিনিধির রিপোর্ট (Sales Representative Report)' : 'Sales Representative Report'}
      subtitle={
        isBn
          ? 'বিক্রয়কর্মী ও কমিশন এজেন্টদের বিক্রয়, কমিশন এবং খরচের হিসাব'
          : 'Staff sales activity, agent commissions & related expenses'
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
      extraFilters={
        <div className="min-w-[180px]">
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'বিক্রয় প্রতিনিধি / স্টাফ' : 'Sales Representative'}
          </label>
          <SelectField
            size="sm"
            value={userId}
            onChange={(val) => {
              setUserId(val);
              setPage(1);
            }}
            placeholder={isBn ? 'সব প্রতিনিধি' : 'All Staff'}
            options={[
              { value: '', label: isBn ? 'সব প্রতিনিধি' : 'All Staff' },
              ...(data?.users ?? []).map((u) => ({ value: String(u.id), label: u.first_name })),
            ]}
          />
        </div>
      }
      onExportCsv={() =>
        exportRowsToCsv(
          `sales-rep-${tab}.csv`,
          ['Date', 'Ref / Invoice', 'Total'],
          filteredRows.map((r) => [
            String(r.transaction_date ?? ''),
            String(r.invoice_no ?? r.ref_no ?? ''),
            Number(r.final_total ?? 0),
          ])
        )
      }
    >
      <SalesRepKpiStrip isBn={isBn} summary={data?.summary} />

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/12">
            {(
              [
                ['sales_added', isBn ? 'এন্ট্রি করা বিক্রয়' : 'Sales Added'],
                ['sales_with_commission', isBn ? 'কমিশনসহ বিক্রয়' : 'Sales With Commission'],
                ['expenses', isBn ? 'খরচ' : 'Expenses'],
              ] as const
            ).map(([k, label]) => {
              const active = tab === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setTab(k);
                    setSearch('');
                    setPage(1);
                  }}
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

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/12">
            {(
              [
                ['all', isBn ? 'সব' : 'All'],
                ['paid', 'Paid'],
                ['partial', 'Partial'],
                ['due', 'Due'],
              ] as const
            ).map(([st, label]) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st);
                    setPage(1);
                  }}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--ss-accent)',
                          color: 'var(--ss-sidebar-active-text)',
                        }
                      : undefined
                  }
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                    active ? 'shadow-2xs' : 'opacity-70 hover:opacity-100 hover:bg-slate-500/10'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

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
          searchPlaceholder={isBn ? 'চালান, এজেন্ট বা কাস্টমার খুঁজুন...' : 'Search invoice, agent or customer...'}
          exportConfig={{
            filename: `sales-rep-${tab}`,
            title: isBn ? 'বিক্রয় প্রতিনিধির রিপোর্ট' : 'Sales Representative Report',
            headers: ['Date', 'Ref / Invoice', 'Party', 'Location', 'Status', 'Total'],
            rows: filteredRows.map((r) => [
              formatBDDateTime(String(r.transaction_date ?? '')).full,
              String(r.invoice_no ?? r.ref_no ?? ''),
              String(r.customer_name ?? r.agent_name ?? r.category_name ?? '-'),
              String(r.location_name ?? ''),
              String(r.payment_status ?? ''),
              Number(r.final_total ?? 0),
            ]),
          }}
        />

        <SalesRepTable
          tab={tab}
          isBn={isBn}
          isLoading={isLoading}
          pagedRows={pagedRows}
          filteredCount={filteredRows.length}
          tabTotals={tabTotals}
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
