import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Landmark,
  Package,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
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
}

export function OverviewTab({ onSelectTab }: { onSelectTab: (tab: string) => void }) {
  const { user, isApprovedInvestor } = useAuth();
  const { t, lang } = useLang();
  const { data, isLoading, error } = useQuery({
    queryKey: ['portal-overview'],
    queryFn: () => userApi<OverviewResponse>('/portal/overview.php'),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-3xl bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-56 animate-pulse rounded-3xl bg-slate-200/70" />
          <div className="h-56 animate-pulse rounded-3xl bg-slate-200/70" />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="h-60 animate-pulse rounded-3xl bg-slate-200/70 lg:col-span-5" />
          <div className="h-60 animate-pulse rounded-3xl bg-slate-200/70 lg:col-span-7" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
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
  const paidPct =
    cs && cs.total_billed > 0 ? Math.min(100, Math.round((cs.total_paid / cs.total_billed) * 100)) : 100;

  const shareValue = Number(inv?.per_slot_amount ?? 20000);
  const verifiedPaid = Number(inv?.verified_paid ?? 0);
  const pendingPaid = Number(inv?.pending_paid ?? 0);
  const sharePct = shareValue > 0 ? Math.min(100, Math.round((verifiedPaid / shareValue) * 100)) : 0;

  const dueAmount = Number(cs?.net_due ?? 0);

  return (
    <div className="space-y-5">
      {/* Quick Actions Bar */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onSelectTab('order')}
          className="flex items-center justify-between rounded-2xl border border-indigo-200/80 bg-indigo-600 px-4 py-3 text-left text-white shadow-xs hover:bg-indigo-700 cursor-pointer transition"
        >
          <div>
            <div className="text-xs font-bold">{lang === 'bn' ? 'নতুন অর্ডার করুন' : 'Place New Order'}</div>
            <div className="text-[11px] text-indigo-100">{lang === 'bn' ? 'পণ্য দেখে অর্ডার দিন' : 'Browse catalog & order'}</div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('dues')}
          className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-left shadow-2xs hover:border-slate-300 cursor-pointer transition"
        >
          <div>
            <div className="text-xs font-bold text-slate-900">{lang === 'bn' ? 'বকেয়া ও পেমেন্ট' : 'Dues & Payments'}</div>
            <div className="text-[11px] text-slate-500">
              {dueAmount > 0
                ? `${lang === 'bn' ? 'বাকি:' : 'Due:'} ${formatMoney(dueAmount)}`
                : lang === 'bn'
                  ? 'কোনো বকেয়া নেই'
                  : 'All clear'}
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('purchases')}
          className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-left shadow-2xs hover:border-slate-300 cursor-pointer transition"
        >
          <div>
            <div className="text-xs font-bold text-slate-900">{lang === 'bn' ? 'আমার অর্ডারসমূহ' : 'My Purchases'}</div>
            <div className="text-[11px] text-slate-500">{lang === 'bn' ? 'ইনভয়েস ও রি-অর্ডার' : 'Invoices & re-order'}</div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
        </button>
      </div>
      {/* Executive Welcome Hero + Quick Action Bar */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-indigo-500/8 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-emerald-500/8 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                {t('welcomeBack')}
              </span>
              {dueAmount <= 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200/80">
                  <CheckCircle2 className="h-3 w-3" />
                  {lang === 'bn' ? 'কোনো বকেয়া নেই' : 'All Clear'}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectTab('dues')}
                  className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-100"
                >
                  <AlertCircle className="h-3 w-3" />
                  {lang === 'bn' ? `বকেয়া: ${formatMoney(dueAmount)}` : `Due: ${formatMoney(dueAmount)}`}
                </button>
              )}
              {isApprovedInvestor && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-2xs">
                  <Sparkles className="h-3 w-3" />
                  {t('investorBadge')}
                </span>
              )}
            </div>

            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900">
              {user?.first_name} {user?.last_name ?? ''}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {user?.phone || user?.username}
              {cs
                ? lang === 'bn'
                  ? ` · মোট ${cs.total_invoices}টি ইনভয়েসে ${formatMoney(cs.total_billed)} কেনাকাটা`
                  : ` · ${cs.total_invoices} invoices totaling ${formatMoney(cs.total_billed)}`
                : ''}
            </p>
          </div>

          {/* Smooth Quick Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onSelectTab('order')}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-indigo-600/20 transition hover:-translate-y-0.5 hover:bg-indigo-700 active:translate-y-0"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              {lang === 'bn' ? 'নতুন অর্ডার' : 'New Order'}
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('dues')}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-white hover:shadow-2xs"
            >
              <CreditCard className="h-3.5 w-3.5 text-indigo-600" />
              {t('dues')}
            </button>
            {inv && (
              <button
                type="button"
                onClick={() => onSelectTab('investor')}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-white hover:shadow-2xs"
              >
                <Landmark className="h-3.5 w-3.5 text-emerald-600" />
                {t('investor')}
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className="hidden items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-white hover:shadow-2xs sm:inline-flex"
            >
              <UserIcon className="h-3.5 w-3.5 text-slate-500" />
              {t('profile')}
            </button>
          </div>
        </div>
      </section>

      {/* Equal-Height Dual Role Overview Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Card 1: Customer Shop Account */}
        <section className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
                  <ShoppingBag className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{t('shopAccount')}</h3>
                  <p className="text-[11px] text-slate-400">
                    {lang === 'bn' ? 'দোকান ও অনলাইন অর্ডারের হিসাব' : 'In-store & online order summary'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('purchases')}
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-50/70 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-100"
              >
                {t('viewAll')}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 transition hover:bg-slate-50">
                <div className="text-[11px] font-semibold text-slate-500">{t('totalPurchases')}</div>
                <div className="mt-1 text-lg font-extrabold tabular-nums text-slate-900">
                  {formatMoney(cs?.total_billed ?? 0)}
                </div>
                <div className="mt-0.5 text-[10px] font-medium text-slate-400">
                  {cs?.total_invoices ?? 0} {lang === 'bn' ? 'টি ইনভয়েস' : 'invoices'}
                  {(cs?.pending_orders_count ?? 0) > 0
                    ? ` · ${cs?.pending_orders_count} ${t('pendingOrders')}`
                    : ''}
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3.5 transition hover:bg-emerald-50">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-emerald-700">{t('totalPaid')}</span>
                  <span className="text-[10px] font-bold text-emerald-600">{paidPct}%</span>
                </div>
                <div className="mt-1 text-lg font-extrabold tabular-nums text-emerald-700">
                  {formatMoney(cs?.total_paid ?? 0)}
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-emerald-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
                    style={{ width: `${paidPct}%` }}
                  />
                </div>
              </div>

              <div
                onClick={() => onSelectTab('dues')}
                className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                  dueAmount > 0
                    ? 'border-rose-200 bg-rose-50/70 hover:bg-rose-50'
                    : 'border-slate-100 bg-slate-50/70 hover:bg-slate-50'
                }`}
              >
                <div className={`text-[11px] font-semibold ${dueAmount > 0 ? 'text-rose-700' : 'text-slate-500'}`}>
                  {t('currentDue')}
                </div>
                <div className={`mt-1 text-lg font-extrabold tabular-nums ${dueAmount > 0 ? 'text-rose-700' : 'text-slate-800'}`}>
                  {formatMoney(dueAmount)}
                </div>
                <div className={`mt-0.5 flex items-center gap-1 text-[10px] font-semibold ${dueAmount > 0 ? 'text-rose-600' : 'text-indigo-600'}`}>
                  {t('dueAlertAction')} <ArrowRight className="h-2.5 w-2.5" />
                </div>
              </div>

              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3.5 transition hover:bg-indigo-50">
                <div className="text-[11px] font-semibold text-indigo-700">{t('investorSavings')}</div>
                <div className="mt-1 text-lg font-extrabold tabular-nums text-indigo-700">
                  {formatMoney(cs?.total_investor_savings ?? 0)}
                </div>
                <div className="mt-0.5 text-[10px] font-medium text-indigo-500">
                  {isApprovedInvestor
                    ? lang === 'bn'
                      ? 'চুক্তি অনুযায়ী মুনাফা অংশীদারিত্ব সক্রিয়'
                      : 'Profit-sharing partnership active'
                    : lang === 'bn'
                      ? 'অনুমোদিত ইনভেস্টরে চালু হবে'
                      : 'Unlocks when approved'}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Card 2: Investor Share Account */}
        {inv ? (
          <section className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-[#1b224f] to-slate-900 p-5 text-white shadow-md">
            <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-indigo-400/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-12 -left-10 h-36 w-36 rounded-full bg-emerald-400/15 blur-3xl" />

            <div className="relative">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white/10 text-emerald-300 ring-1 ring-white/15">
                    <Landmark className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold">{t('investmentAccount')}</h3>
                    <p className="text-[11px] text-slate-300">
                      {lang === 'bn' ? '১০০-ফ্যামিলি শেয়ার পুল' : '100-Family Share Pool'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTab('investor')}
                  className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-indigo-100 ring-1 ring-white/15 transition hover:bg-white/20"
                >
                  {t('details')}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                    {t('investorSlot')}
                  </div>
                  <div className="mt-0.5 text-2xl font-extrabold tracking-tight">
                    {inv.slot_code || `#${inv.id}`}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span
                    className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wide ring-1 ${
                      inv.status === 'approved'
                        ? 'bg-emerald-500/20 text-emerald-300 ring-emerald-400/30'
                        : inv.status === 'pending'
                          ? 'bg-amber-500/20 text-amber-200 ring-amber-400/30'
                          : 'bg-white/10 text-slate-200 ring-white/20'
                    }`}
                  >
                    {inv.status === 'lead'
                      ? lang === 'bn'
                        ? 'ওয়েটলিস্ট'
                        : 'Waitlist'
                      : inv.status}
                  </span>
                  {inv.kyc_pending && (
                    <span className="rounded-full bg-amber-400/20 px-2.5 py-1 text-[10px] font-bold text-amber-200 ring-1 ring-amber-400/30">
                      KYC Pending
                    </span>
                  )}
                </div>
              </div>

              {/* Share Progress Bar */}
              <div className="mb-3.5">
                <div className="mb-1 flex justify-between text-[10px] font-semibold text-slate-300">
                  <span>{lang === 'bn' ? 'পেমেন্ট অগ্রগতি' : 'Payment Progress'}</span>
                  <span className="tabular-nums text-white">{sharePct}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-all duration-500"
                    style={{ width: `${sharePct}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-2xl bg-white/8 p-2.5 ring-1 ring-white/10">
                  <div className="text-[10px] text-slate-300">{t('shareValue')}</div>
                  <div className="mt-0.5 text-sm font-extrabold tabular-nums">
                    {formatMoney(shareValue)}
                  </div>
                </div>
                <div className="rounded-2xl bg-emerald-500/15 p-2.5 ring-1 ring-emerald-400/20">
                  <div className="text-[10px] text-emerald-200">{t('verifiedPaid')}</div>
                  <div className="mt-0.5 text-sm font-extrabold tabular-nums text-emerald-300">
                    {formatMoney(verifiedPaid)}
                  </div>
                </div>
                <div className="rounded-2xl bg-amber-500/15 p-2.5 ring-1 ring-amber-400/20">
                  <div className="text-[10px] text-amber-200">{t('pendingVerify')}</div>
                  <div className="mt-0.5 text-sm font-extrabold tabular-nums text-amber-200">
                    {formatMoney(pendingPaid)}
                  </div>
                </div>
              </div>
            </div>

            {/* Plain-language status footer */}
            <div className="relative mt-3.5">
              {verifiedPaid > 0 ? (
                <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/20 px-3.5 py-2 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-400/25">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? `আপনার শেয়ারের টাকা (${formatMoney(verifiedPaid)}) সফলভাবে জমা আছে।`
                      : `Your share payment (${formatMoney(verifiedPaid)}) is verified & active.`}
                  </span>
                </div>
              ) : pendingPaid > 0 ? (
                <div className="flex items-center gap-2 rounded-2xl bg-amber-500/20 px-3.5 py-2 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-400/25">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? `আপনার জমা দেওয়া ${formatMoney(pendingPaid)} এখন অ্যাডমিন যাচাই করছেন।`
                      : `Your payment of ${formatMoney(pendingPaid)} is pending verification.`}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-2xl bg-white/10 px-3.5 py-2 text-[11px] font-medium text-slate-200 ring-1 ring-white/15">
                  <Landmark className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
                  <span>
                    {lang === 'bn'
                      ? 'আপনি এখনো শেয়ারের টাকা জমা দেননি (ওয়েটলিস্টে আছেন)।'
                      : 'No share payment submitted yet (you are on the waitlist).'}
                  </span>
                </div>
              )}
            </div>
          </section>
        ) : (
          <section className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Landmark className="h-6 w-6" />
            </div>
            <div className="text-sm font-bold text-slate-800">{t('investmentAccount')}</div>
            <p className="mt-1 max-w-xs text-xs text-slate-500">{t('noInvestorLinked')}</p>
          </section>
        )}
      </div>

      {/* Balanced Chart + Top Products Row (Zero Wasted Space!) */}
      {(monthly.length > 0 || topProducts.length > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Monthly Spending Chart */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <BarChart3 className="h-3.5 w-3.5" />
                </div>
                {t('monthlyChart')}
              </div>
              <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-indigo-500" /> Billed
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" /> Paid
                </span>
              </div>
            </div>

            {monthly.length > 0 ? (
              <div className="relative flex h-44 items-end justify-center gap-6 rounded-2xl border border-slate-100 bg-slate-50/50 px-4 pt-7 pb-3">
                {/* Subtle guide lines */}
                <div className="pointer-events-none absolute inset-x-4 top-8 border-t border-dashed border-slate-200/80" />
                <div className="pointer-events-none absolute inset-x-4 top-1/2 border-t border-dashed border-slate-200/80" />

                {monthly.map((m) => {
                  const bH = Math.max(8, Math.round((Number(m.billed) / maxMonthly) * 100));
                  const pH = Math.max(8, Math.round((Number(m.paid) / maxMonthly) * 100));
                  return (
                    <div
                      key={m.ym}
                      className="relative z-10 flex h-full flex-col items-center justify-end gap-1.5"
                    >
                      <div className="flex h-full items-end gap-2">
                        <div className="flex h-full flex-col items-center justify-end">
                          <span className="mb-1 text-[9px] font-bold tabular-nums text-indigo-600">
                            ৳{Math.round(Number(m.billed))}
                          </span>
                          <div
                            className="w-5 rounded-t-lg bg-gradient-to-t from-indigo-600 to-indigo-400 shadow-2xs transition-all duration-500 sm:w-6"
                            style={{ height: `${bH}%` }}
                            title={`Billed: ${formatMoney(m.billed)}`}
                          />
                        </div>
                        <div className="flex h-full flex-col items-center justify-end">
                          <span className="mb-1 text-[9px] font-bold tabular-nums text-emerald-600">
                            ৳{Math.round(Number(m.paid))}
                          </span>
                          <div
                            className="w-5 rounded-t-lg bg-gradient-to-t from-emerald-600 to-teal-400 shadow-2xs transition-all duration-500 sm:w-6"
                            style={{ height: `${pH}%` }}
                            title={`Paid: ${formatMoney(m.paid)}`}
                          />
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600">{m.label}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex h-44 items-center justify-center rounded-2xl bg-slate-50 text-xs text-slate-400">
                {t('noInvoices')}
              </div>
            )}
          </section>

          {/* Top Products with Rank Badges & Share Bars */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Package className="h-3.5 w-3.5" />
                </div>
                {t('topProducts')}
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('order')}
                className="text-[11px] font-bold text-indigo-600 hover:underline"
              >
                {lang === 'bn' ? 'আবার অর্ডার →' : 'Reorder →'}
              </button>
            </div>

            {topProducts.length > 0 ? (
              <div className="space-y-3">
                {topProducts.map((item, idx) => {
                  const pct = Math.max(8, Math.round((Number(item.total_amount) / maxProductAmt) * 100));
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5 transition hover:bg-slate-50"
                    >
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold ${
                              idx === 0
                                ? 'bg-amber-100 text-amber-800'
                                : idx === 1
                                  ? 'bg-slate-200 text-slate-700'
                                  : 'bg-indigo-50 text-indigo-700'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-bold text-slate-900">{item.name}</div>
                            <div className="text-[10px] text-slate-400">
                              Qty: {Number(item.total_qty)} · {item.order_count}{' '}
                              {lang === 'bn' ? 'টি অর্ডার' : 'orders'}
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 font-extrabold tabular-nums text-slate-900">
                          {formatMoney(item.total_amount)}
                        </div>
                      </div>
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-200/70">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex h-44 items-center justify-center rounded-2xl bg-slate-50 text-xs text-slate-400">
                —
              </div>
            )}
          </section>
        </div>
      )}

      {/* Recent Purchases Interactive List */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="mb-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Receipt className="h-3.5 w-3.5" />
            </div>
            {t('recentPurchases')}
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('purchases')}
            className="text-xs font-bold text-indigo-600 hover:underline"
          >
            {t('viewAll')}
          </button>
        </div>

        {data?.recent_invoices.length ? (
          <div className="divide-y divide-slate-100">
            {data.recent_invoices.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => onSelectTab('purchases')}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-3 text-left text-xs transition hover:bg-slate-50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                    <ShoppingBag className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900">#{row.invoice_no}</div>
                    <div className="text-[11px] text-slate-400">
                      {formatDate(row.transaction_date)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-sm font-extrabold tabular-nums text-slate-900">
                      {formatMoney(row.final_total)}
                    </div>
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        row.order_status === 'draft'
                          ? 'bg-indigo-100 text-indigo-700'
                          : row.payment_status === 'paid'
                            ? 'bg-emerald-100 text-emerald-700'
                            : row.payment_status === 'partial'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {row.order_status === 'draft'
                        ? t('pendingApproval')
                        : row.payment_status === 'paid'
                          ? t('paid')
                          : row.payment_status === 'partial'
                            ? t('partial')
                            : t('due')}
                    </span>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-slate-400">{t('noInvoices')}</div>
        )}
      </section>

      {/* Shop Helpline & Hours */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-slate-900">
            {lang === 'bn' ? 'সুনামশপ হেল্পলাইন ও যোগাযোগ' : 'SunamShop Helpline & Support'}
          </div>
          <p className="text-[11px] text-slate-500">
            {lang === 'bn'
              ? 'অর্ডার, ডেলিভারি বা পেমেন্ট সংক্রান্ত যেকোনো সহায়তার জন্য সকাল ৯টা – রাত ১০টা পর্যন্ত যোগাযোগ করুন।'
              : 'For order, delivery, or payment support, reach us daily from 9:00 AM to 10:00 PM.'}
          </p>
        </div>
        <div className="text-xs font-bold text-indigo-700 shrink-0">
          {lang === 'bn' ? 'দোকান খোলা: প্রতিদিন সকাল ৯টা – রাত ১০টা' : 'Open Daily: 9:00 AM – 10:00 PM'}
        </div>
      </section>
    </div>
  );
}
