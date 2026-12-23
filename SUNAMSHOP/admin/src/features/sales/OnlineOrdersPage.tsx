import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  Check,
  ExternalLink,
  PackageCheck,
  Printer,
  Search,
  ShoppingCart,
  Truck,
  X,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Modal } from '../../components/ui/Modal';
import { paymentMethodLabel } from '../../lib/sales-constants';
import { ReceiptPrintModal, type PrintableSaleDetail } from '../../components/print/ReceiptPrintModal';

interface OnlineOrderItem {
  id: number;
  product_name: string;
  sku: string;
  quantity: string;
  unit_price_inc_tax: string;
  line_total: string;
}

interface OnlineOrderPayment {
  id: number;
  amount: string;
  method: string;
  payment_ref_no: string | null;
  paid_on: string;
  note: string | null;
}

interface OnlineOrderRow {
  id: number;
  contact_id: number | null;
  invoice_no: string;
  transaction_date: string;
  status: 'draft' | 'final' | 'cancelled';
  payment_status: 'paid' | 'partial' | 'due';
  shipping_status: string | null;
  total_before_tax: number;
  discount_type: 'fixed' | 'percentage' | null;
  discount_amount: number;
  tax_id: number | null;
  tax_amount: number;
  shipping_charges: number;
  investor_discount_percent: number;
  investor_discount_amount: number;
  final_total: number;
  paid_amount: number;
  due_amount: number;
  is_approved_investor: boolean;
  preferred_payment_method: string | null;
  preferred_payment_ref: string | null;
  shipping_details: string | null;
  additional_notes: string | null;
  customer_name: string | null;
  customer_mobile: string | null;
  item_count: number;
  items: OnlineOrderItem[];
  payments: OnlineOrderPayment[];
}

interface TaxRateOption {
  id: number;
  name: string;
  amount: string;
}

const CHECKOUT_METHODS: [string, string][] = [
  ['cash', 'ক্যাশ (Cash)'],
  ['bkash', 'বিকাশ (bKash)'],
  ['nagad', 'নগদ (Nagad)'],
  ['bank_transfer', 'ব্যাংক ট্রান্সফার'],
  ['card', 'কার্ড (Card)'],
];

