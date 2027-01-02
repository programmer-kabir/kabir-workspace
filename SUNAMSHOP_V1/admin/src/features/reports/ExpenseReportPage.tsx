import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Layers, Loader2, Wallet } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import { exportRowsToCsv } from '../../components/ui/DataTableToolbar';
import { ReportShell } from './ReportLayout';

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
