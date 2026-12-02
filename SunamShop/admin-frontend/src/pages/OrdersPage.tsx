import React, { useEffect, useState, useCallback } from 'react';
import {
  Search,
  Eye,
  Scale,
  Printer,
  X,
  CheckCircle2,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { adminFetch, formatBDT } from '../services/api';

const STATUS_TRANSITIONS: Record<string, string[]> = {
  NEW: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['SOURCING', 'PACKING', 'CANCELLED'],
  SOURCING: ['PACKING', 'CANCELLED'],
  PACKING: ['READY_FOR_DELIVERY', 'CANCELLED'],
  READY_FOR_DELIVERY: ['OUT_FOR_DELIVERY', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
  REFUNDED: [],
};

const STATUS_TABS = [
  'ALL',
  'NEW',
  'CONFIRMED',
  'SOURCING',
  'PACKING',
  'READY_FOR_DELIVERY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
];

export const OrdersPage: React.FC<{ initialSearch?: string; refreshSignal: number }> = ({
  initialSearch = '',
  refreshSignal,
}) => {
  const [orders, setOrders] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState(initialSearch);
  const [loading, setLoading] = useState(true);

  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [scaleWeights, setScaleWeights] = useState<Record<number, string>>({});
  const [riders, setRiders] = useState<any[]>([]);
  const [selectedRiderId, setSelectedRiderId] = useState<string>('');
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminFetch('/admin/riders').then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setRiders(res.data.filter((r: any) => r.status === 'ACTIVE'));
      }
    });
  }, [refreshSignal]);

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  const loadOrders = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter !== 'ALL') params.set('status', statusFilter);
    if (search.trim()) params.set('search', search.trim());

    adminFetch(`/admin/orders?${params.toString()}`)
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setOrders(res.data);
        }
      })
      .finally(() => setLoading(false));
  }, [statusFilter, search, refreshSignal]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openOrderDetail = async (orderId: number) => {
    setActionMsg(null);
    const res = await adminFetch(`/admin/orders/${orderId}`);
    if (res.success && res.data) {
      setSelectedOrder(res.data);
      const weights: Record<number, string> = {};
      (res.data.items || []).forEach((it: any) => {
        if (Number(it.is_variable_weight) === 1) {
          weights[it.id] = String(it.actual_quantity ?? it.ordered_quantity);
        }
      });
      setScaleWeights(weights);
      setSelectedRiderId(res.data.delivery?.rider_user_id ? String(res.data.delivery.rider_user_id) : '');
    }
  };

  const handleAssignRider = async () => {
    if (!selectedOrder || !selectedRiderId) return;
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await adminFetch(`/admin/orders/${selectedOrder.id}/assign-delivery`, {
        method: 'POST',
        body: JSON.stringify({ rider_user_id: Number(selectedRiderId) }),
      });
      if (res.success) {
        setActionMsg({ type: 'ok', text: res.message });
        await openOrderDetail(selectedOrder.id);
        loadOrders();
      } else {
        setActionMsg({ type: 'err', text: res.message });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!selectedOrder) return;
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await adminFetch(`/admin/orders/${selectedOrder.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.success) {
        setActionMsg({ type: 'ok', text: res.message });
        await openOrderDetail(selectedOrder.id);
        loadOrders();
      } else {
        setActionMsg({ type: 'err', text: res.message });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveWeights = async () => {
    if (!selectedOrder) return;
    const entries = Object.entries(scaleWeights).map(([id, val]) => ({
      order_item_id: Number(id),
      actual_quantity: Number(val),
    }));
    if (entries.length === 0) return;

    setBusy(true);
    setActionMsg(null);
    try {
      const res = await adminFetch(`/admin/orders/${selectedOrder.id}/record-weight`, {
        method: 'PATCH',
        body: JSON.stringify({ items: entries }),
      });
      if (res.success) {
        setActionMsg({
          type: 'ok',
          text:
            res.data?.weight_approval_status === 'PENDING_CUSTOMER'
              ? 'ওজন +১০% সীমা ছাড়িয়েছে — গ্রাহকের অনুমোদনের জন্য পাঠানো হয়েছে!'
              : `প্রকৃত ওজন সংরক্ষিত হয়েছে। নতুন বিল: ${formatBDT(res.data?.final_adjusted_amount)}`,
        });
        await openOrderDetail(selectedOrder.id);
        loadOrders();
      } else {
        setActionMsg({ type: 'err', text: res.message });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRefund = async () => {
    if (!selectedOrder) return;
    const amt = prompt('রিফান্ডের পরিমাণ (BDT) লিখুন:', String(selectedOrder.final_adjusted_amount || selectedOrder.total_amount));
    if (!amt) return;
    const reason = prompt('রিফান্ডের কারণ লিখুন:', 'Customer return / damaged item');
    if (!reason) return;

    setBusy(true);
    try {
      const res = await adminFetch(`/admin/orders/${selectedOrder.id}/refund`, {
        method: 'POST',
        body: JSON.stringify({ refund_amount: Number(amt), reason }),
      });
      if (res.success) {
        setActionMsg({ type: 'ok', text: res.message });
        await openOrderDetail(selectedOrder.id);
        loadOrders();
      } else {
        setActionMsg({ type: 'err', text: res.message });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-6">
      {/* Status Tabs & Search */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs space-y-4 print:hidden">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition font-sans ${
                statusFilter === st
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadOrders();
          }}
          className="relative max-w-md"
        >
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="অর্ডার #, গ্রাহকের নাম বা ফোন দিয়ে খুঁজুন..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-emerald-500"
          />
          <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
        </form>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden print:hidden">
        {loading ? (
          <div className="p-12 flex justify-center text-emerald-600">
            <Loader2 size={28} className="animate-spin" />
          </div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center text-xs text-gray-500">কোনো অর্ডার পাওয়া যায়নি।</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold">
                <tr>
                  <th className="p-4">অর্ডার নম্বর</th>
                  <th className="p-4">গ্রাহক ও ফোন</th>
                  <th className="p-4">ডেলিভারি জোন</th>
                  <th className="p-4">মোট বিল</th>
                  <th className="p-4">স্ট্যাটাস</th>
                  <th className="p-4 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-gray-50/70">
                    <td className="p-4 font-sans font-bold text-gray-900">
                      #{ord.order_number}
                      {Number(ord.has_variable_weight_items) === 1 && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">
                          ⚖️ ওজনযোগ্য
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      <strong className="block text-gray-900">{ord.customer_name}</strong>
                      <span className="text-gray-500 font-sans">{ord.customer_phone}</span>
                    </td>
                    <td className="p-4 text-gray-600">{ord.zone_name_bn}</td>
                    <td className="p-4 font-sans font-bold text-gray-900">
                      {formatBDT(ord.final_adjusted_amount || ord.total_amount)}
                    </td>
                    <td className="p-4">
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] font-sans">
                        {ord.order_status}
                      </span>
                      {ord.weight_approval_status === 'PENDING_CUSTOMER' && (
                        <span className="block text-[10px] text-amber-700 font-bold mt-1">
                          ⏳ ওজন অনুমোদন বাকি
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <button
                        type="button"
                        onClick={() => openOrderDetail(ord.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white font-bold inline-flex items-center gap-1 transition"
                      >
                        <Eye size={13} /> অপারেশনস
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Detail & Operations Modal (Print-Friendly Memo Included) */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 print:static print:bg-white print:p-0">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6 print:shadow-none print:max-h-none">
            <div className="flex items-start justify-between border-b border-gray-100 pb-4">
              <div>
                <h2 className="text-xl font-black text-gray-900 font-sans">
                  অর্ডার মেমো #{selectedOrder.order_number}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  সুনাম শপ (SUNAM SHOP) — সুনামগঞ্জ সদর • হেল্পলাইন: 01700-000000
                </p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Printer size={14} /> প্রিন্ট ক্যাশ মেমো
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="p-2 text-gray-400 hover:text-gray-700 rounded-xl"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {actionMsg && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold print:hidden ${
                  actionMsg.type === 'ok'
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border border-rose-200 text-rose-700'
                }`}
              >
                {actionMsg.text}
              </div>
            )}

            {/* Customer & Address Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 p-4 rounded-2xl text-xs">
              <div>
                <strong className="text-gray-900 block">গ্রাহক: {selectedOrder.customer_name}</strong>
                <span className="font-sans text-gray-600 block">{selectedOrder.customer_phone}</span>
                <span className="text-gray-600 block mt-1">
                  {selectedOrder.zone_name_bn} — {selectedOrder.delivery_address}
                </span>
              </div>
              <div className="sm:text-right">
                <span className="block">
                  স্ট্যাটাস: <strong className="font-sans">{selectedOrder.order_status}</strong>
                </span>
                <span className="block">
                  পেমেন্ট: <strong className="font-sans">{selectedOrder.payment_method} ({selectedOrder.payment_status})</strong>
                </span>
                <span className="block font-sans font-black text-base text-emerald-700 mt-1">
                  মোট: {formatBDT(selectedOrder.final_adjusted_amount || selectedOrder.total_amount)}
                </span>
              </div>
            </div>

            {/* Rider Dispatch Assignment */}
            <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
              <div>
                <strong className="text-blue-950 block">ডেলিভারি রাইডার অ্যাসাইনমেন্ট:</strong>
                {selectedOrder.delivery?.rider_name ? (
                  <span className="text-blue-800 font-sans">
                    বর্তমান রাইডার: <strong>{selectedOrder.delivery.rider_name}</strong> ({selectedOrder.delivery.rider_phone}) —{' '}
                    <strong className="uppercase">{selectedOrder.delivery.status}</strong>
                  </span>
                ) : (
                  <span className="text-blue-700">এখনও কোনো রাইডার অ্যাসাইন করা হয়নি।</span>
                )}
              </div>
              {!['CANCELLED', 'REFUNDED', 'DELIVERED'].includes(selectedOrder.order_status) && (
                <div className="flex items-center gap-2">
                  <select
                    value={selectedRiderId}
                    onChange={(e) => setSelectedRiderId(e.target.value)}
                    className="px-3 py-1.5 border border-blue-200 rounded-xl bg-white text-xs"
                  >
                    <option value="">রাইডার বাছাই...</option>
                    {riders.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.full_name} ({r.phone})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busy || !selectedRiderId}
                    onClick={handleAssignRider}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold"
                  >
                    অ্যাসাইন করুন
                  </button>
                </div>
              )}
            </div>

            {/* Status Transitions */}
            <div className="space-y-2 print:hidden">
              <label className="text-xs font-bold text-gray-700 block">অর্ডার স্ট্যাটাস পরিবর্তন:</label>
              <div className="flex flex-wrap gap-2">
                {(STATUS_TRANSITIONS[selectedOrder.order_status] || []).map((nextSt) => (
                  <button
                    key={nextSt}
                    type="button"
                    disabled={busy}
                    onClick={() => handleStatusChange(nextSt)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold font-sans transition ${
                      nextSt === 'CANCELLED'
                        ? 'bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white border border-rose-200'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    ➜ {nextSt}
                  </button>
                ))}
                {selectedOrder.order_status === 'DELIVERED' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRefund}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 inline-flex items-center gap-1"
                  >
                    <RotateCcw size={13} /> রিফান্ড প্রসেস করুন
                  </button>
                )}
              </div>
            </div>

            {/* Items & Digital Scale Weight Entry */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-gray-900">পণ্য তালিকা ও ডিজিটাল স্কেল ওজন</h3>
                {Object.keys(scaleWeights).length > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveWeights}
                    className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 print:hidden"
                  >
                    <Scale size={14} /> স্কেল ওজন সেভ করুন
                  </button>
                )}
              </div>

              <div className="divide-y divide-gray-100 border border-gray-200 rounded-2xl overflow-hidden text-xs">
                {(selectedOrder.items || []).map((item: any) => (
                  <div key={item.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <strong className="text-gray-900 block">{item.product_name_bn}</strong>
                      <span className="text-gray-500 font-sans">
                        অর্ডার: {item.ordered_quantity} {item.unit} × {formatBDT(item.unit_price_snapshot)}
                      </span>
                    </div>

                    <div className="flex items-center gap-4">
                      {Number(item.is_variable_weight) === 1 && (
                        <div className="flex items-center gap-1.5 print:hidden">
                          <span className="text-amber-700 font-bold">প্রকৃত ওজন:</span>
                          <input
                            type="number"
                            step="0.05"
                            min="0.1"
                            value={scaleWeights[item.id] ?? ''}
                            onChange={(e) =>
                              setScaleWeights((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            className="w-20 px-2 py-1 border border-amber-300 rounded-lg font-sans font-bold text-center"
                          />
                        </div>
                      )}
                      <span className="font-black font-sans text-gray-900">
                        {formatBDT(item.final_line_total || item.line_total)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-between items-center text-xs text-gray-500 border-t border-gray-100 pt-4">
              <span>ডেলিভারি চার্জ: {formatBDT(selectedOrder.delivery_fee)}</span>
              <span className="font-bold text-gray-900 flex items-center gap-1">
                <CheckCircle2 size={14} className="text-emerald-600" /> ক্যাশ অন ডেলিভারি
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
