import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Landmark,
  RotateCcw,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import { formatDate, formatMoney, userApi } from '../lib/api';
import { formatPayMethod, useLang } from '../lib/i18n';
import { useToast } from '../lib/toast';

interface DuesResponse {
  summary: {
    opening_balance: number;
    total_purchases: number;
    total_returns: number;
    total_paid: number;
    advance_balance: number;
    net_due: number;
  };
  due_invoices: Array<{
    id: number;
    invoice_no: string;
    transaction_date: string;
    final_total: number;
    paid_amount: number;
    due_amount: number;
    payment_status: string;
  }>;
  payments: Array<{
    id: number;
    amount: string;
    method: string;
    paid_on: string;
    payment_ref_no: string | null;
    invoice_no: string | null;
    tx_type?: string | null;
  }>;
  investor_payments?: Array<{
    id: number;
    amount: string;
    payment_method: string;
    transaction_id: string;
    payment_status: string;
    created_at: string;
    slot_code: string | null;
  }>;
  payment_accounts?: {
    bkash_number?: string;
    nagad_number?: string;
  };
}

export function DuesTab() {
  const { t, lang } = useLang();
  const { showToast } = useToast();
  const bn = lang === 'bn';
  const [payFilter, setPayFilter] = useState<'all' | 'shop' | 'share'>('all');
  const [copiedKey, setCopiedKey] = useState<'bkash' | 'nagad' | null>(null);

  const copyAccountNumber = (key: 'bkash' | 'nagad', value: string) => {
    const done = () => {
      setCopiedKey(key);
      showToast(
        bn ? `${key === 'bkash' ? 'বিকাশ' : 'নগদ'} নম্বর কপি হয়েছে!` : `${key === 'bkash' ? 'bKash' : 'Nagad'} number copied!`,
        { tone: 'success', message: value, durationMs: 2000 }
      );
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    };
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(value).then(done).catch(() => {
        const el = document.createElement('textarea');
        el.value = value;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        try { document.execCommand('copy'); } catch { /* ignore */ }
        document.body.removeChild(el);
        done();
      });
    } else {
      const el = document.createElement('textarea');
      el.value = value;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      try { document.execCommand('copy'); } catch { /* ignore */ }
      document.body.removeChild(el);
      done();
    }
  };

  const { data, isLoading } = useQuery({
    queryKey: ['portal-dues'],
    queryFn: () => userApi<DuesResponse>('/portal/dues.php'),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-3xl bg-slate-200/70" />
        <div className="h-32 animate-pulse rounded-3xl bg-slate-200/70" />
        <div className="h-56 animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    );
  }

  const s = data?.summary;
  const shopPayments = data?.payments ?? [];
  const sharePayments = data?.investor_payments ?? [];
  const netDue = Number(s?.net_due ?? 0);
  const totalPurchases = Number(s?.total_purchases ?? 0);
  const totalReturns = Number(s?.total_returns ?? 0);
  const totalPaid = Number(s?.total_paid ?? 0);
  const netPayable = Math.max(0, totalPurchases - totalReturns);
  const paidPct =
    netPayable > 0
      ? Math.min(100, Math.round((totalPaid / netPayable) * 100))
      : totalPurchases > 0
        ? 100
        : null;

  const unifiedPayments = [
    ...shopPayments.map((p) => {
      const isRefund = p.tx_type === 'sell_return';
      const isOpening = p.tx_type === 'opening_payment' || !p.invoice_no;
      return {
        key: `shop-${p.id}`,
        kind: 'shop' as const,
        isRefund,
        date: p.paid_on,
        ref: p.payment_ref_no || p.invoice_no || '—',
        label: isRefund
          ? `${bn ? 'রিটার্ন রিফান্ড' : 'Return Refund'}${p.invoice_no ? ` #${p.invoice_no}` : ''}`
          : p.invoice_no
            ? `#${p.invoice_no}`
            : isOpening
              ? bn ? 'পূর্বের বকেয়া পরিশোধ' : 'Opening Due Payment'
              : t('shopPayments'),
        method: p.method,
        status: isRefund ? 'refund' : 'paid',
        amount: Number(p.amount),
      };
    }),
    ...sharePayments.map((p) => ({
      key: `share-${p.id}`,
      kind: 'share' as const,
      isRefund: false,
      date: p.created_at,
      ref: p.transaction_id || p.slot_code || '—',
      label: p.slot_code ? `${t('sharePayments')} (${p.slot_code})` : t('sharePayments'),
      method: p.payment_method,
      status: p.payment_status,
      amount: Number(p.amount),
    })),
  ]
    .filter((item) => payFilter === 'all' || item.kind === payFilter)
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <div className="space-y-4">
      {/* Executive Balance Hero + 4-Stat Ledger */}
      {s && netDue > 0 && (data?.payment_accounts?.bkash_number || data?.payment_accounts?.nagad_number) && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-amber-900">
              {bn ? 'বকেয়া পরিশোধের সহজ মাধ্যম (bKash / Nagad)' : 'Quick Due Payment (bKash / Nagad)'}
            </div>
            <p className="text-[11px] text-amber-800/80">
              {bn
                ? 'বিকাশ বা নগদে টাকা পাঠিয়ে দোকানে বা অর্ডার নোটে ট্রানজেকশন আইডি জানিয়ে দিন।'
                : 'Send your due amount via bKash/Nagad and share the Transaction ID with the shop.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {data?.payment_accounts?.bkash_number && (
              <button
                type="button"
                onClick={() => copyAccountNumber('bkash', data.payment_accounts?.bkash_number ?? '')}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-amber-900 shadow-2xs hover:bg-amber-100/50 cursor-pointer transition"
              >
                {copiedKey === 'bkash' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>bKash: {copiedKey === 'bkash' ? (bn ? 'কপি হয়েছে!' : 'Copied!') : data.payment_accounts.bkash_number}</span>
              </button>
            )}
            {data?.payment_accounts?.nagad_number && (
              <button
                type="button"
                onClick={() => copyAccountNumber('nagad', data.payment_accounts?.nagad_number ?? '')}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-amber-900 shadow-2xs hover:bg-amber-100/50 cursor-pointer transition"
              >
                {copiedKey === 'nagad' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>Nagad: {copiedKey === 'nagad' ? (bn ? 'কপি হয়েছে!' : 'Copied!') : data.payment_accounts.nagad_number}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {s && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Primary 3D Net Due Status Card */}
          <div
            className={`relative overflow-hidden rounded-3xl p-6 text-white lg:col-span-5 ${
              netDue > 0
                ? 'border border-rose-300/30 bg-gradient-to-br from-rose-600 via-rose-600 to-pink-700 shadow-[0_22px_44px_-16px_rgba(225,29,72,0.52),inset_0_1px_0_rgba(255,255,255,0.3)]'
                : 'border border-emerald-300/30 bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 shadow-[0_22px_44px_-16px_rgba(5,150,105,0.48),inset_0_1px_0_rgba(255,255,255,0.3)]'
            }`}
          >
            <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/15 blur-2xl" />
            <div className="relative flex items-start justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                  {t('netDue')}
                </div>
                <div className="mt-1 text-3xl font-extrabold tabular-nums tracking-tight">
                  {formatMoney(netDue)}
                </div>
                <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  {netDue > 0 ? (
                    <>
                      <AlertCircle className="h-3.5 w-3.5" />
                      {bn ? 'বকেয়া পরিশোধযোগ্য' : 'Payment due'}
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {bn ? 'সব বিল পরিশোধিত' : 'All bills settled'}
                    </>
                  )}
                </div>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15">
                <Wallet className="h-5 w-5" />
              </div>
            </div>

            <div className="relative mt-5">
              <div className="mb-1 flex justify-between text-[10px] font-semibold text-white/85">
                <span>{bn ? 'পরিশোধের হার (কেনাকাটা)' : 'Payment completion'}</span>
                <span className="tabular-nums">{paidPct !== null ? `${paidPct}%` : '—'}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${paidPct ?? 0}%` }}
                />
              </div>
            </div>
          </div>

          {/* Right 4-Tile Ledger Summary */}
          <div className="grid grid-cols-2 gap-3 lg:col-span-7">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500">{t('totalPurchases')}</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <ShoppingBag className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 text-lg font-extrabold tabular-nums text-slate-900">
                {formatMoney(s.total_purchases)}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                {bn ? 'শুধু কেনাকাটার মোট বিল' : 'Total final orders'}
              </div>
            </div>

            <div className="rounded-3xl border border-emerald-100 bg-emerald-50/40 p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-emerald-700">{t('totalPaid')}</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 text-lg font-extrabold tabular-nums text-emerald-700">
                {formatMoney(s.total_paid)}
              </div>
              <div className="mt-0.5 text-[10px] text-emerald-600/80">
                {bn ? 'শুধু কেনাকাটার পরিশোধ' : 'Shop payments only'}
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500">{t('totalReturns')}</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <RotateCcw className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 text-lg font-extrabold tabular-nums text-amber-700">
                {formatMoney(s.total_returns)}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                {bn ? `প্রারম্ভিক: ${formatMoney(s.opening_balance)}` : `Opening: ${formatMoney(s.opening_balance)}`}
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500">{t('advance')}</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <CreditCard className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 text-lg font-extrabold tabular-nums text-indigo-700">
                {formatMoney(s.advance_balance)}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                {bn ? 'অগ্রিম জমা ব্যালেন্স' : 'Advance credit'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unpaid / Partial Invoices */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <AlertCircle className="h-3.5 w-3.5" />
            </div>
            {t('dueInvoices')} ({data?.due_invoices.length ?? 0})
          </div>
        </div>

        {data?.due_invoices.length ? (
          <>
            {/* Mobile cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {data.due_invoices.map((d) => (
                <div key={d.id} className="p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900">#{d.invoice_no}</span>
                    <span className="text-[11px] text-slate-400">
                      {formatDate(d.transaction_date)}
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3">
                    <div>
                      <span className="text-[10px] text-slate-400">{bn ? 'মোট' : 'Total'}</span>
                      <div className="font-bold tabular-nums">{formatMoney(d.final_total)}</div>
                    </div>
                    <div>
                      <span className="text-[10px] text-emerald-600">{t('paid')}</span>
                      <div className="font-bold tabular-nums text-emerald-700">
                        {formatMoney(d.paid_amount)}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-rose-500">{t('due')}</span>
                      <div className="font-extrabold tabular-nums text-rose-600">
                        {formatMoney(d.due_amount)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">{bn ? 'ইনভয়েস' : 'Invoice'}</th>
                    <th className="px-4 py-3">{bn ? 'তারিখ' : 'Date'}</th>
                    <th className="px-4 py-3 text-right">{bn ? 'মোট বিল' : 'Total'}</th>
                    <th className="px-4 py-3 text-right">{t('paid')}</th>
                    <th className="px-5 py-3 text-right">{t('due')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.due_invoices.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3 font-bold text-slate-900">#{d.invoice_no}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {formatDate(d.transaction_date)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatMoney(d.final_total)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-emerald-700">
                        {formatMoney(d.paid_amount)}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums font-extrabold text-rose-600">
                        {formatMoney(d.due_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="text-sm font-bold text-slate-800">{t('noDueInvoices')}</div>
            <div className="mt-0.5 text-xs text-slate-400">
              {bn ? 'আপনার সকল কেনাকাটার বিল সম্পূর্ণ পরিশোধিত আছে।' : 'You are completely caught up on all invoices.'}
            </div>
          </div>
        )}
      </div>

      {/* Unified Payment History */}
      <div className="ss-card-3d overflow-hidden rounded-3xl">
        <div className="flex flex-col gap-2.5 border-b border-slate-100 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CreditCard className="h-3.5 w-3.5" />
            </div>
            {t('paymentHistory')} ({unifiedPayments.length})
          </div>
          {sharePayments.length > 0 && (
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-bold">
              {(
                [
                  ['all', t('allPayments')],
                  ['shop', t('shopPayments')],
                  ['share', t('sharePayments')],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPayFilter(k)}
                  className={`rounded-lg px-3 py-1 transition ${
                    payFilter === k
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {unifiedPayments.length ? (
          <div className="divide-y divide-slate-100">
            {unifiedPayments.map((p) => {
              const isPending = p.status === 'pending_verification';
              return (
                <div
                  key={p.key}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs transition hover:bg-slate-50/70"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                        isPending
                          ? 'bg-amber-50 text-amber-600'
                          : p.kind === 'share'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-indigo-50 text-indigo-700'
                      }`}
                    >
                      {p.kind === 'share' ? (
                        <Landmark className="h-4 w-4" />
                      ) : (
                        <ShoppingBag className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-extrabold text-slate-900">{p.label}</span>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                            p.kind === 'share'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-indigo-50 text-indigo-700'
                          }`}
                        >
                          {formatPayMethod(p.method, lang)}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-slate-400">
                        {formatDate(p.date)} · <span className="font-mono">{p.ref}</span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div
                      className={`text-sm font-extrabold tabular-nums ${
                        p.isRefund ? 'text-rose-600' : isPending ? 'text-amber-600' : 'text-emerald-700'
                      }`}
                    >
                      {p.isRefund ? '- ' : ''}{formatMoney(p.amount)}
                    </div>
                    <span
                      className={`mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        p.isRefund
                          ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70'
                          : isPending
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                      }`}
                    >
                      {p.isRefund ? (
                        <>
                          <RotateCcw className="h-2.5 w-2.5" />
                          {bn ? 'রিফান্ড' : 'Refund'}
                        </>
                      ) : isPending ? (
                        <>
                          <Clock className="h-2.5 w-2.5" />
                          {bn ? 'যাচাইাধীন' : 'Pending'}
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          {bn ? 'পরিশোধিত' : 'Paid'}
                        </>
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-slate-500">{t('noPaymentsYet')}</div>
        )}
      </div>
    </div>
  );
}
