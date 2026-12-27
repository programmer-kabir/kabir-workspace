import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { TFunction } from 'i18next';
import { ChevronRight, Landmark, TrendingUp } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { Can } from '../../../lib/permissions';
import {
  buildDashboardKpiCards,
  type ChartPoint,
  type DashboardTotals,
} from './dashboardTypes';

interface DashboardKpiAndChartProps {
  isBn: boolean;
  t: TFunction;
  businessName?: string;
  activeLocId?: string;
  totals?: DashboardTotals;
  points: ChartPoint[];
}

export function DashboardKpiAndChart({
  isBn,
  t,
  businessName,
  activeLocId,
  totals,
  points,
}: DashboardKpiAndChartProps) {
  const [hoveredPt, setHoveredPt] = useState<ChartPoint | null>(null);
  const kpiCards = buildDashboardKpiCards(isBn, t, totals);

  const rawMaxSell = Math.max(0, ...points.map((p) => p.total_sell));
  const maxSell = rawMaxSell > 0 ? rawMaxSell : 100;
  const total30dSell = points.reduce((s, p) => s + p.total_sell, 0);

  const svgW = 820, svgH = 230, padL = 62, padR = 16, padT = 16, padB = 50;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const n = Math.max(1, points.length);
  const coords = points.map((pt, i) => ({
    x: padL + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW),
    y: rawMaxSell > 0 ? padT + plotH - (pt.total_sell / maxSell) * plotH : padT + plotH,
    pt,
    i,
  }));
  const polyPts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPts =
    coords.length > 1
      ? `${coords[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} ${polyPts} ${coords[coords.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)}`
      : '';
  const yTicks =
    rawMaxSell > 0
      ? [
          { v: maxSell, y: padT },
          { v: maxSell / 2, y: padT + plotH / 2 },
          { v: 0, y: padT + plotH },
        ]
      : [{ v: 0, y: padT + plotH }];

  return (
    <div className="xl:col-span-8 space-y-5">
      {/* 2x2 Balanced Theme-Aware KPI Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="bg-white relative overflow-hidden rounded-2xl border border-slate-500/15 shadow-2xs p-5 transition-all hover:shadow-md hover:border-slate-500/25 flex flex-col justify-between"
            >
              <div className={`h-1 w-full absolute top-0 left-0 ${card.accentRing} opacity-85`} />

              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className={`w-11 h-11 rounded-xl ${card.badgeBg} flex items-center justify-center shrink-0`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold opacity-65 truncate">{card.title}</div>
                    <div className="text-xl sm:text-2xl font-bold tracking-tight ss-num mt-0.5">
                      {card.heroValue}
                    </div>
                  </div>
                </div>
                <Link
                  to={card.to}
                  title={card.title}
                  aria-label={card.title}
                  className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors shrink-0 ${card.chevronClass}`}
                >
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </div>

              <dl className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-500/12">
                {card.rows.map(([label, val]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-500/5 px-2.5 py-1.5 text-[11px]"
                  >
                    <dt className="opacity-65 truncate">{label}</dt>
                    <dd className="font-semibold ss-num shrink-0">{val}</dd>
                  </div>
                ))}
              </dl>
            </div>
          );
        })}

        <Can permission={['account.view', 'account.manage']}>
          <div className="md:col-span-2 bg-white relative overflow-hidden rounded-2xl border border-slate-500/15 shadow-2xs p-4 transition-all hover:shadow-md flex flex-wrap items-center justify-between gap-3">
            <div className="h-1 w-full absolute top-0 left-0 bg-emerald-600 opacity-85" />
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-700 border border-emerald-500/20 flex items-center justify-center shrink-0">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-semibold opacity-65">
                  {isBn ? 'অ্যাকাউন্ট রিপোর্ট (Account Report)' : 'Account Report'}
                </div>
                <div className="text-lg font-bold ss-num">
                  {formatBDT(totals?.account_report?.total_balance ?? 0)}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-xl bg-emerald-500/10 text-emerald-700 font-bold ss-num">
                + IN: {formatBDT(totals?.account_report?.total_in ?? 0)}
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-rose-500/10 text-rose-700 font-bold ss-num">
                − OUT: {formatBDT(totals?.account_report?.total_out ?? 0)}
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-slate-500/8 font-bold ss-num">
                {isBn ? 'নিট:' : 'Net:'} {formatBDT(totals?.account_report?.net_flow ?? 0)}
              </span>
              <Link
                to="/account/cash-flow"
                className="w-8 h-8 rounded-xl bg-slate-500/10 hover:bg-emerald-500/15 hover:text-emerald-700 flex items-center justify-center"
                title={isBn ? 'ক্যাশ ফ্লো দেখুন' : 'View Cash Flow'}
              >
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </Can>
      </div>

      {/* 30-Day Interactive Area + Line Chart */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2">
              <TrendingUp className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
              <span>{isBn ? 'সর্বশেষ ৩০ দিনের বিক্রয় রিপোর্ট' : 'Last 30 Days Sales Trend'}</span>
            </h2>
            <p className="text-[11px] opacity-60 mt-0.5">
              {businessName ?? 'সুনামশপ'} ({activeLocId ?? 'BL0001'})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="px-3 py-1.5 rounded-xl bg-slate-500/5 border border-slate-500/15 text-xs font-semibold ss-num">
              {hoveredPt
                ? `${hoveredPt.label}: ${formatBDT(hoveredPt.total_sell)}`
                : `${isBn ? '৩০ দিনের মোট:' : '30d Total:'} ${formatBDT(total30dSell)}`}
            </div>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[540px] h-56 select-none">
            <defs>
              <linearGradient id="ssSalesAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--ss-accent)" stopOpacity="0.22" />
                <stop offset="100%" stopColor="var(--ss-accent)" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            <text
              x={12}
              y={padT + plotH / 2}
              transform={`rotate(-90 12 ${padT + plotH / 2})`}
              textAnchor="middle"
              className="fill-slate-400 text-[10px]"
            >
              {isBn ? 'মোট বিক্রয় (BDT)' : 'Total Sales (BDT)'}
            </text>

            {yTicks.map((tk, idx) => (
              <g key={idx}>
                <line
                  x1={padL} y1={tk.y} x2={svgW - padR} y2={tk.y}
                  stroke="currentColor"
                  strokeOpacity={tk.v === 0 ? 0.2 : 0.08}
                  strokeDasharray={tk.v === 0 ? undefined : '4 4'}
                />
                <text x={padL - 8} y={tk.y + 3} textAnchor="end" className="fill-slate-400 text-[10px]">
                  {tk.v === 0 ? '0' : Math.round(tk.v).toLocaleString()}
                </text>
              </g>
            ))}

            {coords.map(({ x, pt, i }) => (
              <g key={`vx-${pt.date}`}>
                {hoveredPt?.date === pt.date && (
                  <line
                    x1={x} y1={padT} x2={x} y2={padT + plotH}
                    stroke="var(--ss-accent)" strokeOpacity={0.35} strokeDasharray="3 3"
                  />
                )}
                {(i % 2 === 0 || i === coords.length - 1) && (
                  <text
                    x={x} y={padT + plotH + 13}
                    transform={`rotate(-40 ${x} ${padT + plotH + 13})`}
                    textAnchor="end" className="fill-slate-400 text-[9px]"
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            ))}

            {areaPts && <polygon fill="url(#ssSalesAreaGrad)" points={areaPts} />}
            {coords.length > 1 && (
              <polyline
                fill="none" stroke="var(--ss-accent)" strokeWidth={2.4}
                strokeLinecap="round" strokeLinejoin="round" points={polyPts}
              />
            )}

            {coords.map(({ x, y, pt }) => (
              <circle
                key={`pt-${pt.date}`} cx={x} cy={y}
                r={hoveredPt?.date === pt.date ? 5.5 : 3.2}
                fill="var(--ss-accent)" stroke="#ffffff" strokeWidth={1.5}
                className="cursor-pointer transition-all"
                onMouseEnter={() => setHoveredPt(pt)}
                onMouseLeave={() => setHoveredPt(null)}
              >
                <title>{`${pt.label} (${pt.date}): ${formatBDT(pt.total_sell)}`}</title>
              </circle>
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
}
