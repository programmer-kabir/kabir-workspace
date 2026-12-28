import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, ShoppingCart } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { ReceiptPrintModal, type PrintableSaleDetail } from '../../components/print/ReceiptPrintModal';
import { matchPaymentAccountId, usePaymentAccounts } from '../accounts/usePaymentAccounts';
import { OnlineOrderActionModals } from './online-orders/OnlineOrderActionModals';
import { OnlineOrderApproveModal } from './online-orders/OnlineOrderApproveModal';
import { OnlineOrderCard } from './online-orders/OnlineOrderCard';
import {
  CHECKOUT_METHODS,
  type OnlineOrderRow,
  type TaxRateOption,
} from './online-orders/onlineOrdersTypes';

export function OnlineOrdersPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'cancelled'>('all');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [approveOrder, setApproveOrder] = useState<OnlineOrderRow | null>(null);
  const [discType, setDiscType] = useState<'fixed' | 'percentage'>('fixed');
  const [discAmount, setDiscAmount] = useState('0');
  const [taxId, setTaxId] = useState('');
  const [shippingCharges, setShippingCharges] = useState('0');
  const [paidMode, setPaidMode] = useState<'full' | 'due' | 'custom'>('full');
  const [paidAmount, setPaidAmount] = useState('0');
  const [payMethod, setPayMethod] = useState('cash');
  const [payAccountId, setPayAccountId] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');

  const [collectOrder, setCollectOrder] = useState<OnlineOrderRow | null>(null);
  const [collectAmount, setCollectAmount] = useState('0');
  const [collectMethod, setCollectMethod] = useState('cash');
  const [collectAccountId, setCollectAccountId] = useState('');
  const [collectRef, setCollectRef] = useState('');
  const [collectNote, setCollectNote] = useState('');
  const { data: paymentAccounts = [] } = usePaymentAccounts();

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
      void qc.invalidateQueries({ queryKey: ['admin-payment-accounts'] });
      void qc.invalidateQueries({ queryKey: ['admin-payment-accounts-active'] });
      void qc.invalidateQueries({ queryKey: ['admin-cash-flow'] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard-totals'] });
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
    const initMethod = pref && CHECKOUT_METHODS.some(([k]) => k === pref) ? pref : 'cash';
    setPayMethod(initMethod);
    setPayAccountId(matchPaymentAccountId(paymentAccounts, initMethod));
    setPayRef(order.preferred_payment_ref ?? '');
    setPayNote('');
    setModalError(null);
    setMsg(null);
  };

  const openCollectModal = (order: OnlineOrderRow) => {
    setCollectOrder(order);
    setCollectAmount(order.due_amount.toFixed(2));
    const pref = order.preferred_payment_method;
    const initMethod = pref && CHECKOUT_METHODS.some(([k]) => k === pref) ? pref : 'cash';
    setCollectMethod(initMethod);
    setCollectAccountId(matchPaymentAccountId(paymentAccounts, initMethod));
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
    // Turned off per official agreement Clause 9
    const invDisc = 0;
    const rcDisc = Math.min(netBeforeInv, Math.max(0, Number(approveOrder.reward_credit_discount ?? 0)));
    const finalTotal = Math.ceil(Math.max(0, Math.round((netBeforeInv - rcDisc) * 100) / 100));
    return { subTotal, orderDisc, taxAmt, ship, invDisc, rcDisc, finalTotal };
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
            <OnlineOrderCard
              key={order.id}
              order={order}
              pending={actionMutation.isPending}
              onApprove={openApproveModal}
              onReject={(o) => {
                setModalError(null);
                setRejectTarget(o);
              }}
              onCollect={openCollectModal}
              onPrint={(id) => void openPrint(id)}
              onUpdateShipping={(id, shippingStatus) =>
                actionMutation.mutate({ id, action: 'update_shipping', shipping_status: shippingStatus })
              }
            />
          ))}
        </div>
      )}

      <OnlineOrderApproveModal
        approveOrder={approveOrder}
        onClose={() => setApproveOrder(null)}
        modalError={modalError}
        taxRates={taxRates}
        discType={discType}
        setDiscType={setDiscType}
        discAmount={discAmount}
        setDiscAmount={setDiscAmount}
        shippingCharges={shippingCharges}
        setShippingCharges={setShippingCharges}
        taxId={taxId}
        setTaxId={setTaxId}
        approveSummary={approveSummary}
        paidMode={paidMode}
        setPaidMode={setPaidMode}
        paidAmount={paidAmount}
        setPaidAmount={setPaidAmount}
        payMethod={payMethod}
        setPayMethod={(m) => {
          setPayMethod(m);
          setPayAccountId(matchPaymentAccountId(paymentAccounts, m));
        }}
        payAccountId={payAccountId}
        setPayAccountId={setPayAccountId}
        paymentAccounts={paymentAccounts}
        payRef={payRef}
        setPayRef={setPayRef}
        payNote={payNote}
        setPayNote={setPayNote}
        effectivePaidAmount={effectivePaidAmount}
        pending={actionMutation.isPending}
        onConfirm={(payload) => actionMutation.mutate(payload)}
      />

      <OnlineOrderActionModals
        modalError={modalError}
        pending={actionMutation.isPending}
        collectOrder={collectOrder}
        onCloseCollect={() => setCollectOrder(null)}
        collectMethod={collectMethod}
        setCollectMethod={(m) => {
          setCollectMethod(m);
          setCollectAccountId(matchPaymentAccountId(paymentAccounts, m));
        }}
        collectAccountId={collectAccountId}
        setCollectAccountId={setCollectAccountId}
        paymentAccounts={paymentAccounts}
        collectAmount={collectAmount}
        setCollectAmount={setCollectAmount}
        collectRef={collectRef}
        setCollectRef={setCollectRef}
        collectNote={collectNote}
        setCollectNote={setCollectNote}
        onConfirmCollect={(payload) => actionMutation.mutate(payload)}
        rejectTarget={rejectTarget}
        onCloseReject={() => setRejectTarget(null)}
        onConfirmReject={(id) => actionMutation.mutate({ id, action: 'reject' })}
      />

      <ReceiptPrintModal open={printOpen} onClose={() => setPrintOpen(false)} invoices={printDocs} />
    </div>
  );
}
