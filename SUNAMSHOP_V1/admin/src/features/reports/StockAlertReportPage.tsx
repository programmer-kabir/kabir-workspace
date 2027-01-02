import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Boxes, Package, ShoppingBag } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import {
  DataTablePagination,
  DataTableToolbar,
  exportRowsToCsv,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { ReportShell } from './ReportLayout';
import { StockAlertTable, type StockAlertRow } from './components/StockAlertTable';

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
      apiRequest<{ items: StockAlertRow[] }>(
        `/reports/stock-alert${locationId ? `?location_id=${locationId}` : ''}`
      ),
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
    return { total: allRows.length, outCount, lowCount, totalDeficit, totalReorderCost };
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

        <StockAlertTable
          isBn={isBn}
          isLoading={isLoading}
          pagedRows={pagedRows}
          filteredCount={filteredRows.length}
          page={page}
          pageSize={pageSize}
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
