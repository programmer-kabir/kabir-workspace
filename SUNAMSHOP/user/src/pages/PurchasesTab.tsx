import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Eye,
  Package,
  Printer,
  RotateCcw,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { formatDate, formatMoney, userApi } from '../lib/api';
import { formatPayMethod, useLang } from '../lib/i18n';

interface InvoiceRow {
  id: number;
  invoice_no: string;
  transaction_date: string;
  order_status?: string;
  sub_type?: string | null;
  shipping_status?: string | null;
  total_before_tax?: number;
  discount_amount?: number;
  investor_discount_percent?: number;
  investor_discount_amount?: number;
  item_count: number;
  final_total: number;
  paid_amount: number;
  due_amount: number;
  payment_status: 'paid' | 'partial' | 'due';
  payment_methods?: string | null;
}

interface InvoiceDetailResponse {
  invoice: {
    id: number;
    invoice_no: string;
    transaction_date: string;
    order_status?: string;
    sub_type?: string | null;
    shipping_status?: string | null;
    total_before_tax: number;
    discount_type?: string | null;
    discount_amount: number;
    tax_amount: number;
    shipping_charges: number;
    coupon_code?: string | null;
    free_shipping_applied?: boolean;
    reward_credits_earned?: number;
    reward_credits_redeemed?: number;
    reward_credit_discount?: number;
    reward_credits_restored?: number;
    reward_credit_restored_discount?: number;
    investor_discount_percent?: number;
    investor_discount_amount?: number;
    final_total: number;
    paid_amount: number;
    due_amount: number;
    payment_status: string;
    location_name: string | null;
    additional_notes: string | null;
  };
  items: Array<{
    id: number;
    variation_id?: number;
    product_name: string;
    sku: string;
    variation_name: string | null;
    quantity: string;
    quantity_returned: string;
    unit_price_before_discount: string;
    line_discount_type?: string | null;
    line_discount_amount: string;
    unit_price_inc_tax: string;
    line_total: string;
    sell_line_note?: string | null;
    is_free_gift?: boolean;
  }>;
  payments: Array<{
    id: number;
    amount: string;
    method: string;
    paid_on: string;
    payment_ref_no: string | null;
    note?: string | null;
  }>;
}

