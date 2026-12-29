import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  Headphones,
  Package,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Truck,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { ProductPlaceholderIcon } from '../components/ProductVisual';
import { formatDate, formatMoney, userApi } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useLang } from '../lib/i18n';

interface OverviewResponse {
  roles: string[];
  customer_summary: {
    total_invoices: number;
    pending_orders_count?: number;
    total_billed: number;
    total_investor_savings?: number;
    total_returns: number;
    total_paid: number;
    opening_balance: number;
    advance_balance: number;
    net_due: number;
  } | null;
  recent_invoices: Array<{
    id: number;
    invoice_no: string;
    transaction_date: string;
    order_status?: string;
    final_total: string | number;
    investor_discount_amount?: string | number;
    paid_amount: string | number;
    payment_status: 'paid' | 'partial' | 'due';
  }>;
  monthly_spending: Array<{
    ym: string;
    label: string;
    billed: string | number;
    paid: string | number;
  }>;
  top_products: Array<{
    id: number;
    name: string;
    sku: string;
    total_qty: string | number;
    total_amount: string | number;
    order_count: number;
  }>;
  investor_summary: {
    id: number;
    slot_number: number | null;
    slot_code: string | null;
    status: string;
    per_slot_amount?: number;
    kyc_pending?: boolean;
    verified_paid: string | number;
    pending_paid: string | number;
    refunded_paid?: string | number;
    last_refund_note?: string | null;
  } | null;
  reward_credit?: {
    eligible: boolean;
    balance: number;
    taka_value: number;
    min_redeem_credits: number;
    earn_per_amount: number;
    earn_credits: number;
    credit_value_taka: number;
    recent: Array<{
      id: number;
      entry_type: string;
      credits: string | number;
      balance_after: string | number;
      note: string | null;
      invoice_no: string | null;
      created_at: string;
    }>;
  };
}

interface RecentPurchaseRow {
  id: number;
  invoice_no: string;
  order_status?: string;
  sub_type?: string | null;
  shipping_status?: string | null;
  final_total: number;
  transaction_date: string;
}

function formatCompactMoney(val: number | string): string {
  const num = Math.round(Number(val || 0));
  return `৳ ${num.toLocaleString('en-BD')}`;
}

