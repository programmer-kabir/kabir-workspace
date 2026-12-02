import React, { useEffect, useState, useCallback } from 'react';
import {
  Phone,
  MapPin,
  Package,
  Truck,
  CheckCircle2,
  XCircle,
  RefreshCw,
  LogOut,
  Banknote,
  ChevronDown,
  ChevronUp,
  Loader2,
  Clock,
} from 'lucide-react';
import { AdminUser } from '../context/AdminAuthContext';
import { adminFetch, formatBDT } from '../services/api';

interface RiderPortalProps {
  user: AdminUser;
  onLogout: () => void;
}

const FAILURE_PRESETS = [
  'গ্রাহক ফোন রিসিভ করেননি',
  'বাসা/ঠিকানা বন্ধ পাওয়া গেছে',
  'গ্রাহক ডেলিভারি নিতে অস্বীকৃতি জানিয়েছেন',
  'ঠিকানা অস্পষ্ট বা এলাকায় পাওয়া যায়নি',
];

export const RiderPortal: React.FC<RiderPortalProps> = ({ user, onLogout }) => {
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'DELIVERED' | 'FAILED' | 'ALL'>('ACTIVE');
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Delivery complete modal
  const [deliverModal, setDeliverModal] = useState<any | null>(null);
  const [cashInput, setCashInput] = useState('');
  const [deliverNotes, setDeliverNotes] = useState('');

  // Failure modal
  const [failModal, setFailModal] = useState<any | null>(null);
  const [failReason, setFailReason] = useState(FAILURE_PRESETS[0]);

  const loadDeliveries = useCallback(() => {
    setLoading(true);
    adminFetch(`/rider/deliveries?status=${statusFilter}`)
      .then((res) => {
        if (res.success && res.data) {
          setDeliveries(res.data.deliveries || []);
          setSummary(res.data.summary || {});
        }
      })
      .finally(() => setLoading(false));
  }, [statusFilter]);

  useEffect(() => {
    loadDeliveries();
  }, [loadDeliveries]);

  const updateDeliveryStatus = async (
    deliveryId: number,
    payload: { status: string; cash_collected?: number; failure_reason?: string; notes?: string }
  ) => {
    setBusyId(deliveryId);
    setMsg(null);
    try {
      const res = await adminFetch(`/rider/deliveries/${deliveryId}/status`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      if (res.success) {
        setMsg({ type: 'ok', text: res.message });
        setDeliverModal(null);
        setFailModal(null);
        loadDeliveries();
      } else {
        setMsg({ type: 'err', text: res.message });
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 pb-12">
      {/* Top Mobile Rider Header */}
      <header className="bg-emerald-800 text-white px-4 py-4 shadow-md sticky top-0 z-30">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
              <Truck size={20} />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-black truncate">{user.full_name}</h1>
              <p className="text-[11px] text-emerald-100 font-sans truncate">
                সুনাম শপ রাইডার পোর্টাল • {user.phone}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={loadDeliveries}
              title="রিফ্রেশ"
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition"
            >
              <RefreshCw size={16} />
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="লগআউট"
              className="px-3 py-2 rounded-xl bg-rose-600/90 hover:bg-rose-700 text-xs font-bold flex items-center gap-1.5 transition"
            >
              <LogOut size={14} /> লগআউট
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 pt-5 space-y-4">
        {/* Rider Summary Cards */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white rounded-2xl p-3.5 border border-gray-200 shadow-sm text-center">
            <span className="text-[11px] text-gray-500 font-bold block">চলমান ডেলিভারি</span>
            <strong className="text-xl font-black text-amber-600 font-sans">
              {Number(summary.active_count || 0)}
            </strong>
          </div>
          <div className="bg-white rounded-2xl p-3.5 border border-gray-200 shadow-sm text-center">
            <span className="text-[11px] text-gray-500 font-bold block">আজ ডেলিভার্ড</span>
            <strong className="text-xl font-black text-emerald-700 font-sans">
              {Number(summary.delivered_today || 0)}
            </strong>
          </div>
          <div className="bg-white rounded-2xl p-3.5 border border-emerald-200 shadow-sm text-center bg-emerald-50/40">
            <span className="text-[11px] text-emerald-800 font-bold block">হাতে নগদ (COD)</span>
            <strong className="text-lg font-black text-emerald-700 font-sans">
              {formatBDT(summary.cash_in_hand || 0)}
            </strong>
          </div>
        </div>

        {msg && (
          <div
            className={`p-3 rounded-2xl text-xs font-semibold ${
              msg.type === 'ok'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border border-rose-200 text-rose-700'
            }`}
          >
            {msg.text}
          </div>
        )}

        {/* Filter Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            { id: 'ACTIVE', label: 'চলমান কাজ' },
            { id: 'DELIVERED', label: 'ডেলিভার্ড' },
            { id: 'FAILED', label: 'ব্যর্থ' },
            { id: 'ALL', label: 'সবগুলো' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                statusFilter === tab.id
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'bg-white text-gray-600 border border-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Deliveries List */}
        {loading ? (
          <div className="bg-white rounded-2xl p-10 text-center text-xs text-gray-500 border border-gray-200">
            <Loader2 size={20} className="animate-spin mx-auto mb-2 text-emerald-600" />
            আপনার ডেলিভারি তালিকা লোড হচ্ছে...
          </div>
        ) : deliveries.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center text-xs text-gray-500 border border-gray-200">
            এই ক্যাটাগরিতে আপনার নামে কোনো ডেলিভারি অ্যাসাইন করা নেই।
          </div>
        ) : (
          <div className="space-y-4">
            {deliveries.map((del) => {
              const isExpanded = expandedId === del.id;
              const isDone = del.status === 'DELIVERED';
              const isFailed = del.status === 'FAILED';
              const isPickedUp = del.status === 'PICKED_UP' || del.status === 'IN_TRANSIT';
              const cashDue = Number(del.cash_to_collect || 0);

              return (
                <div
                  key={del.id}
                  className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden"
                >
                  <div className="p-4 sm:p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-black text-sm text-gray-900 font-sans block">
                          #{del.order_number}
                        </span>
                        <span className="text-[11px] text-gray-500 flex items-center gap-1 mt-0.5">
                          <Clock size={12} /> অর্ডার স্টেজ: <strong className="font-sans">{del.order_status}</strong>
                        </span>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-bold font-sans ${
                          isDone
                            ? 'bg-emerald-100 text-emerald-800'
                            : isFailed
                            ? 'bg-rose-100 text-rose-700'
                            : isPickedUp
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {del.status}
                      </span>
                    </div>

                    {/* Customer & Address */}
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <strong className="text-gray-900 text-sm block">{del.customer_name}</strong>
                          <span className="text-gray-600 font-sans">{del.customer_phone}</span>
                        </div>
                        <a
                          href={`tel:${del.customer_phone}`}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-sm flex-shrink-0"
                        >
                          <Phone size={14} /> কল করুন
                        </a>
                      </div>

                      <div className="flex items-start gap-1.5 text-gray-700 pt-1 border-t border-slate-200">
                        <MapPin size={14} className="text-emerald-700 flex-shrink-0 mt-0.5" />
                        <span>
                          <strong>{del.zone_name_bn}</strong> — {del.delivery_address}
                        </span>
                      </div>

                      {del.customer_notes && (
                        <p className="text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200">
                          গ্রাহকের নোট: {del.customer_notes}
                        </p>
                      )}
                    </div>

                    {/* Cash Collection Box */}
                    <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs">
                      <div className="flex items-center gap-2 text-emerald-900 font-bold">
                        <Banknote size={16} className="text-emerald-700" />
                        <span>
                          {del.payment_method === 'COD' && cashDue > 0
                            ? 'গ্রাহক থেকে সংগ্রহযোগ্য (COD):'
                            : 'পেমেন্ট অবস্থা:'}
                        </span>
                      </div>
                      <strong className="font-sans text-base font-black text-emerald-700">
                        {del.payment_method === 'COD' && cashDue > 0
                          ? formatBDT(del.cash_to_collect)
                          : `PAID (${del.payment_method})`}
                      </strong>
                    </div>

                    {isDone && (
                      <div className="text-[11px] text-gray-600 flex justify-between px-1">
                        <span>সংগৃহীত ক্যাশ: <strong className="font-sans">{formatBDT(del.cash_collected)}</strong></span>
                        <span>অফিসে জমা: <strong className="font-sans">{formatBDT(del.cash_settled)}</strong></span>
                      </div>
                    )}

                    {isFailed && del.failure_reason && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                        ব্যর্থতার কারণ: {del.failure_reason}
                      </div>
                    )}

                    {/* Expandable Items */}
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : del.id)}
                      className="w-full py-2 px-3 rounded-xl bg-gray-50 hover:bg-gray-100 text-xs font-bold text-gray-700 flex items-center justify-between"
                    >
                      <span className="flex items-center gap-1.5">
                        <Package size={14} className="text-emerald-700" />
                        পণ্য তালিকা ({(del.items || []).length} টি আইটেম)
                      </span>
                      {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>

                    {isExpanded && (
                      <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl px-3 text-xs">
                        {(del.items || []).map((it: any) => (
                          <div key={it.id} className="py-2 flex justify-between gap-2">
                            <span>
                              {it.product_name_bn} ({it.actual_quantity ?? it.ordered_quantity} {it.unit})
                            </span>
                            <strong className="font-sans">
                              {formatBDT(it.final_line_total || it.line_total)}
                            </strong>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Rider Action Buttons */}
                    {!isDone && (
                      <div className="pt-2 flex flex-wrap gap-2">
                        {!isPickedUp && (
                          <button
                            type="button"
                            disabled={busyId === del.id}
                            onClick={() => updateDeliveryStatus(del.id, { status: 'PICKED_UP' })}
                            className="flex-1 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                          >
                            <Truck size={15} /> পণ্য পিকআপ করেছি
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busyId === del.id}
                          onClick={() => {
                            setDeliverModal(del);
                            setCashInput(String(del.cash_to_collect || '0'));
                            setDeliverNotes('');
                          }}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                        >
                          <CheckCircle2 size={15} /> ডেলিভারি সম্পন্ন
                        </button>

                        <button
                          type="button"
                          disabled={busyId === del.id}
                          onClick={() => {
                            setFailModal(del);
                            setFailReason(FAILURE_PRESETS[0]);
                          }}
                          className="py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center justify-center gap-1 transition"
                        >
                          <XCircle size={15} /> ব্যর্থ
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Complete Delivery + Collect Cash Modal */}
      {deliverModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-6 space-y-4">
            <h3 className="font-bold text-base text-gray-900">
              ডেলিভারি সম্পন্ন নিশ্চিত করুন (#{deliverModal.order_number})
            </h3>

            <div>
              <label className="text-xs font-bold text-gray-700 block mb-1">
                গ্রাহকের কাছ থেকে সংগৃহীত নগদ টাকা (৳)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max={Number(deliverModal.cash_to_collect || 0)}
                value={cashInput}
                onChange={(e) => setCashInput(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-emerald-300 rounded-xl text-sm font-black font-sans text-emerald-700"
              />
              <span className="text-[11px] text-gray-500 block mt-1 font-sans">
                নির্ধারিত COD পরিমাণ: {formatBDT(deliverModal.cash_to_collect)}
              </span>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-700 block mb-1">রাইডার নোট (ঐচ্ছিক)</label>
              <input
                type="text"
                value={deliverNotes}
                onChange={(e) => setDeliverNotes(e.target.value)}
                placeholder="যেমন: গ্রাহকের হাতে বুঝিয়ে দেওয়া হয়েছে"
                className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeliverModal(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={busyId === deliverModal.id}
                onClick={() =>
                  updateDeliveryStatus(deliverModal.id, {
                    status: 'DELIVERED',
                    cash_collected: Number(cashInput || 0),
                    notes: deliverNotes,
                  })
                }
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                ক্যাশ ও ডেলিভারি কনফার্ম
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delivery Failed Modal */}
      {failModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-6 space-y-4">
            <h3 className="font-bold text-base text-rose-700">
              ডেলিভারি ব্যর্থ রিপোর্ট (#{failModal.order_number})
            </h3>

            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-700 block">কারণ নির্বাচন করুন বা লিখুন:</label>
              <div className="flex flex-wrap gap-1.5">
                {FAILURE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setFailReason(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] border ${
                      failReason === preset
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-gray-50 text-gray-700 border-gray-200'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={failReason}
                onChange={(e) => setFailReason(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFailModal(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={busyId === failModal.id || !failReason.trim()}
                onClick={() =>
                  updateDeliveryStatus(failModal.id, {
                    status: 'FAILED',
                    failure_reason: failReason.trim(),
                  })
                }
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                ব্যর্থ হিসেবে সংরক্ষণ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
