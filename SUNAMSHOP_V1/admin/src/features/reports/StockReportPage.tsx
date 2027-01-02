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
import { SelectField } from '../../components/ui/SelectField';
import { ReportShell } from './ReportLayout';
import { StockReportKpiStrip, StockReportTable, type StockReportRow } from './components/StockReportTable';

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
        rows: StockReportRow[];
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
      <StockReportKpiStrip isBn={isBn} itemCount={filteredRows.length} summary={data?.summary} />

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

        <StockReportTable
          isBn={isBn}
          isLoading={isLoading}
          pagedRows={pagedRows}
          filteredCount={filteredRows.length}
          totals={totals}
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
