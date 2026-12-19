import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  DollarSign,
  FileText,
  Layers,
  Loader2,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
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

// 1. Profit / Loss Report (All 8 Tabs)
export function ProfitLossReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<
    'by_product' | 'by_category' | 'by_brand' | 'by_location' | 'by_invoice' | 'by_date' | 'by_customer' | 'by_day'
  >('by_product');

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
        summary: {
          opening_stock: number;
          closing_stock: number;
          total_purchase: number;
          total_purchase_discount: number;
          total_purchase_return: number;
          total_sell: number;
          total_sell_discount: number;
          total_sell_return: number;
          total_sell_shipping: number;
          total_stock_adjustment: number;
          total_recovered: number;
          total_expense: number;
          gross_profit: number;
          net_profit: number;
        };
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

  const s = data?.summary;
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

  const tabOptions = [
    ['by_product', isBn ? 'পণ্য অনুযায়ী লাভ' : 'Profit by Products'],
    ['by_category', isBn ? 'ক্যাটাগরি' : 'By Categories'],
    ['by_brand', isBn ? 'ব্র্যান্ড' : 'By Brands'],
    ['by_location', isBn ? 'শাখা' : 'By Locations'],
    ['by_invoice', isBn ? 'চালান' : 'By Invoice'],
    ['by_date', isBn ? 'তারিখ' : 'By Date'],
    ['by_customer', isBn ? 'কাস্টমার' : 'By Customer'],
    ['by_day', isBn ? 'বার' : 'By Day'],
  ] as const;

  const columns = [
    { key: 'label', label: tab === 'by_invoice' ? (isBn ? 'চালান ও কাস্টমার' : 'Invoice & Customer') : isBn ? 'নাম / বিবরণ' : 'Name / Particular' },
    { key: 'qty', label: isBn ? 'বিক্রিত পরিমাণ' : 'Qty Sold' },
    { key: 'sell', label: tab === 'by_invoice' ? (isBn ? 'সর্বমোট বিল' : 'Invoice Total') : isBn ? 'মোট বিক্রয়' : 'Total Sell' },
    { key: 'cost', label: isBn ? 'মোট ক্রয়মূল্য' : 'Total Cost' },
    { key: 'margin', label: isBn ? 'মার্জিন (%)' : 'Margin %' },
    { key: 'profit', label: isBn ? 'মোট লাভ' : 'Gross Profit' },
  ];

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
      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট লাভ (Gross Profit)' : 'Gross Profit'}
            </p>
            <p
              className={`text-xl font-bold mt-1 ss-num ${(s?.gross_profit ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}
            >
              {formatBDT(s?.gross_profit ?? 0)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'নেট লাভ (Net Profit)' : 'Net Profit'}
            </p>
            <p
              className={`text-xl font-bold mt-1 ss-num ${(s?.net_profit ?? 0) >= 0 ? 'text-indigo-600' : 'text-rose-600'}`}
            >
              {formatBDT(s?.net_profit ?? 0)}
            </p>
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

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট বিক্রয় (ট্যাক্স ছাড়া)' : 'Total Sell (Ex. Tax)'}
            </p>
            <p className="text-xl font-bold mt-1 text-sky-600 ss-num">{formatBDT(s?.total_sell ?? 0)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <ShoppingCart className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট খরচ' : 'Total Expense'}
            </p>
            <p className="text-xl font-bold mt-1 text-amber-600 ss-num">{formatBDT(s?.total_expense ?? 0)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 2-Column Statement Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 sm:p-5 shadow-2xs space-y-1">
          <div className="flex items-center gap-2 pb-2.5 mb-1 border-b border-slate-500/15">
            <div className="w-7 h-7 rounded-lg bg-amber-500/12 text-amber-600 flex items-center justify-center">
              <ArrowDownRight className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold">{isBn ? 'ক্রয়, স্টক ও ব্যয় সমূহ' : 'Opening Stock, Purchases & Expenses'}</h2>
          </div>

          <div className="flex justify-between py-2 border-b border-slate-500/10">
            <span className="opacity-75">{isBn ? 'ওপেনিং স্টক (Opening Stock):' : 'Opening Stock:'}</span>
            <strong className="ss-num">{formatBDT(s?.opening_stock ?? 0)}</strong>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-500/10">
            <span className="opacity-75">{isBn ? 'মোট ক্রয় (ট্যাক্স ছাড়া):' : 'Total Purchase (Ex. Tax):'}</span>
            <strong className="ss-num">{formatBDT(s?.total_purchase ?? 0)}</strong>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-500/10">
            <span className="opacity-75">{isBn ? 'মোট স্টক অ্যাডজাস্টমেন্ট:' : 'Total Stock Adjustment:'}</span>
            <strong className="ss-num">{formatBDT(s?.total_stock_adjustment ?? 0)}</strong>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-500/10">
            <span className="opacity-75">{isBn ? 'মোট খরচ:' : 'Total Expense:'}</span>
            <strong className="ss-num">{formatBDT(s?.total_expense ?? 0)}</strong>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-500/10">
            <span className="opacity-75">
              {isBn ? 'বিক্রয় ডিসকাউন্ট / ক্রয় ডিসকাউন্ট:' : 'Sell Discount / Purchase Discount:'}
            </span>
            <strong className="ss-num">
              {formatBDT(s?.total_sell_discount ?? 0)} / {formatBDT(s?.total_purchase_discount ?? 0)}
            </strong>
          </div>
          <div className="flex justify-between pt-2">
            <span className="opacity-75">{isBn ? 'মোট বিক্রয় ফেরত:' : 'Total Sell Return:'}</span>
            <strong className="ss-num text-rose-600">{formatBDT(s?.total_sell_return ?? 0)}</strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 sm:p-5 shadow-2xs space-y-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 pb-2.5 mb-1 border-b border-slate-500/15">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/12 text-emerald-600 flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold">{isBn ? 'ক্লোজিং স্টক ও আয় সমূহ' : 'Closing Stock, Sales & Recoveries'}</h2>
            </div>

            <div className="flex justify-between py-2 border-b border-slate-500/10">
              <span className="opacity-75">{isBn ? 'ক্লোজিং স্টক (Closing Stock):' : 'Closing Stock:'}</span>
              <strong className="ss-num">{formatBDT(s?.closing_stock ?? 0)}</strong>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-500/10">
              <span className="opacity-75">{isBn ? 'মোট বিক্রয় (ট্যাক্স ছাড়া):' : 'Total Sell (Ex. Tax):'}</span>
              <strong className="ss-num">{formatBDT(s?.total_sell ?? 0)}</strong>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-500/10">
              <span className="opacity-75">{isBn ? 'মোট বিক্রয় ডেলিভারি চার্জ:' : 'Total Sell Shipping:'}</span>
              <strong className="ss-num">{formatBDT(s?.total_sell_shipping ?? 0)}</strong>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-500/10">
              <span className="opacity-75">{isBn ? 'মোট স্টক ফেরত পাওয়া টাকা:' : 'Total Recovered Amount:'}</span>
              <strong className="ss-num">{formatBDT(s?.total_recovered ?? 0)}</strong>
            </div>
            <div className="flex justify-between py-2">
              <span className="opacity-75">{isBn ? 'মোট ক্রয় ফেরত:' : 'Total Purchase Return:'}</span>
              <strong className="ss-num text-emerald-600">{formatBDT(s?.total_purchase_return ?? 0)}</strong>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 mt-2 border-t border-slate-500/15">
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3">
              <div className="text-[11px] font-semibold text-emerald-700">
                {isBn ? 'মোট লাভ (Gross Profit)' : 'Gross Profit'}
              </div>
              <div className="text-base font-extrabold text-emerald-700 ss-num mt-0.5">
                {formatBDT(s?.gross_profit ?? 0)}
              </div>
            </div>
            <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-3">
              <div className="text-[11px] font-semibold text-indigo-700">
                {isBn ? 'নেট লাভ (Net Profit)' : 'Net Profit'}
              </div>
              <div className="text-base font-extrabold text-indigo-700 ss-num mt-0.5">
                {formatBDT(s?.net_profit ?? 0)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 8 Sub-Tabs Breakdown Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-500/8 border border-slate-500/12 text-xs">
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
          searchPlaceholder={
            tab === 'by_invoice'
              ? isBn
                ? 'চালান নং খুঁজুন...'
                : 'Search invoice no...'
              : isBn
                ? 'নাম বা বিবরণ খুঁজুন...'
                : 'Search name or item...'
          }
          exportConfig={{
            filename: `profit-loss-${tab}`,
            title: isBn ? 'লাভ / লোকসান বিবরণ' : 'Profit & Loss Breakdown',
            headers: [
              tab === 'by_invoice' ? (isBn ? 'চালান নং' : 'Invoice No') : isBn ? 'নাম / বিবরণ' : 'Name / Particular',
              isBn ? 'পরিমাণ' : 'Qty Sold',
              isBn ? 'মোট বিক্রয়' : 'Total Sell',
              isBn ? 'মোট ক্রয়মূল্য' : 'Total Cost',
              isBn ? 'মার্জিন (%)' : 'Margin %',
              isBn ? 'মোট লাভ' : 'Gross Profit',
            ],
            rows: filteredRows.map((r) => {
              const sell = tab === 'by_invoice' ? Number(r.final_total ?? r.total_sell ?? 0) : Number(r.total_sell ?? 0);
              const cost = Number(r.total_cost ?? 0);
              const profit = Number(r.gross_profit ?? 0);
              const margin = sell > 0 ? `${((profit / sell) * 100).toFixed(1)}%` : '0%';
              return [
                tab === 'by_invoice' ? String(r.invoice_no ?? '-') : String(r.label ?? '-'),
                Number(r.qty_sold ?? 0),
                sell,
                cost,
                margin,
                profit,
              ];
            }),
          }}
        />

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                <th className="py-3.5 px-3 w-12 text-center font-bold">#</th>
                {isColVisible('label') && (
                  <th className="py-3.5 px-4 font-bold">
                    {tab === 'by_invoice'
                      ? isBn
                        ? 'চালান ও কাস্টমার'
                        : 'Invoice & Customer'
                      : isBn
                        ? 'নাম / বিবরণ'
                        : 'Name / Particular'}
                  </th>
                )}
                {isColVisible('qty') && (
                  <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'বিক্রিত পরিমাণ' : 'Qty Sold'}</th>
                )}
                {isColVisible('sell') && (
                  <th className="py-3.5 px-3.5 font-bold text-right">
                    {tab === 'by_invoice' ? (isBn ? 'সর্বমোট বিল' : 'Invoice Total') : isBn ? 'মোট বিক্রয়' : 'Total Sell'}
                  </th>
                )}
                {isColVisible('cost') && (
                  <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'মোট ক্রয়মূল্য' : 'Total Cost'}</th>
                )}
                {isColVisible('margin') && (
                  <th className="py-3.5 px-3.5 font-bold min-w-[140px]">{isBn ? 'মার্জিন ও শেয়ার' : 'Margin & Share'}</th>
                )}
                {isColVisible('profit') && (
                  <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'মোট লাভ' : 'Gross Profit'}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'রিপোর্ট লোড হচ্ছে...' : 'Loading profit & loss report...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No profit records found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r, idx) => {
                  const rank = (page - 1) * pageSize + idx + 1;
                  const qty = Number(r.qty_sold ?? 0);
                  const sell = tab === 'by_invoice' ? Number(r.final_total ?? r.total_sell ?? 0) : Number(r.total_sell ?? 0);
                  const cost = Number(r.total_cost ?? 0);
                  const profit = Number(r.gross_profit ?? 0);
                  const marginPct = sell > 0 ? (profit / sell) * 100 : 0;
                  const barPct = Math.min(100, Math.max(4, Math.round((Math.abs(profit) / tabTotals.maxAbsProfit) * 100)));
                  const dateMeta = tab === 'by_invoice' ? formatBDDateTime(String(r.transaction_date ?? '')) : null;

                  return (
                    <tr key={idx} className="hover:bg-slate-500/5 transition-colors">
                      <td className="py-3 px-3 text-center ss-num">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-[11px] font-bold ${
                            rank === 1
                              ? 'bg-amber-500/18 text-amber-700'
                              : rank === 2
                                ? 'bg-slate-500/18 text-slate-700'
                                : rank === 3
                                  ? 'bg-orange-500/15 text-orange-700'
                                  : 'bg-slate-500/8 opacity-65'
                          }`}
                        >
                          {rank}
                        </span>
                      </td>

                      {isColVisible('label') && (
                        <td className="py-3 px-4">
                          {tab === 'by_invoice' ? (
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                                  {String(r.invoice_no ?? '-')}
                                </code>
                                {r.customer_id ? (
                                  <Link
                                    to={`/contacts/customers?details=${String(r.customer_id)}`}
                                    style={{ color: 'var(--ss-accent)' }}
                                    className="font-semibold hover:underline"
                                  >
                                    {String(r.customer_name ?? 'Walk-In Customer')}
                                  </Link>
                                ) : (
                                  <span className="font-semibold">{String(r.customer_name ?? 'Walk-In Customer')}</span>
                                )}
                              </div>
                              {dateMeta && (
                                <p className="text-[11px] opacity-55 ss-num">{dateMeta.full}</p>
                              )}
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              {tab === 'by_customer' && r.customer_id ? (
                                <Link
                                  to={`/contacts/customers?details=${String(r.customer_id)}`}
                                  style={{ color: 'var(--ss-accent)' }}
                                  className="font-semibold text-[13px] hover:underline"
                                >
                                  {String(r.label ?? '-')}
                                </Link>
                              ) : (
                                <span className="font-semibold text-[13px]">{String(r.label ?? '-')}</span>
                              )}
                              {typeof r.sku === 'string' && r.sku && (
                                <code className="px-1.5 py-0.2 rounded-md bg-slate-500/10 font-mono text-[10px] font-semibold opacity-75">
                                  {r.sku}
                                </code>
                              )}
                            </div>
                          )}
                        </td>
                      )}

                      {isColVisible('qty') && (
                        <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/8 font-semibold">
                            {qty.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                          </span>
                        </td>
                      )}

                      {isColVisible('sell') && (
                        <td className="py-3 px-3.5 text-right whitespace-nowrap font-semibold ss-num">
                          {formatBDT(sell)}
                        </td>
                      )}

                      {isColVisible('cost') && (
                        <td className="py-3 px-3.5 text-right whitespace-nowrap opacity-75 ss-num">
                          {formatBDT(cost)}
                        </td>
                      )}

                      {isColVisible('margin') && (
                        <td className="py-3 px-3.5">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px] ss-num">
                              <span
                                className={`font-bold ${marginPct >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}
                              >
                                {marginPct.toFixed(1)}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-500/12 overflow-hidden">
                              <div
                                style={{
                                  width: `${barPct}%`,
                                  backgroundColor: profit >= 0 ? 'var(--ss-accent)' : '#e11d48',
                                }}
                                className="h-full rounded-full transition-all"
                              />
                            </div>
                          </div>
                        </td>
                      )}

                      {isColVisible('profit') && (
                        <td className="py-3 px-4 text-right whitespace-nowrap ss-num">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-extrabold border ${
                              profit >= 0
                                ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20'
                                : 'bg-rose-500/10 text-rose-700 border-rose-500/20'
                            }`}
                          >
                            {formatBDT(profit)}
                          </span>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredRows.length > 0 && (
              <tfoot className="bg-slate-500/6 border-t border-slate-500/20 font-bold text-xs">
                <tr>
                  <td colSpan={isColVisible('label') ? 2 : 1} className="py-3 px-4">
                    {isBn ? `মোট (${filteredRows.length} টি সারি)` : `Total (${filteredRows.length} rows)`}
                  </td>
                  {isColVisible('qty') && (
                    <td className="py-3 px-3.5 text-right ss-num">
                      {tabTotals.qty.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                    </td>
                  )}
                  {isColVisible('sell') && (
                    <td className="py-3 px-3.5 text-right ss-num">{formatBDT(tabTotals.sell)}</td>
                  )}
                  {isColVisible('cost') && (
                    <td className="py-3 px-3.5 text-right ss-num opacity-80">{formatBDT(tabTotals.cost)}</td>
                  )}
                  {isColVisible('margin') && (
                    <td className="py-3 px-3.5 ss-num opacity-80">
                      {tabTotals.sell > 0 ? `${((tabTotals.profit / tabTotals.sell) * 100).toFixed(1)}%` : '0%'}
                    </td>
                  )}
                  {isColVisible('profit') && (
                    <td
                      className={`py-3 px-4 text-right ss-num ${tabTotals.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}
                    >
                      {formatBDT(tabTotals.profit)}
                    </td>
                  )}
                </tr>
              </tfoot>
            )}
          </table>
        </div>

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

// 2. Purchase & Sale Report
export function PurchaseSellReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);

  const { data } = useQuery({
    queryKey: ['report-purchase-sell', locationId, startDate, endDate],
    queryFn: () =>
      apiRequest<{
        purchase: { total_ex_tax: number; total_inc_tax: number; returns: number; due: number };
        sales: { total_ex_tax: number; total_inc_tax: number; returns: number; due: number };
        overall: { sell_minus_purchase: number; due_difference: number };
      }>(`/reports/purchase-sell?${qs.toString()}`),
  });

  return (
    <ReportShell
      title={isBn ? 'ক্রয় ও বিক্রয় রিপোর্ট (Purchase & Sale Report)' : 'Purchase & Sale Report'}
      subtitle={
        isBn
          ? 'মোট ক্রয়, মোট বিক্রয়, ফেরত ও বাকি টাকার তুলনামূলক বিবরণ'
          : 'Side-by-side purchases, sales, returns & receivables comparison'
      }
      locationId={locationId}
      onLocationChange={setLocationId}
      startDate={startDate}
      onStartDateChange={setStartDate}
      endDate={endDate}
      onEndDateChange={setEndDate}
      onExportCsv={() =>
        exportRowsToCsv(
          'purchase-sell.csv',
          ['Type', 'Ex. Tax', 'Inc. Tax', 'Returns', 'Due'],
          [
            ['Purchases', data?.purchase.total_ex_tax ?? 0, data?.purchase.total_inc_tax ?? 0, data?.purchase.returns ?? 0, data?.purchase.due ?? 0],
            ['Sales', data?.sales.total_ex_tax ?? 0, data?.sales.total_inc_tax ?? 0, data?.sales.returns ?? 0, data?.sales.due ?? 0],
          ]
        )
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-2.5">
          <div className="flex items-center gap-2 pb-2.5 border-b border-slate-500/15">
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold text-amber-700">{isBn ? 'ক্রয় (Purchases)' : 'Purchases'}</h2>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-500/10">
            <span className="opacity-75">{isBn ? 'মোট ক্রয় (ট্যাক্স ছাড়া):' : 'Total Purchase (Ex. Tax):'}</span>
            <strong className="ss-num">{formatBDT(data?.purchase.total_ex_tax ?? 0)}</strong>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-500/10">
            <span className="opacity-75">{isBn ? 'ট্যাক্সসহ ক্রয়:' : 'Purchase Inc. Tax:'}</span>
            <strong className="ss-num">{formatBDT(data?.purchase.total_inc_tax ?? 0)}</strong>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-500/10">
            <span className="opacity-75">{isBn ? 'ক্রয় ফেরত:' : 'Purchase Return:'}</span>
            <strong className="ss-num">{formatBDT(data?.purchase.returns ?? 0)}</strong>
          </div>
          <div className="flex justify-between py-1.5 text-rose-600">
            <span className="font-semibold">{isBn ? 'ক্রয় বাকি:' : 'Purchase Due:'}</span>
            <strong className="ss-num text-sm">{formatBDT(data?.purchase.due ?? 0)}</strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-2.5">
          <div className="flex items-center gap-2 pb-2.5 border-b border-slate-500/15">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <ShoppingCart className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold text-emerald-700">{isBn ? 'বিক্রয় (Sales)' : 'Sales'}</h2>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-500/10">
            <span className="opacity-75">{isBn ? 'মোট বিক্রয় (ট্যাক্স ছাড়া):' : 'Total Sell (Ex. Tax):'}</span>
            <strong className="ss-num">{formatBDT(data?.sales.total_ex_tax ?? 0)}</strong>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-500/10">
            <span className="opacity-75">{isBn ? 'ট্যাক্সসহ বিক্রয়:' : 'Sell Inc. Tax:'}</span>
            <strong className="ss-num">{formatBDT(data?.sales.total_inc_tax ?? 0)}</strong>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-500/10">
            <span className="opacity-75">{isBn ? 'বিক্রয় ফেরত:' : 'Sell Return:'}</span>
            <strong className="ss-num">{formatBDT(data?.sales.returns ?? 0)}</strong>
          </div>
          <div className="flex justify-between py-1.5 text-rose-600">
            <span className="font-semibold">{isBn ? 'বিক্রয় বাকি:' : 'Sell Due:'}</span>
            <strong className="ss-num text-sm">{formatBDT(data?.sales.due ?? 0)}</strong>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="bg-white rounded-2xl border border-sky-500/20 p-5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-700">
              {isBn ? 'সামগ্রিক পার্থক্য (বিক্রয় - ক্রয়)' : 'Overall (Sales - Purchases)'}
            </p>
            <p className="text-xl font-extrabold text-sky-700 mt-1 ss-num">
              {formatBDT(data?.overall.sell_minus_purchase ?? 0)}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-amber-500/20 p-5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
              {isBn ? 'বাকি টাকার পার্থক্য (Sell Due - Purchase Due)' : 'Due Difference (Sell Due - Purchase Due)'}
            </p>
            <p className="text-xl font-extrabold text-amber-700 mt-1 ss-num">
              {formatBDT(data?.overall.due_difference ?? 0)}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </div>
    </ReportShell>
  );
}

// 3. Tax Report (3 Tabs)
export function TaxReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'input' | 'output' | 'expense'>('output');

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

  const columns = [
    { key: 'date', label: isBn ? 'তারিখ' : 'Date' },
    { key: 'ref', label: isBn ? 'রেফারেন্স / চালান নং' : 'Ref / Invoice' },
    { key: 'contact', label: isBn ? 'কন্টাক্ট' : 'Contact' },
    { key: 'method', label: isBn ? 'পেমেন্টের মাধ্যম' : 'Payment Method' },
    { key: 'tax', label: isBn ? 'ট্যাক্স' : 'Tax' },
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total' },
  ];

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
                onClick={() => {
                  setTab(k);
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
          onPageChange={setPage}
        />
      </div>
    </ReportShell>
  );
}

// 4. Customer & Supplier Report (বাকি টাকার রিপোর্ট)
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
      apiRequest<{
        contacts: {
          id: number;
          contact_id: string;
          name: string;
          type: string;
          total_purchase: string;
          total_purchase_return: string;
          total_sell: string;
          total_sell_return: string;
          opening_balance: string;
          due: number;
        }[];
      }>(`/reports/customer-supplier?${qs.toString()}`),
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

  const columns = [
    { key: 'contact', label: isBn ? 'কন্টাক্ট' : 'Contact' },
    { key: 'purchase', label: isBn ? 'মোট ক্রয়' : 'Total Purchase' },
    { key: 'purchase_return', label: isBn ? 'ক্রয় ফেরত' : 'Purchase Return' },
    { key: 'sell', label: isBn ? 'মোট বিক্রয়' : 'Total Sell' },
    { key: 'sell_return', label: isBn ? 'বিক্রয় ফেরত' : 'Sell Return' },
    { key: 'opening', label: isBn ? 'ওপেনিং ব্যালেন্স' : 'Opening Due' },
    { key: 'due', label: isBn ? 'বকেয়া (Due)' : 'Net Due' },
  ];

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

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/12">
            {(
              [
                { id: false, label: isBn ? `সব কন্টাক্ট (${allRows.length})` : `All Contacts (${allRows.length})` },
                { id: true, label: isBn ? 'শুধু বকেয়া আছে' : 'With Due Only' },
              ] as const
            ).map((opt) => {
              const active = dueOnly === opt.id;
              return (
                <button
                  key={String(opt.id)}
                  type="button"
                  onClick={() => {
                    setDueOnly(opt.id);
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
                  {opt.label}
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
          searchPlaceholder={isBn ? 'নাম বা কন্টাক্ট আইডি খুঁজুন...' : 'Search contact name or ID...'}
          exportConfig={{
            filename: 'customer-supplier-report',
            title: isBn ? 'কাস্টমার ও সাপ্লায়ার রিপোর্ট' : 'Customer & Supplier Report',
            headers: ['Contact', 'Total Purchase', 'Purchase Return', 'Total Sell', 'Sell Return', 'Opening', 'Due'],
            rows: filteredRows.map((r) => [
              `${r.name} (${r.contact_id})`,
              r.total_purchase,
              r.total_purchase_return,
              r.total_sell,
              r.total_sell_return,
              r.opening_balance,
              r.due,
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('contact') && <th className="py-3.5 px-4 font-bold">{isBn ? 'কন্টাক্ট' : 'Contact'}</th>}
                {isColVisible('purchase') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'মোট ক্রয়' : 'Total Purchase'}</th>}
                {isColVisible('purchase_return') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'ক্রয় ফেরত' : 'Purchase Return'}</th>}
                {isColVisible('sell') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'মোট বিক্রয়' : 'Total Sell'}</th>}
                {isColVisible('sell_return') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'বিক্রয় ফেরত' : 'Sell Return'}</th>}
                {isColVisible('opening') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'ওপেনিং বাকি' : 'Opening Due'}</th>}
                {isColVisible('due') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'বকেয়া (Due)' : 'Due'}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'লোড হচ্ছে...' : 'Loading report...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No contacts found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r) => {
                  const pur = Number(r.total_purchase || 0);
                  const purRet = Number(r.total_purchase_return || 0);
                  const sell = Number(r.total_sell || 0);
                  const sellRet = Number(r.total_sell_return || 0);
                  const opening = Number(r.opening_balance || 0);
                  const isSup = r.type === 'supplier';
                  const initial = (r.name || 'C').trim().charAt(0).toUpperCase();
                  return (
                    <tr key={r.id} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('contact') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-9 h-9 rounded-xl border flex items-center justify-center font-bold text-xs shrink-0 ${
                                isSup
                                  ? 'bg-amber-500/12 text-amber-700 border-amber-500/20'
                                  : 'bg-sky-500/12 text-sky-700 border-sky-500/20'
                              }`}
                            >
                              {initial}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <Link
                                  to={`/contacts/${isSup ? 'suppliers' : 'customers'}?details=${r.id}`}
                                  style={{ color: 'var(--ss-accent)' }}
                                  className="font-bold text-[13px] hover:underline"
                                >
                                  {r.name}
                                </Link>
                                <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] font-semibold opacity-75">
                                  {r.contact_id}
                                </code>
                              </div>
                              <div className="mt-0.5">
                                <span
                                  className={`inline-flex items-center px-2 py-0.2 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                    isSup
                                      ? 'bg-amber-500/10 text-amber-700 border-amber-500/20'
                                      : r.type === 'both'
                                        ? 'bg-indigo-500/10 text-indigo-700 border-indigo-500/20'
                                        : 'bg-sky-500/10 text-sky-700 border-sky-500/20'
                                  }`}
                                >
                                  {r.type}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>
                      )}
                      {isColVisible('purchase') && (
                        <td className={`py-3 px-3.5 text-right ss-num ${pur > 0 ? 'font-semibold' : 'opacity-40'}`}>
                          {formatBDT(pur)}
                        </td>
                      )}
                      {isColVisible('purchase_return') && (
                        <td className={`py-3 px-3.5 text-right ss-num ${purRet > 0 ? 'font-semibold text-amber-600' : 'opacity-40'}`}>
                          {formatBDT(purRet)}
                        </td>
                      )}
                      {isColVisible('sell') && (
                        <td className={`py-3 px-3.5 text-right ss-num ${sell > 0 ? 'font-semibold text-emerald-700' : 'opacity-40'}`}>
                          {formatBDT(sell)}
                        </td>
                      )}
                      {isColVisible('sell_return') && (
                        <td className={`py-3 px-3.5 text-right ss-num ${sellRet > 0 ? 'font-semibold text-rose-600' : 'opacity-40'}`}>
                          {formatBDT(sellRet)}
                        </td>
                      )}
                      {isColVisible('opening') && (
                        <td className={`py-3 px-3.5 text-right ss-num ${opening !== 0 ? 'font-semibold' : 'opacity-40'}`}>
                          {formatBDT(opening)}
                        </td>
                      )}
                      {isColVisible('due') && (
                        <td className="py-3 px-4 text-right whitespace-nowrap ss-num">
                          {r.due > 0 ? (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-700 border border-rose-500/20 font-extrabold text-xs">
                              {formatBDT(r.due)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 font-semibold text-[11px]">
                              {formatBDT(0)}
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredRows.length > 0 && (
              <tfoot className="bg-slate-500/6 border-t border-slate-500/20 font-bold text-xs">
                <tr>
                  {isColVisible('contact') && (
                    <td className="py-3 px-4">
                      {isBn ? `সর্বমোট (${filteredRows.length} জন)` : `Total (${filteredRows.length} contacts)`}
                    </td>
                  )}
                  {isColVisible('purchase') && (
                    <td className="py-3 px-3.5 text-right ss-num">{formatBDT(stats.totalPurchase)}</td>
                  )}
                  {isColVisible('purchase_return') && (
                    <td className="py-3 px-3.5 text-right ss-num">{formatBDT(stats.totalPurchaseReturn)}</td>
                  )}
                  {isColVisible('sell') && (
                    <td className="py-3 px-3.5 text-right ss-num text-emerald-700">{formatBDT(stats.totalSell)}</td>
                  )}
                  {isColVisible('sell_return') && (
                    <td className="py-3 px-3.5 text-right ss-num">{formatBDT(stats.totalSellReturn)}</td>
                  )}
                  {isColVisible('opening') && (
                    <td className="py-3 px-3.5 text-right ss-num">{formatBDT(stats.totalOpening)}</td>
                  )}
                  {isColVisible('due') && (
                    <td className="py-3 px-4 text-right ss-num text-rose-600">{formatBDT(stats.totalDue)}</td>
                  )}
                </tr>
              </tfoot>
            )}
          </table>
        </div>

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

// 5. Customer Group Report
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
