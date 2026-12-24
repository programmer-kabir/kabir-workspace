import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { DollarSign, ShoppingBag, ShoppingCart, TrendingUp } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import { exportRowsToCsv } from '../../components/ui/DataTableToolbar';
import { ReportShell } from './ReportLayout';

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
