import { useMemo, useState } from 'react';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Boxes,
  DollarSign,
  Filter,
  Layers,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { API_ORIGIN, apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import { Can } from '../../lib/permissions';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { SelectField } from '../../components/ui/SelectField';

interface ProductRow {
  id: number;
  name: string;
  name_en?: string | null;
  description_en?: string | null;
  sku: string;
  type: string;
  unit_short_name: string | null;
  category_name: string | null;
  brand_name: string | null;
  tax_name: string | null;
  location_names: string | null;
  default_purchase_price: string;
  default_sell_price: string;
  current_stock: string;
  stock_value_purchase: number;
  stock_value_sale: number;
  potential_profit: number;
  total_sold_units: string;
  total_transferred_units: string;
  total_adjusted_units: string;
  lot_numbers?: string | null;
  custom_fields_json?: string | Record<string, unknown> | null;
  image?: string | null;
  is_inactive: number;
}

function parseCf(raw: ProductRow['custom_fields_json'], idx: number): string {
  if (!raw) return '—';
  try {
    const obj = typeof raw === 'string' ? (JSON.parse(raw) as Record<string, unknown>) : raw;
    const val = obj[`custom_field_${idx}`] ?? obj[`cf_${idx}`] ?? '';
    return val ? String(val) : '—';
  } catch {
    return '—';
  }
}

function renderLotChips(raw?: string | null) {
  if (!raw || !raw.trim()) return <span className="opacity-45">—</span>;
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return <span className="opacity-45">—</span>;
  const first = parts[0];
  const rest = parts.length - 1;
  return (
    <div className="inline-flex items-center gap-1 whitespace-nowrap" title={parts.join(', ')}>
      <span className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px] font-medium">
        {first}
      </span>
      {rest > 0 && (
        <span className="px-1.5 py-0.5 rounded-md bg-sky-500/12 text-sky-700 text-[10px] font-bold ss-num">
          +{rest}
        </span>
      )}
    </div>
  );
}

interface CatalogMeta {
  locations: { id: number; name: string }[];
  categories: { id: number; name: string }[];
  brands: { id: number; name: string }[];
  units: { id: number; short_name: string }[];
}