export function PurchasesTab({
  onReorder,
  initialSelectedId = null,
  onClearInitialSelected,
}: {
  onReorder?: () => void;
  initialSelectedId?: number | null;
  onClearInitialSelected?: () => void;
} = {}) {
  const { t, lang } = useLang();
  const bn = lang === 'bn';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(initialSelectedId);

  useEffect(() => {
    if (initialSelectedId !== null) {
      setSelectedId(initialSelectedId);
      onClearInitialSelected?.();
    }
  }, [initialSelectedId, onClearInitialSelected]);

  const { data, isLoading } = useQuery({
    queryKey: ['portal-purchases', search, status, page],
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(page),
        per_page: '15',
        ...(search ? { search } : {}),
        ...(status ? { payment_status: status } : {}),
      });
      return userApi<{ invoices: InvoiceRow[]; total: number; per_page: number }>(
        `/portal/purchases.php?${qs.toString()}`
      );
    },
  });

  const detailQuery = useQuery({
    queryKey: ['portal-purchase-detail', selectedId],
    queryFn: () => userApi<InvoiceDetailResponse>(`/portal/purchase-detail.php?id=${selectedId}`),
    enabled: selectedId !== null,
  });

  const invoices = data?.invoices ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / (data?.per_page ?? 15)));

  const stats = useMemo(() => {
    let billed = 0;
    let paid = 0;
    let due = 0;
    let savings = 0;
    let pendingCount = 0;
    let pendingTotal = 0;
    for (const inv of invoices) {
      if (inv.order_status === 'cancelled') continue;
      if (inv.order_status === 'draft') {
        pendingCount += 1;
        pendingTotal += Number(inv.final_total || 0);
        continue;
      }
      billed += Number(inv.final_total || 0);
      paid += Number(inv.paid_amount || 0);
      due += Number(inv.due_amount || 0);
      savings += Number(inv.investor_discount_amount || 0);
    }
    return { count: invoices.length, billed, paid, due, savings, pendingCount, pendingTotal };
  }, [invoices]);

  const renderMiniTracker = (inv: InvoiceRow) => {
    if (inv.order_status === 'cancelled' || inv.order_status === 'draft' || inv.sub_type !== 'online_order') {
      return null;
    }
    const idxMap: Record<string, number> = {
      pending: 0,
      ordered: 0,
      packed: 1,
      shipped: 2,
      delivered: 3,
    };
    const activeIdx = idxMap[(inv.shipping_status || 'ordered').toLowerCase()] ?? 0;
    const labels = bn
      ? ['অর্ডার', 'প্যাকড', 'শিপড', 'ডেলিভারি']
      : ['Ordered', 'Packed', 'Shipped', 'Delivered'];
    return (
      <div className="mt-2.5 flex items-center gap-1">
        {labels.map((lbl, idx) => (
          <div key={lbl} className="flex flex-1 flex-col items-center gap-0.5">
            <div
              className={`h-1 w-full rounded-full ${
                idx <= activeIdx ? 'bg-indigo-600' : 'bg-slate-200'
              }`}
            />
            <span
              className={`text-[9px] font-semibold ${
                idx <= activeIdx ? 'text-indigo-700' : 'text-slate-400'
              }`}
            >
              {lbl}
            </span>
          </div>
        ))}
      </div>
    );
  };

  const renderStatusBadge = (inv: InvoiceRow) => {
    if (inv.order_status === 'cancelled') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
          {t('cancelled')}
        </span>
      );
    }
    if (inv.order_status === 'draft') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200/80">
          <Clock className="h-3 w-3" />
          {t('pendingApproval')}
        </span>
      );
    }
    if (inv.payment_status === 'paid') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200/80">
          <CheckCircle2 className="h-3 w-3" />
          {t('paid')}
        </span>
      );
    }
    if (inv.payment_status === 'partial') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200/80">
          {t('partial')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200/80">
        {t('due')}
      </span>
    );
  };

  const detail = detailQuery.data;
  const detailCalc = (() => {
    if (!detail) return null;
    const inv = detail.invoice;
    let itemsGross = 0;
    let productDiscTotal = 0;
    for (const item of detail.items) {
      const qty = Number(item.quantity || 0);
      const unitGross = Number(item.unit_price_before_discount || item.unit_price_inc_tax || 0);
      const dAmt = Math.max(0, Number(item.line_discount_amount || 0));
      const discPerUnit =
        item.line_discount_type === 'percentage'
          ? unitGross * (Math.min(100, dAmt) / 100)
          : Math.min(unitGross, dAmt);
      itemsGross += qty * unitGross;
      productDiscTotal += qty * discPerUnit;
    }
    const orderDiscVal =
      inv.discount_type === 'percentage'
        ? inv.total_before_tax * (Math.min(100, Math.max(0, inv.discount_amount)) / 100)
        : Math.min(Math.max(0, inv.total_before_tax), Math.max(0, inv.discount_amount));
    return { itemsGross, productDiscTotal, orderDiscVal };
  })();

  const filterOptions: Array<[string, string]> = [
    ['', bn ? 'সব' : 'All'],
    ['paid', t('paid')],
    ['partial', t('partial')],
    ['due', t('due')],
  ];

  return (
    <div className="space-y-4">
      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="ss-card-3d ss-card-3d-hover rounded-3xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500">
              {bn ? 'মোট ইনভয়েস' : 'Invoices'}
            </span>
            <div className="ss-icon-3d flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white">
              <Receipt className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-extrabold tabular-nums text-slate-900">
            {total}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">
            {bn ? 'দোকান ও অনলাইন অর্ডার' : 'In-store & online'}
          </div>
        </div>

        <div className="ss-card-3d ss-card-3d-hover rounded-3xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500">
              {bn ? 'এই পেজের মোট বিল' : 'Page Total'}
            </span>
            <div className="ss-icon-3d flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 text-white">
              <ShoppingBag className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-extrabold tabular-nums text-slate-900">
            {formatMoney(stats.billed)}
          </div>
          {stats.pendingCount > 0 ? (
            <div className="mt-0.5 text-[10px] font-semibold text-indigo-600">
              {bn
                ? `+ ${stats.pendingCount}টি অনুমোদনের অপেক্ষায় (${formatMoney(stats.pendingTotal)})`
                : `+ ${stats.pendingCount} pending (${formatMoney(stats.pendingTotal)})`}
            </div>
          ) : stats.savings > 0 ? (
            <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
              <Sparkles className="h-2.5 w-2.5" />
              {bn ? `সাশ্রয় ${formatMoney(stats.savings)}` : `Saved ${formatMoney(stats.savings)}`}
            </div>
          ) : (
            <div className="mt-0.5 text-[10px] text-slate-400">{bn ? 'অনুমোদিত ইনভয়েস' : 'Confirmed bills'}</div>
          )}
        </div>

        <div className="ss-card-3d ss-card-3d-hover rounded-3xl border-emerald-100/80 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-emerald-700">{t('paid')}</span>
            <div className="ss-icon-3d flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-extrabold tabular-nums text-emerald-700">
            {formatMoney(stats.paid)}
          </div>
          <div className="mt-0.5 text-[10px] text-emerald-600/80">
            {bn ? 'মোট পরিশোধিত টাকা' : 'Total settled'}
          </div>
        </div>

        <div
          className={`ss-card-3d ss-card-3d-hover rounded-3xl p-4 ${
            stats.due > 0 ? 'border-rose-200/80' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-[11px] font-semibold ${
                stats.due > 0 ? 'text-rose-700' : 'text-slate-500'
              }`}
            >
              {t('due')}
            </span>
            <div
              className={`ss-icon-3d flex h-9 w-9 items-center justify-center rounded-2xl text-white ${
                stats.due > 0
                  ? 'bg-gradient-to-br from-rose-500 to-pink-600'
                  : 'bg-gradient-to-br from-slate-400 to-slate-600'
              }`}
            >
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <div
            className={`mt-2 text-xl font-extrabold tabular-nums ${
              stats.due > 0 ? 'text-rose-700' : 'text-slate-800'
            }`}
          >
            {formatMoney(stats.due)}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">
            {stats.due > 0 ? (bn ? 'বকেয়া রয়েছে' : 'Balance remaining') : bn ? 'কোনো বকেয়া নেই' : 'All settled'}
          </div>
        </div>
      </div>

      {/* Unified Search + Filter Pills Card */}
      <div className="ss-glass flex flex-col gap-3 rounded-3xl border p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t('searchInvoice')}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
          />
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-2xl bg-slate-100 p-1">
          {filterOptions.map(([val, label]) => (
            <button
              key={val || 'all'}
              type="button"
              onClick={() => {
                setStatus(val);
                setPage(1);
              }}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                status === val
                  ? 'bg-white text-indigo-700 shadow-2xs ring-1 ring-slate-200/70'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile Card List (No horizontal scroll!) */}
      <div className="space-y-3 md:hidden">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 animate-pulse rounded-3xl bg-slate-200/70" />
            ))}
          </div>
        ) : invoices.length === 0 ? (
          <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center">
            <Receipt className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            <div className="text-sm font-medium text-slate-500">{t('noInvoices')}</div>
          </div>
        ) : (
          invoices.map((inv) => (
            <button
              key={inv.id}
              type="button"
              onClick={() => setSelectedId(inv.id)}
              className="w-full rounded-3xl border border-slate-200/80 bg-white p-4 text-left shadow-xs transition active:scale-[0.99]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                    <ShoppingBag className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-extrabold text-slate-900">#{inv.invoice_no}</div>
                    <div className="text-[11px] text-slate-400">
                      {formatDate(inv.transaction_date)} · {inv.item_count}{' '}
                      {bn ? 'টি পণ্য' : inv.item_count === 1 ? 'item' : 'items'}
                    </div>
                  </div>
                </div>
                {renderStatusBadge(inv)}
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-xs">
                <div>
                  <div className="text-[10px] text-slate-400">{bn ? 'মোট বিল' : 'Total'}</div>
                  <div className="font-extrabold tabular-nums text-slate-900">
                    {formatMoney(inv.final_total)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-emerald-600">{t('paid')}</div>
                  <div className="font-extrabold tabular-nums text-emerald-700">
                    {formatMoney(inv.paid_amount)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-rose-500">{t('due')}</div>
                  <div className="font-extrabold tabular-nums text-rose-600">
                    {formatMoney(inv.due_amount)}
                  </div>
                </div>
              </div>

              {renderMiniTracker(inv)}

              <div className="mt-2.5 flex items-center justify-between text-[11px]">
                <div className="flex flex-wrap gap-1.5">
                  {inv.payment_methods && (
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                      {inv.payment_methods
                        .split(',')
                        .map((m) => formatPayMethod(m.trim(), lang))
                        .join(', ')}
                    </span>
                  )}
                  {(inv.investor_discount_amount ?? 0) > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">
                      <Sparkles className="h-2.5 w-2.5" />
                      -{formatMoney(inv.investor_discount_amount)}
                    </span>
                  )}
                </div>
                <span className="font-bold text-indigo-600">{t('details')} →</span>
              </div>
            </button>
          ))
        )}
      </div>

      {/* Desktop Rich Table */}
      <div className="ss-card-3d hidden overflow-hidden rounded-3xl md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3.5">{bn ? 'ইনভয়েস' : 'Invoice'}</th>
                <th className="px-4 py-3.5">{bn ? 'তারিখ' : 'Date'}</th>
                <th className="px-4 py-3.5">{bn ? 'পণ্য ও মাধ্যম' : 'Items & Method'}</th>
                <th className="px-4 py-3.5 text-right">{bn ? 'মোট বিল' : 'Total'}</th>
                <th className="px-4 py-3.5 text-right">{t('paid')}</th>
                <th className="px-4 py-3.5 text-right">{t('due')}</th>
                <th className="px-4 py-3.5 text-center">{bn ? 'স্ট্যাটাস' : 'Status'}</th>
                <th className="px-5 py-3.5 text-right">{bn ? 'অ্যাকশন' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                    {bn ? 'লোড হচ্ছে...' : 'Loading purchases...'}
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-14 text-center">
                    <Receipt className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                    <div className="text-sm font-medium text-slate-500">{t('noInvoices')}</div>
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr
                    key={inv.id}
                    onClick={() => setSelectedId(inv.id)}
                    className="cursor-pointer transition hover:bg-indigo-50/35"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                          <ShoppingBag className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="font-extrabold text-slate-900">#{inv.invoice_no}</div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {inv.sub_type === 'online_order' && (
                              <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold text-indigo-600">
                                {bn ? 'অনলাইন' : 'Online'}
                              </span>
                            )}
                            {(inv.investor_discount_amount ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                                <Sparkles className="h-2.5 w-2.5" />
                                {inv.investor_discount_percent ? `${inv.investor_discount_percent}% ` : ''}(-{formatMoney(inv.investor_discount_amount)})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-xs font-medium text-slate-600">
                      {formatDate(inv.transaction_date)}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                          <Package className="h-3 w-3 text-slate-500" />
                          {inv.item_count} {bn ? 'টি' : ''}
                        </span>
                        {inv.payment_methods &&
                          inv.payment_methods.split(',').map((m) => (
                            <span
                              key={m}
                              className="rounded-lg bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700"
                            >
                              {formatPayMethod(m.trim(), lang)}
                            </span>
                          ))}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right font-extrabold tabular-nums text-slate-900">
                      {formatMoney(inv.final_total)}
                    </td>
                    <td className="px-4 py-4 text-right font-bold tabular-nums text-emerald-700">
                      {formatMoney(inv.paid_amount)}
                    </td>
                    <td className={`px-4 py-4 text-right font-bold tabular-nums ${Number(inv.due_amount) > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                      {formatMoney(inv.due_amount)}
                    </td>
                    <td className="px-4 py-4 text-center">{renderStatusBadge(inv)}</td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(inv.id);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-600 hover:text-white hover:border-indigo-600"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {t('details')}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-xs text-slate-600 shadow-xs">
          <span>
            {bn ? `পৃষ্ঠা ${page} / ${totalPages} (মোট ${total})` : `Page ${page} / ${totalPages} (${total})`}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 font-semibold transition hover:bg-slate-50 disabled:opacity-40"
            >
              {bn ? 'আগের' : 'Prev'}
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 font-semibold transition hover:bg-slate-50 disabled:opacity-40"
            >
              {bn ? 'পরের' : 'Next'}
            </button>
          </div>
        </div>
      )}

      {/* Invoice Item & Full Discount Breakdown Modal */}
      {selectedId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-4"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <Receipt className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {bn ? 'ইনভয়েস' : 'Invoice'} #{detail?.invoice.invoice_no ?? '...'}
                  </h3>
                  {detail && (
                    <div className="text-[11px] text-slate-400">
                      {formatDate(detail.invoice.transaction_date)}
                      {detail.invoice.location_name ? ` · ${detail.invoice.location_name}` : ''}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {onReorder && detail && detail.items.some((it) => !it.is_free_gift) && (
                  <button
                    type="button"
                    onClick={() => {
                      const itemsToReorder = detail.items
                        .filter((it) => !it.is_free_gift)
                        .map((it) => ({
                          variation_id: Number(it.variation_id || 0),
                          sku: it.sku,
                          qty: Math.max(1, Math.round(Number(it.quantity) || 1)),
                        }));
                      sessionStorage.setItem(
                        'sunamshop_reorder_items',
                        JSON.stringify(itemsToReorder)
                      );
                      setSelectedId(null);
                      onReorder();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {bn ? 'আবার অর্ডার করুন' : 'Reorder'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!detail || !detailCalc) {
                      window.print();
                      return;
                    }
                    const win = window.open('', '_blank', 'width=800,height=900');
                    if (!win) {
                      window.print();
                      return;
                    }
                    const inv = detail.invoice;
                    const esc = (v: unknown) =>
                      String(v ?? '')
                        .replace(/&/g, '&amp;')
                        .replace(/</g, '&lt;')
                        .replace(/>/g, '&gt;')
                        .replace(/"/g, '&quot;');
                    const formatVar = (vn: string | null | undefined) => {
                      const clean = String(vn ?? '').trim();
                      return clean && clean.toUpperCase() !== 'DUMMY' && clean.toLowerCase() !== 'single' ? clean : '';
                    };
                    const rowsHtml =
                      detail.items.length > 0
                        ? detail.items
                            .map(
                              (it, idx) => {
                                const vn = formatVar(it.variation_name);
                                const retQty = Number(it.quantity_returned || 0);
                                return `
                        <tr>
                          <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${idx + 1}</td>
                          <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${esc(it.product_name)}${vn ? ` <span style="color:#4338ca;font-size:11px;font-weight:600;">· ${esc(vn)}</span>` : ''} <span style="color:#64748b;font-size:11px;">(${esc(it.sku)})</span>${retQty > 0 ? `<div style="color:#b45309;font-size:10px;font-weight:600;">${bn ? `রিটার্ন: ${retQty}` : `Returned: ${retQty}`}</div>` : ''}</td>
                          <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${Number(it.quantity)}</td>
                          <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">৳ ${Number(it.unit_price_inc_tax).toFixed(2)}</td>
                          <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">৳ ${Number(it.line_total).toFixed(2)}</td>
                        </tr>`;
                              }
                            )
                            .join('')
                        : `<tr><td colspan="5" style="padding:14px;border-bottom:1px solid #e2e8f0;text-align:center;color:#64748b;">${
                            bn
                              ? 'এই ইনভয়েসের পণ্যের তালিকা পাওয়া যায়নি (সম্ভবত প্রোডাক্ট ডিলিট করা হয়েছে)।'
                              : 'No line items found for this invoice.'
                          }</td></tr>`;
                    const itemsNetSum = detail.items.reduce((acc, it) => acc + Number(it.line_total || 0), 0);
                    const subTotalVal = Number(inv.total_before_tax || itemsNetSum || inv.final_total);
                    const orderDiscVal = detailCalc.orderDiscVal;
                    const itemDiscVal = detailCalc.productDiscTotal;
                    const taxVal = Number(inv.tax_amount || 0);
                    const shipVal = Number(inv.shipping_charges || 0);
                    const rcDiscVal =
                      Number(inv.reward_credit_discount || 0) > 0
                        ? Number(inv.reward_credit_discount || 0)
                        : Number(inv.reward_credit_restored_discount || 0);
                    const rcCreditsLabel =
                      Number(inv.reward_credit_discount || 0) > 0
                        ? `${Number(inv.reward_credits_redeemed || 0)} cr`
                        : `${Number(inv.reward_credits_restored || 0)} cr · Restored`;
                    const invDiscVal = Number(inv.investor_discount_amount || 0);
                    const paidVal = Math.max(0, Number(inv.paid_amount ?? 0));
                    const isCancelled = (inv.order_status || '').toLowerCase() === 'cancelled';
                    win.document.write(`
                      <!doctype html>
                      <html>
                        <head>
                          <meta charset="utf-8" />
                          <title>Invoice #${esc(inv.invoice_no)}</title>
                          <style>
                            body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; padding: 32px; max-width: 760px; margin: 0 auto; }
                            .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 20px; }
                            .brand { font-size: 22px; font-weight: 800; }
                            .meta { text-align: right; font-size: 13px; color: #475569; }
                            table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 12px; }
                            th { background: #f8fafc; padding: 8px; text-align: left; border-bottom: 2px solid #cbd5e1; font-size: 12px; text-transform: uppercase; }
                            .totals { margin-top: 20px; margin-left: auto; width: 260px; font-size: 13px; }
                            .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
                            .totals .grand { border-top: 2px solid #0f172a; margin-top: 6px; padding-top: 8px; font-size: 15px; font-weight: 800; }
                            @media print { body { padding: 12px; } }
                          </style>
                        </head>
                        <body>
                          <div class="header">
                            <div>
                              <div class="brand">সুনামশপ (SunamShop)</div>
                              <div style="font-size:12px;color:#64748b;margin-top:4px;">Cash Memo / Customer Invoice</div>
                            </div>
                            <div class="meta">
                              <div><strong>Invoice:</strong> #${esc(inv.invoice_no)}</div>
                              <div><strong>Date:</strong> ${esc(inv.transaction_date)}</div>
                              <div><strong>Status:</strong> ${esc(isCancelled ? 'CANCELLED' : inv.payment_status.toUpperCase())}</div>
                            </div>
                          </div>
                          <table>
                            <thead>
                              <tr>
                                <th style="text-align:center;width:40px;">SL</th>
                                <th>Product</th>
                                <th style="text-align:center;width:70px;">Qty</th>
                                <th style="text-align:right;width:100px;">Price</th>
                                <th style="text-align:right;width:110px;">Total</th>
                              </tr>
                            </thead>
                            <tbody>${rowsHtml}</tbody>
                          </table>
                          <div class="totals">
                            ${itemDiscVal > 0 ? `<div><span>Item Gross:</span><span>৳ ${detailCalc.itemsGross.toFixed(2)}</span></div><div><span>Item Discount:</span><span>- ৳ ${itemDiscVal.toFixed(2)}</span></div>` : ''}
                            <div><span>Subtotal:</span><span>৳ ${subTotalVal.toFixed(2)}</span></div>
                            ${orderDiscVal > 0 ? `<div><span>Order Discount:</span><span>- ৳ ${orderDiscVal.toFixed(2)}</span></div>` : ''}
                            ${taxVal > 0 ? `<div><span>Tax:</span><span>+ ৳ ${taxVal.toFixed(2)}</span></div>` : ''}
                            ${shipVal > 0 ? `<div><span>Shipping:</span><span>+ ৳ ${shipVal.toFixed(2)}</span></div>` : ''}
                            ${rcDiscVal > 0 ? `<div><span>Reward Credit (${esc(rcCreditsLabel)}):</span><span>- ৳ ${rcDiscVal.toFixed(2)}</span></div>` : ''}
                            ${invDiscVal > 0 ? `<div><span>Investor Discount:</span><span>- ৳ ${invDiscVal.toFixed(2)}</span></div>` : ''}
                            <div class="grand"><span>Net Total:</span><span>৳ ${Number(inv.final_total).toFixed(2)}</span></div>
                            <div><span>Paid:</span><span>৳ ${paidVal.toFixed(2)}</span></div>
                            <div><span>Due:</span><span>৳ ${Number(inv.due_amount).toFixed(2)}</span></div>
                          </div>
                          <script>window.onload = () => { window.print(); };</script>
                        </body>
                      </html>
                    `);
                    win.document.close();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {bn ? 'প্রিন্ট / PDF' : 'Print / PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {detailQuery.isLoading ? (
              <div className="p-10 text-center text-sm text-slate-500">
                {bn ? 'বিস্তারিত লোড হচ্ছে...' : 'Loading...'}
              </div>
            ) : detailQuery.isError ? (
              <div className="p-10 text-center text-sm font-semibold text-rose-600">
                {bn ? 'ইনভয়েসের বিস্তারিত লোড করা যায়নি।' : 'Failed to load invoice details.'}
              </div>
            ) : detail && detailCalc ? (
              <div className="space-y-4 p-4 text-sm sm:p-5">
                {/* Live Order Status Tracker */}
                {(() => {
                  const rawStatus = (detail.invoice.shipping_status || 'ordered').toLowerCase();
                  const orderStatus = (detail.invoice.order_status || '').toLowerCase();
                  if (rawStatus === 'cancelled' || orderStatus === 'cancelled') {
                    return (
                      <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
                        {bn ? '✕ এই অর্ডারটি বাতিল করা হয়েছে' : '✕ This order has been cancelled'}
                      </div>
                    );
                  }
                  const steps = [
                    { key: 'ordered', bn: 'অর্ডার হয়েছে', en: 'Ordered' },
                    { key: 'packed', bn: 'প্যাকিং সম্পন্ন', en: 'Packed' },
                    { key: 'shipped', bn: 'ডেলিভারির পথে', en: 'Shipped' },
                    { key: 'delivered', bn: 'ডেলিভারি সম্পন্ন', en: 'Delivered' },
                  ];
                  const idxMap: Record<string, number> = {
                    pending: 0,
                    ordered: 0,
                    packed: 1,
                    shipped: 2,
                    delivered: 3,
                  };
                  const activeIdx = idxMap[rawStatus] ?? 0;
                  return (
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:p-4">
                      <div className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        {bn ? 'অর্ডার ট্র্যাকার' : 'Order Status Tracker'}
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {steps.map((st, idx) => {
                          const done = idx <= activeIdx;
                          return (
                            <div key={st.key} className="flex flex-col items-center text-center">
                              <div className="relative flex w-full items-center justify-center">
                                {idx > 0 && (
                                  <div
                                    className={`absolute right-1/2 top-1/2 h-0.5 w-full -translate-y-1/2 ${
                                      idx <= activeIdx ? 'bg-indigo-600' : 'bg-slate-200'
                                    }`}
                                  />
                                )}
                                <div
                                  className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold ${
                                    done
                                      ? 'bg-indigo-600 text-white shadow-xs'
                                      : 'bg-slate-100 text-slate-400 ring-1 ring-slate-200'
                                  }`}
                                >
                                  {done ? '✓' : idx + 1}
                                </div>
                              </div>
                              <span
                                className={`mt-1.5 text-[10px] sm:text-[11px] font-semibold leading-tight ${
                                  done ? 'text-indigo-700' : 'text-slate-400'
                                }`}
                              >
                                {bn ? st.bn : st.en}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-3 gap-2.5 rounded-2xl bg-slate-50 p-3.5 text-xs">
                  <div>
                    <div className="text-[10px] text-slate-400">{bn ? 'মোট বিল' : 'Total Bill'}</div>
                    <div className="mt-0.5 text-base font-extrabold tabular-nums text-slate-900">
                      {formatMoney(detail.invoice.final_total)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-emerald-600">{t('paid')}</div>
                    <div className="mt-0.5 text-base font-extrabold tabular-nums text-emerald-700">
                      {formatMoney(detail.invoice.paid_amount)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-rose-500">{t('due')}</div>
                    <div className="mt-0.5 text-base font-extrabold tabular-nums text-rose-600">
                      {formatMoney(detail.invoice.due_amount)}
                    </div>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200/80">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                      <tr>
                        <th className="px-3.5 py-2.5">{bn ? 'পণ্য' : 'Product'}</th>
                        <th className="px-3 py-2.5 text-right">{bn ? 'পরিমাণ' : 'Qty'}</th>
                        <th className="px-3 py-2.5 text-right">{bn ? 'দর' : 'Unit'}</th>
                        <th className="px-3.5 py-2.5 text-right">{bn ? 'মোট' : 'Total'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detail.items.map((item) => {
                        const vn = String(item.variation_name ?? '').trim();
                        const showVar = vn && vn.toUpperCase() !== 'DUMMY' && vn.toLowerCase() !== 'single';
                        return (
                        <tr key={item.id}>
                          <td className="px-3.5 py-2.5">
                            <div className="font-semibold text-slate-900">
                              {item.is_free_gift && (
                                <span className="mr-1.5 inline-flex rounded bg-emerald-600 px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">
                                  {bn ? 'ফ্রি' : 'FREE'}
                                </span>
                              )}
                              {item.product_name}
                              {showVar && (
                                <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                                  {vn}
                                </span>
                              )}
                            </div>
                            {Number(item.line_discount_amount) > 0 && (
                              <div className="text-[10px] font-medium text-rose-600">
                                {bn ? 'ছাড়:' : 'Disc:'}{' '}
                                {item.line_discount_type === 'percentage'
                                  ? `${item.line_discount_amount}%`
                                  : formatMoney(item.line_discount_amount)}
                              </div>
                            )}
                            {Number(item.quantity_returned) > 0 && (
                              <div className="text-[10px] font-semibold text-amber-700">
                                {bn ? `রিটার্ন: ${Number(item.quantity_returned)}` : `Returned: ${Number(item.quantity_returned)}`}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{Number(item.quantity)}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            {formatMoney(item.unit_price_before_discount || item.unit_price_inc_tax)}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-slate-900">
                            {formatMoney(item.line_total)}
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Full Summary Breakdown */}
                <div className="space-y-1.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
                  {detailCalc.productDiscTotal > 0 && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-500">
                          {bn ? 'পণ্যের মোট দাম' : 'Item Total'}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {formatMoney(detailCalc.itemsGross)}
                        </span>
                      </div>
                      <div className="flex justify-between text-rose-600">
                        <span>{bn ? 'প্রোডাক্ট ডিসকাউন্ট (-)' : 'Product Discount (-)'}</span>
                        <span className="tabular-nums">-{formatMoney(detailCalc.productDiscTotal)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-500">{bn ? 'সাবটোটাল' : 'Subtotal'}</span>
                    <span className="font-semibold tabular-nums">
                      {formatMoney(detail.invoice.total_before_tax)}
                    </span>
                  </div>
                  {detailCalc.orderDiscVal > 0 && (
                    <div className="flex justify-between text-rose-600">
                      <span>
                        {detail.invoice.coupon_code
                          ? bn
                            ? `কুপন ছাড় (${detail.invoice.coupon_code})`
                            : `Coupon (${detail.invoice.coupon_code})`
                          : bn
                            ? 'অর্ডার ডিসকাউন্ট (-)'
                            : 'Order Discount (-)'}
                      </span>
                      <span className="tabular-nums">-{formatMoney(detailCalc.orderDiscVal)}</span>
                    </div>
                  )}
                  {detail.invoice.tax_amount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">{bn ? 'ট্যাক্স (+)' : 'Tax (+)'}</span>
                      <span className="tabular-nums">+{formatMoney(detail.invoice.tax_amount)}</span>
                    </div>
                  )}
                  {(detail.invoice.shipping_charges > 0 || detail.invoice.free_shipping_applied) && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">
                        {bn ? 'ডেলিভারি চার্জ' : 'Delivery Charge'}
                      </span>
                      <span className="tabular-nums">
                        {detail.invoice.free_shipping_applied && detail.invoice.shipping_charges <= 0 ? (
                          <span className="font-extrabold text-emerald-700">
                            {bn ? 'ফ্রি ডেলিভারি!' : 'FREE'}
                          </span>
                        ) : (
                          `+${formatMoney(detail.invoice.shipping_charges)}`
                        )}
                      </span>
                    </div>
                  )}
                  {((detail.invoice.reward_credit_discount ?? 0) > 0 ||
                    (detail.invoice.reward_credit_restored_discount ?? 0) > 0) && (
                    <div className="flex justify-between font-bold text-amber-700">
                      <span>
                        {(detail.invoice.reward_credit_discount ?? 0) > 0
                          ? bn
                            ? `রিওয়ার্ড ক্রেডিট ব্যবহৃত (${detail.invoice.reward_credits_redeemed ?? 0} cr)`
                            : `Reward Credit Used (${detail.invoice.reward_credits_redeemed ?? 0} cr)`
                          : bn
                            ? `রিওয়ার্ড ক্রেডিট ব্যবহৃত (${detail.invoice.reward_credits_restored ?? 0} cr · ফেরতকৃত)`
                            : `Reward Credit Used (${detail.invoice.reward_credits_restored ?? 0} cr · Restored)`}
                      </span>
                      <span className="tabular-nums">
                        -
                        {formatMoney(
                          (detail.invoice.reward_credit_discount ?? 0) > 0
                            ? detail.invoice.reward_credit_discount
                            : detail.invoice.reward_credit_restored_discount
                        )}
                      </span>
                    </div>
                  )}
                  {(detail.invoice.investor_discount_amount ?? 0) > 0 && (
                    <div className="flex justify-between font-bold text-emerald-700">
                      <span>
                        {bn
                          ? `ইনভেস্টর এক্সট্রা ডিসকাউন্ট (${detail.invoice.investor_discount_percent ?? 0}%)`
                          : `Investor Extra Discount (${detail.invoice.investor_discount_percent ?? 0}%)`}
                      </span>
                      <span className="tabular-nums">
                        -{formatMoney(detail.invoice.investor_discount_amount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-slate-200 pt-2.5 text-sm font-extrabold text-slate-900">
                    <span>{bn ? 'সর্বমোট বিল' : 'Total Payable'}</span>
                    <span className="tabular-nums text-indigo-700">
                      {formatMoney(detail.invoice.final_total)}
                    </span>
                  </div>
                  {(detail.invoice.reward_credits_earned ?? 0) > 0 && (
                    <div className="mt-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-center text-[11px] font-bold text-emerald-700">
                      ✨ {bn
                        ? `এই অর্ডারে +${detail.invoice.reward_credits_earned} রিওয়ার্ড ক্রেডিট অর্জিত হয়েছে!`
                        : `Earned +${detail.invoice.reward_credits_earned} reward credits on this order!`}
                    </div>
                  )}
                </div>

                {detail.payments.length > 0 && (
                  <div>
                    <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      {t('paymentHistory')}
                    </h4>
                    <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80">
                      {detail.payments.map((p) => (
                        <div key={p.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                          <div className="flex items-center gap-2.5">
                            <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                              {formatPayMethod(p.method, lang)}
                            </span>
                            <div>
                              {p.payment_ref_no && (
                                <div className="font-mono text-[10px] text-slate-500">
                                  {p.payment_ref_no}
                                </div>
                              )}
                              <div className="text-[10px] text-slate-400">{formatDate(p.paid_on)}</div>
                            </div>
                          </div>
                          <span className="text-sm font-extrabold tabular-nums text-emerald-700">
                            {formatMoney(p.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