function fmt(n: number): string {
  return `৳ ${Number(n || 0).toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function OnlineOrdersPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'cancelled'>('all');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Approve & Checkout modal state
  const [approveOrder, setApproveOrder] = useState<OnlineOrderRow | null>(null);
  const [discType, setDiscType] = useState<'fixed' | 'percentage'>('fixed');
  const [discAmount, setDiscAmount] = useState('0');
  const [taxId, setTaxId] = useState('');
  const [shippingCharges, setShippingCharges] = useState('0');
  const [paidMode, setPaidMode] = useState<'full' | 'due' | 'custom'>('full');
  const [paidAmount, setPaidAmount] = useState('0');
  const [payMethod, setPayMethod] = useState('cash');
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');

  // Collect Payment modal state
  const [collectOrder, setCollectOrder] = useState<OnlineOrderRow | null>(null);
  const [collectAmount, setCollectAmount] = useState('0');
  const [collectMethod, setCollectMethod] = useState('cash');
  const [collectRef, setCollectRef] = useState('');
  const [collectNote, setCollectNote] = useState('');

  // Print receipt modal
  const [printDocs, setPrintDocs] = useState<PrintableSaleDetail[]>([]);
  const [printOpen, setPrintOpen] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<OnlineOrderRow | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-online-orders', statusFilter, search],
    queryFn: () => {
      const qs = new URLSearchParams({
        ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
        ...(search ? { search } : {}),
      });
      return apiRequest<{ orders: OnlineOrderRow[]; tax_rates: TaxRateOption[] }>(
        `/sales/online-orders.php?${qs.toString()}`
      );
    },
  });

  const orders = data?.orders ?? [];
  const taxRates = data?.tax_rates ?? [];

  const actionMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest<{ message: string }>('/sales/online-orders.php', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setMsg({ type: 'ok', text: res.message });
      setModalError(null);
      setApproveOrder(null);
      setCollectOrder(null);
      setRejectTarget(null);
      void qc.invalidateQueries({ queryKey: ['admin-online-orders'] });
      void qc.invalidateQueries({ queryKey: ['admin-sales-list'] });
      void qc.invalidateQueries({ queryKey: ['admin-shipments'] });
    },
    onError: (err) => {
      const errText = err instanceof Error ? err.message : 'Action failed.';
      setMsg({ type: 'err', text: errText });
      setModalError(errText);
    },
  });

  const openApproveModal = (order: OnlineOrderRow) => {
    setApproveOrder(order);
    setDiscType(order.discount_type === 'percentage' ? 'percentage' : 'fixed');
    setDiscAmount(String(order.discount_amount || 0));
    setTaxId(order.tax_id ? String(order.tax_id) : '');
    setShippingCharges(String(order.shipping_charges || 0));
    setPaidMode('full');
    setPaidAmount(order.final_total.toFixed(2));
    const pref = order.preferred_payment_method;
    setPayMethod(pref && CHECKOUT_METHODS.some(([k]) => k === pref) ? pref : 'cash');
    setPayRef(order.preferred_payment_ref ?? '');
    setPayNote('');
    setModalError(null);
    setMsg(null);
  };

  const openCollectModal = (order: OnlineOrderRow) => {
    setCollectOrder(order);
    setCollectAmount(order.due_amount.toFixed(2));
    const pref = order.preferred_payment_method;
    setCollectMethod(pref && CHECKOUT_METHODS.some(([k]) => k === pref) ? pref : 'cash');
    setCollectRef(order.preferred_payment_ref ?? '');
    setCollectNote('');
    setModalError(null);
    setMsg(null);
  };

  const openPrint = async (id: number) => {
    try {
      const detail = await apiRequest<PrintableSaleDetail>(`/sales/show?id=${id}`);
      setPrintDocs([detail]);
      setPrintOpen(true);
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load invoice.' });
    }
  };

  const approveSummary = useMemo(() => {
    if (!approveOrder) {
      return { subTotal: 0, orderDisc: 0, taxAmt: 0, ship: 0, invDisc: 0, finalTotal: 0 };
    }
    const subTotal = approveOrder.items.reduce(
      (s, it) => s + Number(it.quantity) * Number(it.unit_price_inc_tax),
      0
    );
    const dVal = Math.max(0, Number(discAmount || 0));
    const orderDisc =
      discType === 'percentage' ? subTotal * (Math.min(100, dVal) / 100) : Math.min(subTotal, dVal);
    const taxable = Math.max(0, subTotal - orderDisc);
    const taxObj = taxRates.find((t) => String(t.id) === taxId);
    const taxAmt = taxable * ((taxObj ? Number(taxObj.amount) : 0) / 100);
    const ship = Math.max(0, Number(shippingCharges || 0));
    const netBeforeInv = Math.max(0, taxable + taxAmt + ship);
    const invDisc = approveOrder.is_approved_investor ? Math.round(netBeforeInv * 0.02 * 100) / 100 : 0;
    const finalTotal = Math.ceil(Math.max(0, Math.round((netBeforeInv - invDisc) * 100) / 100));
    return { subTotal, orderDisc, taxAmt, ship, invDisc, finalTotal };
  }, [approveOrder, discType, discAmount, taxId, taxRates, shippingCharges]);

  const effectivePaidAmount =
    paidMode === 'full' ? approveSummary.finalTotal : paidMode === 'due' ? 0 : Math.max(0, Number(paidAmount || 0));

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <ShoppingCart className="h-5 w-5 text-indigo-600" />
            Online Orders (User Portal)
          </h1>
          <p className="text-xs text-slate-500">
            Approve করার সময় ডিসকাউন্ট, শিপিং, ট্যাক্স ও পেমেন্ট মেথড (Cash / bKash / Nagad / Due) সেভ হবে এবং স্টক অটো কমবে।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'pending', 'approved', 'cancelled'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search invoice, customer, mobile..."
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500"
        />
      </div>

      {msg && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            msg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {isLoading ? (
        <div className="py-10 text-center text-sm text-slate-500">Loading online orders...</div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No online orders found.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-slate-900">
                      #{order.invoice_no}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                        order.status === 'draft'
                          ? 'bg-amber-100 text-amber-800'
                          : order.status === 'final'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {order.status === 'draft' ? 'Pending Approval' : order.status}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                        order.payment_status === 'paid'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : order.payment_status === 'partial'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {order.payment_status}
                    </span>
                    {order.shipping_status && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium capitalize text-slate-600">
                        {order.shipping_status}
                      </span>
                    )}
                    {order.preferred_payment_method && (
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 border border-indigo-200">
                        Prefers: {paymentMethodLabel(order.preferred_payment_method)}
                        {order.preferred_payment_ref ? ` (${order.preferred_payment_ref})` : ''}
                      </span>
                    )}
                    {order.is_approved_investor && (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                        ★ Investor (2%)
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {order.customer_name || 'Customer'} ({order.customer_mobile || 'N/A'}) ·{' '}
                    {order.transaction_date}
                  </div>
                  {(order.shipping_details || order.additional_notes) && (
                    <div className="mt-1 text-xs text-slate-600">
                      {order.shipping_details ? `Address: ${order.shipping_details}` : ''}{' '}
                      {order.additional_notes ? `· Note: ${order.additional_notes}` : ''}
                    </div>
                  )}
                  {order.payments.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {order.payments.map((p) => (
                        <span
                          key={p.id}
                          className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          {paymentMethodLabel(p.method)}: {fmt(Number(p.amount))}
                          {p.payment_ref_no ? ` · ${p.payment_ref_no}` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="mr-3 text-right">
                    <div className="text-xs text-slate-400">Total</div>
                    <div className="text-lg font-extrabold text-slate-900">
                      {fmt(order.final_total)}
                    </div>
                    {order.discount_amount > 0 && (
                      <div className="text-[10px] font-medium text-rose-600">
                        Order Disc:{' '}
                        {order.discount_type === 'percentage'
                          ? `${order.discount_amount}%`
                          : fmt(order.discount_amount)}
                      </div>
                    )}
                    {order.shipping_charges > 0 && (
                      <div className="text-[10px] text-slate-500">
                        Shipping: +{fmt(order.shipping_charges)}
                      </div>
                    )}
                    {(order.investor_discount_amount ?? 0) > 0 && (
                      <div className="text-[10px] font-semibold text-emerald-700">
                        Investor {order.investor_discount_percent ?? 2}% off (-{fmt(order.investor_discount_amount)})
                      </div>
                    )}
                    {order.status === 'final' && order.due_amount > 0 && (
                      <div className="text-[10px] font-bold text-rose-600">
                        Due: {fmt(order.due_amount)}
                      </div>
                    )}
                  </div>

                  {order.status === 'draft' && (
                    <>
                      <button
                        type="button"
                        disabled={actionMutation.isPending}
                        onClick={() => openApproveModal(order)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve & Checkout
                      </button>
                      <Link
                        to={`/sells/${order.id}/edit`}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        title="Open in full Add Sale editor"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Edit
                      </Link>
                      <button
                        type="button"
                        disabled={actionMutation.isPending}
                        onClick={() => {
                          setModalError(null);
                          setRejectTarget(order);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </>
                  )}

                  {order.status === 'final' && (
                    <>
                      {order.due_amount > 0 && (
                        <button
                          type="button"
                          onClick={() => openCollectModal(order)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                        >
                          <Banknote className="h-3.5 w-3.5" />
                          Collect Payment
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void openPrint(order.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Print
                      </button>
                      {order.shipping_status !== 'delivered' ? (
                        <button
                          type="button"
                          disabled={actionMutation.isPending}
                          onClick={() => actionMutation.mutate({ id: order.id, action: 'deliver' })}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                          <Truck className="h-3.5 w-3.5" />
                          Mark Delivered
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <PackageCheck className="h-4 w-4" />
                          Delivered
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-400">
                    <tr>
                      <th className="py-1">Product</th>
                      <th className="py-1 text-right">Qty</th>
                      <th className="py-1 text-right">Price</th>
                      <th className="py-1 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {order.items.map((it) => (
                      <tr key={it.id}>
                        <td className="py-1.5 font-medium text-slate-800">
                          {it.product_name}{' '}
                          <span className="text-slate-400">({it.sku})</span>
                        </td>
                        <td className="py-1.5 text-right">{Number(it.quantity)}</td>
                        <td className="py-1.5 text-right">৳ {Number(it.unit_price_inc_tax)}</td>
                        <td className="py-1.5 text-right font-semibold">৳ {it.line_total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Approve & Checkout Modal */}
      <Modal
        open={Boolean(approveOrder)}
        onClose={() => setApproveOrder(null)}
        title={approveOrder ? `Approve & Checkout — #${approveOrder.invoice_no}` : 'Approve'}
        maxWidth="max-w-lg"
      >
        {approveOrder && (
          <div className="space-y-4 text-xs">
            {modalError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {modalError}
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Order Discount</label>
                <div className="flex gap-1.5">
                  <select
                    value={discType}
                    onChange={(e) => setDiscType(e.target.value as 'fixed' | 'percentage')}
                    className="rounded-xl border border-slate-200 px-2 py-2 bg-white"
                  >
                    <option value="fixed">৳ Fixed</option>
                    <option value="percentage">% Pct</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discAmount}
                    onChange={(e) => setDiscAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">Shipping Charge (৳)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={shippingCharges}
                  onChange={(e) => setShippingCharges(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-slate-700">Order Tax (Optional)</label>
                <select
                  value={taxId}
                  onChange={(e) => setTaxId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                >
                  <option value="">None</option>
                  {taxRates.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.name} ({tr.amount}%)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-semibold">{fmt(approveSummary.subTotal)}</span>
              </div>
              {approveSummary.orderDisc > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Order Discount (-)</span>
                  <span>-{fmt(approveSummary.orderDisc)}</span>
                </div>
              )}
              {approveSummary.taxAmt > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Tax (+)</span>
                  <span>+{fmt(approveSummary.taxAmt)}</span>
                </div>
              )}
              {approveSummary.ship > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Shipping (+)</span>
                  <span>+{fmt(approveSummary.ship)}</span>
                </div>
              )}
              {approveSummary.invDisc > 0 && (
                <div className="flex justify-between font-semibold text-emerald-700">
                  <span>Investor Extra Discount (2%)</span>
                  <span>-{fmt(approveSummary.invDisc)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
                <span>Final Payable</span>
                <span className="text-indigo-700">{fmt(approveSummary.finalTotal)}</span>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">Payment</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPaidMode('full')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      paidMode === 'full' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    Full Paid
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaidMode('due')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      paidMode === 'due' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    Due Only
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaidMode('custom');
                      setPaidAmount(approveSummary.finalTotal.toFixed(2));
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      paidMode === 'custom' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    Partial
                  </button>
                </div>
              </div>

              {paidMode !== 'due' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Payment Method</label>
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                    >
                      {CHECKOUT_METHODS.map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Paid Amount (৳)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={paidMode === 'full'}
                      value={paidMode === 'full' ? approveSummary.finalTotal.toFixed(2) : paidAmount}
                      onChange={(e) => setPaidAmount(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">TxID / Ref (Optional)</label>
                    <input
                      type="text"
                      value={payRef}
                      onChange={(e) => setPayRef(e.target.value)}
                      placeholder="bKash / Bank ref..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Note (Optional)</label>
                    <input
                      type="text"
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                      placeholder="Payment note..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              <Link
                to={`/sells/${approveOrder.id}/edit`}
                className="text-[11px] font-semibold text-indigo-600 hover:underline"
              >
                Need product-level edits? Open in Add Sale →
              </Link>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setApproveOrder(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={actionMutation.isPending}
                  onClick={() =>
                    actionMutation.mutate({
                      id: approveOrder.id,
                      action: 'approve',
                      discount_type: discType,
                      discount_amount: Number(discAmount || 0),
                      tax_id: taxId ? Number(taxId) : null,
                      shipping_charges: Number(shippingCharges || 0),
                      paid_amount: effectivePaidAmount,
                      payment_method: payMethod,
                      payment_ref_no: payRef,
                      payment_note: payNote,
                    })
                  }
                  className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {actionMutation.isPending ? 'Saving...' : 'Confirm & Deduct Stock'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Collect Payment Modal */}
      <Modal
        open={Boolean(collectOrder)}
        onClose={() => setCollectOrder(null)}
        title={collectOrder ? `Collect Payment — #${collectOrder.invoice_no}` : 'Collect Payment'}
        maxWidth="max-w-md"
      >
        {collectOrder && (
          <div className="space-y-3 text-xs">
            {modalError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {modalError}
              </div>
            )}
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex justify-between font-semibold text-amber-900">
              <span>Current Due</span>
              <span>{fmt(collectOrder.due_amount)}</span>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Payment Method</label>
              <select
                value={collectMethod}
                onChange={(e) => setCollectMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                {CHECKOUT_METHODS.map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Amount (৳)</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={collectAmount}
                onChange={(e) => setCollectAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">TxID / Ref (Optional)</label>
              <input
                type="text"
                value={collectRef}
                onChange={(e) => setCollectRef(e.target.value)}
                placeholder="bKash / Bank ref..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Note (Optional)</label>
              <input
                type="text"
                value={collectNote}
                onChange={(e) => setCollectNote(e.target.value)}
                placeholder="Payment note..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCollectOrder(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionMutation.isPending}
                onClick={() =>
                  actionMutation.mutate({
                    id: collectOrder.id,
                    action: 'collect_payment',
                    paid_amount: Number(collectAmount || 0),
                    payment_method: collectMethod,
                    payment_ref_no: collectRef,
                    payment_note: collectNote,
                  })
                }
                className="rounded-xl bg-amber-500 px-4 py-2 font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
              >
                {actionMutation.isPending ? 'Saving...' : 'Save Payment'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reject Confirmation Modal */}
      <Modal
        open={rejectTarget !== null}
        onClose={() => setRejectTarget(null)}
        title="Confirm Reject Order"
        maxWidth="max-w-md"
      >
        {rejectTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Are you sure you want to reject order #{rejectTarget.invoice_no}?
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionMutation.isPending}
                onClick={() => actionMutation.mutate({ id: rejectTarget.id, action: 'reject' })}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                Yes, Reject
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ReceiptPrintModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        invoices={printDocs}
      />
    </div>
  );
}
