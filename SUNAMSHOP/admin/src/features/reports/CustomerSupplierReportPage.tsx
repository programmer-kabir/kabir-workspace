import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { DollarSign, ShoppingBag, TrendingUp, Users } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import { exportRowsToCsv, useDataTableState } from '../../components/ui/DataTableToolbar';
import { SelectField } from '../../components/ui/SelectField';
import { ReportShell } from './ReportLayout';
import {
  CustomerSupplierTableSection,
  type ContactReportRow,
} from './components/CustomerSupplierTableSection';

export function CustomerSupplierReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [dueOnly, setDueOnly] = useState(false);
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (typeFilter) qs.set('type', typeFilter);

  const { data, isLoading } = useQuery({
    queryKey: ['report-customer-supplier', locationId, startDate, endDate, typeFilter],
    queryFn: () =>
      apiRequest<{ contacts: ContactReportRow[] }>(`/reports/customer-supplier?${qs.toString()}`),
  });

  const allRows = useMemo(() => data?.contacts ?? [], [data]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((r) => {
      if (dueOnly && Number(r.due || 0) <= 0) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.contact_id.toLowerCase().includes(q);
    });
  }, [allRows, search, dueOnly]);

  const pagedRows = paginateRows(filteredRows);

  const stats = useMemo(() => {
    let totalSell = 0;
    let totalSellReturn = 0;
    let totalPurchase = 0;
    let totalPurchaseReturn = 0;
    let totalOpening = 0;
    let totalDue = 0;
    for (const r of filteredRows) {
      totalSell += Number(r.total_sell || 0);
      totalSellReturn += Number(r.total_sell_return || 0);
      totalPurchase += Number(r.total_purchase || 0);
      totalPurchaseReturn += Number(r.total_purchase_return || 0);
      totalOpening += Number(r.opening_balance || 0);
      totalDue += Number(r.due || 0);
    }
    return {
      count: filteredRows.length,
      totalSell,
      totalSellReturn,
      totalPurchase,
      totalPurchaseReturn,
      totalOpening,
      totalDue,
    };
  }, [filteredRows]);

  return (
    <ReportShell
      title={isBn ? 'কাস্টমার ও সাপ্লায়ার রিপোর্ট (বাকি টাকার রিপোর্ট)' : 'Customer & Supplier Report'}
      subtitle={
        isBn
          ? 'কাস্টমার ও সাপ্লায়ার ভিত্তিক মোট লেনদেন, ফেরত ও বকেয়া ব্যালেন্স'
          : 'Contact-wise sales, purchases, returns & due balances'
      }
      locationId={locationId}
      onLocationChange={setLocationId}
      startDate={startDate}
      onStartDateChange={setStartDate}
      endDate={endDate}
      onEndDateChange={setEndDate}
      extraFilters={
        <div className="min-w-[170px]">
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'ধরন' : 'Contact Type'}</label>
          <SelectField
            size="sm"
            value={typeFilter}
            onChange={(val) => {
              setTypeFilter(val);
              setPage(1);
            }}
            searchable={false}
            placeholder={isBn ? 'সব কন্টাক্ট' : 'All Contacts'}
            options={[
              { value: '', label: isBn ? 'সব কন্টাক্ট' : 'All Contacts' },
              { value: 'customer', label: isBn ? 'কাস্টমার (Customer)' : 'Customer' },
              { value: 'supplier', label: isBn ? 'সাপ্লায়ার (Supplier)' : 'Supplier' },
              { value: 'both', label: isBn ? 'উভয় (Both)' : 'Both' },
            ]}
          />
        </div>
      }
      onExportCsv={() =>
        exportRowsToCsv(
          'customer-supplier-report.csv',
          ['Contact', 'Total Purchase', 'Purchase Return', 'Total Sell', 'Sell Return', 'Opening Due', 'Due'],
          filteredRows.map((r) => [
            r.name,
            r.total_purchase,
            r.total_purchase_return,
            r.total_sell,
            r.total_sell_return,
            r.opening_balance,
            r.due,
          ])
        )
      }
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট কন্টাক্ট' : 'Total Contacts'}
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
            <Users className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট বিক্রয়' : 'Total Sales'}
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
              {isBn ? 'মোট ক্রয়' : 'Total Purchases'}
            </p>
            <p className="text-xl font-bold mt-1 text-sky-600 ss-num">{formatBDT(stats.totalPurchase)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট বকেয়া' : 'Total Net Due'}
            </p>
            <p className="text-xl font-bold mt-1 text-rose-600 ss-num">{formatBDT(stats.totalDue)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </div>

      <CustomerSupplierTableSection
        isBn={isBn}
        isLoading={isLoading}
        allRowsCount={allRows.length}
        dueOnly={dueOnly}
        onDueOnlyChange={(val) => {
          setDueOnly(val);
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
        stats={stats}
      />
    </ReportShell>
  );
}
