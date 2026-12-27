import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Download, Layers, Loader2, RefreshCw } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDT } from '../../lib/formatters';

interface LotRow {
  id: number;
  product_name: string;
  sku: string;
  sub_sku: string;
  variation_name: string;
  unit_short_name: string | null;
  location_name: string | null;
  ref_no: string | null;
  lot_number: string | null;
  exp_date: string | null;
  current_stock: number;
  total_sold: number;
  total_adjusted: number;
  total_returned: number;
  purchase_price_inc_tax: number;
  lot_value: number;
}

export function LotReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();

  const [locationId, setLocationId] = useState('');
  const [search, setSearch] = useState('');
  const [expStatus, setExpStatus] = useState('all');
  const [onlyInStock, setOnlyInStock] = useState(true);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (search.trim()) qs.set('search', search.trim());
  if (expStatus !== 'all') qs.set('exp_status', expStatus);
  if (!onlyInStock) qs.set('only_in_stock', '0');

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin-lot-report', locationId, search, expStatus, onlyInStock],
    queryFn: () =>
      apiRequest<{
        summary: {
          total_lots: number;
          total_current_stock: number;
          total_sold: number;
          total_adjusted: number;
          total_lot_value: number;
        };
        rows: LotRow[];
      }>(`/reports/lot-report?${qs.toString()}`),
  });

  const rows = data?.rows ?? [];
  const sum = data?.summary;

  const handleExport = () => {
    const header = ['SKU', 'Product', 'Lot Number', 'EXP Date', 'Location', 'Current Stock', 'Total Sold', 'Total Adjusted', 'Total Returned', 'Unit Cost', 'Lot Value'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      header.map(esc).join(','),
      ...rows.map((r) =>
        [
          r.sub_sku || r.sku, r.product_name, r.lot_number || '', r.exp_date || '', r.location_name || '',
          r.current_stock, r.total_sold, r.total_adjusted, r.total_returned, r.purchase_price_inc_tax, r.lot_value,
        ].map(esc).join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lot-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/12 text-cyan-600 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold">{isBn ? 'লট রিপোর্ট (Lot Report)' : 'Lot Report'}</h1>
            <p className="text-xs opacity-60">
              {isBn ? 'লট নম্বর, মেয়াদ, বর্তমান স্টক, বিক্রি ও অ্যাডজাস্টমেন্ট অনুযায়ী হিসাব' : 'Batch/lot stock, expiry date, sold & adjusted quantities'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button type="button" onClick={handleExport} disabled={rows.length === 0} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold disabled:opacity-50 cursor-pointer">
            <Download className="w-3.5 h-3.5" /><span>CSV</span>
          </button>
          <button type="button" onClick={() => void refetch()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 font-semibold cursor-pointer">
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs items-center">
        <input
          placeholder={isBn ? 'SKU, পণ্য বা Lot নম্বর খুঁজুন...' : 'Search SKU, product or lot...'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-xl"
        />
        <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-xl bg-white">
          <option value="">{isBn ? 'সব শাখা' : 'All Locations'}</option>
          {locations.map((l) => <option key={l.id} value={String(l.id)}>{l.name}</option>)}
        </select>
        <select value={expStatus} onChange={(e) => setExpStatus(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-xl bg-white">
          <option value="all">{isBn ? 'সব মেয়াদ' : 'All Expiry'}</option>
          <option value="expiring_30">{isBn ? '৩০ দিনের মধ্যে মেয়াদোত্তীর্ণ' : 'Expiring in 30 days'}</option>
          <option value="expired">{isBn ? 'মেয়াদ শেষ (Expired)' : 'Expired'}</option>
        </select>
        <label className="inline-flex items-center gap-2 px-2 cursor-pointer font-semibold">
          <input type="checkbox" checked={onlyInStock} onChange={(e) => setOnlyInStock(e.target.checked)} />
          <span>{isBn ? 'শুধু স্টকে থাকা লট' : 'In-stock lots only'}</span>
        </label>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4"><div className="opacity-65">{isBn ? 'মোট লট' : 'Total Lots'}</div><div className="text-lg font-bold ss-num mt-0.5">{sum?.total_lots ?? 0}</div></div>
        <div className="bg-white rounded-2xl border border-cyan-200 p-4"><div className="text-cyan-700 font-semibold">{isBn ? 'বর্তমান স্টক' : 'Current Stock'}</div><div className="text-lg font-bold text-cyan-700 ss-num mt-0.5">{Number(sum?.total_current_stock ?? 0).toFixed(2)}</div></div>
        <div className="bg-white rounded-2xl border border-emerald-200 p-4"><div className="text-emerald-700 font-semibold">{isBn ? 'মোট বিক্রি' : 'Total Sold'}</div><div className="text-lg font-bold text-emerald-700 ss-num mt-0.5">{Number(sum?.total_sold ?? 0).toFixed(2)}</div></div>
        <div className="bg-white rounded-2xl border border-indigo-200 p-4"><div className="text-indigo-700 font-semibold">{isBn ? 'লটের মূল্য' : 'Lot Value'}</div><div className="text-lg font-bold text-indigo-700 ss-num mt-0.5">{formatBDT(sum?.total_lot_value ?? 0)}</div></div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs overflow-x-auto text-xs">
        <table className="w-full text-left">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase whitespace-nowrap">
            <tr>
              <th className="py-2.5 px-3 font-bold">SKU</th>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'পণ্য' : 'Product'}</th>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'লট নম্বর' : 'Lot Number'}</th>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'মেয়াদ (EXP)' : 'EXP Date'}</th>
              <th className="py-2.5 px-3 font-bold text-right">{isBn ? 'বর্তমান স্টক' : 'Current Stock'}</th>
              <th className="py-2.5 px-3 font-bold text-right">{isBn ? 'মোট বিক্রি' : 'Total Sold'}</th>
              <th className="py-2.5 px-3 font-bold text-right">{isBn ? 'অ্যাডজাস্ট' : 'Adjusted'}</th>
              <th className="py-2.5 px-3 font-bold text-right">{isBn ? 'মূল্য' : 'Value'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr><td colSpan={8} className="py-8 text-center opacity-55"><Loader2 className="w-4 h-4 animate-spin inline mr-2" />Loading...</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={8} className="py-10 text-center opacity-55">{isBn ? 'কোনো লট রেকর্ড পাওয়া যায়নি।' : 'No lot records found.'}</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-500/[0.025]">
                  <td className="py-2.5 px-3 ss-num">{r.sub_sku || r.sku}</td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold">{r.product_name}</div>
                    <div className="text-[10.5px] opacity-55">{r.location_name || ''} {r.ref_no ? `• ${r.ref_no}` : ''}</div>
                  </td>
                  <td className="py-2.5 px-3 ss-num font-medium">{r.lot_number || '—'}</td>
                  <td className="py-2.5 px-3 ss-num">{r.exp_date || '—'}</td>
                  <td className="py-2.5 px-3 text-right font-bold ss-num text-cyan-700">{r.current_stock} {r.unit_short_name || ''}</td>
                  <td className="py-2.5 px-3 text-right ss-num">{r.total_sold}</td>
                  <td className="py-2.5 px-3 text-right ss-num">{r.total_adjusted}</td>
                  <td className="py-2.5 px-3 text-right font-semibold ss-num">{formatBDT(r.lot_value)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
