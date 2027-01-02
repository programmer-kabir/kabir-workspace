import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api';
import {
  DataTablePagination,
  DataTableToolbar,
  exportRowsToCsv,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { ReportShell } from './ReportLayout';
import { getProductSellColumns, ProductSellKpiStrip } from './components/ProductSellSummary';
import { ProductSellTable, type ProductSellTab } from './components/ProductSellTable';

export function ProductSellReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<ProductSellTab>('detailed');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (startTime) qs.set('start_time', startTime);
  if (endTime) qs.set('end_time', endTime);

  const { data, isLoading } = useQuery({
    queryKey: ['report-product-sell', locationId, startDate, endDate, startTime, endTime],
    queryFn: () =>
      apiRequest<{
        detailed: Record<string, unknown>[];
        detailed_with_purchase: Record<string, unknown>[];
        grouped: Record<string, unknown>[];
        by_category: Record<string, unknown>[];
        by_brand: Record<string, unknown>[];
      }>(`/reports/product-sell?${qs.toString()}`),
  });

  const rawRows = useMemo(() => data?.[tab] ?? [], [data, tab]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rawRows;
    return rawRows.filter((r) => {
      const hay = [
        r.product_name,
        r.sku,
        r.customer_name,
        r.invoice_no,
        r.purchase_ref_no,
        r.supplier_name,
        r.category_name,
        r.brand_name,
      ]
        .map((x) => String(x ?? ''))
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rawRows, search]);

  const pagedRows = paginateRows(filteredRows);

  const stats = useMemo(() => {
    let totalQty = 0;
    let totalAmount = 0;
    for (const r of filteredRows) {
      totalQty += Number(r.quantity ?? r.total_sold_qty ?? 0);
      totalAmount += Number(r.total_amount ?? 0);
    }
    return { count: filteredRows.length, totalQty, totalAmount };
  }, [filteredRows]);

  const tabOptions = [
    ['detailed', isBn ? 'বিস্তারিত (Detailed)' : 'Detailed'],
    ['detailed_with_purchase', isBn ? 'ক্রয় তথ্যসহ' : 'Detailed (With Purchase)'],
    ['grouped', isBn ? 'পণ্য অনুযায়ী (Grouped)' : 'Grouped'],
    ['by_category', isBn ? 'ক্যাটাগরি' : 'By Category'],
    ['by_brand', isBn ? 'ব্র্যান্ড' : 'By Brand'],
  ] as const;

  const columns = getProductSellColumns(tab, isBn);

  return (
    <ReportShell
      title={isBn ? 'পণ্য বিক্রয় রিপোর্ট (Product Sell Report)' : 'Product Sell Report'}
      subtitle={
        isBn
          ? 'সময়সীমা, পণ্য, ক্যাটাগরি ও ব্র্যান্ড অনুযায়ী বিক্রয় বিশ্লেষণ'
          : 'Time-filtered product sales breakdown across items, categories & brands'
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
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'শুরুর সময়' : 'Start Time'}</label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => {
                setStartTime(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-slate-500/20 rounded-xl text-xs ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'শেষ সময়' : 'End Time'}</label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => {
                setEndTime(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-slate-500/20 rounded-xl text-xs ss-num"
            />
          </div>
        </div>
      }
      onExportCsv={() =>
        exportRowsToCsv(
          `product-sell-${tab}.csv`,
          ['Item', 'Quantity', 'Total Amount'],
          filteredRows.map((r) => [
            String(r.product_name ?? r.category_name ?? r.brand_name ?? ''),
            Number(r.quantity ?? r.total_sold_qty ?? 0),
            Number(r.total_amount ?? 0),
          ])
        )
      }
    >
      <ProductSellKpiStrip isBn={isBn} stats={stats} />

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4 text-xs">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/12">
          {tabOptions.map(([k, label]) => {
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
          searchPlaceholder={isBn ? 'পণ্য, SKU, চালান বা কাস্টমার খুঁজুন...' : 'Search product, SKU, invoice or customer...'}
          exportConfig={{
            filename: `product-sell-${tab}`,
            title: isBn ? 'পণ্য বিক্রয় রিপোর্ট' : 'Product Sell Report',
            headers: ['Item', 'Quantity', 'Total Amount'],
            rows: filteredRows.map((r) => [
              String(r.product_name ?? r.category_name ?? r.brand_name ?? '-'),
              Number(r.quantity ?? r.total_sold_qty ?? 0),
              Number(r.total_amount ?? 0),
            ]),
          }}
        />

        <ProductSellTable
          tab={tab}
          isBn={isBn}
          isLoading={isLoading}
          pagedRows={pagedRows}
          filteredCount={filteredRows.length}
          stats={stats}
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
