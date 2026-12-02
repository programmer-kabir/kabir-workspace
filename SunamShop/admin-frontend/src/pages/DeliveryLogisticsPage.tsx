import React, { useEffect, useState, useCallback } from 'react';
import {
  Truck,
  MapPin,
  Users,
  Banknote,
  Plus,
  CheckCircle2,
  Printer,
  Trash2,
  Edit3,
  X,
  Phone,
  Power,
} from 'lucide-react';
import { adminFetch, formatBDT } from '../services/api';

export const DeliveryLogisticsPage: React.FC<{ refreshSignal: number }> = ({ refreshSignal }) => {
  const [activeTab, setActiveTab] = useState<'dispatch' | 'zones' | 'riders'>('dispatch');
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [unassignedOrders, setUnassignedOrders] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [riders, setRiders] = useState<any[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Dispatch selections per unassigned order
  const [assignMap, setAssignMap] = useState<Record<number, string>>({});

  // COD settlement receipt modal
  const [receipt, setReceipt] = useState<any | null>(null);

  // New Zone modal
  const [zoneModal, setZoneModal] = useState<any | null>(null);
  const [zoneForm, setZoneForm] = useState({
    zone_name_bn: '',
    zone_name_en: '',
    delivery_charge: '30',
    min_order_amount: '200',
    estimated_delivery_time: '৩০-৪৫ মিনিট',
    is_active: true,
  });

  // New Area inline state per zone
  const [areaModalZoneId, setAreaModalZoneId] = useState<number | null>(null);
  const [areaForm, setAreaForm] = useState({ area_name_bn: '', area_name_en: '', postal_code: '3000' });

  // New Rider modal
  const [riderModalOpen, setRiderModalOpen] = useState(false);
  const [riderForm, setRiderForm] = useState({ full_name: '', phone: '', password: 'RiderPassword123#' });

  const loadAll = useCallback(() => {
    setLoading(true);
    Promise.all([
      adminFetch('/admin/deliveries'),
      adminFetch('/admin/riders'),
      adminFetch('/admin/delivery-zones'),
    ])
      .then(([delRes, ridRes, zoneRes]) => {
        if (delRes.success && delRes.data) {
          setDeliveries(delRes.data.deliveries || []);
          setUnassignedOrders(delRes.data.unassigned_orders || []);
          setSummary(delRes.data.summary || {});
        }
        if (ridRes.success && Array.isArray(ridRes.data)) {
          setRiders(ridRes.data);
        }
        if (zoneRes.success && Array.isArray(zoneRes.data)) {
          setZones(zoneRes.data);
        }
      })
      .finally(() => setLoading(false));
  }, [refreshSignal]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAssignRider = async (orderId: number) => {
    const riderId = Number(assignMap[orderId] || 0);
    if (!riderId) {
      setMsg({ type: 'err', text: 'অনুগ্রহ করে একজন রাইডার নির্বাচন করুন।' });
      return;
    }
    const res = await adminFetch(`/admin/orders/${orderId}/assign-delivery`, {
      method: 'POST',
      body: JSON.stringify({ rider_user_id: riderId }),
    });
    if (res.success) {
      setMsg({ type: 'ok', text: res.message });
      loadAll();
    } else {
      setMsg({ type: 'err', text: res.message });
    }
  };

  const handleSettleDeliveryCod = async (del: any) => {
    const due = Number(del.cash_due || 0);
    if (due <= 0) return;
    const res = await adminFetch(`/admin/deliveries/${del.id}/settle-cod`, {
      method: 'POST',
      body: JSON.stringify({ amount: due }),
    });
    if (res.success) {
      setMsg({ type: 'ok', text: res.message });
      setReceipt({
        receipt_number: res.data.receipt_number,
        rider_name: del.rider_name,
        rider_phone: del.rider_phone,
        amount: res.data.settled_now,
        note: `Order #${del.order_number}`,
        date: new Date().toLocaleString('bn-BD'),
      });
      loadAll();
    } else {
      setMsg({ type: 'err', text: res.message });
    }
  };

  const handleBatchSettleRider = async (rider: any) => {
    const res = await adminFetch(`/admin/riders/${rider.id}/settle-cod`, { method: 'POST' });
    if (res.success) {
      setMsg({ type: 'ok', text: res.message });
      setReceipt({
        receipt_number: res.data.receipt_number,
        rider_name: rider.full_name,
        rider_phone: rider.phone,
        amount: res.data.total_settled_amount,
        note: `${res.data.deliveries_settled} টি ডেলিভারির সমন্বিত ক্যাশ`,
        date: new Date().toLocaleString('bn-BD'),
      });
      loadAll();
    } else {
      setMsg({ type: 'err', text: res.message });
    }
  };

  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    const isEdit = Boolean(zoneModal?.id);
    const url = isEdit ? `/admin/delivery-zones/${zoneModal.id}` : '/admin/delivery-zones';
    const res = await adminFetch(url, {
      method: isEdit ? 'PUT' : 'POST',
      body: JSON.stringify({
        zone_name_bn: zoneForm.zone_name_bn,
        zone_name_en: zoneForm.zone_name_en,
        delivery_charge: Number(zoneForm.delivery_charge),
        min_order_amount: Number(zoneForm.min_order_amount),
        estimated_delivery_time: zoneForm.estimated_delivery_time,
        is_active: zoneForm.is_active ? 1 : 0,
      }),
    });
    if (res.success) {
      setMsg({ type: 'ok', text: res.message });
      setZoneModal(null);
      loadAll();
    } else {
      setMsg({ type: 'err', text: res.message });
    }
  };

  const handleToggleZoneActive = async (zone: any) => {
    const res = await adminFetch(`/admin/delivery-zones/${zone.id}`, {
      method: 'PUT',
      body: JSON.stringify({ is_active: Number(zone.is_active) === 1 ? 0 : 1 }),
    });
    if (res.success) loadAll();
  };

  const handleCreateArea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!areaModalZoneId) return;
    const res = await adminFetch('/admin/delivery-areas', {
      method: 'POST',
      body: JSON.stringify({
        delivery_zone_id: areaModalZoneId,
        ...areaForm,
      }),
    });
    if (res.success) {
      setMsg({ type: 'ok', text: res.message });
      setAreaModalZoneId(null);
      setAreaForm({ area_name_bn: '', area_name_en: '', postal_code: '3000' });
      loadAll();
    } else {
      setMsg({ type: 'err', text: res.message });
    }
  };

  const handleToggleArea = async (area: any) => {
    const res = await adminFetch(`/admin/delivery-areas/${area.id}`, {
      method: 'PUT',
      body: JSON.stringify({ is_active: Number(area.is_active) === 1 ? 0 : 1 }),
    });
    if (res.success) loadAll();
  };

  const handleDeleteArea = async (id: number) => {
    const res = await adminFetch(`/admin/delivery-areas/${id}`, { method: 'DELETE' });
    if (res.success) {
      setMsg({ type: 'ok', text: res.message });
      loadAll();
    }
  };

  const handleCreateRider = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminFetch('/admin/riders', {
      method: 'POST',
      body: JSON.stringify(riderForm),
    });
    if (res.success) {
      setMsg({ type: 'ok', text: res.message });
      setRiderModalOpen(false);
      setRiderForm({ full_name: '', phone: '', password: 'RiderPassword123#' });
      loadAll();
    } else {
      setMsg({ type: 'err', text: res.message });
    }
  };

  const handleToggleRiderStatus = async (rider: any) => {
    const next = rider.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    const res = await adminFetch(`/admin/riders/${rider.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    if (res.success) {
      setMsg({ type: 'ok', text: res.message });
      loadAll();
    }
  };

  const activeRiders = riders.filter((r) => r.status === 'ACTIVE');

  return (
    <div className="p-6 space-y-6">
      {msg && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold print:hidden ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border border-rose-200 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Navigation Sub-tabs */}
      <div className="flex flex-wrap gap-2 print:hidden">
        <button
          type="button"
          onClick={() => setActiveTab('dispatch')}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
            activeTab === 'dispatch'
              ? 'bg-emerald-600 text-white'
              : 'bg-white border border-gray-200 text-gray-700'
          }`}
        >
          <Truck size={15} /> ডিসপ্যাচ ও COD হিসাব ({unassignedOrders.length} অপেক্ষমান)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('zones')}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
            activeTab === 'zones'
              ? 'bg-emerald-600 text-white'
              : 'bg-white border border-gray-200 text-gray-700'
          }`}
        >
          <MapPin size={15} /> ডেলিভারি জোন ও এলাকা ({zones.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('riders')}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 ${
            activeTab === 'riders'
              ? 'bg-emerald-600 text-white'
              : 'bg-white border border-gray-200 text-gray-700'
          }`}
        >
          <Users size={15} /> রাইডার তালিকা ({riders.length})
        </button>
      </div>

      {/* TAB 1: DISPATCH & COD RECONCILIATION */}
      {activeTab === 'dispatch' && (
        <div className="space-y-6 print:hidden">
          {/* COD Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm">
              <span className="text-xs text-gray-500 block">চলমান ডেলিভারি</span>
              <strong className="text-xl font-black font-sans text-blue-700">
                {Number(summary.active_deliveries || 0)}
              </strong>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm">
              <span className="text-xs text-gray-500 block">মোট সংগৃহীত COD</span>
              <strong className="text-xl font-black font-sans text-gray-900">
                {formatBDT(summary.total_collected_cod || 0)}
              </strong>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm">
              <span className="text-xs text-gray-500 block">অফিসে জমা (Settled)</span>
              <strong className="text-xl font-black font-sans text-emerald-700">
                {formatBDT(summary.total_settled_cod || 0)}
              </strong>
            </div>
            <div className="bg-amber-50 rounded-2xl p-4 border border-amber-200 shadow-sm">
              <span className="text-xs text-amber-800 font-bold block">রাইডারের হাতে বকেয়া COD</span>
              <strong className="text-xl font-black font-sans text-amber-700">
                {formatBDT(summary.total_pending_cod || 0)}
              </strong>
            </div>
          </div>

          {/* Rider Cash Due Strip */}
          {riders.some((r) => Number(r.pending_cash_due) > 0) && (
            <div className="bg-white rounded-2xl border border-amber-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <Banknote size={16} className="text-amber-600" /> রাইডার-ভিত্তিক বকেয়া ক্যাশ রিকনসিলিয়েশন
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {riders
                  .filter((r) => Number(r.pending_cash_due) > 0)
                  .map((r) => (
                    <div
                      key={r.id}
                      className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <strong className="text-gray-900 block">{r.full_name}</strong>
                        <span className="font-sans text-gray-600">{r.phone}</span>
                        <span className="block text-amber-800 font-bold mt-0.5 font-sans">
                          বকেয়া: {formatBDT(r.pending_cash_due)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleBatchSettleRider(r)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                      >
                        সব ক্যাশ জমা নিন
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Unassigned Orders Queue */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-bold text-sm text-gray-900">
                রাইডার অ্যাসাইন করার জন্য প্রস্তুত অর্ডারসমূহ
              </h3>
              <span className="text-xs text-gray-500 font-sans">{unassignedOrders.length} orders</span>
            </div>
            {unassignedOrders.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-500">
                অ্যাসাইন করার মতো কোনো অর্ডার অপেক্ষমান নেই।
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {unassignedOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <strong className="font-sans text-sm text-gray-900">#{ord.order_number}</strong>
                      <span className="ml-2 px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 font-sans text-[10px] font-bold">
                        {ord.order_status}
                      </span>
                      <p className="text-gray-600 mt-0.5">
                        {ord.customer_name} ({ord.customer_phone}) • {ord.zone_name_bn}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-sans font-bold text-emerald-700 mr-2">
                        {formatBDT(ord.order_total)} ({ord.payment_method})
                      </span>
                      <select
                        value={assignMap[ord.id] || ''}
                        onChange={(e) => setAssignMap((p) => ({ ...p, [ord.id]: e.target.value }))}
                        className="px-3 py-1.5 border border-gray-200 rounded-xl bg-white text-xs"
                      >
                        <option value="">রাইডার বাছাই...</option>
                        {activeRiders.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.full_name} ({r.phone})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleAssignRider(ord.id)}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                      >
                        অ্যাসাইন করুন
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* All Deliveries & COD Table */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-x-auto">
            <div className="p-4 border-b border-gray-100">
              <h3 className="font-bold text-sm text-gray-900">সব ডেলিভারি ও COD ট্র্যাকিং</h3>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-gray-500">
                  <th className="p-3.5">অর্ডার</th>
                  <th className="p-3.5">রাইডার</th>
                  <th className="p-3.5">এলাকা</th>
                  <th className="p-3.5">ডেলিভারি স্ট্যাটাস</th>
                  <th className="p-3.5">সংগ্রহযোগ্য</th>
                  <th className="p-3.5">সংগৃহীত</th>
                  <th className="p-3.5">অফিসে জমা</th>
                  <th className="p-3.5 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-gray-500">
                      লোড হচ্ছে...
                    </td>
                  </tr>
                ) : deliveries.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-gray-500">
                      এখনও কোনো ডেলিভারি রেকর্ড নেই।
                    </td>
                  </tr>
                ) : (
                  deliveries.map((del) => {
                    const due = Number(del.cash_due || 0);
                    return (
                      <tr key={del.id} className="hover:bg-gray-50">
                        <td className="p-3.5">
                          <strong className="font-sans block">#{del.order_number}</strong>
                          <span className="text-[11px] text-gray-500">{del.customer_name}</span>
                        </td>
                        <td className="p-3.5">
                          <strong className="block">{del.rider_name || 'অনির্ধারিত'}</strong>
                          <span className="text-[11px] text-gray-500 font-sans">{del.rider_phone}</span>
                        </td>
                        <td className="p-3.5">{del.zone_name_bn}</td>
                        <td className="p-3.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold font-sans ${
                              del.status === 'DELIVERED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : del.status === 'FAILED'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {del.status}
                          </span>
                          {del.failure_reason && (
                            <span className="block text-[10px] text-rose-600 mt-0.5">
                              {del.failure_reason}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 font-sans font-bold">{formatBDT(del.cash_to_collect)}</td>
                        <td className="p-3.5 font-sans font-bold text-blue-700">
                          {formatBDT(del.cash_collected)}
                        </td>
                        <td className="p-3.5 font-sans font-bold text-emerald-700">
                          {formatBDT(del.cash_settled)}
                        </td>
                        <td className="p-3.5 text-right">
                          {due > 0 ? (
                            <button
                              type="button"
                              onClick={() => handleSettleDeliveryCod(del)}
                              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
                            >
                              জমা নিন ({formatBDT(due)})
                            </button>
                          ) : del.status === 'DELIVERED' ? (
                            <span className="text-emerald-600 font-bold inline-flex items-center gap-1">
                              <CheckCircle2 size={13} /> সমন্বিত
                            </span>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: DELIVERY ZONES & AREAS */}
      {activeTab === 'zones' && (
        <div className="space-y-4 print:hidden">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-sm text-gray-900">সুনামগঞ্জ ডেলিভারি জোন ও মহল্লা</h3>
            <button
              type="button"
              onClick={() => {
                setZoneModal({});
                setZoneForm({
                  zone_name_bn: '',
                  zone_name_en: '',
                  delivery_charge: '40',
                  min_order_amount: '250',
                  estimated_delivery_time: '৪৫-৬০ মিনিট',
                  is_active: true,
                });
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus size={14} /> নতুন জোন যুক্ত করুন
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {zones.map((z) => (
              <div
                key={z.id}
                className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-3">
                  <div>
                    <h4 className="font-bold text-gray-900 text-sm">{z.zone_name_bn}</h4>
                    <p className="text-[11px] text-gray-500 font-sans">{z.zone_name_en}</p>
                    <div className="flex flex-wrap gap-3 mt-2 text-xs font-sans">
                      <span className="text-emerald-700 font-bold">
                        চার্জ: {formatBDT(z.delivery_charge)}
                      </span>
                      <span className="text-gray-600">
                        মিনিমাম অর্ডার: {formatBDT(z.min_order_amount)}
                      </span>
                      <span className="text-gray-600">সময়: {z.estimated_delivery_time}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setZoneModal(z);
                        setZoneForm({
                          zone_name_bn: z.zone_name_bn,
                          zone_name_en: z.zone_name_en,
                          delivery_charge: String(z.delivery_charge),
                          min_order_amount: String(z.min_order_amount),
                          estimated_delivery_time: z.estimated_delivery_time,
                          is_active: Number(z.is_active) === 1,
                        });
                      }}
                      className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700"
                      title="সম্পাদনা"
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleZoneActive(z)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                        Number(z.is_active) === 1
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      <Power size={12} />
                      {Number(z.is_active) === 1 ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <strong className="text-gray-700">
                      এলাকা / পাড়া / মহল্লা ({(z.areas || []).length})
                    </strong>
                    <button
                      type="button"
                      onClick={() => setAreaModalZoneId(z.id)}
                      className="text-emerald-700 font-bold hover:underline inline-flex items-center gap-1"
                    >
                      <Plus size={13} /> নতুন পাড়া যুক্ত
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(z.areas || []).map((a: any) => (
                      <div
                        key={a.id}
                        className={`px-2.5 py-1.5 rounded-xl border text-xs flex items-center gap-2 ${
                          Number(a.is_active) === 1
                            ? 'bg-emerald-50/60 border-emerald-200 text-gray-800'
                            : 'bg-gray-100 border-gray-200 text-gray-400 line-through'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleArea(a)}
                          title="সক্রিয়/নিষ্ক্রিয় টগল"
                        >
                          {a.area_name_bn}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteArea(a.id)}
                          className="text-rose-500 hover:text-rose-700"
                          title="মুছুন"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: RIDERS MANAGEMENT */}
      {activeTab === 'riders' && (
        <div className="space-y-4 print:hidden">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-sm text-gray-900">ডেলিভারি স্টাফ / রাইডার তালিকা</h3>
            <button
              type="button"
              onClick={() => setRiderModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus size={14} /> নতুন রাইডার যুক্ত করুন
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-gray-500">
                  <th className="p-3.5">রাইডার নাম</th>
                  <th className="p-3.5">মোবাইল</th>
                  <th className="p-3.5">চলমান ডেলিভারি</th>
                  <th className="p-3.5">মোট ডেলিভার্ড</th>
                  <th className="p-3.5">বকেয়া COD</th>
                  <th className="p-3.5">স্ট্যাটাস</th>
                  <th className="p-3.5 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {riders.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="p-3.5 font-bold text-gray-900">{r.full_name}</td>
                    <td className="p-3.5 font-sans">
                      <a href={`tel:${r.phone}`} className="text-emerald-700 inline-flex items-center gap-1">
                        <Phone size={12} /> {r.phone}
                      </a>
                    </td>
                    <td className="p-3.5 font-sans font-bold">{r.active_deliveries_count}</td>
                    <td className="p-3.5 font-sans font-bold">{r.completed_deliveries_count}</td>
                    <td className="p-3.5 font-sans font-black text-amber-700">
                      {formatBDT(r.pending_cash_due)}
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold font-sans ${
                          r.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleRiderStatus(r)}
                        className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-100 text-xs font-bold"
                      >
                        {r.status === 'ACTIVE' ? 'সাসপেন্ড করুন' : 'সক্রিয় করুন'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable COD Settlement Receipt Modal */}
      {receipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 print:static print:bg-white">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4 print:shadow-none">
            <div className="flex justify-between items-start border-b border-gray-100 pb-3">
              <div>
                <h3 className="font-black text-base text-gray-900">COD ক্যাশ জমার রসিদ</h3>
                <p className="text-xs text-gray-500 font-sans">#{receipt.receipt_number}</p>
              </div>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="p-1 text-gray-400 hover:text-gray-700 print:hidden"
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-2 text-xs bg-slate-50 p-4 rounded-2xl">
              <div className="flex justify-between">
                <span>রাইডার:</span>
                <strong>{receipt.rider_name} ({receipt.rider_phone})</strong>
              </div>
              <div className="flex justify-between">
                <span>বিবরণ:</span>
                <strong>{receipt.note}</strong>
              </div>
              <div className="flex justify-between">
                <span>তারিখ ও সময়:</span>
                <span>{receipt.date}</span>
              </div>
              <div className="flex justify-between text-base font-black text-emerald-700 border-t border-gray-200 pt-2">
                <span>অফিসে গৃহীত মোট টাকা:</span>
                <span className="font-sans">{formatBDT(receipt.amount)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Printer size={14} /> রসিদ প্রিন্ট করুন
              </button>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Zone Add/Edit Modal */}
      {zoneModal !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 print:hidden">
          <form
            onSubmit={handleSaveZone}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4"
          >
            <h3 className="font-bold text-base text-gray-900">
              {zoneModal.id ? 'জোন সম্পাদনা করুন' : 'নতুন ডেলিভারি জোন'}
            </h3>
            <input
              required
              placeholder="জোনের বাংলা নাম"
              value={zoneForm.zone_name_bn}
              onChange={(e) => setZoneForm({ ...zoneForm, zone_name_bn: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
            />
            <input
              required
              placeholder="Zone English Name"
              value={zoneForm.zone_name_en}
              onChange={(e) => setZoneForm({ ...zoneForm, zone_name_en: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-sans"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-gray-600 block mb-1">ডেলিভারি ফি (৳)</label>
                <input
                  type="number"
                  required
                  value={zoneForm.delivery_charge}
                  onChange={(e) => setZoneForm({ ...zoneForm, delivery_charge: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-sans"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-gray-600 block mb-1">সর্বনিম্ন অর্ডার (৳)</label>
                <input
                  type="number"
                  required
                  value={zoneForm.min_order_amount}
                  onChange={(e) => setZoneForm({ ...zoneForm, min_order_amount: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-sans"
                />
              </div>
            </div>
            <input
              placeholder="আনুমানিক সময় (যেমন: ৩০-৪৫ মিনিট)"
              value={zoneForm.estimated_delivery_time}
              onChange={(e) => setZoneForm({ ...zoneForm, estimated_delivery_time: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setZoneModal(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                সংরক্ষণ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Area Modal */}
      {areaModalZoneId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 print:hidden">
          <form
            onSubmit={handleCreateArea}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-6 space-y-3"
          >
            <h3 className="font-bold text-base text-gray-900">নতুন পাড়া / মহল্লা যুক্ত করুন</h3>
            <input
              required
              placeholder="বাংলা নাম (যেমন: কালীবাড়ি রোড)"
              value={areaForm.area_name_bn}
              onChange={(e) => setAreaForm({ ...areaForm, area_name_bn: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
            />
            <input
              required
              placeholder="English Name (e.g. Kalibari Road)"
              value={areaForm.area_name_en}
              onChange={(e) => setAreaForm({ ...areaForm, area_name_en: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-sans"
            />
            <input
              placeholder="পোস্টাল কোড (3000)"
              value={areaForm.postal_code}
              onChange={(e) => setAreaForm({ ...areaForm, postal_code: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-sans"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAreaModalZoneId(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                যুক্ত করুন
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Rider Modal */}
      {riderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 print:hidden">
          <form
            onSubmit={handleCreateRider}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-6 space-y-3"
          >
            <h3 className="font-bold text-base text-gray-900">নতুন ডেলিভারি রাইডার রেজিস্ট্রেশন</h3>
            <input
              required
              placeholder="রাইডারের পুরো নাম"
              value={riderForm.full_name}
              onChange={(e) => setRiderForm({ ...riderForm, full_name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
            />
            <input
              required
              placeholder="মোবাইল নম্বর (017XXXXXXXX)"
              value={riderForm.phone}
              onChange={(e) => setRiderForm({ ...riderForm, phone: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-sans"
            />
            <input
              required
              placeholder="পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)"
              value={riderForm.password}
              onChange={(e) => setRiderForm({ ...riderForm, password: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-sans"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRiderModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                রাইডার তৈরি করুন
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
