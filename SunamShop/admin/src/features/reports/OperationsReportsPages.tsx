import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Award,
  Banknote,
  CreditCard,
  DollarSign,
  Eye,
  FileText,
  Landmark,
  Layers,
  Loader2,
  MonitorSmartphone,
  Package,
  Printer,
  Receipt,
  ShoppingCart,
  Smartphone,
  TrendingUp,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDDateTime, formatBDT } from '../../lib/formatters';
import { PAYMENT_METHODS, paymentMethodLabel } from '../../lib/sales-constants';
import {
  DataTablePagination,
  DataTableToolbar,
  exportRowsToCsv,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';
import { ReportShell } from './ReportLayout';

function PaymentMethodBadge({ method }: { method: string }) {
  const m = (method ?? '').toLowerCase();
  const label = paymentMethodLabel(method);

  if (m === 'cash') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 border border-emerald-500/25 text-[11px] font-semibold">
        <Banknote className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (m === 'bank_transfer') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/12 text-sky-700 border border-sky-500/25 text-[11px] font-semibold">
        <Landmark className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (m === 'card') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/12 text-indigo-700 border border-indigo-500/25 text-[11px] font-semibold">
        <CreditCard className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (m === 'cheque') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/12 text-amber-700 border border-amber-500/25 text-[11px] font-semibold">
        <FileText className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (m === 'advance') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-500/12 text-teal-700 border border-teal-500/25 text-[11px] font-semibold">
        <Wallet className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-500/12 text-purple-700 border border-purple-500/25 text-[11px] font-semibold">
      <Smartphone className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

// 12. Product Sell Report (5 Tabs + Time Range Filter)
export function ProductSellReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'detailed' | 'detailed_with_purchase' | 'grouped' | 'by_category' | 'by_brand'>(
    'detailed'
  );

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

  const columns =
    tab === 'detailed'
      ? [
          { key: 'product', label: isBn ? 'পণ্য ও SKU' : 'Product & SKU' },
          { key: 'customer', label: isBn ? 'কাস্টমার' : 'Customer' },
          { key: 'invoice', label: isBn ? 'চালান নং' : 'Invoice No' },
          { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
          { key: 'qty', label: isBn ? 'পরিমাণ' : 'Qty' },
          { key: 'price', label: isBn ? 'একক মূল্য' : 'Unit Price' },
          { key: 'discount', label: isBn ? 'ডিসকাউন্ট' : 'Discount' },
          { key: 'tax', label: isBn ? 'ট্যাক্স' : 'Tax' },
          { key: 'total', label: isBn ? 'মোট' : 'Total' },
        ]
      : tab === 'detailed_with_purchase'
        ? [
            { key: 'product', label: isBn ? 'পণ্য ও SKU' : 'Product & SKU' },
            { key: 'customer', label: isBn ? 'কাস্টমার' : 'Customer' },
            { key: 'invoice', label: isBn ? 'চালান নং' : 'Invoice No' },
            { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
            { key: 'purchase', label: isBn ? 'ক্রয় রেফ ও সাপ্লায়ার' : 'Purchase & Supplier' },
            { key: 'qty', label: isBn ? 'পরিমাণ' : 'Qty' },
          ]
        : tab === 'grouped'
          ? [
              { key: 'product', label: isBn ? 'পণ্য ও SKU' : 'Product & SKU' },
              { key: 'date', label: isBn ? 'সর্বশেষ বিক্রয়' : 'Last Sold' },
              { key: 'stock', label: isBn ? 'বর্তমান স্টক' : 'Current Stock' },
              { key: 'qty', label: isBn ? 'মোট বিক্রি ইউনিট' : 'Total Sold Qty' },
              { key: 'total', label: isBn ? 'মোট টাকা' : 'Total Amount' },
            ]
          : [
              { key: 'group', label: tab === 'by_category' ? (isBn ? 'ক্যাটাগরি' : 'Category') : isBn ? 'ব্র্যান্ড' : 'Brand' },
              { key: 'qty', label: isBn ? 'মোট বিক্রি ইউনিট' : 'Total Sold Qty' },
              { key: 'total', label: isBn ? 'মোট টাকা' : 'Total Amount' },
            ];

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
      {/* 3-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট রেকর্ড / গ্রুপ' : 'Total Entries'}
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
            <ShoppingCart className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট বিক্রি হওয়া পরিমাণ' : 'Total Units Sold'}
            </p>
            <p className="text-xl font-bold mt-1 text-sky-600 ss-num">{stats.totalQty.toFixed(2)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-500/20 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              {isBn ? 'মোট বিক্রয় মূল্য' : 'Total Sales Value'}
            </p>
            <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">{formatBDT(stats.totalAmount)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Table Card */}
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

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              {tab === 'detailed' && (
                <tr>
                  {isColVisible('product') && <th className="py-3.5 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>}
                  {isColVisible('customer') && <th className="py-3.5 px-3 font-bold">{isBn ? 'কাস্টমার' : 'Customer'}</th>}
                  {isColVisible('invoice') && <th className="py-3.5 px-3 font-bold">{isBn ? 'চালান নং' : 'Invoice No'}</th>}
                  {isColVisible('date') && <th className="py-3.5 px-3 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
                  {isColVisible('qty') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'পরিমাণ' : 'Qty'}</th>}
                  {isColVisible('price') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'একক মূল্য' : 'Unit Price'}</th>}
                  {isColVisible('discount') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'ডিসকাউন্ট' : 'Discount'}</th>}
                  {isColVisible('tax') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'ট্যাক্স' : 'Tax'}</th>}
                  {isColVisible('total') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'মোট' : 'Total'}</th>}
                </tr>
              )}
              {tab === 'detailed_with_purchase' && (
                <tr>
                  {isColVisible('product') && <th className="py-3.5 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>}
                  {isColVisible('customer') && <th className="py-3.5 px-3 font-bold">{isBn ? 'কাস্টমার' : 'Customer'}</th>}
                  {isColVisible('invoice') && <th className="py-3.5 px-3 font-bold">{isBn ? 'চালান নং' : 'Invoice No'}</th>}
                  {isColVisible('date') && <th className="py-3.5 px-3 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
                  {isColVisible('purchase') && <th className="py-3.5 px-3 font-bold">{isBn ? 'ক্রয় রেফ ও সাপ্লায়ার' : 'Purchase & Supplier'}</th>}
                  {isColVisible('qty') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'পরিমাণ' : 'Qty'}</th>}
                </tr>
              )}
              {tab === 'grouped' && (
                <tr>
                  {isColVisible('product') && <th className="py-3.5 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>}
                  {isColVisible('date') && <th className="py-3.5 px-3 font-bold">{isBn ? 'সর্বশেষ বিক্রয়' : 'Last Sold'}</th>}
                  {isColVisible('stock') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'বর্তমান স্টক' : 'Stock'}</th>}
                  {isColVisible('qty') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'মোট বিক্রি' : 'Total Sold'}</th>}
                  {isColVisible('total') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>}
                </tr>
              )}
              {(tab === 'by_category' || tab === 'by_brand') && (
                <tr>
                  {isColVisible('group') && (
                    <th className="py-3.5 px-4 font-bold">
                      {tab === 'by_category' ? (isBn ? 'ক্যাটাগরি' : 'Category') : isBn ? 'ব্র্যান্ড' : 'Brand'}
                    </th>
                  )}
                  {isColVisible('qty') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'মোট বিক্রি ইউনিট' : 'Total Sold Qty'}</th>}
                  {isColVisible('total') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>}
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'লোড হচ্ছে...' : 'Loading product sales...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো বিক্রয়ের তথ্য নেই।' : 'No sales records found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r, i) => {
                  const dt = formatBDDateTime(String(r.transaction_date ?? r.last_sold_at ?? ''));
                  const discAmt = Number(r.line_discount_amount ?? 0);
                  const taxAmt = Number(r.item_tax ?? 0);
                  return (
                    <tr key={i} className="hover:bg-slate-500/5 transition-colors">
                      {tab === 'detailed' && (
                        <>
                          {isColVisible('product') && (
                            <td className="py-3 px-4">
                              <div className="font-bold text-[13px]">{String(r.product_name ?? '')}</div>
                              <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] opacity-75">
                                {String(r.sku ?? '')}
                              </code>
                            </td>
                          )}
                          {isColVisible('customer') && (
                            <td className="py-3 px-3 whitespace-nowrap font-semibold">
                              {r.customer_id ? (
                                <Link
                                  to={`/contacts/customers?details=${String(r.customer_id)}`}
                                  style={{ color: 'var(--ss-accent)' }}
                                  className="hover:underline"
                                >
                                  {String(r.customer_name ?? '')}
                                </Link>
                              ) : (
                                String(r.customer_name ?? '')
                              )}
                            </td>
                          )}
                          {isColVisible('invoice') && (
                            <td className="py-3 px-3 whitespace-nowrap">
                              <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                                {String(r.invoice_no ?? '')}
                              </code>
                            </td>
                          )}
                          {isColVisible('date') && (
                            <td className="py-3 px-3 whitespace-nowrap ss-num">
                              <div className="font-semibold">{dt.date}</div>
                              {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                            </td>
                          )}
                          {isColVisible('qty') && (
                            <td className="py-3 px-3 text-right whitespace-nowrap ss-num font-semibold">
                              {Number(r.quantity ?? 0).toFixed(2)}
                            </td>
                          )}
                          {isColVisible('price') && (
                            <td className="py-3 px-3 text-right whitespace-nowrap ss-num">
                              {formatBDT(Number(r.unit_price_before_discount ?? 0))}
                            </td>
                          )}
                          {isColVisible('discount') && (
                            <td className={`py-3 px-3 text-right whitespace-nowrap ss-num ${discAmt > 0 ? 'text-amber-600 font-semibold' : 'opacity-40'}`}>
                              {formatBDT(discAmt)}
                            </td>
                          )}
                          {isColVisible('tax') && (
                            <td className={`py-3 px-3 text-right whitespace-nowrap ss-num ${taxAmt > 0 ? 'font-semibold' : 'opacity-40'}`}>
                              {formatBDT(taxAmt)}
                            </td>
                          )}
                          {isColVisible('total') && (
                            <td className="py-3 px-4 text-right whitespace-nowrap font-bold text-emerald-600 ss-num">
                              {formatBDT(Number(r.total_amount ?? 0))}
                            </td>
                          )}
                        </>
                      )}

                      {tab === 'detailed_with_purchase' && (
                        <>
                          {isColVisible('product') && (
                            <td className="py-3 px-4">
                              <div className="font-bold text-[13px]">{String(r.product_name ?? '')}</div>
                              <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] opacity-75">
                                {String(r.sku ?? '')}
                              </code>
                            </td>
                          )}
                          {isColVisible('customer') && (
                            <td className="py-3 px-3 font-semibold whitespace-nowrap">
                              {r.customer_id ? (
                                <Link
                                  to={`/contacts/customers?details=${String(r.customer_id)}`}
                                  style={{ color: 'var(--ss-accent)' }}
                                  className="hover:underline"
                                >
                                  {String(r.customer_name ?? '')}
                                </Link>
                              ) : (
                                String(r.customer_name ?? '')
                              )}
                            </td>
                          )}
                          {isColVisible('invoice') && (
                            <td className="py-3 px-3 whitespace-nowrap">
                              <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                                {String(r.invoice_no ?? '')}
                              </code>
                            </td>
                          )}
                          {isColVisible('date') && (
                            <td className="py-3 px-3 whitespace-nowrap ss-num">
                              <div className="font-semibold">{dt.date}</div>
                              {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                            </td>
                          )}
                          {isColVisible('purchase') && (
                            <td className="py-3 px-3">
                              <div className="font-semibold">
                                {r.supplier_id ? (
                                  <Link
                                    to={`/contacts/suppliers?details=${String(r.supplier_id)}`}
                                    style={{ color: 'var(--ss-accent)' }}
                                    className="hover:underline"
                                  >
                                    {String(r.supplier_name ?? '—')}
                                  </Link>
                                ) : (
                                  String(r.supplier_name ?? '—')
                                )}
                              </div>
                              {Boolean(r.purchase_ref_no) && (
                                <code className="text-[10px] font-mono opacity-70">{String(r.purchase_ref_no)}</code>
                              )}
                            </td>
                          )}
                          {isColVisible('qty') && (
                            <td className="py-3 px-4 text-right whitespace-nowrap font-bold ss-num">
                              {Number(r.quantity ?? 0).toFixed(2)}
                            </td>
                          )}
                        </>
                      )}

                      {tab === 'grouped' && (
                        <>
                          {isColVisible('product') && (
                            <td className="py-3 px-4">
                              <div className="font-bold text-[13px]">{String(r.product_name ?? '')}</div>
                              <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] opacity-75">
                                {String(r.sku ?? '')}
                              </code>
                            </td>
                          )}
                          {isColVisible('date') && (
                            <td className="py-3 px-3 whitespace-nowrap ss-num">
                              <div className="font-semibold">{dt.date}</div>
                              {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                            </td>
                          )}
                          {isColVisible('stock') && (
                            <td className="py-3 px-3 text-right whitespace-nowrap ss-num font-semibold">
                              {Number(r.current_stock ?? 0).toFixed(2)}
                            </td>
                          )}
                          {isColVisible('qty') && (
                            <td className="py-3 px-3 text-right whitespace-nowrap ss-num font-bold text-sky-600">
                              {Number(r.total_sold_qty ?? 0).toFixed(2)}
                            </td>
                          )}
                          {isColVisible('total') && (
                            <td className="py-3 px-4 text-right whitespace-nowrap font-bold text-emerald-600 ss-num">
                              {formatBDT(Number(r.total_amount ?? 0))}
                            </td>
                          )}
                        </>
                      )}

                      {(tab === 'by_category' || tab === 'by_brand') && (
                        <>
                          {isColVisible('group') && (
                            <td className="py-3 px-4 font-bold flex items-center gap-2">
                              <Layers className="w-4 h-4 opacity-55" />
                              <span>{String(r.category_name ?? r.brand_name ?? '—')}</span>
                            </td>
                          )}
                          {isColVisible('qty') && (
                            <td className="py-3 px-4 text-right whitespace-nowrap ss-num font-semibold">
                              {Number(r.total_sold_qty ?? 0).toFixed(2)}
                            </td>
                          )}
                          {isColVisible('total') && (
                            <td className="py-3 px-4 text-right whitespace-nowrap font-bold text-emerald-600 ss-num">
                              {formatBDT(Number(r.total_amount ?? 0))}
                            </td>
                          )}
                        </>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredRows.length > 0 && (
              <tfoot className="bg-slate-500/6 border-t border-slate-500/20 font-bold text-xs">
                <tr>
                  <td
                    colSpan={
                      tab === 'detailed'
                        ? 4
                        : tab === 'detailed_with_purchase'
                          ? 5
                          : tab === 'grouped'
                            ? 3
                            : 1
                    }
                    className="py-3 px-4"
                  >
                    {isBn ? `মোট (${filteredRows.length} টি সারি)` : `Total (${filteredRows.length} rows)`}
                  </td>
                  <td className="py-3 px-3 text-right ss-num">{stats.totalQty.toFixed(2)}</td>
                  {tab === 'detailed' && <td colSpan={3} />}
                  {tab !== 'detailed_with_purchase' && (
                    <td className="py-3 px-4 text-right ss-num text-emerald-600">{formatBDT(stats.totalAmount)}</td>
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

// 13. Purchase Payment Report & 14. Sell Payment Report
function PaymentReportBase({ mode }: { mode: 'purchase' | 'sell' }) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (methodFilter) qs.set('method', methodFilter);

  const isPurchase = mode === 'purchase';
  const { data, isLoading } = useQuery({
    queryKey: ['report-payments', mode, locationId, startDate, endDate, methodFilter],
    queryFn: () =>
      apiRequest<{
        payments: {
          id: number;
          payment_ref_no: string;
          paid_on: string;
          amount: string;
          method: string;
          supplier_id?: number | null;
          supplier_name?: string;
          customer_id?: number | null;
          customer_name?: string;
          customer_group_name?: string | null;
          purchase_ref_no?: string;
          sell_invoice_no?: string;
        }[];
      }>(`${isPurchase ? '/reports/purchase-payment' : '/reports/sell-payment'}?${qs.toString()}`),
  });

  const allRows = useMemo(() => data?.payments ?? [], [data]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((r) => {
      if (isPurchase && methodFilter && r.method !== methodFilter) return false;
      if (!q) return true;
      return (
        r.payment_ref_no.toLowerCase().includes(q) ||
        (r.supplier_name ?? '').toLowerCase().includes(q) ||
        (r.customer_name ?? '').toLowerCase().includes(q) ||
        (r.purchase_ref_no ?? '').toLowerCase().includes(q) ||
        (r.sell_invoice_no ?? '').toLowerCase().includes(q)
      );
    });
  }, [allRows, search, isPurchase, methodFilter]);

  const pagedRows = paginateRows(filteredRows);

  const stats = useMemo(() => {
    let totalAmount = 0;
    let cashAmount = 0;
    let digitalAmount = 0;
    for (const r of filteredRows) {
      const amt = Number(r.amount || 0);
      totalAmount += amt;
      if (r.method === 'cash') cashAmount += amt;
      else digitalAmount += amt;
    }
    return { count: filteredRows.length, totalAmount, cashAmount, digitalAmount };
  }, [filteredRows]);

  const columns = [
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Payment Ref' },
    { key: 'date', label: isBn ? 'পরিশোধের তারিখ' : 'Paid On' },
    { key: 'amount', label: isBn ? 'টাকার পরিমাণ' : 'Amount' },
    { key: 'contact', label: isPurchase ? (isBn ? 'সাপ্লায়ার' : 'Supplier') : isBn ? 'কাস্টমার' : 'Customer' },
    ...(!isPurchase ? [{ key: 'group', label: isBn ? 'ক্রেতার গ্রুপ' : 'Customer Group' }] : []),
    { key: 'method', label: isBn ? 'পেমেন্টের মাধ্যম' : 'Payment Method' },
    { key: 'tx', label: isPurchase ? (isBn ? 'ক্রয় রেফ' : 'Purchase Ref') : isBn ? 'চালান নং' : 'Invoice No' },
  ];

  return (
    <ReportShell
      title={
        isPurchase
          ? isBn
            ? 'ক্রয় পেমেন্ট রিপোর্ট (Purchase Payment Report)'
            : 'Purchase Payment Report'
          : isBn
            ? 'বিক্রয় পেমেন্ট রিপোর্ট (Sell Payment Report)'
            : 'Sell Payment Report'
      }
      subtitle={
        isPurchase
          ? isBn
            ? 'সাপ্লায়ারকে প্রদত্ত সব পেমেন্টের বিস্তারিত বিবরণ'
            : 'Supplier payment transactions across cash, bank & cards'
          : isBn
            ? 'কাস্টমারের কাছ থেকে প্রাপ্ত সব পেমেন্টের বিস্তারিত বিবরণ'
            : 'Customer payment collections by invoice, group & method'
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
        <div className="min-w-[190px]">
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'পেমেন্টের মাধ্যম' : 'Payment Method'}</label>
          <SelectField
            size="sm"
            value={methodFilter}
            onChange={(val) => {
              setMethodFilter(val);
              setPage(1);
            }}
            placeholder={isBn ? 'সব মাধ্যম' : 'All Methods'}
            options={[
              { value: '', label: isBn ? 'সব মাধ্যম' : 'All Methods' },
              ...PAYMENT_METHODS.map(([k, l]) => ({ value: k, label: l })),
            ]}
          />
        </div>
      }
      onExportCsv={() =>
        exportRowsToCsv(
          `${mode}-payment-report.csv`,
          ['Payment Ref', 'Paid On', 'Amount', 'Contact', 'Method', 'Transaction'],
          filteredRows.map((r) => [
            r.payment_ref_no,
            r.paid_on,
            r.amount,
            r.supplier_name ?? r.customer_name ?? '-',
            r.method,
            r.purchase_ref_no ?? r.sell_invoice_no ?? '-',
          ])
        )
      }
    >
      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট লেনদেন' : 'Total Payments'}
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
            <Receipt className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isPurchase ? (isBn ? 'সর্বমোট পরিশোধ' : 'Total Paid Out') : isBn ? 'সর্বমোট আদায়' : 'Total Collected'}
            </p>
            <p className={`text-xl font-bold mt-1 ss-num ${isPurchase ? 'text-sky-600' : 'text-emerald-600'}`}>
              {formatBDT(stats.totalAmount)}
            </p>
          </div>
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isPurchase ? 'bg-sky-500/10 text-sky-600' : 'bg-emerald-500/10 text-emerald-600'
            }`}
          >
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'নগদ (Cash)' : 'Cash Payments'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(stats.cashAmount)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'ব্যাংক / কার্ড / অন্যান্য' : 'Bank / Card / Digital'}
            </p>
            <p className="text-xl font-bold mt-1 text-indigo-600 ss-num">{formatBDT(stats.digitalAmount)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Table Card */}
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
          searchPlaceholder={
            isBn ? 'রেফারেন্স, কন্টাক্ট বা চালান নং খুঁজুন...' : 'Search payment ref, contact or invoice...'
          }
          exportConfig={{
            filename: `${mode}-payment-report`,
            title: isPurchase ? 'Purchase Payment Report' : 'Sell Payment Report',
            headers: [
              'Payment Ref',
              'Paid On',
              'Amount',
              isPurchase ? 'Supplier' : 'Customer',
              ...(!isPurchase ? ['Customer Group'] : []),
              'Method',
              isPurchase ? 'Purchase Ref' : 'Invoice No',
            ],
            rows: filteredRows.map((r) => [
              r.payment_ref_no,
              formatBDDateTime(r.paid_on).full,
              r.amount,
              r.supplier_name ?? r.customer_name ?? '-',
              ...(!isPurchase ? [r.customer_group_name ?? '-'] : []),
              paymentMethodLabel(r.method),
              r.purchase_ref_no ?? r.sell_invoice_no ?? '-',
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('ref') && <th className="py-3.5 px-4 font-bold">{isBn ? 'রেফারেন্স নং' : 'Payment Ref'}</th>}
                {isColVisible('date') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'পরিশোধের তারিখ' : 'Paid On'}</th>}
                {isColVisible('amount') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'টাকার পরিমাণ' : 'Amount'}</th>}
                {isColVisible('contact') && (
                  <th className="py-3.5 px-3.5 font-bold">
                    {isPurchase ? (isBn ? 'সাপ্লায়ার' : 'Supplier') : isBn ? 'কাস্টমার' : 'Customer'}
                  </th>
                )}
                {!isPurchase && isColVisible('group') && (
                  <th className="py-3.5 px-3.5 font-bold">{isBn ? 'ক্রেতার গ্রুপ' : 'Customer Group'}</th>
                )}
                {isColVisible('method') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'পেমেন্টের মাধ্যম' : 'Method'}</th>}
                {isColVisible('tx') && (
                  <th className="py-3.5 px-4 font-bold">
                    {isPurchase ? (isBn ? 'ক্রয় রেফ' : 'Purchase') : isBn ? 'বিক্রয় চালান' : 'Sale Invoice'}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'লোড হচ্ছে...' : 'Loading payments...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো পেমেন্ট রেকর্ড পাওয়া যায়নি।' : 'No payment records found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r) => {
                  const dt = formatBDDateTime(r.paid_on);
                  const txCode = r.purchase_ref_no ?? r.sell_invoice_no ?? '';
                  return (
                    <tr key={r.id} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('ref') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                            {r.payment_ref_no}
                          </code>
                        </td>
                      )}
                      {isColVisible('date') && (
                        <td className="py-3 px-3.5 whitespace-nowrap ss-num">
                          <div className="font-semibold">{dt.date}</div>
                          {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                        </td>
                      )}
                      {isColVisible('amount') && (
                        <td
                          className={`py-3 px-3.5 text-right whitespace-nowrap font-bold ss-num ${
                            isPurchase ? 'text-sky-700' : 'text-emerald-600'
                          }`}
                        >
                          {formatBDT(Number(r.amount))}
                        </td>
                      )}
                      {isColVisible('contact') && (
                        <td className="py-3 px-3.5 font-semibold whitespace-nowrap">
                          {isPurchase && r.supplier_id ? (
                            <Link
                              to={`/contacts/suppliers?details=${r.supplier_id}`}
                              style={{ color: 'var(--ss-accent)' }}
                              className="hover:underline"
                            >
                              {r.supplier_name ?? '—'}
                            </Link>
                          ) : !isPurchase && r.customer_id ? (
                            <Link
                              to={`/contacts/customers?details=${r.customer_id}`}
                              style={{ color: 'var(--ss-accent)' }}
                              className="hover:underline"
                            >
                              {r.customer_name ?? '—'}
                            </Link>
                          ) : (
                            r.supplier_name ?? r.customer_name ?? '—'
                          )}
                        </td>
                      )}
                      {!isPurchase && isColVisible('group') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          {r.customer_group_name ? (
                            <span className="px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 border border-indigo-500/20 text-[11px] font-semibold">
                              {r.customer_group_name}
                            </span>
                          ) : (
                            <span className="opacity-45">—</span>
                          )}
                        </td>
                      )}
                      {isColVisible('method') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <PaymentMethodBadge method={r.method} />
                        </td>
                      )}
                      {isColVisible('tx') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          {txCode ? (
                            <code className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px] font-semibold">
                              {txCode}
                            </code>
                          ) : (
                            <span className="opacity-45">—</span>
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
                  <td colSpan={isColVisible('ref') && isColVisible('date') ? 2 : 1} className="py-3 px-4">
                    {isBn ? `মোট (${filteredRows.length} টি পেমেন্ট)` : `Total (${filteredRows.length} payments)`}
                  </td>
                  {isColVisible('amount') && (
                    <td className={`py-3 px-3.5 text-right ss-num ${isPurchase ? 'text-sky-700' : 'text-emerald-600'}`}>
                      {formatBDT(stats.totalAmount)}
                    </td>
                  )}
                  <td colSpan={isPurchase ? 3 : 4} />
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

export function PurchasePaymentReportPage() {
  return <PaymentReportBase mode="purchase" />;
}

export function SellPaymentReportPage() {
  return <PaymentReportBase mode="sell" />;
}

// 15. Expense Report
export function ExpenseReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);

  const { data, isLoading } = useQuery({
    queryKey: ['report-expense', locationId, startDate, endDate],
    queryFn: () =>
      apiRequest<{
        total_expense: number;
        rows: { category_name: string; expense_count: number; total_expense: string }[];
      }>(`/reports/expense?${qs.toString()}`),
  });

  const rows = data?.rows ?? [];
  const maxExp = Math.max(1, ...rows.map((r) => Number(r.total_expense)));

  return (
    <ReportShell
      title={isBn ? 'খরচের রিপোর্ট (Expense Report)' : 'Expense Report'}
      subtitle={
        isBn
          ? 'ক্যাটাগরি অনুযায়ী পরিচালন ব্যয় ও শেয়ার বিশ্লেষণ'
          : 'Operating expenses grouped by category with cost share'
      }
      locationId={locationId}
      onLocationChange={setLocationId}
      startDate={startDate}
      onStartDateChange={setStartDate}
      endDate={endDate}
      onEndDateChange={setEndDate}
      onExportCsv={() =>
        exportRowsToCsv(
          'expense-report.csv',
          ['Expense Category', 'Count', 'Total Expense'],
          rows.map((r) => [r.category_name, r.expense_count, r.total_expense])
        )
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-rose-500/20 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">
              {isBn ? 'সর্বমোট খরচ' : 'Total Operating Expense'}
            </p>
            <p className="text-xl font-bold mt-1 text-rose-600 ss-num">{formatBDT(data?.total_expense ?? 0)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সক্রিয় খরচের খাত' : 'Expense Categories'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{rows.length}</p>
          </div>
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          >
            <Layers className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-3.5 text-xs">
        {isLoading ? (
          <div className="py-12 text-center opacity-60">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              {isBn ? 'লোড হচ্ছে...' : 'Loading expense report...'}
            </span>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-12 text-center opacity-55">
            {isBn ? 'কোনো খরচের তথ্য পাওয়া যায়নি।' : 'No expense records found.'}
          </div>
        ) : (
          rows.map((r, i) => {
            const pct = Math.max(4, Math.round((Number(r.total_expense) / maxExp) * 100));
            return (
              <div key={i} className="p-3 rounded-xl border border-slate-500/12 bg-slate-500/3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[13px]">{r.category_name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-500/10 text-[10px] font-semibold ss-num">
                      {r.expense_count} {isBn ? 'টি এন্ট্রি' : 'entries'}
                    </span>
                  </div>
                  <strong className="text-rose-600 text-xs font-extrabold ss-num">
                    {formatBDT(Number(r.total_expense))}
                  </strong>
                </div>
                <div className="h-2.5 bg-slate-500/12 rounded-full overflow-hidden">
                  <div className="h-full bg-rose-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })
        )}
      </div>
    </ReportShell>
  );
}

// 16. Cash Register Report + Register Details Modal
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
    queryFn: () =>
      apiRequest<{
        registers: {
          id: number;
          created_at: string;
          closed_at: string | null;
          status: string;
          location_name: string;
          user_name: string;
          cash_in_hand: number;
          total_sell: number;
          expected_cash: number;
          by_method: Record<string, number>;
        }[];
      }>(`/reports/register?${qs.toString()}`),
  });

  const { data: modalData } = useQuery({
    queryKey: ['report-register-detail', detailId],
    queryFn: () =>
      apiRequest<{
        register: {
          id: number;
          created_at: string;
          closed_at: string | null;
          location_name: string;
          user_name: string;
          cash_in_hand: number;
          total_sell: number;
          total_refund: number;
          total_expense: number;
          expected_cash: number;
          by_method: Record<string, number>;
        };
        sold_items: { sku: string; product_name: string; quantity: string; total_amount: string }[];
      }>(`/reports/register?id=${detailId}`),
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

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('opened') && <th className="py-3.5 px-4 font-bold">{isBn ? 'খোলার সময়' : 'Opened At'}</th>}
                {isColVisible('closed') && <th className="py-3.5 px-3 font-bold">{isBn ? 'বন্ধের সময়' : 'Closed At'}</th>}
                {isColVisible('location') && <th className="py-3.5 px-3 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
                {isColVisible('user') && <th className="py-3.5 px-3 font-bold">{isBn ? 'ব্যবহারকারী' : 'User'}</th>}
                {isColVisible('cash') && <th className="py-3.5 px-3 font-bold text-right">Cash</th>}
                {isColVisible('card') && <th className="py-3.5 px-3 font-bold text-right">Card</th>}
                {isColVisible('bank') && <th className="py-3.5 px-3 font-bold text-right">Bank</th>}
                {isColVisible('total') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'মোট বিক্রয়' : 'Total Sell'}</th>}
                {isColVisible('action') && <th className="py-3.5 px-4 font-bold text-right no-print">{isBn ? 'অ্যাকশন' : 'Action'}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'লোড হচ্ছে...' : 'Loading registers...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো ক্যাশ রেজিস্টার তথ্য নেই।' : 'No register shifts found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r) => {
                  const openDt = formatBDDateTime(r.created_at);
                  const closeDt = r.closed_at ? formatBDDateTime(r.closed_at) : null;
                  return (
                    <tr key={r.id} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('opened') && (
                        <td className="py-3 px-4 whitespace-nowrap ss-num">
                          <div className="font-semibold">{openDt.date}</div>
                          {openDt.time && <div className="text-[11px] opacity-55">{openDt.time}</div>}
                        </td>
                      )}
                      {isColVisible('closed') && (
                        <td className="py-3 px-3 whitespace-nowrap ss-num">
                          {closeDt ? (
                            <>
                              <div className="font-semibold">{closeDt.date}</div>
                              {closeDt.time && <div className="text-[11px] opacity-55">{closeDt.time}</div>}
                            </>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 text-[10px] font-bold uppercase">
                              OPEN
                            </span>
                          )}
                        </td>
                      )}
                      {isColVisible('location') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-slate-500/10 text-[11px] font-medium">
                            {r.location_name}
                          </span>
                        </td>
                      )}
                      {isColVisible('user') && <td className="py-3 px-3 font-medium">{r.user_name}</td>}
                      {isColVisible('cash') && <td className="py-3 px-3 text-right ss-num">{formatBDT(r.by_method?.cash ?? 0)}</td>}
                      {isColVisible('card') && <td className="py-3 px-3 text-right ss-num">{formatBDT(r.by_method?.card ?? 0)}</td>}
                      {isColVisible('bank') && <td className="py-3 px-3 text-right ss-num">{formatBDT(r.by_method?.bank_transfer ?? 0)}</td>}
                      {isColVisible('total') && (
                        <td className="py-3 px-3 text-right font-bold text-emerald-600 ss-num">
                          {formatBDT(r.total_sell)}
                        </td>
                      )}
                      {isColVisible('action') && (
                        <td className="py-3 px-4 text-right no-print">
                          <button
                            type="button"
                            onClick={() => setDetailId(r.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-semibold transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{isBn ? 'দেখুন' : 'View'}</span>
                          </button>
                        </td>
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

      {detailId !== null && modalData && (
        <Modal
          open={true}
          onClose={() => setDetailId(null)}
          title={isBn ? `রেজিস্টার বিস্তারিত (#${modalData.register.id})` : `Register Details (#${modalData.register.id})`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 bg-slate-500/6 p-3.5 rounded-xl border border-slate-500/15 ss-num">
              <div>
                <span className="opacity-65">{isBn ? 'খোলার সময়:' : 'Opened:'}</span>{' '}
                <strong>{formatBDDateTime(modalData.register.created_at).full}</strong>
              </div>
              <div>
                <span className="opacity-65">{isBn ? 'বন্ধের সময়:' : 'Closed:'}</span>{' '}
                <strong>
                  {modalData.register.closed_at ? formatBDDateTime(modalData.register.closed_at).full : 'Currently Open'}
                </strong>
              </div>
              <div>
                <span className="opacity-65">Cash in hand:</span>{' '}
                <strong>{formatBDT(modalData.register.cash_in_hand)}</strong>
              </div>
              <div>
                <span className="opacity-65">Expected Drawer Cash:</span>{' '}
                <strong className="text-emerald-600">{formatBDT(modalData.register.expected_cash)}</strong>
              </div>
            </div>

            <div className="space-y-1.5 border border-slate-500/15 rounded-xl p-3.5">
              <div className="font-bold mb-1.5">{isBn ? 'পেমেন্ট মাধ্যম অনুযায়ী সামারি' : 'Payment Tender Summary'}</div>
              {Object.entries(modalData.register.by_method).map(([m, val]) => (
                <div key={m} className="flex justify-between py-1 border-b border-slate-500/10 last:border-0">
                  <span>{paymentMethodLabel(m)}</span>
                  <strong className="ss-num">{formatBDT(Number(val))}</strong>
                </div>
              ))}
              <div className="flex justify-between pt-2 font-bold border-t border-slate-500/15">
                <span>{isBn ? 'মোট বিক্রয় / রিফান্ড / খরচ:' : 'Total Sell / Refund / Expense:'}</span>
                <span className="ss-num">
                  {formatBDT(modalData.register.total_sell)} / {formatBDT(modalData.register.total_refund)} / {formatBDT(modalData.register.total_expense)}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-500/15">
              <div className="px-3.5 py-2.5 bg-slate-500/6 font-bold border-b border-slate-500/15">
                {isBn ? 'বিক্রি হওয়া পণ্যের বিস্তারিত' : 'Sold Items Breakdown'}
              </div>
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-500/8 text-[11px] uppercase">
                  <tr>
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">SKU</th>
                    <th className="py-2 px-3">{isBn ? 'পণ্য' : 'Product'}</th>
                    <th className="py-2 px-3 text-right">{isBn ? 'পরিমাণ' : 'Qty'}</th>
                    <th className="py-2 px-3 text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-500/12">
                  {modalData.sold_items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 ss-num">{idx + 1}</td>
                      <td className="py-2 px-3 font-mono text-[11px]">{it.sku}</td>
                      <td className="py-2 px-3 font-medium">{it.product_name}</td>
                      <td className="py-2 px-3 text-right ss-num">{Number(it.quantity).toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-semibold ss-num">{formatBDT(Number(it.total_amount))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="no-print flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDetailId(null)}
                className="px-4 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 font-semibold cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Close'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                style={{
                  backgroundColor: 'var(--ss-accent)',
                  color: 'var(--ss-sidebar-active-text)',
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </ReportShell>
  );
}

// 17. Sales Representative Report (3 Tabs)
export function SalesRepresentativeReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [userId, setUserId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'partial' | 'due'>('all');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'sales_added' | 'sales_with_commission' | 'expenses'>('sales_added');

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

  const columns = [
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'ref', label: tab === 'expenses' ? (isBn ? 'রেফারেন্স নং' : 'Ref No') : isBn ? 'চালান নং' : 'Invoice No' },
    {
      key: 'party',
      label:
        tab === 'expenses'
          ? isBn
            ? 'খরচের ক্যাটাগরি'
            : 'Category'
          : tab === 'sales_with_commission'
            ? isBn
              ? 'কাস্টমার ও এজেন্ট'
              : 'Customer & Agent'
            : isBn
              ? 'কাস্টমার'
              : 'Customer',
    },
    ...(tab !== 'sales_with_commission' ? [{ key: 'staff', label: isBn ? 'প্রতিনিধি / এন্ট্রি' : 'Staff / By' }] : []),
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'status', label: isBn ? 'অবস্থা' : 'Status' },
    ...(tab !== 'expenses'
      ? [
          { key: 'paid', label: isBn ? 'পরিশোধিত' : 'Paid' },
          { key: 'due', label: isBn ? 'বাকি' : 'Due' },
        ]
      : []),
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total' },
    ...(tab === 'sales_with_commission' ? [{ key: 'commission', label: isBn ? 'কমিশন' : 'Commission' }] : []),
  ];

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
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'নিট বিক্রয় (বিক্রয় - ফেরত)' : 'Net Sales (Sell - Return)'}
            </p>
            <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">
              {formatBDT(data?.summary.sell_minus_return ?? 0)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট কমিশন' : 'Total Commission'}
            </p>
            <p className="text-xl font-bold mt-1 text-indigo-600 ss-num">
              {formatBDT(data?.summary.total_commission ?? 0)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট খরচ' : 'Total Expense'}
            </p>
            <p className="text-xl font-bold mt-1 text-rose-600 ss-num">
              {formatBDT(data?.summary.total_expense ?? 0)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>
      </div>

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

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('date') && <th className="py-3.5 px-4 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
                {isColVisible('ref') && (
                  <th className="py-3.5 px-3 font-bold">
                    {tab === 'expenses' ? (isBn ? 'রেফারেন্স নং' : 'Ref No') : isBn ? 'চালান নং' : 'Invoice No'}
                  </th>
                )}
                {isColVisible('party') && (
                  <th className="py-3.5 px-3 font-bold">
                    {tab === 'expenses'
                      ? isBn
                        ? 'খরচের ক্যাটাগরি'
                        : 'Category'
                      : tab === 'sales_with_commission'
                        ? isBn
                          ? 'কাস্টমার ও এজেন্ট'
                          : 'Customer & Agent'
                        : isBn
                          ? 'কাস্টমার'
                          : 'Customer'}
                  </th>
                )}
                {tab !== 'sales_with_commission' && isColVisible('staff') && (
                  <th className="py-3.5 px-3 font-bold">{isBn ? 'প্রতিনিধি / এন্ট্রি' : 'Staff / By'}</th>
                )}
                {isColVisible('location') && <th className="py-3.5 px-3 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
                {isColVisible('status') && <th className="py-3.5 px-3 font-bold">{isBn ? 'অবস্থা' : 'Status'}</th>}
                {tab !== 'expenses' && isColVisible('paid') && (
                  <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'পরিশোধিত' : 'Paid'}</th>
                )}
                {tab !== 'expenses' && isColVisible('due') && (
                  <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'বাকি' : 'Due'}</th>
                )}
                {isColVisible('total') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>}
                {tab === 'sales_with_commission' && isColVisible('commission') && (
                  <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'কমিশন' : 'Commission'}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'লোড হচ্ছে...' : 'Loading data...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No records found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r, i) => {
                  const dt = formatBDDateTime(String(r.transaction_date ?? ''));
                  const status = String(r.payment_status ?? '').toLowerCase();
                  const finalAmt = Number(r.final_total ?? 0);
                  const paidAmt = Number(r.paid_amount ?? 0);
                  const dueAmt = tab === 'sales_added' ? Number(r.due_amount ?? Math.max(0, finalAmt - paidAmt)) : Math.max(0, finalAmt - paidAmt);

                  return (
                    <tr key={i} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('date') && (
                        <td className="py-3 px-4 whitespace-nowrap ss-num">
                          <div className="font-semibold">{dt.date}</div>
                          {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                        </td>
                      )}
                      {isColVisible('ref') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                            {String(r.invoice_no ?? r.ref_no ?? '')}
                          </code>
                        </td>
                      )}
                      {isColVisible('party') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {tab === 'expenses' ? (
                            <div>
                              <span className="font-semibold">{String(r.category_name ?? '—')}</span>
                              {Boolean(r.additional_notes) && (
                                <p className="text-[11px] opacity-55 truncate max-w-[200px]">
                                  {String(r.additional_notes)}
                                </p>
                              )}
                            </div>
                          ) : (
                            <div>
                              {r.customer_id ? (
                                <Link
                                  to={`/contacts/customers?details=${String(r.customer_id)}`}
                                  style={{ color: 'var(--ss-accent)' }}
                                  className="font-semibold hover:underline"
                                >
                                  {String(r.customer_name ?? 'Walk-In Customer')}
                                </Link>
                              ) : (
                                <span className="font-semibold">{String(r.customer_name ?? '—')}</span>
                              )}
                              {tab === 'sales_with_commission' && Boolean(r.agent_name) && (
                                <div className="text-[11px] text-indigo-600 font-medium mt-0.5">
                                  {isBn ? 'এজেন্ট:' : 'Agent:'} {String(r.agent_name)} ({Number(r.cmmsn_percent ?? 0)}%)
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                      )}
                      {tab !== 'sales_with_commission' && isColVisible('staff') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-500/8 text-[11px] font-medium">
                            <UserCheck className="w-3 h-3 opacity-60" />
                            {String(r.added_by_name ?? '—')}
                          </span>
                        </td>
                      )}
                      {isColVisible('location') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-slate-500/10 text-[11px] font-medium">
                            {String(r.location_name ?? '')}
                          </span>
                        </td>
                      )}
                      {isColVisible('status') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                              status === 'paid'
                                ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20'
                                : status === 'partial'
                                  ? 'bg-amber-500/10 text-amber-700 border-amber-500/20'
                                  : 'bg-rose-500/10 text-rose-700 border-rose-500/20'
                            }`}
                          >
                            {status || '—'}
                          </span>
                        </td>
                      )}
                      {tab !== 'expenses' && isColVisible('paid') && (
                        <td className={`py-3 px-3 text-right whitespace-nowrap ss-num ${paidAmt > 0 ? 'text-emerald-600 font-semibold' : 'opacity-40'}`}>
                          {formatBDT(paidAmt)}
                        </td>
                      )}
                      {tab !== 'expenses' && isColVisible('due') && (
                        <td className={`py-3 px-3 text-right whitespace-nowrap ss-num ${dueAmt > 0 ? 'text-rose-600 font-semibold' : 'opacity-40'}`}>
                          {formatBDT(dueAmt)}
                        </td>
                      )}
                      {isColVisible('total') && (
                        <td className="py-3 px-4 text-right font-bold whitespace-nowrap ss-num">
                          {formatBDT(finalAmt)}
                        </td>
                      )}
                      {tab === 'sales_with_commission' && isColVisible('commission') && (
                        <td className="py-3 px-4 text-right text-indigo-600 font-bold whitespace-nowrap ss-num">
                          {formatBDT(Number(r.commission_amount ?? 0))}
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
                  <td
                    colSpan={
                      tab === 'sales_with_commission'
                        ? 5
                        : tab === 'expenses'
                          ? 6
                          : 6
                    }
                    className="py-3 px-4"
                  >
                    {isBn ? `মোট (${filteredRows.length} টি রেকর্ড)` : `Total (${filteredRows.length} records)`}
                  </td>
                  {tab !== 'expenses' && isColVisible('paid') && (
                    <td className="py-3 px-3 text-right ss-num text-emerald-600">{formatBDT(tabTotals.paid)}</td>
                  )}
                  {tab !== 'expenses' && isColVisible('due') && (
                    <td className="py-3 px-3 text-right ss-num text-rose-600">{formatBDT(tabTotals.due)}</td>
                  )}
                  {isColVisible('total') && (
                    <td className="py-3 px-4 text-right ss-num">{formatBDT(tabTotals.total)}</td>
                  )}
                  {tab === 'sales_with_commission' && isColVisible('commission') && (
                    <td className="py-3 px-4 text-right ss-num text-indigo-600">{formatBDT(tabTotals.commission)}</td>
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

// 18. Activity Log Report
export function ActivityLogReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [subjectType, setSubjectType] = useState('');
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (subjectType) qs.set('subject_type', subjectType);

  const { data, isLoading } = useQuery({
    queryKey: ['report-activity-log', startDate, endDate, subjectType],
    queryFn: () =>
      apiRequest<{
        logs: { id: number; created_at: string; subject_type: string; action: string; user_name: string; description: string }[];
      }>(`/reports/activity-log?${qs.toString()}`),
  });

  const allRows = useMemo(() => data?.logs ?? [], [data]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter(
      (r) =>
        r.action.toLowerCase().includes(q) ||
        r.user_name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.subject_type.toLowerCase().includes(q)
    );
  }, [allRows, search]);

  const pagedRows = paginateRows(filteredRows);

  const columns = [
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'subject', label: 'Subject Type' },
    { key: 'action', label: isBn ? 'অ্যাকশন' : 'Action' },
    { key: 'user', label: isBn ? 'ব্যবহারকারী' : 'Performed By' },
    { key: 'note', label: isBn ? 'বিবরণ' : 'Description' },
  ];

  return (
    <ReportShell
      title={isBn ? 'অ্যাক্টিভিটি লগ (Activity Log)' : 'Activity Log'}
      subtitle={
        isBn
          ? 'সিস্টেমের সব ইউজার অ্যাকশন ও অডিট ট্রেইল'
          : 'Complete audit log of user actions & system events'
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
        <div className="min-w-[180px]">
          <label className="block font-semibold opacity-75 mb-1.5">Subject Type</label>
          <SelectField
            size="sm"
            value={subjectType}
            onChange={(val) => {
              setSubjectType(val);
              setPage(1);
            }}
            searchable={false}
            placeholder={isBn ? 'সব ধরন' : 'All'}
            options={[
              { value: '', label: isBn ? 'সব ধরন' : 'All Subjects' },
              { value: 'App\\User', label: 'User' },
              { value: 'App\\Transaction', label: 'Transaction' },
              { value: 'App\\CashRegister', label: 'CashRegister' },
              { value: 'App\\Product', label: 'Product' },
              { value: 'App\\Business', label: 'Business' },
              { value: 'App\\Contact', label: 'Contact' },
            ]}
          />
        </div>
      }
      onExportCsv={() =>
        exportRowsToCsv(
          'activity-log.csv',
          ['Date', 'Subject Type', 'Action', 'By', 'Note'],
          filteredRows.map((r) => [r.created_at, r.subject_type, r.action, r.user_name, r.description])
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
          searchPlaceholder={isBn ? 'অ্যাকশন, ইউজার বা বিবরণ খুঁজুন...' : 'Search action, user or note...'}
          exportConfig={{
            filename: 'activity-log',
            title: isBn ? 'অ্যাক্টিভিটি লগ' : 'Activity Log',
            headers: ['Date', 'Subject Type', 'Action', 'By', 'Description'],
            rows: filteredRows.map((r) => [
              formatBDDateTime(r.created_at).full,
              r.subject_type,
              r.action,
              r.user_name,
              r.description,
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('date') && <th className="py-3.5 px-4 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
                {isColVisible('subject') && <th className="py-3.5 px-3.5 font-bold">Subject Type</th>}
                {isColVisible('action') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'অ্যাকশন' : 'Action'}</th>}
                {isColVisible('user') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'ব্যবহারকারী' : 'By'}</th>}
                {isColVisible('note') && <th className="py-3.5 px-4 font-bold">{isBn ? 'বিবরণ' : 'Description'}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'লোড হচ্ছে...' : 'Loading activity log...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো অ্যাক্টিভিটি লগ নেই।' : 'No activity logs found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r) => {
                  const dt = formatBDDateTime(r.created_at);
                  return (
                    <tr key={r.id} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('date') && (
                        <td className="py-3 px-4 whitespace-nowrap ss-num">
                          <div className="font-semibold">{dt.date}</div>
                          {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                        </td>
                      )}
                      {isColVisible('subject') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <code className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px]">
                            {r.subject_type.replace('App\\', '')}
                          </code>
                        </td>
                      )}
                      {isColVisible('action') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-700 border border-sky-500/20 text-[10px] font-bold uppercase">
                            <Activity className="w-3 h-3" />
                            {r.action}
                          </span>
                        </td>
                      )}
                      {isColVisible('user') && <td className="py-3 px-3.5 font-semibold whitespace-nowrap">{r.user_name}</td>}
                      {isColVisible('note') && <td className="py-3 px-4">{r.description}</td>}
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