export function OverviewTab({
  onSelectTab,
  onOpenInvoice,
}: {
  onSelectTab: (tab: string) => void;
  onOpenInvoice?: (invoiceId: number) => void;
}) {
  const { user, isApprovedInvestor } = useAuth();
  const { t, lang } = useLang();
  const bn = lang === 'bn';

  const { data, isLoading, error } = useQuery({
    queryKey: ['portal-overview'],
    queryFn: () => userApi<OverviewResponse>('/portal/overview.php'),
  });

  // Lightweight cached query to power the Live Active Order Pulse banner
  const activeOrdersQuery = useQuery({
    queryKey: ['portal-purchases', '', '', 1],
    queryFn: () =>
      userApi<{ invoices: RecentPurchaseRow[]; total: number; per_page: number }>(
        '/portal/purchases.php?page=1&per_page=15'
      ),
    enabled: Boolean(data?.customer_summary),
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-3xl bg-slate-900/15" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-3xl bg-white/80 shadow-xs" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="h-64 animate-pulse rounded-3xl bg-white/80 lg:col-span-7" />
          <div className="h-64 animate-pulse rounded-3xl bg-slate-900/15 lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="ss-card-3d rounded-3xl border-rose-200 p-5 text-sm font-semibold text-rose-700">
        {error instanceof Error ? error.message : 'Failed to load overview.'}
      </div>
    );
  }

  const cs = data?.customer_summary;
  const inv = data?.investor_summary;
  const monthly = data?.monthly_spending ?? [];
  const topProducts = data?.top_products ?? [];
  const maxMonthly = Math.max(1, ...monthly.map((m) => Math.max(Number(m.billed), Number(m.paid))));
  const maxProductAmt = Math.max(1, ...topProducts.map((p) => Number(p.total_amount)));

  const totalBilled = Number(cs?.total_billed ?? 0);
  const totalPaid = Number(cs?.total_paid ?? 0);
  const dueAmount = Number(cs?.net_due ?? 0);
  const advanceAmt = Number(cs?.advance_balance ?? 0);
  const savingsAmt = Number(cs?.total_investor_savings ?? 0);
  const totalReturns = Number(cs?.total_returns ?? 0);
  const netPayable = Math.max(0, totalBilled - totalReturns);
  const pendingOrdersCount = Number(cs?.pending_orders_count ?? 0);
  const paidPct =
    netPayable > 0
      ? Math.min(100, Math.round((totalPaid / netPayable) * 100))
      : totalBilled > 0
        ? 100
        : null;

  const shareValue = Number(inv?.per_slot_amount ?? 20000);
  const verifiedPaid = Number(inv?.verified_paid ?? 0);
  const pendingPaid = Number(inv?.pending_paid ?? 0);
  const sharePct = shareValue > 0 ? Math.min(100, Math.round((verifiedPaid / shareValue) * 100)) : 0;

  // Find latest in-progress online order for Live Active Order Pulse
  const activeOrder = (activeOrdersQuery.data?.invoices ?? []).find((o) => {
    if (o.order_status === 'cancelled') return false;
    if (o.sub_type !== 'online_order') return false;
    if (o.order_status === 'draft') return true;
    const ship = (o.shipping_status || 'ordered').toLowerCase();
    return ship === 'ordered' || ship === 'packed' || ship === 'shipped';
  });

  const activeSteps = [
    { key: 'ordered', label: bn ? 'অর্ডার' : 'Ordered' },
    { key: 'packed', label: bn ? 'প্যাকড' : 'Packed' },
    { key: 'shipped', label: bn ? 'শিপড' : 'Shipped' },
    { key: 'delivered', label: bn ? 'ডেলিভারি' : 'Delivered' },
  ];
  const activeStepIdx = activeOrder
    ? activeOrder.order_status === 'draft'
      ? 0
      : ({ pending: 0, ordered: 0, packed: 1, shipped: 2, delivered: 3 }[
          (activeOrder.shipping_status || 'ordered').toLowerCase()
        ] ?? 0)
    : 0;

  const openInv = (id: number) => {
    if (onOpenInvoice) {
      onOpenInvoice(id);
    } else {
      onSelectTab('purchases');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Dark-Obsidian 3D Command Hero (Identity + Primary Actions ONLY — no duplicate KPIs) */}
      <section className="ss-hero-3d ss-fade-up rounded-3xl p-5 text-white sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-indigo-500/35 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/4 h-48 w-48 rounded-full bg-emerald-400/22 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[11px] font-bold text-indigo-300 ${
                  bn ? 'tracking-normal' : 'uppercase tracking-[0.2em]'
                }`}
              >
                {t('welcomeBack')}
              </span>
              {dueAmount <= 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
                  <CheckCircle2 className="h-3 w-3" />
                  {bn ? 'কোনো বকেয়া নেই' : 'Account Clear'}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectTab('dues')}
                  className="inline-flex items-center gap-1 rounded-full border border-rose-400/45 bg-rose-500/25 px-2.5 py-0.5 text-[10px] font-bold text-rose-100 transition hover:bg-rose-500/35"
                >
                  <AlertCircle className="h-3 w-3" />
                  {bn ? `বকেয়া সক্রিয়` : 'Balance Due'}
                </button>
              )}
              {isApprovedInvestor && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                  <Sparkles className="h-3 w-3" />
                  {t('investorBadge')}
                </span>
              )}
            </div>

            <h2 className="mt-2 truncate text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {user?.first_name} {user?.last_name ?? ''}
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-300">
              {user?.phone || user?.username}
              {user?.email ? ` · ${user.email}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSelectTab('order')}
              className="ss-btn-3d inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs font-bold"
            >
              <ShoppingCart className="h-4 w-4" />
              {bn ? 'নতুন অর্ডার করুন' : 'New Order'}
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('dues')}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/18"
            >
              <CreditCard className="h-3.5 w-3.5 text-indigo-300" />
              {t('dues')}
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className="hidden items-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/18 sm:inline-flex"
            >
              <UserIcon className="h-3.5 w-3.5 text-slate-300" />
              {t('profile')}
            </button>
          </div>
        </div>
      </section>

      {/* Customer-Only Reward Credit Wallet Card (Hidden for Approved Investors!) */}
      {!isApprovedInvestor && data?.reward_credit?.eligible && (
        <section className="ss-card-3d ss-fade-up ss-delay-1 overflow-hidden rounded-3xl border-amber-200/80">
          <div className="flex flex-col gap-4 bg-gradient-to-r from-amber-50/90 via-white to-orange-50/75 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-center gap-3.5">
              <div className="ss-icon-3d flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white">
                <Coins className="h-6 w-6" />
              </div>
              <div>
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-amber-700">
                  {bn ? 'কাস্টমার রিওয়ার্ড ক্রেডিট' : 'Reward Credit Wallet'}
                </div>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
                  <span className="text-2xl font-black tabular-nums text-slate-900">
                    {data.reward_credit.balance} {bn ? 'ক্রেডিট' : 'cr'}
                  </span>
                  <span className="text-xs font-bold text-amber-700 tabular-nums">
                    (= {formatMoney(data.reward_credit.taka_value)})
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                  {bn
                    ? `প্রতি ${formatMoney(data.reward_credit.earn_per_amount)} কেনাকাটায় ${data.reward_credit.earn_credits} ক্রেডিট · শুধু কেনাকাটায় খরচযোগ্য (ক্যাশআউট নেই)`
                    : `Earn ${data.reward_credit.earn_credits} cr per ${formatMoney(data.reward_credit.earn_per_amount)} · Spend inside store only (no cashout)`}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectTab('order')}
              className="ss-btn-dark-3d inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              {bn ? 'ক্রেডিট ব্যবহার করে অর্ডার করুন' : 'Shop with Credits'}
            </button>
          </div>
          {(data.reward_credit.recent ?? []).length > 0 && (
            <div className="divide-y divide-slate-100 border-t border-amber-100 bg-white/80 px-4 py-2 sm:px-5">
              {data.reward_credit.recent.slice(0, 3).map((r) => {
                const cVal = Number(r.credits);
                return (
                  <div key={r.id} className="flex items-center justify-between gap-2 py-1.5 text-[11px]">
                    <span className="truncate text-slate-600">
                      {r.note || r.entry_type}
                      {r.invoice_no && !(r.note ?? '').includes(r.invoice_no) ? ` · #${r.invoice_no}` : ''}
                    </span>
                    <span className={`shrink-0 font-extrabold tabular-nums ${cVal >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {cVal >= 0 ? `+${cVal}` : cVal} cr
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 2. Live Active Order Pulse Banner (Conditional — shows ONLY when an order is active!) */}
      {activeOrder && (
        <section className="ss-card-3d ss-fade-up ss-delay-1 flex flex-col gap-3 rounded-3xl border-indigo-200/80 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="ss-icon-3d relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white">
              {activeOrder.order_status === 'draft' ? (
                <Clock className="h-5 w-5" />
              ) : (
                <Truck className="h-5 w-5" />
              )}
              <span className="absolute -right-0.5 -top-0.5 h-3 w-3 animate-pulse rounded-full bg-emerald-400 ring-2 ring-white" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                  {bn ? 'চলমান অর্ডার' : 'Active Order'}
                </span>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                  #{activeOrder.invoice_no}
                </span>
                <span className="text-xs font-extrabold tabular-nums text-slate-900">
                  {formatMoney(activeOrder.final_total)}
                </span>
              </div>
              <div className="mt-0.5 text-xs font-semibold text-slate-600">
                {activeOrder.order_status === 'draft'
                  ? bn
                    ? 'অ্যাডমিন অনুমোদনের অপেক্ষায় রয়েছে'
                    : 'Awaiting admin approval'
                  : bn
                    ? `বর্তমান অবস্থা: ${activeSteps[activeStepIdx]?.label ?? 'প্রসেসিং'}`
                    : `Status: ${activeSteps[activeStepIdx]?.label ?? 'Processing'}`}
              </div>
            </div>
          </div>

          <div className="flex flex-1 items-center gap-3 sm:max-w-sm sm:justify-end">
            <div className="grid flex-1 grid-cols-4 gap-1.5">
              {activeSteps.map((st, idx) => (
                <div key={st.key} className="flex flex-col items-center gap-1">
                  <div
                    className={`h-1.5 w-full rounded-full transition-all ${
                      idx <= activeStepIdx
                        ? 'bg-gradient-to-r from-indigo-600 to-blue-500 shadow-[0_0_8px_rgba(79,70,229,0.45)]'
                        : 'bg-slate-200'
                    }`}
                  />
                  <span
                    className={`text-[9px] font-bold ${
                      idx <= activeStepIdx ? 'text-indigo-700' : 'text-slate-400'
                    }`}
                  >
                    {st.label}
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => openInv(activeOrder.id)}
              className="shrink-0 whitespace-nowrap rounded-xl bg-indigo-50 px-3 py-2 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-600 hover:text-white"
            >
              {bn ? 'দেখুন →' : 'Track →'}
            </button>
          </div>
        </section>
      )}

      {/* 3. Four 3D Bento KPI Tiles (2x2 Mobile / 4-col Desktop) */}
      <section className="ss-fade-up ss-delay-1 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {/* Total Purchases */}
        <button
          type="button"
          onClick={() => onSelectTab('purchases')}
          className="ss-card-3d ss-card-3d-hover rounded-3xl p-4 text-left sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-500">{t('totalPurchases')}</span>
            <div className="ss-icon-3d flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white">
              <ShoppingBag className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-lg font-extrabold tabular-nums tracking-tight text-slate-900 sm:text-xl">
            {formatMoney(totalBilled)}
          </div>
          <div className="mt-1 text-[10.5px] font-semibold text-slate-400">
            {cs?.total_invoices ?? 0} {bn ? 'টি ইনভয়েস' : cs?.total_invoices === 1 ? 'invoice' : 'invoices'}
            {pendingOrdersCount > 0 ? ` · ${pendingOrdersCount} ${bn ? 'পেন্ডিং' : 'pending'}` : ''}
          </div>
        </button>

        {/* Total Paid */}
        <button
          type="button"
          onClick={() => onSelectTab('dues')}
          className="ss-card-3d ss-card-3d-hover rounded-3xl p-4 text-left sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-emerald-700">{t('totalPaid')}</span>
            <div className="ss-icon-3d flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-lg font-extrabold tabular-nums tracking-tight text-emerald-700 sm:text-xl">
            {formatMoney(totalPaid)}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-emerald-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-700"
                style={{ width: `${paidPct ?? 0}%` }}
              />
            </div>
            <span className="text-[10px] font-extrabold tabular-nums text-emerald-700">
              {paidPct !== null ? `${paidPct}%` : '—'}
            </span>
          </div>
        </button>

        {/* Net Due */}
        <button
          type="button"
          onClick={() => onSelectTab('dues')}
          className={`ss-card-3d ss-card-3d-hover rounded-3xl p-4 text-left sm:p-5 ${
            dueAmount > 0 ? 'ss-due-glow' : 'ss-ok-glow'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[11px] font-bold ${
                dueAmount > 0 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {t('currentDue')}
            </span>
            <div
              className={`ss-icon-3d flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl text-white ${
                dueAmount > 0
                  ? 'bg-gradient-to-br from-rose-500 to-pink-600'
                  : 'bg-gradient-to-br from-emerald-500 to-teal-600'
              }`}
            >
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <div
            className={`mt-3 text-lg font-extrabold tabular-nums tracking-tight sm:text-xl ${
              dueAmount > 0 ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {formatMoney(dueAmount)}
          </div>
          <div
            className={`mt-1 inline-flex items-center gap-1 text-[10.5px] font-bold ${
              dueAmount > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {dueAmount > 0
              ? bn
                ? 'পরিশোধ করুন →'
                : 'Pay Now →'
              : bn
                ? 'সব বিল পরিশোধিত'
                : 'All settled'}
          </div>
        </button>

        {/* Advance / Historical Savings */}
        <div className="ss-card-3d ss-card-3d-hover rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-500">
              {savingsAmt > 0 ? t('investorSavings') : t('advance')}
            </span>
            <div className="ss-icon-3d flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white">
              {savingsAmt > 0 ? (
                <Sparkles className="h-4 w-4" />
              ) : (
                <TrendingUp className="h-4 w-4" />
              )}
            </div>
          </div>
          <div className="mt-3 text-lg font-extrabold tabular-nums tracking-tight text-slate-900 sm:text-xl">
            {formatMoney(savingsAmt > 0 ? savingsAmt : advanceAmt)}
          </div>
          <div className="mt-1 text-[10.5px] font-semibold text-slate-400">
            {savingsAmt > 0
              ? bn
                ? 'পূর্ববর্তী অর্ডারের সাশ্রয়'
                : 'Historical savings'
              : totalReturns > 0
                ? `${t('totalReturns')}: ${formatMoney(totalReturns)}`
                : isApprovedInvestor
                  ? bn
                    ? 'মুনাফা অংশীদারিত্ব সক্রিয়'
                    : 'Profit-sharing active'
                  : bn
                    ? 'উপলব্ধ অগ্রিম ব্যালেন্স'
                    : 'Available credit'}
          </div>
        </div>
      </section>

      {/* 4. Mid Bento Row: Analytics (7) + Dark Spotlight Card (5) */}
      <div className="ss-fade-up ss-delay-2 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Monthly Spending vs Paid Chart */}
        <section className="ss-card-3d rounded-3xl p-5 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="ss-icon-3d flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white">
                <BarChart3 className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">{t('monthlyChart')}</h3>
                <p className="text-[10.5px] font-medium text-slate-400">
                  {bn ? 'সর্বশেষ ৬ মাসের বিল ও পরিশোধের তুলনা' : 'Last 6 months billing vs payments'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-full bg-slate-100/90 px-3 py-1 text-[10px] font-bold text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-indigo-500" /> {bn ? 'বিল' : 'Billed'}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> {bn ? 'পরিশোধ' : 'Paid'}
              </span>
            </div>
          </div>

          {monthly.length > 0 ? (
            <div className="ss-stage-3d relative flex h-52 items-end justify-around gap-3 rounded-2xl border border-slate-200/70 px-3 pt-8 pb-3 sm:gap-6 sm:px-6">
              <div className="pointer-events-none absolute inset-x-4 top-10 border-t border-dashed border-slate-300/70" />
              <div className="pointer-events-none absolute inset-x-4 top-1/2 border-t border-dashed border-slate-300/70" />

              {monthly.map((m) => {
                const bH = Math.max(8, Math.round((Number(m.billed) / maxMonthly) * 100));
                const pH = Math.max(8, Math.round((Number(m.paid) / maxMonthly) * 100));
                return (
                  <div
                    key={m.ym}
                    className="group relative z-10 flex h-full flex-col items-center justify-end gap-1.5"
                  >
                    <div className="flex h-full items-end gap-2 sm:gap-2.5">
                      <div className="flex h-full flex-col items-center justify-end">
                        <span className="mb-1 whitespace-nowrap text-[9.5px] font-extrabold tabular-nums text-indigo-700">
                          {formatCompactMoney(m.billed)}
                        </span>
                        <div
                          className="w-6 rounded-t-xl bg-gradient-to-t from-indigo-700 via-indigo-500 to-sky-400 shadow-[0_6px_16px_-4px_rgba(79,70,229,0.5)] transition-all duration-700 group-hover:brightness-110 sm:w-8"
                          style={{ height: `${bH}%` }}
                          title={`Billed: ${formatMoney(m.billed)}`}
                        />
                      </div>
                      <div className="flex h-full flex-col items-center justify-end">
                        <span className="mb-1 whitespace-nowrap text-[9.5px] font-extrabold tabular-nums text-emerald-700">
                          {formatCompactMoney(m.paid)}
                        </span>
                        <div
                          className="w-6 rounded-t-xl bg-gradient-to-t from-emerald-700 via-emerald-500 to-teal-300 shadow-[0_6px_16px_-4px_rgba(16,185,129,0.45)] transition-all duration-700 group-hover:brightness-110 sm:w-8"
                          style={{ height: `${pH}%` }}
                          title={`Paid: ${formatMoney(m.paid)}`}
                        />
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-slate-600">{m.label}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="ss-stage-3d flex h-52 flex-col items-center justify-center rounded-2xl text-center">
              <BarChart3 className="mb-2 h-8 w-8 text-slate-300" />
              <div className="text-xs font-semibold text-slate-500">{t('noInvoices')}</div>
            </div>
          )}
        </section>

        {/* Right Spotlight Bento: 3D Metallic Investor Card OR Dark Account Health Card */}
        {inv ? (
          <div className="ss-metal-wrap lg:col-span-5">
            <section className="ss-metal-card flex h-full flex-col justify-between rounded-3xl p-5 text-white sm:p-6">
              <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-indigo-400/30 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-12 -left-10 h-36 w-36 rounded-full bg-emerald-400/22 blur-3xl" />

              <div className="relative">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="ss-chip-gold h-6 w-9 rounded-md border border-amber-200/80" />
                    <div>
                      <h3 className="text-sm font-extrabold">{t('investmentAccount')}</h3>
                      <p className="text-[10.5px] text-indigo-200/85">
                        {bn ? '১০০-ফ্যামিলি শেয়ার পুল' : '100-Family Share Pool'}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      inv.status === 'approved'
                        ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/35'
                        : 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/35'
                    }`}
                  >
                    {inv.status}
                  </span>
                </div>

                <div className="mt-5 flex items-baseline justify-between">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                      {t('investorSlot')}
                    </div>
                    <div className="mt-0.5 font-mono text-2xl font-extrabold tracking-tight">
                      {inv.slot_code || `#${inv.id}`}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-300">{t('verifiedPaid')}</div>
                    <div className="mt-0.5 text-lg font-extrabold tabular-nums text-emerald-300">
                      {formatMoney(verifiedPaid)}
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-[10px] font-semibold text-slate-300">
                    <span>
                      {t('shareValue')}: {formatMoney(shareValue)}
                    </span>
                    <span className="tabular-nums font-bold text-white">{sharePct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 shadow-[0_0_12px_rgba(52,211,153,0.65)] transition-all duration-700"
                      style={{ width: `${sharePct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="relative mt-5 flex items-center justify-between gap-2 border-t border-white/10 pt-4">
                <span className="text-[11px] font-medium text-slate-300">
                  {pendingPaid > 0
                    ? bn
                      ? `যাচাইাধীন: ${formatMoney(pendingPaid)}`
                      : `Pending: ${formatMoney(pendingPaid)}`
                    : inv.kyc_pending
                      ? bn
                        ? 'KYC অসম্পূর্ণ'
                        : 'KYC Pending'
                      : bn
                        ? 'সব ডকুমেন্ট প্রস্তুত'
                        : 'Documents ready'}
                </span>
                <button
                  type="button"
                  onClick={() => onSelectTab('investor')}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white/14 px-3 py-1.5 text-[11px] font-bold text-white ring-1 ring-white/20 backdrop-blur-md transition hover:bg-white/24"
                >
                  {bn ? 'শেয়ার ও PDF' : 'View & PDF'}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </section>
          </div>
        ) : (
          <section className="ss-hero-3d flex flex-col justify-between rounded-3xl p-5 text-white sm:p-6 lg:col-span-5">
            <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-indigo-500/30 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-12 -left-10 h-36 w-36 rounded-full bg-emerald-400/20 blur-3xl" />

            <div className="relative">
              <div className="flex items-center gap-2.5">
                <div className="ss-icon-3d flex h-9 w-9 items-center justify-center rounded-2xl bg-white/12 text-emerald-300 ring-1 ring-white/15">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold">
                    {bn ? 'অ্যাকাউন্ট সামারি ও শর্টকাট' : 'Account Health & Actions'}
                  </h3>
                  <p className="text-[10.5px] text-slate-300">
                    {bn ? 'দ্রুত অর্ডার ও পেমেন্ট নিয়ন্ত্রণ' : 'Quick order & payment hub'}
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-white/12 bg-white/8 p-3 backdrop-blur-md">
                  <div className="text-[10px] font-semibold text-slate-300">
                    {bn ? 'পরিশোধের হার' : 'Settlement Rate'}
                  </div>
                  <div className="mt-1 text-xl font-extrabold tabular-nums text-emerald-300">
                    {paidPct !== null ? `${paidPct}%` : '—'}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/12 bg-white/8 p-3 backdrop-blur-md">
                  <div className="text-[10px] font-semibold text-slate-300">
                    {bn ? 'পেন্ডিং অর্ডার' : 'Pending Orders'}
                  </div>
                  <div className="mt-1 text-xl font-extrabold tabular-nums text-indigo-200">
                    {pendingOrdersCount}
                  </div>
                </div>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-slate-300">
                {dueAmount > 0
                  ? bn
                    ? `আপনার ${formatMoney(dueAmount)} বকেয়া রয়েছে। বিকাশ বা নগদের তথ্য দেখতে নিচে ক্লিক করুন।`
                    : `You have ${formatMoney(dueAmount)} due. Open Dues & Payments to view bKash/Nagad details.`
                  : bn
                    ? 'আপনার সব কেনাকাটার হিসাব সম্পূর্ণ পরিষ্কার রয়েছে। যেকোনো সময় নতুন অর্ডার করুন!'
                    : 'Your account is completely settled. Browse products to place your next order anytime!'}
              </p>
            </div>

            <div className="relative mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => onSelectTab(dueAmount > 0 ? 'dues' : 'order')}
                className="ss-btn-3d inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold"
              >
                {dueAmount > 0
                  ? bn
                    ? 'বকেয়া পরিশোধ দেখুন'
                    : 'View Payment Info'
                  : bn
                    ? 'পণ্য ব্রাউজ করুন'
                    : 'Browse Products'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('purchases')}
                className="inline-flex items-center justify-center rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
              >
                {t('invoices')}
              </button>
            </div>
          </section>
        )}
      </div>

      {/* 5. Bottom Bento Row: Top Products (5) + Recent Invoices Feed (7) */}
      <div className="ss-fade-up ss-delay-3 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Top Purchased Items */}
        <section className="ss-card-3d rounded-3xl p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="ss-icon-3d flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white">
                <Package className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">{t('topProducts')}</h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('order')}
              className="shrink-0 whitespace-nowrap rounded-xl bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-600 hover:text-white"
            >
              {bn ? 'আবার অর্ডার →' : 'Shop →'}
            </button>
          </div>

          {topProducts.length > 0 ? (
            <div className="space-y-2.5">
              {topProducts.map((item, idx) => {
                const pct = Math.max(10, Math.round((Number(item.total_amount) / maxProductAmt) * 100));
                const rankCls =
                  idx === 0
                    ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm'
                    : idx === 1
                      ? 'bg-gradient-to-br from-slate-300 to-slate-500 text-white shadow-sm'
                      : idx === 2
                        ? 'bg-gradient-to-br from-orange-300 to-amber-600 text-white shadow-sm'
                        : 'bg-indigo-50 text-indigo-700';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab('order')}
                    className="w-full rounded-2xl border border-slate-100 bg-slate-50/70 p-3 text-left transition hover:border-indigo-200 hover:bg-white hover:shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2.5 text-xs">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold ${rankCls}`}
                        >
                          #{idx + 1}
                        </span>
                        <ProductPlaceholderIcon name={item.name} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate font-bold text-slate-900">{item.name}</div>
                          <div className="text-[10px] font-medium text-slate-400">
                            {Number(item.total_qty)} × · {item.order_count}{' '}
                            {bn ? 'টি অর্ডার' : item.order_count === 1 ? 'order' : 'orders'}
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 font-extrabold tabular-nums text-slate-900">
                        {formatMoney(item.total_amount)}
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200/70">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex h-44 flex-col items-center justify-center rounded-2xl bg-slate-50 text-center text-xs text-slate-400">
              <Package className="mb-2 h-7 w-7 text-slate-300" />
              {bn ? 'এখনো কোনো পণ্য কেনা হয়নি' : 'No purchases yet'}
            </div>
          )}
        </section>

        {/* Recent Invoices Activity Feed */}
        <section className="ss-card-3d rounded-3xl p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="ss-icon-3d flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
                <Receipt className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">{t('recentPurchases')}</h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('purchases')}
              className="shrink-0 whitespace-nowrap rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-900 hover:text-white"
            >
              {t('viewAll')}
            </button>
          </div>

          {data?.recent_invoices.length ? (
            <div className="space-y-2">
              {data.recent_invoices.map((row) => {
                const badgeCls =
                  row.order_status === 'draft'
                    ? 'bg-indigo-100 text-indigo-700'
                    : row.payment_status === 'paid'
                      ? 'bg-emerald-100 text-emerald-700'
                      : row.payment_status === 'partial'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-700';
                const badgeIconCls =
                  row.order_status === 'draft'
                    ? 'from-indigo-500 to-blue-600'
                    : row.payment_status === 'paid'
                      ? 'from-emerald-500 to-teal-600'
                      : row.payment_status === 'partial'
                        ? 'from-amber-400 to-orange-500'
                        : 'from-rose-500 to-pink-600';
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => openInv(row.id)}
                    className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 px-3.5 py-3 text-left text-xs transition hover:border-indigo-200 hover:bg-white hover:shadow-xs"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`ss-icon-3d flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white ${badgeIconCls}`}
                      >
                        <ShoppingBag className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-slate-900">#{row.invoice_no}</span>
                          <span className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold ${badgeCls}`}>
                            {row.order_status === 'draft'
                              ? t('pendingApproval')
                              : row.payment_status === 'paid'
                                ? t('paid')
                                : row.payment_status === 'partial'
                                  ? t('partial')
                                  : t('due')}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {formatDate(row.transaction_date)}
                          {Number(row.paid_amount) > 0 && row.payment_status === 'partial'
                            ? ` · ${bn ? 'জমা' : 'Paid'}: ${formatMoney(row.paid_amount)}`
                            : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <div className="text-right text-sm font-extrabold tabular-nums text-slate-900">
                        {formatMoney(row.final_total)}
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex h-44 flex-col items-center justify-center rounded-2xl bg-slate-50 text-center text-xs text-slate-400">
              <Receipt className="mb-2 h-7 w-7 text-slate-300" />
              {t('noInvoices')}
            </div>
          )}
        </section>
      </div>

      {/* 6. Slim Frosted Glass Helpline Strip */}
      <section className="ss-glass ss-fade-up ss-delay-4 flex flex-col gap-3 rounded-3xl border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="ss-icon-3d flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 text-white">
            <Headphones className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-extrabold text-slate-900">
              {bn ? 'সুনামশপ হেল্পলাইন ও সহায়তা' : 'SunamShop Support & Hours'}
            </div>
            <p className="text-[11px] text-slate-500">
              {bn
                ? 'অর্ডার, ডেলিভারি বা পেমেন্ট সহায়তায় প্রতিদিন সকাল ৯টা – রাত ১০টা।'
                : 'Order, delivery, or payment support daily from 9:00 AM – 10:00 PM.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectTab('order')}
            className="rounded-xl bg-indigo-50 px-3.5 py-2 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-600 hover:text-white"
          >
            {bn ? 'অর্ডার করুন' : 'Order Now'}
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('dues')}
            className="rounded-xl bg-slate-900 px-3.5 py-2 text-[11px] font-bold text-white transition hover:bg-slate-800"
          >
            {bn ? 'পেমেন্ট তথ্য' : 'Payment Info'}
          </button>
        </div>
      </section>
    </div>
  );
}
