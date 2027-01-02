import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api';
import { exportRowsToCsv, useDataTableState } from '../../components/ui/DataTableToolbar';
import { ReportShell } from './ReportLayout';
import { ProfitLossStatementSection, type ProfitLossSummary } from './components/ProfitLossStatementSection';
import { ProfitLossBreakdownTable } from './components/ProfitLossBreakdownTable';
import { type ProfitLossTabKey } from './components/ProfitLossBreakdownRow';

export function ProfitLossReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<ProfitLossTabKey>('by_product');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);

  const { data, isLoading } = useQuery({
    queryKey: ['report-profit-loss', locationId, startDate, endDate],
    queryFn: () =>
      apiRequest<{
        summary: ProfitLossSummary;
        tabs: {
          by_product: { id: number; label: string; sku: string; qty_sold: string; total_sell: string; total_cost: string; gross_profit: string }[];
          by_category: { label: string; qty_sold: string; total_sell: string; total_cost: string; gross_profit: string }[];
          by_brand: { label: string; qty_sold: string; total_sell: string; total_cost: string; gross_profit: string }[];
          by_location: { label: string; qty_sold: string; total_sell: string; total_cost: string; gross_profit: string }[];
          by_invoice: { id: number; invoice_no: string; transaction_date: string; customer_name: string; final_total: string; qty_sold: string; total_sell: string; total_cost: string; gross_profit: string }[];
          by_date: { label: string; qty_sold: string; total_sell: string; total_cost: string; gross_profit: string }[];
          by_customer: { label: string; qty_sold: string; total_sell: string; total_cost: string; gross_profit: string }[];
          by_day: { label: string; qty_sold: string; total_sell: string; total_cost: string; gross_profit: string }[];
        };
      }>(`/reports/profit-loss?${qs.toString()}`),
  });

  const rawRows = useMemo(() => (data?.tabs?.[tab] ?? []) as Record<string, unknown>[], [data, tab]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rawRows;
    return rawRows.filter((r) => {
      const text =
        tab === 'by_invoice'
          ? `${String(r.invoice_no ?? '')} ${String(r.customer_name ?? '')}`
          : `${String(r.label ?? '')} ${String(r.sku ?? '')}`;
      return text.toLowerCase().includes(q);
    });
  }, [rawRows, search, tab]);

  const tabTotals = useMemo(() => {
    let qty = 0;
    let sell = 0;
    let cost = 0;
    let profit = 0;
    let maxAbsProfit = 0;
    for (const r of filteredRows) {
      const q = Number(r.qty_sold ?? 0);
      const sv = tab === 'by_invoice' ? Number(r.final_total ?? r.total_sell ?? 0) : Number(r.total_sell ?? 0);
      const cv = Number(r.total_cost ?? 0);
      const pv = Number(r.gross_profit ?? 0);
      qty += q;
      sell += sv;
      cost += cv;
      profit += pv;
      if (Math.abs(pv) > maxAbsProfit) maxAbsProfit = Math.abs(pv);
    }
    return { qty, sell, cost, profit, maxAbsProfit: maxAbsProfit || 1 };
  }, [filteredRows, tab]);

  const pagedRows = paginateRows(filteredRows);

  return (
    <ReportShell
      title={isBn ? 'লাভ / লোকসান রিপোর্ট (Profit & Loss Report)' : 'Profit & Loss Report'}
      subtitle={
        isBn
          ? 'ওপেনিং-ক্লোজিং স্টক, মোট আয়-ব্যয় এবং পণ্য/চালান/কাস্টমার ভিত্তিক লাভের বিশ্লেষণ'
          : 'Comprehensive gross/net profit summary & multi-dimensional profit breakdown'
      }
      locationId={locationId}
      onLocationChange={setLocationId}
      startDate={startDate}
      onStartDateChange={setStartDate}
      endDate={endDate}
      onEndDateChange={setEndDate}
      onExportCsv={() =>
        exportRowsToCsv(
          `profit-loss-${tab}.csv`,
          [
            tab === 'by_invoice' ? 'Invoice No' : 'Name / Particular',
            'Qty Sold',
            'Total Sell',
            'Total Cost',
            'Margin %',
            'Gross Profit',
          ],
          filteredRows.map((r) => {
            const sell = tab === 'by_invoice' ? Number(r.final_total ?? r.total_sell ?? 0) : Number(r.total_sell ?? 0);
            const cost = Number(r.total_cost ?? 0);
            const profit = Number(r.gross_profit ?? 0);
            const margin = sell > 0 ? ((profit / sell) * 100).toFixed(1) + '%' : '0%';
            return [
              tab === 'by_invoice' ? String(r.invoice_no ?? '') : String(r.label ?? ''),
              Number(r.qty_sold ?? 0),
              sell,
              cost,
              margin,
              profit,
            ];
          })
        )
      }
    >
      <ProfitLossStatementSection isBn={isBn} summary={data?.summary} />

      <ProfitLossBreakdownTable
        isBn={isBn}
        isLoading={isLoading}
        tab={tab}
        onTabChange={(k) => {
          setTab(k);
          setSearch('');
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
        tabTotals={tabTotals}
      />
    </ReportShell>
  );
}
