import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Flame, Loader2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import { exportRowsToCsv } from '../../components/ui/DataTableToolbar';
import { SelectField } from '../../components/ui/SelectField';
import { ReportShell } from './ReportLayout';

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
