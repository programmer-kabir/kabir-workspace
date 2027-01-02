import { useMemo, useState } from 'react';
import { BarChart3, PieChart } from 'lucide-react';
import { formatBDT } from '../../lib/formatters';
import { SelectField } from '../../components/ui/SelectField';
import { getCategoryMeta, type CashLedgerRow } from './cashbookTypes';

const DONUT_COLORS = [
  '#10b981', // emerald
  '#6366f1', // indigo
  '#f59e0b', // amber
  '#ec4899', // pink
  '#0ea5e9', // sky
  '#8b5cf6', // violet
  '#f43f5e', // rose
  '#14b8a6', // teal
];

const MONTHS_SHORT_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_SHORT_BN = ['জানু', 'ফেব', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ', 'অক্টো', 'নভে', 'ডিসে'];

function getLocalMonthNow(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

interface ChartBucket {
  key: string;
  label: string;
  tooltipTitle: string;
  inAmt: number;
  outAmt: number;
}

export function CashReportCharts({ rows, isBn }: { rows: CashLedgerRow[]; isBn: boolean }) {
  const currentYear = new Date().getFullYear();
  const [trendMode, setTrendMode] = useState<'monthly' | 'yearly'>('monthly');
  const [selectedMonth, setSelectedMonth] = useState(getLocalMonthNow);
  const [selectedYear, setSelectedYear] = useState(String(currentYear));
  const [hoveredBucket, setHoveredBucket] = useState<ChartBucket | null>(null);
  const [donutDir, setDonutDir] = useState<'all' | 'in' | 'out'>('all');

  const approvedRows = useMemo(
    () => rows.filter((r) => r.approval_status === 'approved'),
    [rows]
  );

  // Monthly = ALL days (1..28/29/30/31) | Yearly = ALL 12 months (Jan..Dec)
  const chartBuckets = useMemo<ChartBucket[]>(() => {
    if (trendMode === 'monthly') {
      const [yStr, mStr] = selectedMonth.split('-');
      const y = Number(yStr) || currentYear;
      const m = Number(mStr) || 1;
      const daysInMonth = new Date(y, m, 0).getDate();
      const map = new Map<number, { inAmt: number; outAmt: number }>();
      const prefix = `${y}-${String(m).padStart(2, '0')}-`;
      for (const r of approvedRows) {
        if (r.category === 'transfer_in' || r.category === 'transfer_out') continue;
        if (!r.entry_date.startsWith(prefix)) continue;
        const day = Number(r.entry_date.slice(8, 10));
        if (!day || day < 1 || day > daysInMonth) continue;
        const cur = map.get(day) ?? { inAmt: 0, outAmt: 0 };
        if (r.direction === 'in') cur.inAmt += r.amount;
        else cur.outAmt += r.amount;
        map.set(day, cur);
      }
      const list: ChartBucket[] = [];
      for (let d = 1; d <= daysInMonth; d++) {
        const v = map.get(d) ?? { inAmt: 0, outAmt: 0 };
        const dStr = `${prefix}${String(d).padStart(2, '0')}`;
        list.push({
          key: dStr,
          label: String(d),
          tooltipTitle: dStr,
          inAmt: Math.round(v.inAmt * 100) / 100,
          outAmt: Math.round(v.outAmt * 100) / 100,
        });
      }
      return list;
    }

    // Yearly mode: all 12 months
    const prefix = `${selectedYear}-`;
    const map = new Map<number, { inAmt: number; outAmt: number }>();
    for (const r of approvedRows) {
      if (r.category === 'transfer_in' || r.category === 'transfer_out') continue;
      if (!r.entry_date.startsWith(prefix)) continue;
      const mo = Number(r.entry_date.slice(5, 7));
      if (!mo || mo < 1 || mo > 12) continue;
      const cur = map.get(mo) ?? { inAmt: 0, outAmt: 0 };
      if (r.direction === 'in') cur.inAmt += r.amount;
      else cur.outAmt += r.amount;
      map.set(mo, cur);
    }
    const labels = isBn ? MONTHS_SHORT_BN : MONTHS_SHORT_EN;
    return Array.from({ length: 12 }, (_, idx) => {
      const mo = idx + 1;
      const v = map.get(mo) ?? { inAmt: 0, outAmt: 0 };
      return {
        key: `${selectedYear}-${String(mo).padStart(2, '0')}`,
        label: labels[idx],
        tooltipTitle: `${labels[idx]} ${selectedYear}`,
        inAmt: Math.round(v.inAmt * 100) / 100,
        outAmt: Math.round(v.outAmt * 100) / 100,
      };
    });
  }, [approvedRows, trendMode, selectedMonth, selectedYear, currentYear, isBn]);

  const maxChartVal = Math.max(1, ...chartBuckets.flatMap((b) => [b.inAmt, b.outAmt]));
  const hasAnyBarData = chartBuckets.some((b) => b.inAmt > 0 || b.outAmt > 0);
  const yearOptions = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1].map((y) => ({
    value: String(y),
    label: String(y),
  }));

  // Category share donut data
  const catData = useMemo(() => {
    const map = new Map<string, { amount: number; direction: 'in' | 'out' }>();
    let total = 0;
    for (const r of approvedRows) {
      if (donutDir !== 'all' && r.direction !== donutDir) continue;
      if (r.category === 'transfer_in' || r.category === 'transfer_out') continue;
      const prev = map.get(r.category) ?? { amount: 0, direction: r.direction };
      map.set(r.category, { amount: prev.amount + r.amount, direction: r.direction });
      total += r.amount;
    }
    const items = Array.from(map.entries())
      .sort((a, b) => b[1].amount - a[1].amount)
      .slice(0, 6)
      .map(([cat, v], idx) => {
        const meta = getCategoryMeta(cat, isBn);
        return {
          cat,
          direction: v.direction,
          label: meta.label,
          amount: Math.round(v.amount * 100) / 100,
          pct: total > 0 ? Math.round((v.amount / total) * 1000) / 10 : 0,
          color: DONUT_COLORS[idx % DONUT_COLORS.length],
        };
      });
    return { items, total: Math.round(total * 100) / 100 };
  }, [approvedRows, donutDir, isBn]);

  const radius = 56;
  const stroke = 18;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* 3D Cash In vs Cash Out Bar Chart */}
      <div className="lg:col-span-7 relative rounded-3xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-slate-50/90 p-5 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.18),0_3px_10px_-4px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.95)]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-[0_6px_14px_-4px_rgba(16,185,129,0.55),inset_0_1px_0_rgba(255,255,255,0.4)]">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {isBn ? 'ক্যাশ ইন বনাম ক্যাশ আউট ট্রেন্ড' : 'Cash In vs Cash Out Trend'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {trendMode === 'monthly'
                  ? isBn ? `মাসিক সব দিনের হিসাব (${selectedMonth})` : `All days of ${selectedMonth}`
                  : isBn ? `বার্ষিক ১২ মাসের হিসাব (${selectedYear})` : `All 12 months of ${selectedYear}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100/90 p-0.5 text-[10.5px] font-bold shadow-inner">
              <button
                type="button"
                onClick={() => {
                  setTrendMode('monthly');
                  setHoveredBucket(null);
                }}
                className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                  trendMode === 'monthly' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {isBn ? 'মাসিক' : 'Monthly'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrendMode('yearly');
                  setHoveredBucket(null);
                }}
                className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                  trendMode === 'yearly' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {isBn ? 'বার্ষিক' : 'Yearly'}
              </button>
            </div>
            {trendMode === 'monthly' ? (
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                aria-label={isBn ? 'মাস নির্বাচন করুন' : 'Select Month'}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs"
              />
            ) : (
              <div className="w-24">
                <SelectField
                  size="sm"
                  searchable={false}
                  value={selectedYear}
                  onChange={setSelectedYear}
                  options={yearOptions}
                  ariaLabel={isBn ? 'বছর নির্বাচন করুন' : 'Select Year'}
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 text-[10.5px] font-bold mb-1">
          <span className="inline-flex items-center gap-1.5 text-emerald-700">
            <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-600 shadow-xs" />
            {isBn ? 'ক্যাশ ইন' : 'Cash In'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-700">
            <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-b from-rose-400 to-rose-600 shadow-xs" />
            {isBn ? 'ক্যাশ আউট' : 'Cash Out'}
          </span>
        </div>

        {hoveredBucket && (
          <div className="absolute right-5 top-20 z-10 rounded-xl border border-slate-200/90 bg-slate-900/95 px-3 py-2 text-[11px] text-white shadow-xl backdrop-blur-xs pointer-events-none">
            <div className="font-bold text-slate-200 mb-0.5">{hoveredBucket.tooltipTitle}</div>
            <div className="flex items-center justify-between gap-4 ss-num">
              <span className="text-emerald-300">In:</span>
              <span className="font-bold">+{formatBDT(hoveredBucket.inAmt)}</span>
            </div>
            <div className="flex items-center justify-between gap-4 ss-num">
              <span className="text-rose-300">Out:</span>
              <span className="font-bold">−{formatBDT(hoveredBucket.outAmt)}</span>
            </div>
            <div className="mt-1 border-t border-white/15 pt-1 flex items-center justify-between gap-4 ss-num">
              <span className="text-slate-300">Net:</span>
              <span className={`font-extrabold ${hoveredBucket.inAmt - hoveredBucket.outAmt >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                {formatBDT(hoveredBucket.inAmt - hoveredBucket.outAmt)}
              </span>
            </div>
          </div>
        )}

        <div className="relative h-52 w-full">
          {!hasAnyBarData && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-medium text-slate-400 z-[1]">
              {isBn ? 'এই সময়ে কোনো অনুমোদিত লেনদেন নেই।' : 'No approved transactions in this period.'}
            </div>
          )}
          <svg viewBox="0 0 600 200" className="h-full w-full overflow-visible">
            <defs>
              <linearGradient id="cashInGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="55%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#047857" />
              </linearGradient>
              <linearGradient id="cashOutGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fb7185" />
                <stop offset="55%" stopColor="#f43f5e" />
                <stop offset="100%" stopColor="#be123c" />
              </linearGradient>
              <filter id="barShadow" x="-20%" y="-10%" width="140%" height="130%">
                <feDropShadow dx="0" dy="2.5" stdDeviation="2" floodColor="#0f172a" floodOpacity="0.16" />
              </filter>
            </defs>

            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = 165 - t * 140;
              const val = maxChartVal * t;
              const shortVal =
                val >= 1000000
                  ? `${(val / 1000000).toFixed(1)}M`
                  : val >= 1000
                    ? `${Math.round(val / 1000)}k`
                    : String(Math.round(val));
              return (
                <g key={t}>
                  <line x1="42" y1={y} x2="590" y2={y} stroke="#e2e8f0" strokeWidth="1" strokeDasharray={t === 0 ? undefined : '4 4'} />
                  <text x="36" y={y + 3.5} textAnchor="end" fontSize="9.5" fill="#94a3b8" fontWeight="600">
                    {shortVal}
                  </text>
                </g>
              );
            })}

            {chartBuckets.map((b, idx) => {
              const slotW = 548 / chartBuckets.length;
              const cx = 42 + idx * slotW + slotW / 2;
              const isDense = chartBuckets.length > 15;
              const barW = isDense ? Math.max(3.5, slotW * 0.34) : Math.min(14, slotW * 0.3);
              const gap = isDense ? 1 : 2;
              const hIn = b.inAmt > 0 ? Math.max(3.5, (b.inAmt / maxChartVal) * 140) : 0;
              const hOut = b.outAmt > 0 ? Math.max(3.5, (b.outAmt / maxChartVal) * 140) : 0;
              const active = hoveredBucket?.key === b.key;
              const showLabel = !isDense || idx === 0 || idx === chartBuckets.length - 1 || (idx + 1) % 2 === 1;
              return (
                <g
                  key={b.key}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredBucket(b)}
                  onMouseLeave={() => setHoveredBucket(null)}
                >
                  <rect
                    x={cx - slotW / 2 + 1}
                    y={16}
                    width={Math.max(4, slotW - 2)}
                    height={152}
                    rx="6"
                    fill={active ? 'rgba(99,102,241,0.08)' : 'transparent'}
                  />
                  {hIn > 0 && (
                    <rect
                      x={cx - barW - gap / 2}
                      y={165 - hIn}
                      width={barW}
                      height={hIn}
                      rx={isDense ? 2 : 4}
                      fill="url(#cashInGrad)"
                      filter="url(#barShadow)"
                      className="transition-all duration-300"
                    />
                  )}
                  {hOut > 0 && (
                    <rect
                      x={cx + gap / 2}
                      y={165 - hOut}
                      width={barW}
                      height={hOut}
                      rx={isDense ? 2 : 4}
                      fill="url(#cashOutGrad)"
                      filter="url(#barShadow)"
                      className="transition-all duration-300"
                    />
                  )}
                  {showLabel && (
                    <text
                      x={cx}
                      y={184}
                      textAnchor="middle"
                      fontSize={isDense ? '8.5' : '10'}
                      fill={active ? '#0f172a' : '#64748b'}
                      fontWeight={active ? '800' : '600'}
                    >
                      {b.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* 3D Category Breakdown Donut */}
      <div className="lg:col-span-5 rounded-3xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-indigo-50/40 p-5 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.18),0_3px_10px_-4px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-[0_6px_14px_-4px_rgba(99,102,241,0.55),inset_0_1px_0_rgba(255,255,255,0.4)]">
              <PieChart className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {isBn ? 'খাত অনুযায়ী শেয়ার' : 'Category Breakdown'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {donutDir === 'all'
                  ? isBn ? 'সব অনুমোদিত ক্যাশ ইন ও আউট' : 'All approved Cash In & Out'
                  : donutDir === 'in'
                    ? isBn ? 'টাকা আসার মূল উৎস' : 'Top Cash In sources'
                    : isBn ? 'টাকা যাওয়ার মূল খাত' : 'Top Cash Out expenses'}
              </p>
            </div>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100/90 p-0.5 text-[10.5px] font-bold shadow-inner">
            <button
              type="button"
              onClick={() => setDonutDir('all')}
              className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                donutDir === 'all' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {isBn ? 'সব' : 'All'}
            </button>
            <button
              type="button"
              onClick={() => setDonutDir('in')}
              className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                donutDir === 'in' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {isBn ? 'ইন' : 'In'}
            </button>
            <button
              type="button"
              onClick={() => setDonutDir('out')}
              className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                donutDir === 'out' ? 'bg-white text-rose-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {isBn ? 'আউট' : 'Out'}
            </button>
          </div>
        </div>

        {catData.items.length === 0 ? (
          <div className="flex flex-1 min-h-[170px] items-center justify-center text-xs text-slate-400">
            {isBn ? 'কোনো তথ্য নেই।' : 'No approved records.'}
          </div>
        ) : (
          <div className="flex flex-1 flex-wrap sm:flex-nowrap items-center gap-4">
            <div className="relative h-36 w-36 shrink-0 mx-auto">
              <svg viewBox="0 0 150 150" className="h-full w-full -rotate-90 drop-shadow-[0_6px_12px_rgba(15,23,42,0.12)]">
                <circle cx="75" cy="75" r={radius} fill="none" stroke="#f1f5f9" strokeWidth={stroke} />
                {catData.items.map((item) => {
                  const dash = (item.amount / Math.max(0.01, catData.total)) * circumference;
                  const offset = -cumulative;
                  cumulative += dash;
                  return (
                    <circle
                      key={item.cat}
                      cx="75"
                      cy="75"
                      r={radius}
                      fill="none"
                      stroke={item.color}
                      strokeWidth={stroke}
                      strokeDasharray={`${Math.max(0, dash - 2)} ${circumference}`}
                      strokeDashoffset={offset}
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                  {donutDir === 'all'
                    ? (isBn ? 'মোট ভলিউম' : 'Total Volume')
                    : donutDir === 'in'
                      ? (isBn ? 'মোট ইন' : 'Total In')
                      : (isBn ? 'মোট আউট' : 'Total Out')}
                </span>
                <span className="text-xs font-extrabold text-slate-900 ss-num mt-0.5 px-2 leading-tight">
                  {catData.total >= 1000000
                    ? `৳${(catData.total / 1000000).toFixed(2)}M`
                    : catData.total >= 1000
                      ? `৳${(catData.total / 1000).toFixed(1)}k`
                      : formatBDT(catData.total)}
                </span>
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-1.5 text-[11px]">
              {catData.items.map((item) => (
                <div key={item.cat} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0 shadow-xs" style={{ backgroundColor: item.color }} />
                    <span className="truncate font-semibold text-slate-700">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ss-num">
                    <span className={`text-[10.5px] font-semibold ${donutDir === 'all' ? (item.direction === 'in' ? 'text-emerald-600' : 'text-rose-600') : 'text-slate-500'}`}>
                      {donutDir === 'all' ? (item.direction === 'in' ? '+' : '−') : ''}
                      {formatBDT(item.amount)}
                    </span>
                    <span className="font-bold text-slate-900 w-10 text-right">{item.pct}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
