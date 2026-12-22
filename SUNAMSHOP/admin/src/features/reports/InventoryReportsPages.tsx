import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Boxes,
  DollarSign,
  Flame,
  Loader2,
  Package,
  PlusCircle,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  TrendingUp,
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

// 6. Stock Report
export function StockReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'out_of_stock'>('all');
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (categoryId) qs.set('category_id', categoryId);
  if (brandId) qs.set('brand_id', brandId);

  const { data, isLoading } = useQuery({
    queryKey: ['report-stock', locationId, categoryId, brandId],
    queryFn: () =>
      apiRequest<{
        summary: { total_purchase_value: number; total_sale_value: number; potential_profit: number };
        rows: {
          product_name: string;
          variation_name: string;
          sub_sku: string;
          category_name: string | null;
          location_name: string;
          default_sell_price: string;
          qty_available: string;
          stock_value_purchase: number;
          stock_value_sale: number;
          potential_profit: number;
          total_sold: string;
          total_transferred: string;
          total_adjusted: string;
        }[];
      }>(`/reports/stock?${qs.toString()}`),
  });
  const { data: catRes } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => apiRequest<{ categories: { id: number; name: string }[] }>('/products/categories'),
  });
  const { data: brandRes } = useQuery({
    queryKey: ['admin-brands'],
    queryFn: () => apiRequest<{ brands: { id: number; name: string }[] }>('/products/brands'),
  });

  const allRows = useMemo(() => data?.rows ?? [], [data]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((r) => {
      const qty = Number(r.qty_available || 0);
      if (stockFilter === 'in_stock' && qty <= 0) return false;
      if (stockFilter === 'out_of_stock' && qty > 0) return false;
      if (!q) return true;
      return (
        r.product_name.toLowerCase().includes(q) ||
        r.sub_sku.toLowerCase().includes(q) ||
        (r.category_name ?? '').toLowerCase().includes(q) ||
        r.location_name.toLowerCase().includes(q)
      );
    });
  }, [allRows, search, stockFilter]);

  const pagedRows = paginateRows(filteredRows);

  const totals = useMemo(() => {
    let qty = 0;
    let purchaseVal = 0;
    let saleVal = 0;
    let profit = 0;
    let sold = 0;
    let transferred = 0;
    let adjusted = 0;
    for (const r of filteredRows) {
      qty += Number(r.qty_available || 0);
      purchaseVal += Number(r.stock_value_purchase || 0);
      saleVal += Number(r.stock_value_sale || 0);
      profit += Number(r.potential_profit || 0);
      sold += Number(r.total_sold || 0);
      transferred += Number(r.total_transferred || 0);
      adjusted += Number(r.total_adjusted || 0);
    }
    return { qty, purchaseVal, saleVal, profit, sold, transferred, adjusted };
  }, [filteredRows]);

  const columns = [
    { key: 'product', label: isBn ? 'পণ্য ও SKU' : 'Product & SKU' },
    { key: 'variation', label: isBn ? 'ভ্যারিয়েশন' : 'Variation' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'price', label: isBn ? 'বিক্রয়মূল্য' : 'Unit Sell Price' },
    { key: 'stock', label: isBn ? 'বর্তমান স্টক' : 'Current Stock' },
    { key: 'val_purchase', label: isBn ? 'ক্রয় মূল্যমান' : 'Value (Purchase)' },
    { key: 'val_sale', label: isBn ? 'বিক্রয় মূল্যমান' : 'Value (Sale)' },
    { key: 'profit', label: isBn ? 'সম্ভাব্য লাভ' : 'Potential Profit' },
    { key: 'sold', label: isBn ? 'বিক্রি' : 'Sold' },
    { key: 'transfer', label: isBn ? 'ট্রান্সফার' : 'Transferred' },
    { key: 'adjust', label: isBn ? 'অ্যাডজাস্ট' : 'Adjusted' },
  ];

  return (
    <ReportShell
      title={isBn ? 'স্টক রিপোর্ট (Stock Report)' : 'Stock Report'}
      subtitle={
        isBn
          ? 'শাখা ও ক্যাটাগরি অনুযায়ী বর্তমান স্টক ভ্যালুয়েশন ও সম্ভাব্য মুনাফা'
          : 'Current inventory valuation by purchase/sale price & stock movement breakdown'
      }
      locationId={locationId}
      onLocationChange={(val) => {
        setLocationId(val);
        setPage(1);
      }}
      hideDates
      extraFilters={
        <>
          <div className="min-w-[180px]">
            <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'ক্যাটাগরি' : 'Category'}</label>
            <SelectField
              size="sm"
              value={categoryId}
              onChange={(val) => {
                setCategoryId(val);
                setPage(1);
              }}
              placeholder={isBn ? 'সব ক্যাটাগরি' : 'All Categories'}
              options={[
                { value: '', label: isBn ? 'সব ক্যাটাগরি' : 'All Categories' },
                ...(catRes?.categories ?? []).map((c) => ({ value: String(c.id), label: c.name })),
              ]}
            />
          </div>
          <div className="min-w-[170px]">
            <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'ব্র্যান্ড' : 'Brand'}</label>
            <SelectField
              size="sm"
              value={brandId}
              onChange={(val) => {
                setBrandId(val);
                setPage(1);
              }}
              placeholder={isBn ? 'সব ব্র্যান্ড' : 'All Brands'}
              options={[
                { value: '', label: isBn ? 'সব ব্র্যান্ড' : 'All Brands' },
                ...(brandRes?.brands ?? []).map((b) => ({ value: String(b.id), label: b.name })),
              ]}
            />
          </div>
        </>
      }
      onExportCsv={() =>
        exportRowsToCsv(
          'stock-report.csv',
          ['SKU', 'Product', 'Location', 'Sell Price', 'Current Stock', 'Value (Purchase)', 'Value (Sale)', 'Potential Profit', 'Sold', 'Transferred', 'Adjusted'],
          filteredRows.map((r) => [
            r.sub_sku,
            r.product_name,
            r.location_name,
            r.default_sell_price,
            r.qty_available,
            r.stock_value_purchase,
            r.stock_value_sale,
            r.potential_profit,
            r.total_sold,
            r.total_transferred,
            r.total_adjusted,
          ])
        )
      }
    >
      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট আইটেম' : 'Stock Items'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{filteredRows.length}</p>
          </div>
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          >
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'স্টক ভ্যালু (ক্রয়মূল্যে)' : 'Stock Value (Purchase)'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(data?.summary.total_purchase_value ?? 0)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'স্টক ভ্যালু (বিক্রয়মূল্যে)' : 'Stock Value (Sale)'}
            </p>
            <p className="text-xl font-bold mt-1 text-sky-600 ss-num">
              {formatBDT(data?.summary.total_sale_value ?? 0)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-500/20 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              {isBn ? 'সম্ভাব্য লাভ' : 'Potential Profit'}
            </p>
            <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">
              {formatBDT(data?.summary.potential_profit ?? 0)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Stock Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/12">
            {(
              [
                { id: 'all', label: isBn ? `সব পণ্য (${allRows.length})` : `All Items (${allRows.length})` },
                { id: 'in_stock', label: isBn ? 'স্টকে আছে' : 'In Stock' },
                { id: 'out_of_stock', label: isBn ? 'স্টক শেষ' : 'Out of Stock' },
              ] as const
            ).map((opt) => {
              const active = stockFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setStockFilter(opt.id);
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
          searchPlaceholder={isBn ? 'SKU, পণ্যের নাম বা শাখা খুঁজুন...' : 'Search SKU, product or location...'}
          exportConfig={{
            filename: 'stock-report',
            title: isBn ? 'স্টক রিপোর্ট' : 'Stock Report',
            headers: ['SKU', 'Product', 'Variation', 'Location', 'Sell Price', 'Stock', 'Value (Purchase)', 'Value (Sale)', 'Potential Profit', 'Sold', 'Transferred', 'Adjusted'],
            rows: filteredRows.map((r) => [
              r.sub_sku,
              r.product_name,
              r.variation_name,
              r.location_name,
              r.default_sell_price,
              r.qty_available,
              r.stock_value_purchase,
              r.stock_value_sale,
              r.potential_profit,
              r.total_sold,
              r.total_transferred,
              r.total_adjusted,
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('product') && <th className="py-3.5 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>}
                {isColVisible('variation') && <th className="py-3.5 px-3 font-bold">{isBn ? 'ভ্যারিয়েশন' : 'Variation'}</th>}
                {isColVisible('location') && <th className="py-3.5 px-3 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
                {isColVisible('price') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'বিক্রয়মূল্য' : 'Sell Price'}</th>}
                {isColVisible('stock') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'বর্তমান স্টক' : 'Stock'}</th>}
                {isColVisible('val_purchase') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'ক্রয় মূল্যমান' : 'Value (Purchase)'}</th>}
                {isColVisible('val_sale') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'বিক্রয় মূল্যমান' : 'Value (Sale)'}</th>}
                {isColVisible('profit') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'সম্ভাব্য লাভ' : 'Potential Profit'}</th>}
                {isColVisible('sold') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'বিক্রি' : 'Sold'}</th>}
                {isColVisible('transfer') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'ট্রান্সফার' : 'Transfer'}</th>}
                {isColVisible('adjust') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'অ্যাডজাস্ট' : 'Adjust'}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'স্টক রিপোর্ট লোড হচ্ছে...' : 'Loading stock report...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো স্টক তথ্য পাওয়া যায়নি।' : 'No stock items found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r, i) => {
                  const qty = Number(r.qty_available || 0);
                  const sold = Number(r.total_sold || 0);
                  const transferred = Number(r.total_transferred || 0);
                  const adjusted = Number(r.total_adjusted || 0);
                  return (
                    <tr key={i} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('product') && (
                        <td className="py-3 px-4">
                          <div className="font-bold text-[13px]">{r.product_name}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] font-semibold opacity-80">
                              {r.sub_sku}
                            </code>
                            {r.category_name && (
                              <span className="text-[11px] opacity-55">· {r.category_name}</span>
                            )}
                          </div>
                        </td>
                      )}
                      {isColVisible('variation') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-slate-500/8 text-[11px] font-medium opacity-75">
                            {r.variation_name}
                          </span>
                        </td>
                      )}
                      {isColVisible('location') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 text-[11px] font-semibold">
                            {r.location_name}
                          </span>
                        </td>
                      )}
                      {isColVisible('price') && (
                        <td className="py-3 px-3 text-right whitespace-nowrap ss-num">
                          {formatBDT(Number(r.default_sell_price))}
                        </td>
                      )}
                      {isColVisible('stock') && (
                        <td className="py-3 px-3 text-right whitespace-nowrap ss-num">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                              qty <= 0
                                ? 'bg-rose-500/10 text-rose-700 border-rose-500/20'
                                : qty <= 10
                                  ? 'bg-amber-500/10 text-amber-700 border-amber-500/20'
                                  : 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20'
                            }`}
                          >
                            {qty.toFixed(2)}
                          </span>
                        </td>
                      )}
                      {isColVisible('val_purchase') && (
                        <td className="py-3 px-3 text-right whitespace-nowrap ss-num">
                          {formatBDT(r.stock_value_purchase)}
                        </td>
                      )}
                      {isColVisible('val_sale') && (
                        <td className="py-3 px-3 text-right whitespace-nowrap font-semibold ss-num">
                          {formatBDT(r.stock_value_sale)}
                        </td>
                      )}
                      {isColVisible('profit') && (
                        <td className="py-3 px-3 text-right whitespace-nowrap ss-num">
                          <span
                            className={`font-bold ${
                              r.potential_profit >= 0 ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {formatBDT(r.potential_profit)}
                          </span>
                        </td>
                      )}
                      {isColVisible('sold') && (
                        <td className={`py-3 px-3 text-right whitespace-nowrap ss-num ${sold > 0 ? 'font-semibold' : 'opacity-40'}`}>
                          {sold.toFixed(2)}
                        </td>
                      )}
                      {isColVisible('transfer') && (
                        <td className={`py-3 px-3 text-right whitespace-nowrap ss-num ${transferred > 0 ? 'font-semibold' : 'opacity-40'}`}>
                          {transferred.toFixed(2)}
                        </td>
                      )}
                      {isColVisible('adjust') && (
                        <td className={`py-3 px-4 text-right whitespace-nowrap ss-num ${adjusted > 0 ? 'font-semibold text-amber-600' : 'opacity-40'}`}>
                          {adjusted.toFixed(2)}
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
                  {isColVisible('product') && (
                    <td className="py-3 px-4">
                      {isBn ? `মোট (${filteredRows.length} টি আইটেম)` : `Total (${filteredRows.length} items)`}
                    </td>
                  )}
                  {isColVisible('variation') && <td />}
                  {isColVisible('location') && <td />}
                  {isColVisible('price') && <td />}
                  {isColVisible('stock') && <td className="py-3 px-3 text-right ss-num">{totals.qty.toFixed(2)}</td>}
                  {isColVisible('val_purchase') && <td className="py-3 px-3 text-right ss-num">{formatBDT(totals.purchaseVal)}</td>}
                  {isColVisible('val_sale') && <td className="py-3 px-3 text-right ss-num">{formatBDT(totals.saleVal)}</td>}
                  {isColVisible('profit') && (
                    <td className="py-3 px-3 text-right ss-num text-emerald-600">{formatBDT(totals.profit)}</td>
                  )}
                  {isColVisible('sold') && <td className="py-3 px-3 text-right ss-num">{totals.sold.toFixed(2)}</td>}
                  {isColVisible('transfer') && <td className="py-3 px-3 text-right ss-num">{totals.transferred.toFixed(2)}</td>}
                  {isColVisible('adjust') && <td className="py-3 px-4 text-right ss-num">{totals.adjusted.toFixed(2)}</td>}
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

// 7. Stock Adjustment Report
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
        rows: {
          id: number;
          transaction_date: string;
          ref_no: string;
          location_name: string;
          adjustment_type: string;
          final_total: string;
          total_amount_recovered: string;
          additional_notes: string;
          added_by_name: string;
        }[];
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

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('date') && <th className="py-3.5 px-4 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
                {isColVisible('ref') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'রেফারেন্স নং' : 'Ref No'}</th>}
                {isColVisible('location') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
                {isColVisible('type') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'ধরন' : 'Type'}</th>}
                {isColVisible('total') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>}
                {isColVisible('recovered') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'ফেরত পাওয়া টাকা' : 'Recovered'}</th>}
                {isColVisible('reason') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'কারণ' : 'Reason'}</th>}
                {isColVisible('added_by') && <th className="py-3.5 px-4 font-bold">{isBn ? 'যোগ করেছেন' : 'Added By'}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'লোড হচ্ছে...' : 'Loading adjustments...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো স্টক অ্যাডজাস্টমেন্ট পাওয়া যায়নি।' : 'No stock adjustments found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r) => {
                  const dt = formatBDDateTime(r.transaction_date);
                  return (
                    <tr key={r.id} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('date') && (
                        <td className="py-3 px-4 whitespace-nowrap ss-num">
                          <div className="font-semibold">{dt.date}</div>
                          {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                        </td>
                      )}
                      {isColVisible('ref') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                            {r.ref_no}
                          </code>
                        </td>
                      )}
                      {isColVisible('location') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-slate-500/10 text-[11px] font-medium">
                            {r.location_name}
                          </span>
                        </td>
                      )}
                      {isColVisible('type') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                              r.adjustment_type === 'abnormal'
                                ? 'bg-rose-500/10 text-rose-700 border-rose-500/20'
                                : 'bg-amber-500/10 text-amber-700 border-amber-500/20'
                            }`}
                          >
                            {r.adjustment_type}
                          </span>
                        </td>
                      )}
                      {isColVisible('total') && (
                        <td className="py-3 px-3.5 text-right font-bold ss-num">{formatBDT(Number(r.final_total))}</td>
                      )}
                      {isColVisible('recovered') && (
                        <td className="py-3 px-3.5 text-right text-emerald-600 font-semibold ss-num">
                          {formatBDT(Number(r.total_amount_recovered))}
                        </td>
                      )}
                      {isColVisible('reason') && <td className="py-3 px-3.5 max-w-[240px] truncate">{r.additional_notes || '—'}</td>}
                      {isColVisible('added_by') && <td className="py-3 px-4 whitespace-nowrap opacity-75">{r.added_by_name}</td>}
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

// 8. Trending Products Report
export function TrendingProductsReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [limit, setLimit] = useState('10');

  const qs = new URLSearchParams({ limit });
  if (locationId) qs.set('location_id', locationId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);

  const { data, isLoading } = useQuery({
    queryKey: ['report-trending', locationId, startDate, endDate, limit],
    queryFn: () =>
      apiRequest<{
        products: {
          id: number;
          product_name: string;
          sku: string;
          unit_short_name: string;
          total_sold: string;
          total_revenue: string;
        }[];
      }>(`/reports/trending-products?${qs.toString()}`),
  });

  const rows = data?.products ?? [];
  const maxQty = Math.max(1, ...rows.map((r) => Number(r.total_sold)));

  return (
    <ReportShell
      title={isBn ? 'জনপ্রিয় পণ্য (Trending Products)' : 'Trending Products'}
      subtitle={
        isBn
          ? 'বিক্রিত পরিমাণের ভিত্তিতে শীর্ষ জনপ্রিয় পণ্যগুলোর তালিকা'
          : 'Top-selling products ranked by units sold & total revenue'
      }
      locationId={locationId}
      onLocationChange={setLocationId}
      startDate={startDate}
      onStartDateChange={setStartDate}
      endDate={endDate}
      onEndDateChange={setEndDate}
      extraFilters={
        <div className="min-w-[130px]">
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'পণ্যের সংখ্যা' : 'Top Limit'}</label>
          <SelectField
            size="sm"
            value={limit}
            onChange={setLimit}
            searchable={false}
            options={[
              { value: '5', label: isBn ? 'শীর্ষ ৫টি' : 'Top 5' },
              { value: '10', label: isBn ? 'শীর্ষ ১০টি' : 'Top 10' },
              { value: '20', label: isBn ? 'শীর্ষ ২০টি' : 'Top 20' },
              { value: '50', label: isBn ? 'শীর্ষ ৫০টি' : 'Top 50' },
            ]}
          />
        </div>
      }
      onExportCsv={() =>
        exportRowsToCsv(
          'trending-products.csv',
          ['Product', 'SKU', 'Sold Units', 'Total Revenue'],
          rows.map((r) => [r.product_name, r.sku, r.total_sold, r.total_revenue])
        )
      }
    >
      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4 text-xs">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-500/12">
          <div className="w-8 h-8 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center">
            <Flame className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold">{isBn ? 'সর্বাধিক বিক্রিত পণ্য' : 'Top Performing Products'}</h2>
            <p className="text-[11px] opacity-60">
              {isBn ? 'বিক্রিত পরিমাণ ও মোট আয় অনুযায়ী র‍্যাংকিং' : 'Ranked by volume sold'}
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="py-12 text-center opacity-60">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              {isBn ? 'লোড হচ্ছে...' : 'Loading trending products...'}
            </span>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-12 text-center opacity-55">
            {isBn ? 'কোনো বিক্রয়ের ডেটা নেই।' : 'No sales data found for this period.'}
          </div>
        ) : (
          <div className="space-y-3.5">
            {rows.map((r, idx) => {
              const pct = Math.max(4, Math.round((Number(r.total_sold) / maxQty) * 100));
              return (
                <div key={r.id} className="p-3 rounded-xl border border-slate-500/12 bg-slate-500/3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-[11px] font-bold ss-num ${
                          idx === 0
                            ? 'bg-amber-500/20 text-amber-700'
                            : idx === 1
                              ? 'bg-slate-500/20 text-slate-700'
                              : idx === 2
                                ? 'bg-orange-500/15 text-orange-700'
                                : 'bg-slate-500/10 opacity-70'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <span className="font-bold text-[13px]">{r.product_name}</span>
                      <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] opacity-75">
                        {r.sku}
                      </code>
                    </div>
                    <div className="flex items-center gap-3 ss-num">
                      <span className="px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-700 font-bold text-[11px]">
                        {Number(r.total_sold).toFixed(2)} {r.unit_short_name}
                      </span>
                      <span className="font-extrabold text-emerald-600 text-xs">
                        {formatBDT(Number(r.total_revenue))}
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 bg-slate-500/12 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: 'var(--ss-accent)' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ReportShell>
  );
}

// 9. Product Entry Stock Report & 11. Product Purchase Report
function PurchaseLineReportBase({
  title,
  subtitle,
  endpoint,
  csvName,
}: {
  title: string;
  subtitle: string;
  endpoint: string;
  csvName: string;
}) {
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
    queryKey: ['report-pl', endpoint, locationId, startDate, endDate],
    queryFn: () =>
      apiRequest<{
        rows: {
          product_name: string;
          sku: string;
          supplier_id: number | null;
          supplier_name: string | null;
          ref_no: string | null;
          transaction_date: string;
          quantity: string;
          quantity_adjusted: string;
          purchase_price_inc_tax: string;
          subtotal: string;
          lot_number: string | null;
        }[];
      }>(`${endpoint}?${qs.toString()}`),
  });

  const allRows = useMemo(() => data?.rows ?? [], [data]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter(
      (r) =>
        r.product_name.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        (r.ref_no ?? '').toLowerCase().includes(q) ||
        (r.supplier_name ?? '').toLowerCase().includes(q)
    );
  }, [allRows, search]);

  const pagedRows = paginateRows(filteredRows);

  const totals = useMemo(() => {
    let qty = 0;
    let adj = 0;
    let sub = 0;
    for (const r of filteredRows) {
      qty += Number(r.quantity || 0);
      adj += Number(r.quantity_adjusted || 0);
      sub += Number(r.subtotal || 0);
    }
    return { qty, adj, sub };
  }, [filteredRows]);

  const columns = [
    { key: 'product', label: isBn ? 'পণ্য ও SKU' : 'Product & SKU' },
    { key: 'supplier', label: isBn ? 'সাপ্লায়ার' : 'Supplier' },
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Ref No' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'qty', label: isBn ? 'পরিমাণ' : 'Quantity' },
    { key: 'adj', label: isBn ? 'সমন্বয়' : 'Adjusted' },
    { key: 'price', label: isBn ? 'ক্রয়মূল্য' : 'Unit Cost' },
    { key: 'subtotal', label: isBn ? 'সাবটোটাল' : 'Subtotal' },
    { key: 'lot', label: 'Lot' },
  ];

  return (
    <ReportShell
      title={title}
      subtitle={subtitle}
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
          csvName,
          ['Product', 'SKU', 'Supplier', 'Ref No', 'Date', 'Quantity', 'Adjusted', 'Purchase Price', 'Subtotal', 'Lot'],
          filteredRows.map((r) => [
            r.product_name,
            r.sku,
            r.supplier_name ?? '-',
            r.ref_no ?? '-',
            r.transaction_date,
            r.quantity,
            r.quantity_adjusted,
            r.purchase_price_inc_tax,
            r.subtotal,
            r.lot_number ?? '',
          ])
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
          searchPlaceholder={isBn ? 'পণ্য, SKU, সাপ্লায়ার বা রেফারেন্স খুঁজুন...' : 'Search product, SKU, supplier or ref...'}
          exportConfig={{
            filename: csvName.replace('.csv', ''),
            title,
            headers: ['Product', 'SKU', 'Supplier', 'Ref No', 'Date', 'Qty', 'Adjusted', 'Unit Cost', 'Subtotal', 'Lot'],
            rows: filteredRows.map((r) => [
              r.product_name,
              r.sku,
              r.supplier_name ?? '-',
              r.ref_no ?? '-',
              formatBDDateTime(r.transaction_date).full,
              r.quantity,
              r.quantity_adjusted,
              r.purchase_price_inc_tax,
              r.subtotal,
              r.lot_number ?? '-',
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('product') && <th className="py-3.5 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>}
                {isColVisible('supplier') && <th className="py-3.5 px-3 font-bold">{isBn ? 'সাপ্লায়ার' : 'Supplier'}</th>}
                {isColVisible('ref') && <th className="py-3.5 px-3 font-bold">{isBn ? 'রেফারেন্স নং' : 'Ref No'}</th>}
                {isColVisible('date') && <th className="py-3.5 px-3 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
                {isColVisible('qty') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'পরিমাণ' : 'Qty'}</th>}
                {isColVisible('adj') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'অ্যাডজাস্টেড' : 'Adjusted'}</th>}
                {isColVisible('price') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'ক্রয়মূল্য' : 'Unit Cost'}</th>}
                {isColVisible('subtotal') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'সাবটোটাল' : 'Subtotal'}</th>}
                {isColVisible('lot') && <th className="py-3.5 px-4 font-bold">Lot</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'লোড হচ্ছে...' : 'Loading purchase lines...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No purchase records found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r, i) => {
                  const dt = formatBDDateTime(r.transaction_date);
                  const adj = Number(r.quantity_adjusted || 0);
                  return (
                    <tr key={i} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('product') && (
                        <td className="py-3 px-4">
                          <div className="font-bold text-[13px]">{r.product_name}</div>
                          <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] opacity-75">
                            {r.sku}
                          </code>
                        </td>
                      )}
                      {isColVisible('supplier') && (
                        <td className="py-3 px-3 font-semibold whitespace-nowrap">
                          {r.supplier_id ? (
                            <Link
                              to={`/contacts/suppliers?details=${r.supplier_id}`}
                              style={{ color: 'var(--ss-accent)' }}
                              className="hover:underline"
                            >
                              {r.supplier_name ?? '—'}
                            </Link>
                          ) : (
                            r.supplier_name ?? '—'
                          )}
                        </td>
                      )}
                      {isColVisible('ref') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {r.ref_no ? (
                            <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                              {r.ref_no}
                            </code>
                          ) : (
                            <span className="opacity-45">—</span>
                          )}
                        </td>
                      )}
                      {isColVisible('date') && (
                        <td className="py-3 px-3 whitespace-nowrap ss-num">
                          <div className="font-semibold">{dt.date}</div>
                          {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                        </td>
                      )}
                      {isColVisible('qty') && <td className="py-3 px-3 text-right font-semibold ss-num">{Number(r.quantity).toFixed(2)}</td>}
                      {isColVisible('adj') && (
                        <td className={`py-3 px-3 text-right ss-num ${adj > 0 ? 'text-amber-600 font-semibold' : 'opacity-40'}`}>
                          {adj.toFixed(2)}
                        </td>
                      )}
                      {isColVisible('price') && <td className="py-3 px-3 text-right ss-num">{formatBDT(Number(r.purchase_price_inc_tax))}</td>}
                      {isColVisible('subtotal') && <td className="py-3 px-3 text-right font-bold ss-num">{formatBDT(Number(r.subtotal))}</td>}
                      {isColVisible('lot') && <td className="py-3 px-4 opacity-75">{r.lot_number ?? '—'}</td>}
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredRows.length > 0 && (
              <tfoot className="bg-slate-500/6 border-t border-slate-500/20 font-bold text-xs">
                <tr>
                  {isColVisible('product') && <td className="py-3 px-4">{isBn ? `মোট (${filteredRows.length})` : `Total (${filteredRows.length})`}</td>}
                  {isColVisible('supplier') && <td />}
                  {isColVisible('ref') && <td />}
                  {isColVisible('date') && <td />}
                  {isColVisible('qty') && <td className="py-3 px-3 text-right ss-num">{totals.qty.toFixed(2)}</td>}
                  {isColVisible('adj') && <td className="py-3 px-3 text-right ss-num">{totals.adj.toFixed(2)}</td>}
                  {isColVisible('price') && <td />}
                  {isColVisible('subtotal') && <td className="py-3 px-3 text-right ss-num text-sky-700">{formatBDT(totals.sub)}</td>}
                  {isColVisible('lot') && <td />}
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

export function ProductEntryStockReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  return (
    <PurchaseLineReportBase
      title={isBn ? 'পণ্য এন্ট্রি স্টক রিপোর্ট (Product Entry Stock)' : 'Product Entry Stock Report'}
      subtitle={isBn ? 'স্টকে প্রবেশ করা সব পণ্যের ব্যাচ ও লট বিবরণ' : 'Stock intake history with unit costs & lot tracking'}
      endpoint="/reports/product-entry-stock"
      csvName="product-entry-stock.csv"
    />
  );
}

export function ProductPurchaseReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  return (
    <PurchaseLineReportBase
      title={isBn ? 'পণ্য ক্রয় রিপোর্ট (Product Purchase Report)' : 'Product Purchase Report'}
      subtitle={isBn ? 'আইটেম ভিত্তিক ক্রয় ইতিহাস, সাপ্লায়ার ও মূল্য তালিকা' : 'Itemized product purchase log & supplier cost breakdown'}
      endpoint="/reports/product-purchase"
      csvName="product-purchase-report.csv"
    />
  );
}

// 10. Items Report (Purchase-to-Sale lifecycle)
export function ItemsReportPage() {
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
  if (startDate) qs.set('sell_start', startDate);
  if (endDate) qs.set('sell_end', endDate);

  const { data, isLoading } = useQuery({
    queryKey: ['report-items', locationId, startDate, endDate],
    queryFn: () =>
      apiRequest<{
        rows: {
          product_name: string;
          sku: string;
          purchase_date: string | null;
          purchase_ref: string | null;
          supplier_id: number | null;
          supplier_name: string | null;
          purchase_price: string | null;
          sell_date: string;
          sell_invoice_no: string;
          customer_id: number | null;
          customer_name: string;
          location_name: string;
          sell_qty: string;
          sell_price: string;
          subtotal: string;
        }[];
      }>(`/reports/items?${qs.toString()}`),
  });

  const allRows = useMemo(() => data?.rows ?? [], [data]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter(
      (r) =>
        r.product_name.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.sell_invoice_no.toLowerCase().includes(q) ||
        r.customer_name.toLowerCase().includes(q) ||
        (r.supplier_name ?? '').toLowerCase().includes(q)
    );
  }, [allRows, search]);

  const pagedRows = paginateRows(filteredRows);

  const totals = useMemo(() => {
    let qty = 0;
    let sub = 0;
    for (const r of filteredRows) {
      qty += Number(r.sell_qty || 0);
      sub += Number(r.subtotal || 0);
    }
    return { qty, sub };
  }, [filteredRows]);

  const columns = [
    { key: 'product', label: isBn ? 'পণ্য ও SKU' : 'Product & SKU' },
    { key: 'purchase', label: isBn ? 'ক্রয় রেফারেন্স ও সাপ্লায়ার' : 'Purchase & Supplier' },
    { key: 'buy_price', label: isBn ? 'ক্রয় মূল্য' : 'Purchase Price' },
    { key: 'sell_date', label: isBn ? 'বিক্রয়ের তারিখ' : 'Sell Date' },
    { key: 'invoice', label: isBn ? 'চালান ও কাস্টমার' : 'Invoice & Customer' },
    { key: 'qty', label: isBn ? 'পরিমাণ' : 'Sell Qty' },
    { key: 'sell_price', label: isBn ? 'বিক্রয় মূল্য' : 'Sell Price' },
    { key: 'subtotal', label: isBn ? 'সাবটোটাল' : 'Subtotal' },
  ];

  return (
    <ReportShell
      title={isBn ? 'পণ্য রিপোর্ট (Items Report)' : 'Items Report'}
      subtitle={
        isBn
          ? 'প্রতিটি পণ্যের ক্রয় থেকে বিক্রয় পর্যন্ত সম্পূর্ণ লাইফসাইকেল ট্রেসিং'
          : 'End-to-end purchase-to-sale item traceability report'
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
          'items-report.csv',
          ['Product', 'SKU', 'Purchase Ref', 'Supplier', 'Purchase Price', 'Sell Invoice', 'Customer', 'Qty', 'Sell Price', 'Subtotal'],
          filteredRows.map((r) => [
            r.product_name,
            r.sku,
            r.purchase_ref ?? '-',
            r.supplier_name ?? '-',
            r.purchase_price ?? '0',
            r.sell_invoice_no,
            r.customer_name,
            r.sell_qty,
            r.sell_price,
            r.subtotal,
          ])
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
          searchPlaceholder={isBn ? 'পণ্য, SKU, চালান বা কাস্টমার খুঁজুন...' : 'Search product, SKU, invoice or customer...'}
          exportConfig={{
            filename: 'items-report',
            title: isBn ? 'পণ্য রিপোর্ট' : 'Items Report',
            headers: ['Product', 'SKU', 'Purchase Ref', 'Supplier', 'Buy Price', 'Sell Date', 'Invoice', 'Customer', 'Qty', 'Sell Price', 'Subtotal'],
            rows: filteredRows.map((r) => [
              r.product_name,
              r.sku,
              r.purchase_ref ?? '-',
              r.supplier_name ?? '-',
              r.purchase_price ?? '0',
              formatBDDateTime(r.sell_date).full,
              r.sell_invoice_no,
              r.customer_name,
              r.sell_qty,
              r.sell_price,
              r.subtotal,
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('product') && <th className="py-3.5 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>}
                {isColVisible('purchase') && <th className="py-3.5 px-3 font-bold">{isBn ? 'ক্রয় ও সাপ্লায়ার' : 'Purchase & Supplier'}</th>}
                {isColVisible('buy_price') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'ক্রয় মূল্য' : 'Buy Price'}</th>}
                {isColVisible('sell_date') && <th className="py-3.5 px-3 font-bold">{isBn ? 'বিক্রয়ের তারিখ' : 'Sell Date'}</th>}
                {isColVisible('invoice') && <th className="py-3.5 px-3 font-bold">{isBn ? 'চালান ও কাস্টমার' : 'Invoice & Customer'}</th>}
                {isColVisible('qty') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'পরিমাণ' : 'Sell Qty'}</th>}
                {isColVisible('sell_price') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'বিক্রয় মূল্য' : 'Sell Price'}</th>}
                {isColVisible('subtotal') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'সাবটোটাল' : 'Subtotal'}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'লোড হচ্ছে...' : 'Loading items report...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No item traceability records found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r, i) => {
                  const dt = formatBDDateTime(r.sell_date);
                  return (
                    <tr key={i} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('product') && (
                        <td className="py-3 px-4">
                          <div className="font-bold text-[13px]">{r.product_name}</div>
                          <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] opacity-75">
                            {r.sku}
                          </code>
                        </td>
                      )}
                      {isColVisible('purchase') && (
                        <td className="py-3 px-3">
                          <div className="font-semibold">
                            {r.supplier_id ? (
                              <Link
                                to={`/contacts/suppliers?details=${r.supplier_id}`}
                                style={{ color: 'var(--ss-accent)' }}
                                className="hover:underline"
                              >
                                {r.supplier_name ?? '—'}
                              </Link>
                            ) : (
                              r.supplier_name ?? '—'
                            )}
                          </div>
                          {r.purchase_ref && (
                            <code className="text-[10px] font-mono opacity-65">{r.purchase_ref}</code>
                          )}
                        </td>
                      )}
                      {isColVisible('buy_price') && (
                        <td className="py-3 px-3 text-right ss-num">
                          {r.purchase_price ? formatBDT(Number(r.purchase_price)) : '—'}
                        </td>
                      )}
                      {isColVisible('sell_date') && (
                        <td className="py-3 px-3 whitespace-nowrap ss-num">
                          <div className="font-semibold">{dt.date}</div>
                          {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                        </td>
                      )}
                      {isColVisible('invoice') && (
                        <td className="py-3 px-3">
                          <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                            {r.sell_invoice_no}
                          </code>
                          <div className="text-[11px] mt-0.5 font-semibold">
                            {r.customer_id ? (
                              <Link
                                to={`/contacts/customers?details=${r.customer_id}`}
                                style={{ color: 'var(--ss-accent)' }}
                                className="hover:underline"
                              >
                                {r.customer_name}
                              </Link>
                            ) : (
                              <span className="opacity-70">{r.customer_name}</span>
                            )}
                          </div>
                        </td>
                      )}
                      {isColVisible('qty') && (
                        <td className="py-3 px-3 text-right font-semibold ss-num">{Number(r.sell_qty).toFixed(2)}</td>
                      )}
                      {isColVisible('sell_price') && (
                        <td className="py-3 px-3 text-right ss-num">{formatBDT(Number(r.sell_price))}</td>
                      )}
                      {isColVisible('subtotal') && (
                        <td className="py-3 px-4 text-right font-bold text-emerald-600 ss-num">
                          {formatBDT(Number(r.subtotal))}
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
                  {isColVisible('product') && <td className="py-3 px-4">{isBn ? `মোট (${filteredRows.length})` : `Total (${filteredRows.length})`}</td>}
                  {isColVisible('purchase') && <td />}
                  {isColVisible('buy_price') && <td />}
                  {isColVisible('sell_date') && <td />}
                  {isColVisible('invoice') && <td />}
                  {isColVisible('qty') && <td className="py-3 px-3 text-right ss-num">{totals.qty.toFixed(2)}</td>}
                  {isColVisible('sell_price') && <td />}
                  {isColVisible('subtotal') && <td className="py-3 px-4 text-right ss-num text-emerald-600">{formatBDT(totals.sub)}</td>}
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

// 19. Product Stock Alert Report
export function StockAlertReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'out' | 'low'>('all');
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['report-stock-alert', locationId],
    queryFn: () =>
      apiRequest<{
        items: {
          product_id: number;
          product_name: string;
          variation_name?: string;
          sku: string;
          purchase_price?: string;
          sell_price?: string;
          location_name: string;
          qty_available: string;
          alert_quantity: string;
          unit_short_name: string;
        }[];
      }>(`/reports/stock-alert${locationId ? `?location_id=${locationId}` : ''}`),
  });

  const allRows = useMemo(() => data?.items ?? [], [data]);

  const stats = useMemo(() => {
    let outCount = 0;
    let lowCount = 0;
    let totalDeficit = 0;
    let totalReorderCost = 0;
    for (const r of allRows) {
      const qty = Number(r.qty_available || 0);
      const alertQty = Number(r.alert_quantity || 0);
      const deficit = Math.max(0, alertQty - qty);
      const cost = Number(r.purchase_price || 0);
      if (qty <= 0) outCount++;
      else lowCount++;
      totalDeficit += deficit;
      totalReorderCost += deficit * cost;
    }
    return {
      total: allRows.length,
      outCount,
      lowCount,
      totalDeficit,
      totalReorderCost,
    };
  }, [allRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((r) => {
      const qty = Number(r.qty_available || 0);
      if (severityFilter === 'out' && qty > 0) return false;
      if (severityFilter === 'low' && qty <= 0) return false;
      if (!q) return true;
      return (
        r.product_name.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.location_name.toLowerCase().includes(q)
      );
    });
  }, [allRows, search, severityFilter]);

  const pagedRows = paginateRows(filteredRows);

  const columns = [
    { key: 'product', label: isBn ? 'পণ্য ও SKU' : 'Product & SKU' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'status', label: isBn ? 'অবস্থা' : 'Severity' },
    { key: 'stock', label: isBn ? 'বর্তমান বনাম সীমা' : 'Stock vs Alert' },
    { key: 'deficit', label: isBn ? 'ঘাটতি / রিস্টক' : 'Shortage' },
    { key: 'action', label: isBn ? 'অ্যাকশন' : 'Action' },
  ];

  return (
    <ReportShell
      title={isBn ? 'কম স্টক তালিকা (Product Stock Alert)' : 'Product Stock Alert'}
      subtitle={
        isBn
          ? 'যেসব পণ্যের স্টক নির্ধারিত সতর্ক সীমার নিচে নেমে এসেছে বা শেষ হয়ে গেছে'
          : 'Products running below minimum alert threshold or completely out of stock'
      }
      locationId={locationId}
      onLocationChange={(v) => {
        setLocationId(v);
        setPage(1);
      }}
      hideDates
      onExportCsv={() =>
        exportRowsToCsv(
          'stock-alert.csv',
          ['Product', 'SKU', 'Location', 'Current Stock', 'Alert Quantity', 'Shortage'],
          filteredRows.map((r) => {
            const qty = Number(r.qty_available || 0);
            const alertQty = Number(r.alert_quantity || 0);
            return [r.product_name, r.sku, r.location_name, qty, alertQty, Math.max(0, alertQty - qty)];
          })
        )
      }
    >
      {/* 4-Card Alert KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট লো-স্টক অ্যালার্ট' : 'Total Alerts'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{stats.total}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-rose-500/20 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">
              {isBn ? 'স্টক সম্পূর্ণ শেষ' : 'Out of Stock'}
            </p>
            <p className="text-xl font-bold mt-1 text-rose-600 ss-num">{stats.outCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ঘাটতি ইউনিট' : 'Total Shortage Qty'}
            </p>
            <p className="text-xl font-bold mt-1 text-orange-600 ss-num">
              {stats.totalDeficit.toFixed(0)} {isBn ? 'ইউনিট' : 'units'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-orange-500/10 text-orange-600 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সম্ভাব্য রিস্টক খরচ' : 'Est. Restock Cost'}
            </p>
            <p className="text-xl font-bold mt-1 text-sky-600 ss-num">{formatBDT(stats.totalReorderCost)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/12">
            {(
              [
                { id: 'all', label: isBn ? `সব অ্যালার্ট (${stats.total})` : `All Alerts (${stats.total})` },
                { id: 'out', label: isBn ? `স্টক শেষ (${stats.outCount})` : `Out of Stock (${stats.outCount})` },
                { id: 'low', label: isBn ? `কম স্টক (${stats.lowCount})` : `Low Stock (${stats.lowCount})` },
              ] as const
            ).map((opt) => {
              const active = severityFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSeverityFilter(opt.id);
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
          searchPlaceholder={isBn ? 'পণ্য, SKU বা শাখা খুঁজুন...' : 'Search product, SKU or location...'}
          exportConfig={{
            filename: 'stock-alert',
            title: isBn ? 'কম স্টক তালিকা' : 'Product Stock Alert',
            headers: ['Product', 'SKU', 'Location', 'Current Stock', 'Alert Qty', 'Shortage'],
            rows: filteredRows.map((r) => {
              const qty = Number(r.qty_available || 0);
              const alertQty = Number(r.alert_quantity || 0);
              return [
                r.product_name,
                r.sku,
                r.location_name,
                `${qty.toFixed(2)} ${r.unit_short_name}`,
                alertQty.toFixed(2),
                Math.max(0, alertQty - qty).toFixed(2),
              ];
            }),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                <th className="py-3.5 px-3 w-12 text-center font-bold">#</th>
                {isColVisible('product') && <th className="py-3.5 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>}
                {isColVisible('location') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
                {isColVisible('status') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'অবস্থা' : 'Severity'}</th>}
                {isColVisible('stock') && <th className="py-3.5 px-3.5 font-bold min-w-[180px]">{isBn ? 'বর্তমান বনাম সতর্ক সীমা' : 'Current vs Alert Level'}</th>}
                {isColVisible('deficit') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'ঘাটতি ও আনুমানিক খরচ' : 'Shortage & Est. Cost'}</th>}
                {isColVisible('action') && <th className="py-3.5 px-4 font-bold text-right no-print">{isBn ? 'রিস্টক' : 'Action'}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'লোড হচ্ছে...' : 'Loading stock alerts...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center opacity-55">
                    {isBn ? 'সব পণ্যের স্টক পর্যাপ্ত আছে।' : 'All products are above alert quantity.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r, i) => {
                  const qty = Number(r.qty_available || 0);
                  const alertQty = Number(r.alert_quantity || 0);
                  const deficit = Math.max(0, alertQty - qty);
                  const estCost = deficit * Number(r.purchase_price || 0);
                  const isOut = qty <= 0;
                  const isCritical = !isOut && qty <= alertQty * 0.5;
                  const fillPct = alertQty > 0 ? Math.min(100, Math.max(isOut ? 0 : 6, Math.round((qty / alertQty) * 100))) : 0;

                  return (
                    <tr key={i} className="hover:bg-slate-500/5 transition-colors">
                      <td className="py-3 px-3 text-center ss-num">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-[11px] font-bold ${
                            isOut
                              ? 'bg-rose-500/15 text-rose-700'
                              : 'bg-amber-500/15 text-amber-700'
                          }`}
                        >
                          {(page - 1) * pageSize + i + 1}
                        </span>
                      </td>

                      {isColVisible('product') && (
                        <td className="py-3 px-4">
                          <Link
                            to={`/products/${r.product_id}/edit`}
                            style={{ color: 'var(--ss-accent)' }}
                            className="font-bold text-[13px] hover:underline block"
                          >
                            {r.product_name}
                          </Link>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] font-semibold opacity-80">
                              {r.sku}
                            </code>
                            {r.variation_name && r.variation_name !== 'DUMMY' && (
                              <span className="text-[10px] opacity-60">· {r.variation_name}</span>
                            )}
                          </div>
                        </td>
                      )}

                      {isColVisible('location') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span className="px-2.5 py-1 rounded-lg bg-slate-500/10 text-[11px] font-semibold">
                            {r.location_name}
                          </span>
                        </td>
                      )}

                      {isColVisible('status') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          {isOut ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/12 text-rose-700 border border-rose-500/25 text-[10px] font-bold uppercase tracking-wider">
                              <AlertTriangle className="w-3 h-3" />
                              {isBn ? 'স্টক শেষ' : 'Out of Stock'}
                            </span>
                          ) : isCritical ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-500/12 text-orange-700 border border-orange-500/25 text-[10px] font-bold uppercase tracking-wider">
                              {isBn ? 'অতি জরুরি' : 'Critical'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/12 text-amber-700 border border-amber-500/25 text-[10px] font-bold uppercase tracking-wider">
                              {isBn ? 'কম স্টক' : 'Low Stock'}
                            </span>
                          )}
                        </td>
                      )}

                      {isColVisible('stock') && (
                        <td className="py-3 px-3.5">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-[11px] ss-num">
                              <span className={`font-extrabold ${isOut ? 'text-rose-600' : 'text-amber-700'}`}>
                                {qty.toFixed(2)} {r.unit_short_name}
                              </span>
                              <span className="opacity-60">
                                {isBn ? 'সীমা:' : 'Alert:'} {alertQty.toFixed(2)}
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-500/12 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  isOut ? 'bg-rose-600' : isCritical ? 'bg-orange-500' : 'bg-amber-500'
                                }`}
                                style={{ width: `${fillPct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                      )}

                      {isColVisible('deficit') && (
                        <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num">
                          <div className="font-bold text-rose-600">
                            -{deficit.toFixed(2)} {r.unit_short_name}
                          </div>
                          {estCost > 0 && (
                            <div className="text-[11px] opacity-60">≈ {formatBDT(estCost)}</div>
                          )}
                        </td>
                      )}

                      {isColVisible('action') && (
                        <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                          <Link
                            to="/purchases/create"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-semibold text-[11px] transition-colors"
                          >
                            <PlusCircle className="w-3.5 h-3.5" />
                            <span>{isBn ? 'ক্রয় করুন' : 'Restock'}</span>
                          </Link>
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
                  <td colSpan={isColVisible('product') ? 2 : 1} className="py-3 px-4">
                    {isBn ? `সর্বমোট (${filteredRows.length} টি পণ্য)` : `Total (${filteredRows.length} alerts)`}
                  </td>
                  {isColVisible('location') && <td />}
                  {isColVisible('status') && <td />}
                  {isColVisible('stock') && (
                    <td className="py-3 px-3.5 ss-num opacity-80">
                      {isBn ? 'মোট ঘাটতি:' : 'Total Shortage:'} {stats.totalDeficit.toFixed(2)}
                    </td>
                  )}
                  {isColVisible('deficit') && (
                    <td className="py-3 px-3.5 text-right ss-num text-sky-700">
                      ≈ {formatBDT(stats.totalReorderCost)}
                    </td>
                  )}
                  {isColVisible('action') && <td />}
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
