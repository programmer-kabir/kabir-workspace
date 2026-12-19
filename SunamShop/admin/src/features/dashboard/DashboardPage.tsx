import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Calendar,
  ChevronRight,
  ClipboardList,
  Clock,
  DollarSign,
  FileText,
  Layers,
  Package,
  PlusSquare,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Tag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDDate, formatBDDateTime, formatBDT } from '../../lib/formatters';
import { QUICK_LINKS } from '../../layouts/navigation';
import { SelectField } from '../../components/ui/SelectField';

const QUICK_LINK_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Users,
  FileText,
  Package,
  Tag,
  ShoppingBag,
  ShoppingCart,
  Receipt,
  Layers,
  Wallet,
  PlusSquare,
  SlidersHorizontal,
  DollarSign,
  ClipboardList,
  BarChart3,
  TrendingUp,
  ArrowLeftRight,
  AlertTriangle,
};

const REPORT_DATE_PRESETS: [string, string, string][] = [
  ['today', 'আজ', 'Today'],
  ['yesterday', 'গতকাল', 'Yesterday'],
  ['last_7_days', 'গত ৭ দিন', 'Last 7 Days'],
  ['last_30_days', 'গত ৩০ দিন', 'Last 30 Days'],
  ['this_month', 'এই মাস', 'This Month'],
  ['last_month', 'গত মাস', 'Last Month'],
  ['this_month_last_year', 'গত বছরের এই মাস', 'This Month Last Year'],
  ['this_year', 'এই বছর', 'This Year'],
  ['last_year', 'গত বছর', 'Last Year'],
  ['current_fy', 'চলতি অর্থবছর', 'Current Financial Year'],
  ['last_fy', 'গত অর্থবছর', 'Last Financial Year'],
  ['custom', 'নিজের মতো তারিখ', 'Custom Range'],
];

interface DashboardTotals {
  purchase: {
    total_purchase: number;
    purchase_due: number;
    purchase_paid: number;
    prev_due_paid: number;
    purchase_return: number;
    total_qty: number;
  };
  sales: {
    total_sell: number;
    sell_due: number;
    sell_paid: number;
    prev_due_paid: number;
    sell_return: number;
    invoice_count: number;
  };
  expenses: {
    total_expense: number;
    expense_paid: number;
    expense_due: number;
  };
  profit_loss: {
    balance: number;
    yesterday_sales: number;
    total_products: number;
  };
}

interface ChartPoint {
  date: string;
  label: string;
  total_sell: number;
  total_purchase: number;
  total_expense: number;
}