export function ProductsListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'all' | 'stock_report'>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'top_sold' | 'top_profit'>('all');
  const [stockSort, setStockSort] = useState<'default' | 'value_desc' | 'profit_desc' | 'sold_desc' | 'stock_asc'>('default');
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    location_id: '',
    category_id: '',
    brand_id: '',
    unit_id: '',
    type: '',
  });
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkLocId, setBulkLocId] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams({
    search,
    ...filters,
  }).toString();

  const { data, isLoading } = useQuery({
    queryKey: ['admin-products', qs],
    queryFn: () =>
      apiRequest<{ products: ProductRow[]; meta: CatalogMeta }>(`/products/list?${qs}`),
  });

  const { toast, clear, success: showToastSuccess, error: showToastError } = useLuxuryToast();

  const deleteMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/products/delete?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      showToastSuccess(isBn ? 'পণ্যটি ডিলিট হয়েছে!' : 'Product deleted successfully!');
    },
    onError: (err: Error) => {
      showToastError(err.message || (isBn ? 'ডিলিট করা যায়নি।' : 'Failed to delete product.'));
    },
  });

  const [deleteAllConfirmOpen, setDeleteAllConfirmOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<
    | { type: 'single'; id: number; name: string }
    | { type: 'bulk'; count: number }
    | null
  >(null);

  const deleteAllMut = useMutation({
    mutationFn: () =>
      apiRequest<{ message: string; deleted_count: number }>('/products/delete-all', {
        method: 'DELETE',
      }),
    onSuccess: (res) => {
      setDeleteAllConfirmOpen(false);
      setSelectedIds([]);
      setMsg(
        isBn
          ? `সব প্রোডাক্ট (${res.deleted_count}টি) ডিলিট হয়েছে।`
          : `Deleted all ${res.deleted_count} product(s).`
      );
      void queryClient.invalidateQueries({ queryKey: ['admin-products'] });
    },
    onError: (err: Error) => {
      setDeleteAllConfirmOpen(false);
      setMsg(err.message || (isBn ? 'ডিলিট করা যায়নি।' : 'Failed to delete all products.'));
    },
  });

  const runBulk = async (action: string) => {
    if (selectedIds.length === 0) return;
    if (action === 'delete') {
      setDeleteConfirm({ type: 'bulk', count: selectedIds.length });
      return;
    }
    setMsg(null);
    await apiRequest('/products/bulk-action', {
      method: 'POST',
      body: JSON.stringify({
        action,
        product_ids: selectedIds,
        location_id: bulkLocId ? Number(bulkLocId) : undefined,
      }),
    });
    setSelectedIds([]);
    setMsg(isBn ? 'বাল্ক অ্যাকশন সফলভাবে সম্পন্ন হয়েছে।' : 'Bulk action completed.');
    void queryClient.invalidateQueries({ queryKey: ['admin-products'] });
  };

  const products = data?.products ?? [];
  const meta = data?.meta;

  const stockReportRows = useMemo(() => {
    let list = [...products];
    if (stockFilter === 'low') {
      list = list.filter((p) => Number(p.current_stock || 0) <= 30);
    } else if (stockFilter === 'top_sold') {
      list = list.filter((p) => Number(p.total_sold_units || 0) > 0).sort((a, b) => Number(b.total_sold_units) - Number(a.total_sold_units));
    } else if (stockFilter === 'top_profit') {
      list = list.sort((a, b) => Number(b.potential_profit || 0) - Number(a.potential_profit || 0));
    }

    if (stockSort === 'value_desc') {
      list.sort((a, b) => Number(b.stock_value_sale || 0) - Number(a.stock_value_sale || 0));
    } else if (stockSort === 'profit_desc') {
      list.sort((a, b) => Number(b.potential_profit || 0) - Number(a.potential_profit || 0));
    } else if (stockSort === 'sold_desc') {
      list.sort((a, b) => Number(b.total_sold_units || 0) - Number(a.total_sold_units || 0));
    } else if (stockSort === 'stock_asc') {
      list.sort((a, b) => Number(a.current_stock || 0) - Number(b.current_stock || 0));
    }
    return list;
  }, [products, stockFilter, stockSort]);

  const activeRows = tab === 'all' ? products : stockReportRows;
  const pagedProducts = paginateRows(activeRows);
  const maxStockVal = useMemo(
    () => Math.max(1, ...products.map((p) => Number(p.current_stock || 0))),
    [products]
  );

  const summary = useMemo(() => {
    const count = activeRows.length;
    const activeCount = activeRows.filter((p) => p.is_inactive !== 1).length;
    const valPurchase = activeRows.reduce((s, p) => s + Number(p.stock_value_purchase || 0), 0);
    const valSale = activeRows.reduce((s, p) => s + Number(p.stock_value_sale || 0), 0);
    const profit = activeRows.reduce((s, p) => s + Number(p.potential_profit || 0), 0);
    const sold = activeRows.reduce((s, p) => s + Number(p.total_sold_units || 0), 0);
    const transferred = activeRows.reduce((s, p) => s + Number(p.total_transferred_units || 0), 0);
    const adjusted = activeRows.reduce((s, p) => s + Number(p.total_adjusted_units || 0), 0);
    const overallMargin = valPurchase > 0 ? (profit / valPurchase) * 100 : 0;
    return { count, activeCount, valPurchase, valSale, profit, sold, transferred, adjusted, overallMargin };
  }, [activeRows]);

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const productColumns = [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'id', label: 'SL' },
    { key: 'image', label: isBn ? 'ছবি' : 'Image' },
    { key: 'name', label: isBn ? 'পণ্য' : 'Product' },
    { key: 'sku', label: isBn ? 'SKU কোড' : 'SKU' },
    { key: 'location', label: isBn ? 'ব্যবসার শাখা' : 'Location' },
    { key: 'purchase_price', label: isBn ? 'ক্রয়মূল্য' : 'Purchase Price' },
    { key: 'sell_price', label: isBn ? 'বিক্রয়মূল্য' : 'Sell Price' },
    { key: 'stock', label: isBn ? 'বর্তমান স্টক' : 'Current Stock' },
    { key: 'lot', label: 'Lot / IMEI' },
    { key: 'type', label: isBn ? 'ধরন' : 'Type' },
    { key: 'category', label: isBn ? 'ক্যাটাগরি' : 'Category' },
    { key: 'brand', label: isBn ? 'ব্র্যান্ড' : 'Brand' },
    { key: 'tax', label: isBn ? 'ট্যাক্স' : 'Tax' },
    { key: 'cf1', label: 'Custom Field1' },
    { key: 'cf2', label: 'Custom Field2' },
    { key: 'cf3', label: 'Custom Field3' },
    { key: 'cf4', label: 'Custom Field4' },
  ];

  const exportConfig = {
    filename: tab === 'all' ? 'products' : 'product_stock_report',
    title: tab === 'all' ? (isBn ? 'পণ্যের তালিকা' : 'Products') : isBn ? 'স্টক রিপোর্ট' : 'Stock Report',
    headers: [
      'SL',
      'SKU',
      isBn ? 'পণ্য' : 'Product',
      isBn ? 'ধরন' : 'Type',
      isBn ? 'শাখা' : 'Location',
      isBn ? 'ক্রয়মূল্য' : 'Purchase Price',
      isBn ? 'বিক্রয়মূল্য' : 'Sell Price',
      isBn ? 'বর্তমান স্টক' : 'Current Stock',
      'Stock Value (Sale)',
    ],
    rows: products.map((p) => [
      p.id,
      p.sku,
      p.name,
      p.type,
      p.location_names ?? '',
      p.default_purchase_price,
      p.default_sell_price,
      p.current_stock,
      p.stock_value_sale,
    ]),
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 border border-indigo-500/20 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isBn ? 'পণ্য ও স্টক (Manage Products)' : 'Manage Products'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-indigo-500/12 text-indigo-700 text-[11px] font-semibold ss-num">
                {summary.count}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'পণ্যের ক্যাটালগ, মূল্য তালিকা, লট ও লাইভ স্টক ভ্যালুয়েশন'
                : 'Manage product catalog, pricing, lot numbers & live stock valuation'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              showFilters || activeFilterCount > 0
                ? 'border-blue-500/40 bg-blue-500/10 text-blue-600'
                : 'border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{isBn ? 'ফিল্টার' : 'Filters'}</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] ss-num">
                {activeFilterCount}
              </span>
            )}
          </button>

          <Can permission="product.create">
            <Link
              to="/products/create"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'নতুন পণ্য' : 'Add New Product'}</span>
            </Link>
          </Can>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট পণ্য' : 'Total Products'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
            <p className="text-[11px] opacity-55 mt-0.5 ss-num">
              {summary.activeCount} {isBn ? 'সক্রিয় পণ্য' : 'active SKUs'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-500/12 text-indigo-600 flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'স্টক মূল্য (ক্রয়)' : 'Stock Value (Cost)'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(summary.valPurchase)}</p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'ক্রয়মূল্যে বর্তমান ইনভেন্টরি' : 'At purchase valuation'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'স্টক মূল্য (বিক্রয়)' : 'Stock Value (Sale)'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-sky-600">
              {formatBDT(summary.valSale)}
            </p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'সম্ভাব্য বিক্রয় মূল্য' : 'At retail valuation'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সম্ভাব্য মুনাফা' : 'Potential Profit'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">
              {formatBDT(summary.profit)}
            </p>
            <p className="text-[11px] opacity-55 mt-0.5 ss-num">
              {isBn ? 'বিক্রিত ইউনিট:' : 'Sold units:'} {summary.sold.toFixed(0)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Collapsible Filter Panel */}
      {showFilters && meta && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'ব্যবসার শাখা' : 'Business Location'}
              </label>
              <SelectField
                value={filters.location_id}
                onChange={(v) => {
                  setFilters((p) => ({ ...p, location_id: v }));
                  setPage(1);
                }}
                options={[
                  { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                  ...meta.locations.map((l) => ({ value: String(l.id), label: l.name })),
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'ক্যাটাগরি' : 'Category'}
              </label>
              <SelectField
                value={filters.category_id}
                onChange={(v) => {
                  setFilters((p) => ({ ...p, category_id: v }));
                  setPage(1);
                }}
                searchable={true}
                options={[
                  { value: '', label: isBn ? 'সব ক্যাটাগরি' : 'All Categories' },
                  ...meta.categories.map((c) => ({ value: String(c.id), label: c.name })),
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'ব্র্যান্ড' : 'Brand'}
              </label>
              <SelectField
                value={filters.brand_id}
                onChange={(v) => {
                  setFilters((p) => ({ ...p, brand_id: v }));
                  setPage(1);
                }}
                searchable={true}
                options={[
                  { value: '', label: isBn ? 'সব ব্র্যান্ড' : 'All Brands' },
                  ...meta.brands.map((b) => ({ value: String(b.id), label: b.name })),
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'ইউনিট' : 'Unit'}
              </label>
              <SelectField
                value={filters.unit_id}
                onChange={(v) => {
                  setFilters((p) => ({ ...p, unit_id: v }));
                  setPage(1);
                }}
                searchable={false}
                options={[
                  { value: '', label: isBn ? 'সব ইউনিট' : 'All Units' },
                  ...meta.units.map((u) => ({ value: String(u.id), label: u.short_name })),
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'পণ্যের ধরন' : 'Product Type'}
              </label>
              <SelectField
                value={filters.type}
                onChange={(v) => {
                  setFilters((p) => ({ ...p, type: v }));
                  setPage(1);
                }}
                searchable={false}
                options={[
                  { value: '', label: isBn ? 'সব ধরন' : 'All Types' },
                  { value: 'single', label: isBn ? 'Single (একক)' : 'Single' },
                  { value: 'variable', label: 'Variable' },
                  { value: 'combo', label: 'Combo' },
                ]}
              />
            </div>
          </div>

          {activeFilterCount > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setFilters({
                    location_id: '',
                    category_id: '',
                    brand_id: '',
                    unit_id: '',
                    type: '',
                  });
                  setPage(1);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isBn ? 'ফিল্টার রিসেট' : 'Reset Filters'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 text-xs font-medium">
          {msg}
        </div>
      )}

      {/* Main Card with Segmented Tabs */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-500/12">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/15 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab('all')}
              style={
                tab === 'all'
                  ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
                tab === 'all' ? 'shadow-2xs' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>{isBn ? 'সকল পণ্য' : 'All Products'}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] ss-num ${
                  tab === 'all' ? 'bg-black/15' : 'bg-slate-500/15'
                }`}
              >
                {products.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTab('stock_report');
                setPage(1);
              }}
              style={
                tab === 'stock_report'
                  ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
                tab === 'stock_report' ? 'shadow-2xs' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{isBn ? 'স্টক রিপোর্ট' : 'Stock Report'}</span>
            </button>
          </div>

          <Can permission="product.delete">
            <button
              type="button"
              disabled={deleteAllMut.isPending || products.length === 0}
              onClick={() => setDeleteAllConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-rose-500/10 text-rose-600 border border-rose-500/20 hover:bg-rose-500/20 disabled:opacity-40 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {deleteAllMut.isPending
                  ? isBn
                    ? 'ডিলিট হচ্ছে...'
                    : 'Deleting...'
                  : isBn
                  ? 'সব প্রোডাক্ট ডিলিট'
                  : 'Delete All Products'}
              </span>
            </button>
          </Can>

          {deleteAllConfirmOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
              <div className="w-full max-w-md rounded-2xl border border-slate-500/20 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600">
                    <Trash2 className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold">
                      {isBn ? 'সব প্রোডাক্ট ডিলিট করবেন?' : 'Delete All Products?'}
                    </h3>
                    <p className="text-xs opacity-75 leading-relaxed">
                      {isBn
                        ? 'আপনি কি নিশ্চিতভাবে সব প্রোডাক্ট এবং এগুলোর সাথে যুক্ত অর্ডার ও পেমেন্ট ডিলিট করতে চান? এটি আর ফিরিয়ে আনা যাবে না!'
                        : 'Are you sure you want to delete ALL products along with their related orders and payments? This action cannot be undone.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={deleteAllMut.isPending}
                    onClick={() => setDeleteAllConfirmOpen(false)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-500/20 hover:bg-slate-500/10 cursor-pointer transition-colors"
                  >
                    {isBn ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    disabled={deleteAllMut.isPending}
                    onClick={() => deleteAllMut.mutate()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {deleteAllMut.isPending
                        ? isBn
                          ? 'ডিলিট হচ্ছে...'
                          : 'Deleting...'
                        : isBn
                        ? 'হ্যাঁ, সব ডিলিট করুন'
                        : 'Yes, Delete All'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'stock_report' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/6 border border-slate-500/12">
                {(
                  [
                    ['all', isBn ? 'সব পণ্য' : 'All'],
                    ['low', isBn ? 'কম স্টক (≤30)' : 'Low Stock'],
                    ['top_sold', isBn ? 'বেশি বিক্রিত' : 'Top Moving'],
                    ['top_profit', isBn ? 'সর্বোচ্চ লাভ' : 'Top Profit'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setStockFilter(k);
                      setPage(1);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                      stockFilter === k
                        ? 'bg-white shadow-2xs border border-slate-500/15'
                        : 'opacity-65 hover:opacity-100'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="w-40">
                <SelectField
                  ariaLabel="Sort stock report"
                  size="sm"
                  searchable={false}
                  value={stockSort}
                  onChange={(v) => {
                    setStockSort(v as typeof stockSort);
                    setPage(1);
                  }}
                  options={[
                    { value: 'default', label: isBn ? 'সর্ট: ডিফল্ট' : 'Sort: Default' },
                    { value: 'value_desc', label: isBn ? 'সর্বোচ্চ স্টক মূল্য' : 'Highest Stock Value' },
                    { value: 'profit_desc', label: isBn ? 'সর্বোচ্চ লাভ' : 'Highest Profit' },
                    { value: 'sold_desc', label: isBn ? 'সর্বোচ্চ বিক্রয়' : 'Most Sold' },
                    { value: 'stock_asc', label: isBn ? 'সর্বনিম্ন স্টক' : 'Lowest Stock' },
                  ]}
                />
              </div>
            </div>
          )}
        </div>

        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          exportConfig={exportConfig}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={tab === 'all' ? productColumns : undefined}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          searchPlaceholder={isBn ? 'পণ্যের নাম বা SKU খুঁজুন...' : 'Search product name or SKU...'}
        />

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          {tab === 'all' ? (
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
                <tr>
                  <th className="py-3 px-3 w-9 no-print">
                    <input
                      type="checkbox"
                      checked={products.length > 0 && selectedIds.length === products.length}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? products.map((p) => p.id) : [])
                      }
                    />
                  </th>
                  {isColVisible('actions') && (
                    <th className="py-3 px-3.5 font-bold no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                  )}
                  {isColVisible('id') && <th className="py-3 px-3 font-bold">SL</th>}
                  {isColVisible('image') && <th className="py-3 px-3 font-bold">{isBn ? 'ছবি' : 'Image'}</th>}
                  {isColVisible('name') && <th className="py-3 px-3.5 font-bold">{isBn ? 'পণ্য' : 'Product'}</th>}
                  {isColVisible('sku') && <th className="py-3 px-3.5 font-bold">{isBn ? 'SKU' : 'SKU'}</th>}
                  {isColVisible('location') && <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
                  {isColVisible('purchase_price') && (
                    <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'ক্রয়মূল্য' : 'Cost'}</th>
                  )}
                  {isColVisible('sell_price') && (
                    <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বিক্রয়মূল্য' : 'Sell Price'}</th>
                  )}
                  {isColVisible('stock') && (
                    <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বর্তমান স্টক' : 'Stock'}</th>
                  )}
                  {isColVisible('lot') && <th className="py-3 px-3.5 font-bold">Lot / IMEI</th>}
                  {isColVisible('type') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ধরন' : 'Type'}</th>}
                  {isColVisible('category') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ক্যাটাগরি' : 'Category'}</th>}
                  {isColVisible('brand') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ব্র্যান্ড' : 'Brand'}</th>}
                  {isColVisible('tax') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ট্যাক্স' : 'Tax'}</th>}
                  {isColVisible('cf1') && <th className="py-3 px-3.5 font-bold">CF1</th>}
                  {isColVisible('cf2') && <th className="py-3 px-3.5 font-bold">CF2</th>}
                  {isColVisible('cf3') && <th className="py-3 px-3.5 font-bold">CF3</th>}
                  {isColVisible('cf4') && <th className="py-3 px-3.5 font-bold">CF4</th>}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-500/12">
                {isLoading ? (
                  <tr>
                    <td colSpan={19} className="py-12 text-center opacity-55">
                      {isBn ? 'পণ্য তালিকা লোড হচ্ছে...' : 'Loading products...'}
                    </td>
                  </tr>
                ) : pagedProducts.length === 0 ? (
                  <tr>
                    <td colSpan={19} className="py-12 text-center opacity-55">
                      {isBn ? 'কোনো পণ্য পাওয়া যায়নি।' : 'No products found.'}
                    </td>
                  </tr>
                ) : (
                  pagedProducts.map((p, idx) => {
                    const qtyNum = Number(p.current_stock || 0);
                    return (
                      <tr
                        key={p.id}
                        className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                      >
                        <td className="py-3 px-3 no-print">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(p.id)}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                prev.includes(p.id)
                                  ? prev.filter((x) => x !== p.id)
                                  : [...prev, p.id]
                              )
                            }
                          />
                        </td>

                        {isColVisible('actions') && (
                          <td className="py-3 px-3.5 no-print whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <Can permission="product.update">
                                <Link
                                  to={`/products/${p.id}/edit`}
                                  className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 transition-colors"
                                  title={isBn ? 'এডিট করুন' : 'Edit Product'}
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </Link>
                              </Can>
                              <Can permission="product.delete">
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirm({ type: 'single', id: p.id, name: p.name })}
                                  className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                                  title={isBn ? 'ডিলিট' : 'Delete'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </Can>
                            </div>
                          </td>
                        )}

                        {isColVisible('id') && (
                          <td className="py-3 px-3 opacity-55 ss-num">
                            #{(pageSize === -1 ? 0 : (page - 1) * pageSize) + idx + 1}
                          </td>
                        )}

                        {isColVisible('image') && (
                          <td className="py-2.5 px-3">
                            {p.image ? (
                              <img
                                src={
                                  p.image.startsWith('http')
                                    ? p.image
                                    : `${API_ORIGIN}${p.image.startsWith('/') ? '' : '/'}${p.image}`
                                }
                                alt={p.name}
                                className="w-9 h-9 rounded-xl object-cover border border-slate-500/15"
                              />
                            ) : (
                              <span className="inline-flex w-9 h-9 rounded-xl bg-slate-500/8 border border-slate-500/12 items-center justify-center opacity-45">
                                <Package className="w-4 h-4" />
                              </span>
                            )}
                          </td>
                        )}

                        {isColVisible('name') && (
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold">{!isBn && p.name_en ? p.name_en : p.name}</span>
                              {p.is_inactive === 1 && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-500/15 text-[10px] font-semibold opacity-70">
                                  Inactive
                                </span>
                              )}
                            </div>
                          </td>
                        )}

                        {isColVisible('sku') && (
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <code className="px-2 py-0.5 rounded-md bg-slate-500/8 font-mono text-[11px] font-semibold">
                              {p.sku}
                            </code>
                          </td>
                        )}

                        {isColVisible('location') && (
                          <td className="py-3 px-3.5 whitespace-nowrap opacity-80">
                            {p.location_names || '—'}
                          </td>
                        )}

                        {isColVisible('purchase_price') && (
                          <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num opacity-85">
                            {formatBDT(Number(p.default_purchase_price || 0))}
                          </td>
                        )}

                        {isColVisible('sell_price') && (
                          <td className="py-3 px-3.5 text-right whitespace-nowrap font-bold ss-num">
                            {formatBDT(Number(p.default_sell_price || 0))}
                          </td>
                        )}

                        {isColVisible('stock') && (
                          <td className="py-3 px-3.5 text-right whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold ss-num ${
                                qtyNum <= 0
                                  ? 'bg-rose-500/12 text-rose-600'
                                  : qtyNum <= 10
                                    ? 'bg-amber-500/12 text-amber-700'
                                    : 'bg-emerald-500/12 text-emerald-700'
                              }`}
                            >
                              {qtyNum.toFixed(2)} {p.unit_short_name}
                            </span>
                          </td>
                        )}

                        {isColVisible('lot') && (
                          <td className="py-3 px-3.5">{renderLotChips(p.lot_numbers)}</td>
                        )}

                        {isColVisible('type') && (
                          <td className="py-3 px-3.5 capitalize whitespace-nowrap opacity-80">
                            {p.type || 'single'}
                          </td>
                        )}

                        {isColVisible('category') && (
                          <td className="py-3 px-3.5 whitespace-nowrap opacity-85">
                            {p.category_name || '—'}
                          </td>
                        )}

                        {isColVisible('brand') && (
                          <td className="py-3 px-3.5 whitespace-nowrap opacity-85">
                            {p.brand_name || '—'}
                          </td>
                        )}

                        {isColVisible('tax') && (
                          <td className="py-3 px-3.5 whitespace-nowrap opacity-80">
                            {p.tax_name ? (
                              <span className="px-2 py-0.5 rounded-md bg-slate-500/10 text-[11px] font-medium">
                                {p.tax_name}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                        )}

                        {isColVisible('cf1') && (
                          <td className="py-3 px-3.5 whitespace-nowrap">{parseCf(p.custom_fields_json, 1)}</td>
                        )}
                        {isColVisible('cf2') && (
                          <td className="py-3 px-3.5 whitespace-nowrap">{parseCf(p.custom_fields_json, 2)}</td>
                        )}
                        {isColVisible('cf3') && (
                          <td className="py-3 px-3.5 whitespace-nowrap">{parseCf(p.custom_fields_json, 3)}</td>
                        )}
                        {isColVisible('cf4') && (
                          <td className="py-3 px-3.5 whitespace-nowrap">{parseCf(p.custom_fields_json, 4)}</td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
                <tr>
                  <th className="py-3 px-4 font-bold">{isBn ? 'পণ্য ও ক্যাটাগরি' : 'Product & Category'}</th>
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বিক্রয়মূল্য' : 'Unit Price'}</th>
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'বর্তমান স্টক' : 'Current Stock'}</th>
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'ক্রয় ভ্যালু' : 'Value (Cost)'}</th>
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বিক্রয় ভ্যালু' : 'Value (Sale)'}</th>
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'সম্ভাব্য লাভ ও মার্জিন' : 'Potential Profit'}</th>
                  <th className="py-3 px-3.5 font-bold text-center">{isBn ? 'স্টক মুভমেন্ট' : 'Movement (Sold / Trf / Adj)'}</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-500/12">
                {pagedProducts.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center opacity-55">
                      {isBn ? 'কোনো স্টক তথ্য পাওয়া যায়নি।' : 'No stock records match this filter.'}
                    </td>
                  </tr>
                ) : (
                  pagedProducts.map((p) => {
                    const qtyNum = Number(p.current_stock || 0);
                    const pct = Math.min(100, Math.round((qtyNum / maxStockVal) * 100));
                    const costVal = Number(p.stock_value_purchase || 0);
                    const profitVal = Number(p.potential_profit || 0);
                    const marginPct = costVal > 0 ? (profitVal / costVal) * 100 : 0;
                    const soldNum = Number(p.total_sold_units || 0);
                    const trfNum = Number(p.total_transferred_units || 0);
                    const adjNum = Number(p.total_adjusted_units || 0);

                    return (
                      <tr
                        key={p.id}
                        className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5 min-w-[200px]">
                            <div className="w-8 h-8 rounded-xl bg-slate-500/10 flex items-center justify-center shrink-0">
                              <Package className="w-4 h-4 opacity-60" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold truncate max-w-[240px]" title={!isBn && p.name_en ? p.name_en : p.name}>
                                {!isBn && p.name_en ? p.name_en : p.name}
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5 text-[11px]">
                                <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono font-semibold">
                                  {p.sku}
                                </code>
                                {p.category_name && (
                                  <span className="opacity-55 truncate max-w-[160px]" title={p.category_name}>
                                    · {p.category_name}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span className="inline-flex px-2 py-0.5 rounded-lg bg-slate-500/8 text-[11px] font-medium">
                            {p.location_names || '—'}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 text-right font-semibold ss-num whitespace-nowrap">
                          {formatBDT(Number(p.default_sell_price || 0))}
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap min-w-[130px]">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold ss-num ${
                                qtyNum <= 0
                                  ? 'bg-rose-500/12 text-rose-600'
                                  : qtyNum <= 30
                                    ? 'bg-amber-500/12 text-amber-700'
                                    : 'bg-emerald-500/12 text-emerald-700'
                              }`}
                            >
                              {qtyNum.toFixed(2)} {p.unit_short_name}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-500/12 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                qtyNum <= 0
                                  ? 'bg-rose-500'
                                  : qtyNum <= 30
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.max(4, pct)}%` }}
                            />
                          </div>
                        </td>

                        <td className="py-3 px-3.5 text-right ss-num whitespace-nowrap opacity-85">
                          {formatBDT(costVal)}
                        </td>

                        <td className="py-3 px-3.5 text-right ss-num font-bold whitespace-nowrap">
                          {formatBDT(p.stock_value_sale)}
                        </td>

                        <td className="py-3 px-3.5 text-right whitespace-nowrap">
                          <div className="font-bold text-emerald-600 ss-num">
                            {formatBDT(profitVal)}
                          </div>
                          <span className="inline-flex px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-700 text-[10px] font-bold ss-num">
                            +{marginPct.toFixed(1)}%
                          </span>
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5 ss-num text-[11px] font-semibold">
                            <span
                              title={isBn ? 'বিক্রিত ইউনিট' : 'Sold Units'}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-700"
                            >
                              {soldNum}
                            </span>
                            <span
                              title={isBn ? 'ট্রান্সফার' : 'Transferred'}
                              className={`inline-flex items-center px-2 py-0.5 rounded-lg ${
                                trfNum > 0 ? 'bg-sky-500/12 text-sky-700' : 'bg-slate-500/8 opacity-50'
                              }`}
                            >
                              {trfNum}
                            </span>
                            <span
                              title={isBn ? 'সমন্বয় (Adjusted)' : 'Adjusted'}
                              className={`inline-flex items-center px-2 py-0.5 rounded-lg ${
                                adjNum > 0 ? 'bg-amber-500/12 text-amber-700' : 'bg-slate-500/8 opacity-50'
                              }`}
                            >
                              {adjNum}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              {activeRows.length > 0 && (
                <tfoot className="bg-slate-500/6 border-t border-slate-500/15 font-bold text-xs">
                  <tr>
                    <td colSpan={4} className="py-3 px-4 text-right opacity-75">
                      {isBn ? 'সর্বমোট (ফিল্টারকৃত):' : 'Total (Filtered):'}
                    </td>
                    <td className="py-3 px-3.5 text-right ss-num whitespace-nowrap">
                      {formatBDT(summary.valPurchase)}
                    </td>
                    <td className="py-3 px-3.5 text-right ss-num whitespace-nowrap">
                      {formatBDT(summary.valSale)}
                    </td>
                    <td className="py-3 px-3.5 text-right ss-num text-emerald-600 whitespace-nowrap">
                      <div>{formatBDT(summary.profit)}</div>
                      <span className="text-[10px] opacity-80">
                        +{summary.overallMargin.toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-center ss-num">
                      <span className="text-emerald-700">{summary.sold}</span>
                      {' / '}
                      <span className="text-sky-700">{summary.transferred}</span>
                      {' / '}
                      <span className="text-amber-700">{summary.adjusted}</span>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          )}
        </div>

        {/* Bulk Action Bar */}
        {tab === 'all' && (
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-500/5 border border-slate-500/12 text-xs no-print">
            {selectedIds.length > 0 && (
              <span
                style={{ color: 'var(--ss-accent)' }}
                className="px-2.5 py-1 rounded-lg bg-slate-500/10 font-bold ss-num"
              >
                {selectedIds.length} {isBn ? 'টি সিলেক্টেড' : 'selected'}
              </span>
            )}
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => void runBulk('delete')}
              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-40 transition-colors cursor-pointer"
            >
              Delete Selected
            </button>
            <button
              type="button"
              disabled={!bulkLocId || selectedIds.length === 0}
              onClick={() => void runBulk('add_to_location')}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-40 transition-colors cursor-pointer"
            >
              Add to location
            </button>
            <button
              type="button"
              disabled={!bulkLocId || selectedIds.length === 0}
              onClick={() => void runBulk('remove_from_location')}
              className="px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-800 text-white font-semibold disabled:opacity-40 transition-colors cursor-pointer"
            >
              Remove from location
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => void runBulk('deactivate')}
              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold disabled:opacity-40 transition-colors cursor-pointer"
            >
              Deactivate Selected
            </button>
            <div className="w-44">
              <SelectField
                ariaLabel="Bulk location selector"
                size="sm"
                searchable={false}
                value={bulkLocId}
                onChange={setBulkLocId}
                options={[
                  { value: '', label: isBn ? 'শাখা বাছাই করুন...' : 'Select location...' },
                  ...(meta?.locations ?? []).map((l) => ({
                    value: String(l.id),
                    label: l.name,
                  })),
                ]}
              />
            </div>
          </div>
        )}

        <DataTablePagination
          total={activeRows.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              {isBn ? 'পণ্য ডিলিট নিশ্চিত করুন' : 'Confirm Delete'}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {deleteConfirm.type === 'single'
                ? isBn
                  ? `আপনি কি "${deleteConfirm.name}" ডিলিট করতে চান?`
                  : `Are you sure you want to delete "${deleteConfirm.name}"?`
                : isBn
                  ? `আপনি কি নির্বাচিত ${deleteConfirm.count}টি পণ্য ডিলিট করতে চান?`
                  : `Are you sure you want to delete ${deleteConfirm.count} selected product(s)?`}
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deleteMut.isPending}
                onClick={async () => {
                  if (deleteConfirm.type === 'single') {
                    deleteMut.mutate(deleteConfirm.id);
                  } else {
                    await apiRequest('/products/bulk-action', {
                      method: 'POST',
                      body: JSON.stringify({
                        action: 'delete',
                        product_ids: selectedIds,
                      }),
                    });
                    setSelectedIds([]);
                    void queryClient.invalidateQueries({ queryKey: ['admin-products'] });
                    showToastSuccess(isBn ? 'নির্বাচিত পণ্যগুলো ডিলিট হয়েছে!' : 'Selected products deleted!');
                  }
                  setDeleteConfirm(null);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                {isBn ? 'হ্যাঁ, ডিলিট করুন' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}
