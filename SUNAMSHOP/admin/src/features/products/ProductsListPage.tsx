import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Package, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Can } from '../../lib/permissions';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { SelectField } from '../../components/ui/SelectField';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import {
  buildProductExportConfig,
  getProductColumns,
  type CatalogMeta,
  type ProductRow,
} from './list/productsListTypes';
import { ProductsListFilterAndKpis } from './list/ProductsListFilterAndKpis';
import { ProductsAllTable } from './list/ProductsAllTable';
import { ProductsStockReportTab } from './list/ProductsStockReportTab';
import { ProductsDeleteModals, type ProductDeleteConfirmState } from './list/ProductsDeleteModals';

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
    tax_id: '',
    active_state: '',
    not_for_selling: '',
  });
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkLocId, setBulkLocId] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams({ search, ...filters }).toString();
  const { data, isLoading } = useQuery({
    queryKey: ['admin-products', qs],
    queryFn: () => apiRequest<{ products: ProductRow[]; meta: CatalogMeta }>(`/products/list?${qs}`),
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
  const [deleteConfirm, setDeleteConfirm] = useState<ProductDeleteConfirmState>(null);

  const deleteAllMut = useMutation({
    mutationFn: () => apiRequest<{ message: string; deleted_count: number }>('/products/delete-all', { method: 'DELETE' }),
    onSuccess: (res) => {
      setDeleteAllConfirmOpen(false);
      setSelectedIds([]);
      setMsg(isBn ? `সব প্রোডাক্ট (${res.deleted_count}টি) ডিলিট হয়েছে।` : `Deleted all ${res.deleted_count} product(s).`);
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
    if (stockFilter === 'low') list = list.filter((p) => Number(p.current_stock || 0) <= 30);
    else if (stockFilter === 'top_sold') list = list.filter((p) => Number(p.total_sold_units || 0) > 0).sort((a, b) => Number(b.total_sold_units) - Number(a.total_sold_units));
    else if (stockFilter === 'top_profit') list = list.sort((a, b) => Number(b.potential_profit || 0) - Number(a.potential_profit || 0));
    if (stockSort === 'value_desc') list.sort((a, b) => Number(b.stock_value_sale || 0) - Number(a.stock_value_sale || 0));
    else if (stockSort === 'profit_desc') list.sort((a, b) => Number(b.potential_profit || 0) - Number(a.potential_profit || 0));
    else if (stockSort === 'sold_desc') list.sort((a, b) => Number(b.total_sold_units || 0) - Number(a.total_sold_units || 0));
    else if (stockSort === 'stock_asc') list.sort((a, b) => Number(a.current_stock || 0) - Number(b.current_stock || 0));
    return list;
  }, [products, stockFilter, stockSort]);

  const activeRows = tab === 'all' ? products : stockReportRows;
  const pagedProducts = paginateRows(activeRows);
  const maxStockVal = useMemo(() => Math.max(1, ...products.map((p) => Number(p.current_stock || 0))), [products]);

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
  const productColumns = getProductColumns(isBn);
  const exportConfig = buildProductExportConfig(tab, isBn, products);

  return (
    <div className="space-y-4">
      <ProductsListFilterAndKpis
        isBn={isBn}
        summary={summary}
        showFilters={showFilters}
        onToggleFilters={() => setShowFilters((s) => !s)}
        activeFilterCount={activeFilterCount}
        meta={meta}
        filters={filters}
        setFilters={setFilters}
        onResetPage={() => setPage(1)}
      />

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 text-xs font-medium">
          {msg}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-500/12">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/15 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab('all')}
              style={tab === 'all' ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' } : undefined}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${tab === 'all' ? 'shadow-2xs' : 'opacity-75 hover:opacity-100'}`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>{isBn ? 'সকল পণ্য' : 'All Products'}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ss-num ${tab === 'all' ? 'bg-black/15' : 'bg-slate-500/15'}`}>{products.length}</span>
            </button>

            <button
              type="button"
              onClick={() => { setTab('stock_report'); setPage(1); }}
              style={tab === 'stock_report' ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' } : undefined}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${tab === 'stock_report' ? 'shadow-2xs' : 'opacity-75 hover:opacity-100'}`}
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
              <span>{deleteAllMut.isPending ? (isBn ? 'ডিলিট হচ্ছে...' : 'Deleting...') : isBn ? 'সব প্রোডাক্ট ডিলিট' : 'Delete All Products'}</span>
            </button>
          </Can>

          {tab === 'stock_report' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/6 border border-slate-500/12">
                {([['all', isBn ? 'সব পণ্য' : 'All'], ['low', isBn ? 'কম স্টক (≤30)' : 'Low Stock'], ['top_sold', isBn ? 'বেশি বিক্রিত' : 'Top Moving'], ['top_profit', isBn ? 'সর্বোচ্চ লাভ' : 'Top Profit']] as const).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => { setStockFilter(k); setPage(1); }}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${stockFilter === k ? 'bg-white shadow-2xs border border-slate-500/15' : 'opacity-65 hover:opacity-100'}`}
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
                  onChange={(v) => { setStockSort(v as typeof stockSort); setPage(1); }}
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
          onSearchChange={(val) => { setSearch(val); setPage(1); }}
          exportConfig={exportConfig}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={tab === 'all' ? productColumns : undefined}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          searchPlaceholder={isBn ? 'পণ্যের নাম বা SKU খুঁজুন...' : 'Search product name or SKU...'}
        />

        {tab === 'all' ? (
          <ProductsAllTable
            isBn={isBn}
            isLoading={isLoading}
            products={products}
            pagedProducts={pagedProducts}
            page={page}
            pageSize={pageSize}
            isColVisible={isColVisible}
            selectedIds={selectedIds}
            setSelectedIds={setSelectedIds}
            onDeleteSingle={(p) => setDeleteConfirm({ type: 'single', id: p.id, name: p.name })}
            bulkLocId={bulkLocId}
            setBulkLocId={setBulkLocId}
            onRunBulk={runBulk}
            meta={meta}
          />
        ) : (
          <ProductsStockReportTab
            isBn={isBn}
            pagedProducts={pagedProducts}
            activeRowsCount={activeRows.length}
            maxStockVal={maxStockVal}
            summary={summary}
          />
        )}

        <DataTablePagination total={activeRows.length} page={page} pageSize={pageSize} onPageChange={setPage} />
      </div>

      <ProductsDeleteModals
        isBn={isBn}
        deleteAllConfirmOpen={deleteAllConfirmOpen}
        onCloseDeleteAll={() => setDeleteAllConfirmOpen(false)}
        deleteAllPending={deleteAllMut.isPending}
        onConfirmDeleteAll={() => deleteAllMut.mutate()}
        deleteConfirm={deleteConfirm}
        onCloseDeleteConfirm={() => setDeleteConfirm(null)}
        deletePending={deleteMut.isPending}
        onConfirmSingleOrBulkDelete={async () => {
          if (!deleteConfirm) return;
          if (deleteConfirm.type === 'single') {
            deleteMut.mutate(deleteConfirm.id);
          } else {
            await apiRequest('/products/bulk-action', {
              method: 'POST',
              body: JSON.stringify({ action: 'delete', product_ids: selectedIds }),
            });
            setSelectedIds([]);
            void queryClient.invalidateQueries({ queryKey: ['admin-products'] });
            showToastSuccess(isBn ? 'নির্বাচিত পণ্যগুলো ডিলিট হয়েছে!' : 'Selected products deleted!');
          }
          setDeleteConfirm(null);
        }}
      />
      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}