export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { business, locations } = useAuth();
  const [datePreset, setDatePreset] = useState('today');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [locationId, setLocationId] = useState<string>('');
  const [activeAlertTab, setActiveAlertTab] = useState<
    'stock_alert' | 'purchase_dues' | 'sales_dues' | 'stock_expiry' | 'quotations'
  >('stock_alert');

  const activeLoc = locations[0];

  const qs = new URLSearchParams();
  if (datePreset !== 'custom') {
    qs.set('preset', datePreset);
  } else {
    if (customStart) qs.set('start_date', customStart);
    if (customEnd) qs.set('end_date', customEnd);
  }
  if (locationId) qs.set('location_id', locationId);

  const { data: totals } = useQuery({
    queryKey: ['admin-dashboard-totals', datePreset, customStart, customEnd, locationId],
    queryFn: () => apiRequest<DashboardTotals>(`/dashboard/totals?${qs.toString()}`),
  });

  const { data: chartRes } = useQuery({
    queryKey: ['admin-dashboard-chart', locationId],
    queryFn: () =>
      apiRequest<{ points: ChartPoint[] }>(
        `/dashboard/sales-chart${locationId ? `?location_id=${locationId}` : ''}`
      ),
  });

  const locParam = locationId ? `?location_id=${locationId}` : '';

  const { data: stockAlerts } = useQuery({
    queryKey: ['admin-dash-stock-alert', locationId],
    queryFn: () =>
      apiRequest<{
        items: {
          product_name: string;
          sku: string;
          location_name: string;
          qty_available: string;
          alert_quantity: string;
          unit_short_name: string;
        }[];
      }>(`/dashboard/stock-alert${locParam}`),
    enabled: true,
  });

  const { data: purchaseDues } = useQuery({
    queryKey: ['admin-dash-pur-dues', locationId],
    queryFn: () =>
      apiRequest<{
        dues: {
          id: number;
          ref_no: string;
          transaction_date: string;
          supplier_name: string;
          location_name: string;
          due_amount: number;
        }[];
      }>(`/dashboard/purchase-dues${locParam}`),
    enabled: true,
  });

  const { data: salesDues } = useQuery({
    queryKey: ['admin-dash-sell-dues', locationId],
    queryFn: () =>
      apiRequest<{
        dues: {
          id: number;
          invoice_no: string;
          transaction_date: string;
          customer_name: string;
          location_name: string;
          due_amount: number;
        }[];
      }>(`/dashboard/sales-dues${locParam}`),
    enabled: true,
  });

  const { data: stockExpiry } = useQuery({
    queryKey: ['admin-dash-expiry', locationId],
    queryFn: () =>
      apiRequest<{
        items: {
          product_name: string;
          sku: string;
          lot_number: string | null;
          exp_date: string;
          location_name: string;
          stock_left: string;
        }[];
      }>(`/dashboard/stock-expiry${locParam}`),
    enabled: true,
  });

  const { data: quotations } = useQuery({
    queryKey: ['admin-dash-quotations', locationId],
    queryFn: () =>
      apiRequest<{
        quotations: {
          id: number;
          ref_no: string;
          transaction_date: string;
          customer_name: string;
          location_name: string;
          final_total: string;
        }[];
      }>(`/dashboard/quotations${locParam}`),
    enabled: true,
  });

  const [hoveredPt, setHoveredPt] = useState<ChartPoint | null>(null);

  const kpiCards = [
    {
      title: isBn ? 'মোট ক্রয় (Purchase)' : t('dashboard.purchase_data'),
      to: '/purchases',
      accentRing: 'bg-amber-500',
      badgeBg: 'bg-amber-500/15 text-amber-600 border border-amber-500/20',
      chevronClass: 'bg-slate-500/10 hover:bg-amber-500/15 hover:text-amber-600',
      heroValue: formatBDT(totals?.purchase.total_purchase ?? 0),
      icon: ShoppingBag,
      rows: [
        [isBn ? 'বাকি (Due)' : 'Due', formatBDT(totals?.purchase.purchase_due ?? 0)],
        [isBn ? 'পরিশোধিত' : 'Paid', formatBDT(totals?.purchase.purchase_paid ?? 0)],
        [isBn ? 'আগের বাকি পেমেন্ট' : 'Prev Due Paid', formatBDT(totals?.purchase.prev_due_paid ?? 0)],
        [isBn ? 'ফেরত (Return)' : 'Return', formatBDT(totals?.purchase.purchase_return ?? 0)],
        [isBn ? 'পণ্যের পরিমাণ' : 'Total Qty', Number(totals?.purchase.total_qty ?? 0).toFixed(2)],
      ],
    },
    {
      title: isBn ? 'মোট বিক্রয় (Sales)' : t('dashboard.sales_data'),
      to: '/sells',
      accentRing: 'bg-emerald-500',
      badgeBg: 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/20',
      chevronClass: 'bg-slate-500/10 hover:bg-emerald-500/15 hover:text-emerald-600',
      heroValue: formatBDT(totals?.sales.total_sell ?? 0),
      icon: ShoppingCart,
      rows: [
        [isBn ? 'বাকি (Due)' : 'Due', formatBDT(totals?.sales.sell_due ?? 0)],
        [isBn ? 'পরিশোধিত' : 'Paid', formatBDT(totals?.sales.sell_paid ?? 0)],
        [isBn ? 'আগের বাকি আদায়' : 'Prev Due Paid', formatBDT(totals?.sales.prev_due_paid ?? 0)],
        [isBn ? 'ফেরত (Return)' : 'Return', formatBDT(totals?.sales.sell_return ?? 0)],
        [isBn ? 'ইনভয়েস সংখ্যা' : 'Invoices', String(totals?.sales.invoice_count ?? 0)],
      ],
    },
    {
      title: isBn ? 'খরচ (Expenses)' : 'Expenses',
      to: '/expenses',
      accentRing: 'bg-sky-500',
      badgeBg: 'bg-sky-500/15 text-sky-600 border border-sky-500/20',
      chevronClass: 'bg-slate-500/10 hover:bg-sky-500/15 hover:text-sky-600',
      heroValue: formatBDT(totals?.expenses.total_expense ?? 0),
      icon: Wallet,
      rows: [
        [isBn ? 'পরিশোধিত' : 'Paid', formatBDT(totals?.expenses.expense_paid ?? 0)],
        [isBn ? 'বকেয়া' : 'Due', formatBDT(totals?.expenses.expense_due ?? 0)],
      ],
    },
    {
      title: isBn ? 'নিট ব্যালেন্স' : 'Net Balance',
      to: '/reports/profit-loss',
      accentRing: 'bg-violet-500',
      badgeBg: 'bg-violet-500/15 text-violet-600 border border-violet-500/20',
      chevronClass: 'bg-slate-500/10 hover:bg-violet-500/15 hover:text-violet-600',
      heroValue: formatBDT(totals?.profit_loss.balance ?? 0),
      icon: DollarSign,
      rows: [
        [isBn ? 'গতকালের বিক্রয়' : 'Yesterday Sales', formatBDT(totals?.profit_loss.yesterday_sales ?? 0)],
        [isBn ? 'সক্রিয় পণ্য' : 'Total Products', String(totals?.profit_loss.total_products ?? 0)],
      ],
    },
  ];

  const points = chartRes?.points ?? [];
  const rawMaxSell = Math.max(0, ...points.map((p) => p.total_sell));
  const maxSell = rawMaxSell > 0 ? rawMaxSell : 100;
  const total30dSell = points.reduce((s, p) => s + p.total_sell, 0);

  return (
    <div className="space-y-5">
      {/* Store Header & Period Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          {business?.logo ? (
            <img
              src={
                business.logo.startsWith('http') || business.logo.startsWith('/')
                  ? business.logo
                  : `/${business.logo}`
              }
              alt={business.name}
              className="h-11 w-11 rounded-xl object-contain border border-slate-500/15 bg-white p-1 shrink-0"
            />
          ) : (
            <div
              style={{ backgroundColor: 'var(--ss-accent)' }}
              className="h-11 w-11 rounded-xl flex items-center justify-center text-white font-bold text-base shadow-xs shrink-0"
            >
              {(business?.name ?? 'S').slice(0, 1)}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {business?.name ?? 'সুনামশপ'}
              </h1>
              <span className="px-2 py-0.5 rounded-md bg-slate-500/10 text-[11px] font-semibold opacity-75">
                {activeLoc?.location_id ?? 'BL0001'}
              </span>
            </div>
            <p className="text-xs opacity-60 mt-0.5">
              {isBn
                ? 'দৈনিক ক্রয়, বিক্রয়, খরচ ও লাইভ ইনভেন্টরি সারসংক্ষেপ'
                : 'Daily purchase, sales, expense & live inventory overview'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {locations.length > 1 && (
            <div className="w-48">
              <SelectField
                ariaLabel="শাখা নির্বাচন করুন"
                value={locationId}
                onChange={setLocationId}
                options={[
                  { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                  ...locations.map((l) => ({
                    value: String(l.id),
                    label: `${l.name} (${l.location_id})`,
                  })),
                ]}
              />
            </div>
          )}

          <div className="w-56">
            <SelectField
              ariaLabel="রিপোর্টের তারিখ নির্বাচন করুন"
              icon={Calendar}
              value={datePreset}
              onChange={setDatePreset}
              searchable={true}
              options={REPORT_DATE_PRESETS.map(([val, labelBn, labelEn]) => ({
                value: val,
                label: isBn ? `সময়কাল: ${labelBn}` : `Period: ${labelEn}`,
              }))}
            />
          </div>

          {datePreset === 'custom' && (
            <div className="flex items-center gap-1.5 text-xs">
              <input
                type="date"
                aria-label="শুরুর তারিখ"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-500/20 rounded-xl bg-slate-500/5"
              />
              <span className="opacity-50">-</span>
              <input
                type="date"
                aria-label="শেষ তারিখ"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-500/20 rounded-xl bg-slate-500/5"
              />
            </div>
          )}
        </div>
      </div>

      {/* Main 2-Column Dashboard Grid (Left ~65%: 2x2 KPI + 30d Chart; Right ~35%: Quick Links) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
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
                      <div
                        className={`w-11 h-11 rounded-xl ${card.badgeBg} flex items-center justify-center shrink-0`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold opacity-65 truncate">
                          {card.title}
                        </div>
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
                  {business?.name ?? 'সুনামশপ'} ({activeLoc?.location_id ?? 'BL0001'})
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

            {(() => {
              const svgW = 820;
              const svgH = 230;
              const padL = 62;
              const padR = 16;
              const padT = 16;
              const padB = 50;
              const plotW = svgW - padL - padR;
              const plotH = svgH - padT - padB;
              const n = Math.max(1, points.length);
              const coords = points.map((pt, i) => {
                const x = padL + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW);
                const y =
                  rawMaxSell > 0
                    ? padT + plotH - (pt.total_sell / maxSell) * plotH
                    : padT + plotH;
                return { x, y, pt, i };
              });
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
                          x1={padL}
                          y1={tk.y}
                          x2={svgW - padR}
                          y2={tk.y}
                          stroke="currentColor"
                          strokeOpacity={tk.v === 0 ? 0.2 : 0.08}
                          strokeDasharray={tk.v === 0 ? undefined : '4 4'}
                        />
                        <text
                          x={padL - 8}
                          y={tk.y + 3}
                          textAnchor="end"
                          className="fill-slate-400 text-[10px]"
                        >
                          {tk.v === 0 ? '0' : Math.round(tk.v).toLocaleString()}
                        </text>
                      </g>
                    ))}

                    {coords.map(({ x, pt, i }) => (
                      <g key={`vx-${pt.date}`}>
                        {hoveredPt?.date === pt.date && (
                          <line
                            x1={x}
                            y1={padT}
                            x2={x}
                            y2={padT + plotH}
                            stroke="var(--ss-accent)"
                            strokeOpacity={0.35}
                            strokeDasharray="3 3"
                          />
                        )}
                        {(i % 2 === 0 || i === coords.length - 1) && (
                          <text
                            x={x}
                            y={padT + plotH + 13}
                            transform={`rotate(-40 ${x} ${padT + plotH + 13})`}
                            textAnchor="end"
                            className="fill-slate-400 text-[9px]"
                          >
                            {pt.label}
                          </text>
                        )}
                      </g>
                    ))}

                    {areaPts && <polygon fill="url(#ssSalesAreaGrad)" points={areaPts} />}

                    {coords.length > 1 && (
                      <polyline
                        fill="none"
                        stroke="var(--ss-accent)"
                        strokeWidth={2.4}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={polyPts}
                      />
                    )}

                    {coords.map(({ x, y, pt }) => (
                      <circle
                        key={`pt-${pt.date}`}
                        cx={x}
                        cy={y}
                        r={hoveredPt?.date === pt.date ? 5.5 : 3.2}
                        fill="var(--ss-accent)"
                        stroke="#ffffff"
                        strokeWidth={1.5}
                        className="cursor-pointer transition-all"
                        onMouseEnter={() => setHoveredPt(pt)}
                        onMouseLeave={() => setHoveredPt(null)}
                      >
                        <title>{`${pt.label} (${pt.date}): ${formatBDT(pt.total_sell)}`}</title>
                      </circle>
                    ))}
                  </svg>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Right Column (~35%): Clean Balanced Quick Links Grid */}
        <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Layers className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
              <span>{t('dashboard.quick_links')}</span>
            </h2>
            <span className="text-[11px] opacity-55 font-medium">
              {QUICK_LINKS.length} shortcuts
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {QUICK_LINKS.map((item) => {
              const Icon = QUICK_LINK_ICONS[item.icon] ?? FileText;
              return (
                <Link
                  key={item.to + item.labelBn}
                  to={item.to}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-500/15 bg-slate-500/5 hover:bg-slate-500/10 hover:border-slate-500/30 transition-all group"
                >
                  <span
                    className={`w-8 h-8 rounded-lg ${item.badgeClass} flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-medium leading-tight truncate">
                    {isBn ? item.labelBn : item.labelEn}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* 5 Interactive Alert & Action Center Tabs */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        {(() => {
          const alertTabs = [
            {
              key: 'stock_alert' as const,
              label: isBn ? 'কম স্টক অ্যালার্ট' : 'Low Stock Alert',
              hint: isBn ? 'স্টক রিস্টক প্রয়োজন' : 'Needs restock',
              count: (stockAlerts?.items ?? []).length,
              icon: AlertTriangle,
              iconClass: 'bg-rose-500/15 text-rose-600',
              activeBadgeClass: 'bg-rose-500 text-white',
              viewTo: '/reports/product-stock-alert',
            },
            {
              key: 'purchase_dues' as const,
              label: isBn ? 'ক্রয়ের বকেয়া' : 'Purchase Due',
              hint: isBn ? 'সাপ্লায়ার বাকি বিল' : 'Supplier payables',
              count: (purchaseDues?.dues ?? []).length,
              icon: ShoppingBag,
              iconClass: 'bg-amber-500/15 text-amber-600',
              activeBadgeClass: 'bg-amber-500 text-white',
              viewTo: '/purchases',
            },
            {
              key: 'sales_dues' as const,
              label: isBn ? 'বিক্রয়ের বকেয়া' : 'Sales Due',
              hint: isBn ? 'কাস্টমার পাওনা বিল' : 'Customer receivables',
              count: (salesDues?.dues ?? []).length,
              icon: ShoppingCart,
              iconClass: 'bg-sky-500/15 text-sky-600',
              activeBadgeClass: 'bg-sky-500 text-white',
              viewTo: '/sells',
            },
            {
              key: 'stock_expiry' as const,
              label: isBn ? 'মেয়াদোত্তীর্ণ সতর্কতা' : 'Expiry Alert',
              hint: isBn ? 'শীঘ্রই মেয়াদ শেষ' : 'Expiring lots',
              count: (stockExpiry?.items ?? []).length,
              icon: Clock,
              iconClass: 'bg-orange-500/15 text-orange-600',
              activeBadgeClass: 'bg-orange-500 text-white',
              viewTo: '/reports/stock-report',
            },
            {
              key: 'quotations' as const,
              label: isBn ? 'কোটেশনসমূহ' : 'Quotations',
              hint: isBn ? 'চলমান কোটেশন' : 'Open quotes',
              count: (quotations?.quotations ?? []).length,
              icon: FileText,
              iconClass: 'bg-indigo-500/15 text-indigo-600',
              activeBadgeClass: 'bg-indigo-500 text-white',
              viewTo: '/sells/quotations',
            },
          ];
          const currentTabMeta = alertTabs.find((tMeta) => tMeta.key === activeAlertTab) ?? alertTabs[0];

          return (
            <>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold tracking-tight">
                    {isBn ? 'সতর্কতা ও বকেয়া কেন্দ্র' : 'Alerts & Action Center'}
                  </h2>
                  <p className="text-[11px] opacity-60">
                    {isBn
                      ? 'স্টক, মেয়াদ, সাপ্লায়ার-কাস্টমার বাকি ও কোটেশনের তাৎক্ষণিক তালিকা'
                      : 'Live overview of low stock, supplier & customer dues, expiry & quotes'}
                  </p>
                </div>
                <Link
                  to={currentTabMeta.viewTo}
                  style={{ color: 'var(--ss-accent)' }}
                  className="inline-flex items-center gap-1 text-xs font-semibold hover:underline shrink-0"
                >
                  <span>{isBn ? 'সব দেখুন' : 'View All'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {alertTabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeAlertTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveAlertTab(tab.key)}
                      style={
                        active
                          ? {
                              borderColor: 'var(--ss-accent)',
                              backgroundColor: 'var(--ss-card-bg)',
                            }
                          : undefined
                      }
                      className={`relative text-left rounded-xl p-3 border transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                        active
                          ? 'border-2 shadow-sm ring-2 ring-blue-500/10'
                          : 'border-slate-500/15 bg-slate-500/5 hover:bg-slate-500/10 hover:border-slate-500/25'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            active ? tab.activeBadgeClass : tab.iconClass
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold leading-tight truncate">{tab.label}</div>
                          <div className="text-[10.5px] opacity-60 truncate mt-0.5">{tab.hint}</div>
                        </div>
                      </div>
                      <span
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--ss-accent)',
                                color: 'var(--ss-sidebar-active-text)',
                              }
                            : undefined
                        }
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ss-num shrink-0 ${
                          active ? '' : 'bg-slate-500/12 opacity-80'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          );
        })()}

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15">
          {activeAlertTab === 'stock_alert' && (
            <table className="w-full text-left">
              <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-75">
                <tr>
                  <th className="py-3 px-4 font-bold">{isBn ? 'পণ্য' : 'Product'}</th>
                  <th className="py-3 px-4 font-bold">SKU</th>
                  <th className="py-3 px-4 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
                  <th className="py-3 px-4 text-right font-bold">{isBn ? 'বর্তমান স্টক' : 'Current Stock'}</th>
                  <th className="py-3 px-4 text-right font-bold">Alert Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/12">
                {(stockAlerts?.items ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center opacity-50">
                      {isBn ? 'কম স্টকের কোনো পণ্য নেই।' : 'No low-stock products found.'}
                    </td>
                  </tr>
                ) : (
                  (stockAlerts?.items ?? []).map((it, idx) => (
                    <tr key={idx} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                      <td className="py-3 px-4 font-semibold">{it.product_name}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px]">
                          {it.sku}
                        </span>
                      </td>
                      <td className="py-3 px-4 opacity-80">{it.location_name}</td>
                      <td className="py-3 px-4 text-right ss-num">
                        <span className="inline-flex px-2.5 py-1 rounded-lg bg-rose-500/12 text-rose-600 font-bold">
                          {Number(it.qty_available).toFixed(2)} {it.unit_short_name}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right ss-num opacity-75 font-medium">
                        {Number(it.alert_quantity).toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeAlertTab === 'purchase_dues' && (
            <table className="w-full text-left">
              <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-75">
                <tr>
                  <th className="py-3 px-4 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
                  <th className="py-3 px-4 font-bold">{isBn ? 'রেফারেন্স নং' : 'Ref No'}</th>
                  <th className="py-3 px-4 font-bold">{isBn ? 'সাপ্লায়ার' : 'Supplier'}</th>
                  <th className="py-3 px-4 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
                  <th className="py-3 px-4 text-right font-bold">{isBn ? 'বাকি টাকা' : 'Due Amount'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/12">
                {(purchaseDues?.dues ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center opacity-50">
                      {isBn ? 'ক্রয়ের কোনো বকেয়া নেই।' : 'No pending purchase dues.'}
                    </td>
                  </tr>
                ) : (
                  (purchaseDues?.dues ?? []).map((d) => {
                    const dt = formatBDDateTime(d.transaction_date);
                    return (
                      <tr key={d.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                        <td className="py-3 px-4 ss-num whitespace-nowrap">
                          <span className="font-semibold">{dt.date}</span>
                          {dt.time && (
                            <span className="ml-2 text-[11px] opacity-60">{dt.time}</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <Link
                            to="/purchases"
                            style={{ color: 'var(--ss-accent)' }}
                            className="inline-flex px-2.5 py-1 rounded-lg bg-slate-500/8 hover:bg-slate-500/15 font-semibold transition-colors"
                          >
                            {d.ref_no}
                          </Link>
                        </td>
                        <td className="py-3 px-4 font-medium">{d.supplier_name}</td>
                        <td className="py-3 px-4 opacity-80">{d.location_name}</td>
                        <td className="py-3 px-4 text-right ss-num">
                          <span className="inline-flex px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 font-bold">
                            {formatBDT(d.due_amount)}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {activeAlertTab === 'sales_dues' && (
            <table className="w-full text-left">
              <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-75">
                <tr>
                  <th className="py-3 px-4 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
                  <th className="py-3 px-4 font-bold">{isBn ? 'চালান নং' : 'Invoice No'}</th>
                  <th className="py-3 px-4 font-bold">{isBn ? 'কাস্টমার' : 'Customer'}</th>
                  <th className="py-3 px-4 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
                  <th className="py-3 px-4 text-right font-bold">{isBn ? 'বাকি টাকা' : 'Due Amount'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/12">
                {(salesDues?.dues ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center opacity-50">
                      {isBn ? 'বিক্রয়ের কোনো বকেয়া নেই।' : 'No pending sales dues.'}
                    </td>
                  </tr>
                ) : (
                  (salesDues?.dues ?? []).map((d) => {
                    const dt = formatBDDateTime(d.transaction_date);
                    return (
                      <tr key={d.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                        <td className="py-3 px-4 ss-num whitespace-nowrap">
                          <span className="font-semibold">{dt.date}</span>
                          {dt.time && (
                            <span className="ml-2 text-[11px] opacity-60">{dt.time}</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <Link
                            to={`/sells/${d.id}/edit`}
                            style={{ color: 'var(--ss-accent)' }}
                            className="inline-flex px-2.5 py-1 rounded-lg bg-slate-500/8 hover:bg-slate-500/15 font-semibold transition-colors"
                          >
                            {d.invoice_no}
                          </Link>
                        </td>
                        <td className="py-3 px-4 font-medium">{d.customer_name}</td>
                        <td className="py-3 px-4 opacity-80">{d.location_name}</td>
                        <td className="py-3 px-4 text-right ss-num">
                          <span className="inline-flex px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 font-bold">
                            {formatBDT(d.due_amount)}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {activeAlertTab === 'stock_expiry' && (
            <table className="w-full text-left">
              <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-75">
                <tr>
                  <th className="py-3 px-4 font-bold">{isBn ? 'পণ্য' : 'Product'}</th>
                  <th className="py-3 px-4 font-bold">{isBn ? 'লট নম্বর' : 'Lot Number'}</th>
                  <th className="py-3 px-4 font-bold">{isBn ? 'মেয়াদ শেষের তারিখ' : 'Expiry Date'}</th>
                  <th className="py-3 px-4 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
                  <th className="py-3 px-4 text-right font-bold">{isBn ? 'অবশিষ্ট স্টক' : 'Stock Left'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/12">
                {(stockExpiry?.items ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center opacity-50">
                      {isBn ? 'মেয়াদোত্তীর্ণ কোনো স্টক নেই।' : 'No expiring stock lots.'}
                    </td>
                  </tr>
                ) : (
                  (stockExpiry?.items ?? []).map((it, idx) => (
                    <tr key={idx} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                      <td className="py-3 px-4 font-semibold">{it.product_name}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px]">
                          {it.lot_number ?? '-'}
                        </span>
                      </td>
                      <td className="py-3 px-4 ss-num whitespace-nowrap">
                        <span className="inline-flex px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 font-bold">
                          {formatBDDate(it.exp_date)}
                        </span>
                      </td>
                      <td className="py-3 px-4 opacity-80">{it.location_name}</td>
                      <td className="py-3 px-4 text-right font-bold ss-num">
                        {Number(it.stock_left).toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeAlertTab === 'quotations' && (
            <table className="w-full text-left">
              <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-75">
                <tr>
                  <th className="py-3 px-4 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
                  <th className="py-3 px-4 font-bold">{isBn ? 'রেফারেন্স নং' : 'Ref No'}</th>
                  <th className="py-3 px-4 font-bold">{isBn ? 'কাস্টমার' : 'Customer'}</th>
                  <th className="py-3 px-4 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
                  <th className="py-3 px-4 text-right font-bold">{isBn ? 'মোট টাকা' : 'Total'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/12">
                {(quotations?.quotations ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center opacity-50">
                      {isBn ? 'কোনো কোটেশন পাওয়া যায়নি।' : 'No quotations found.'}
                    </td>
                  </tr>
                ) : (
                  (quotations?.quotations ?? []).map((q) => {
                    const dt = formatBDDateTime(q.transaction_date);
                    return (
                      <tr key={q.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                        <td className="py-3 px-4 ss-num whitespace-nowrap">
                          <span className="font-semibold">{dt.date}</span>
                          {dt.time && (
                            <span className="ml-2 text-[11px] opacity-60">{dt.time}</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <Link
                            to="/sells/quotations"
                            style={{ color: 'var(--ss-accent)' }}
                            className="inline-flex px-2.5 py-1 rounded-lg bg-slate-500/8 hover:bg-slate-500/15 font-semibold transition-colors"
                          >
                            {q.ref_no}
                          </Link>
                        </td>
                        <td className="py-3 px-4 font-medium">{q.customer_name}</td>
                        <td className="py-3 px-4 opacity-80">{q.location_name}</td>
                        <td className="py-3 px-4 text-right font-bold ss-num">
                          <span className="inline-flex px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 font-bold">
                            {formatBDT(Number(q.final_total))}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
