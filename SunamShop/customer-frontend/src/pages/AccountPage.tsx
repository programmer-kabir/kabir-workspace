import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  User as UserIcon,
  Package,
  MapPin,
  LogOut,
  Plus,
  Trash2,
  RotateCcw,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { DeliveryZone, Order, UserAddress } from '@/types';
import { fetchApi, formatBDT } from '@/lib/api';

export default function AccountPage() {
  const { user, token, isHydrated, openAuthModal, logout } = useAuth();
  const { addItem, openDrawer } = useCart();

  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [loading, setLoading] = useState(false);

  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('বাসা (Home)');
  const [addrZoneId, setAddrZoneId] = useState<number>(1);
  const [addrDetails, setAddrDetails] = useState('');
  const [addrLandmark, setAddrLandmark] = useState('');

  useEffect(() => {
    fetchApi<DeliveryZone[]>('/delivery-zones').then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setZones(res.data);
        if (res.data[0]) setAddrZoneId(res.data[0].id);
      }
    });
  }, []);

  const loadAccountData = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [ordRes, addrRes] = await Promise.all([
        fetchApi<Order[]>('/orders/my-orders'),
        fetchApi<UserAddress[]>('/account/addresses'),
      ]);
      if (ordRes.success && Array.isArray(ordRes.data)) setOrders(ordRes.data);
      if (addrRes.success && Array.isArray(addrRes.data)) setAddresses(addrRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadAccountData();
    }
  }, [token]);

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetchApi('/account/addresses', {
      method: 'POST',
      body: JSON.stringify({
        address_label: addrLabel,
        delivery_zone_id: addrZoneId,
        address_details: addrDetails,
        landmark: addrLandmark,
        is_default: addresses.length === 0,
      }),
    });
    if (res.success) {
      setAddrDetails('');
      setAddrLandmark('');
      setShowAddrForm(false);
      loadAccountData();
    }
  };

  const handleDeleteAddress = async (id: number) => {
    const res = await fetchApi(`/account/addresses/${id}`, { method: 'DELETE' });
    if (res.success) {
      setAddresses((prev) => prev.filter((a) => a.id !== id));
    }
  };

  const handleReorder = (order: Order) => {
    if (!order.items || order.items.length === 0) return;
    order.items.forEach((item) => {
      addItem(
        {
          product_id: item.product_id,
          slug: '',
          name_bn: item.product_name_bn,
          name_en: item.product_name_en,
          unit: item.unit,
          unit_price: Number(item.unit_price_snapshot),
          quantity: Number(item.ordered_quantity),
          sourcing_type: item.sourcing_type,
          is_variable_weight: Boolean(item.is_variable_weight),
          weight_tolerance_percentage: Number(item.weight_tolerance_percent) || 10,
          image_url: null,
        },
        false
      );
    });
    openDrawer();
  };

  if (!isHydrated) {
    return <div className="py-16 text-center text-sm text-gray-500">লোড হচ্ছে...</div>;
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-10 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-store-primary mx-auto flex items-center justify-center">
            <UserIcon size={32} />
          </div>
          <h1 className="text-2xl font-black text-gray-900">আপনার অ্যাকাউন্ট</h1>
          <p className="text-xs text-gray-500 leading-relaxed">
            আপনার অর্ডারের ইতিহাস, সংরক্ষিত ঠিকানা এবং এক ক্লিকে পুনরায় অর্ডার সুবিধা পেতে লগইন করুন।
          </p>
          <button
            type="button"
            onClick={openAuthModal}
            className="px-8 py-3.5 bg-store-primary hover:bg-store-primaryHover text-white font-bold text-xs sm:text-sm rounded-full shadow-md transition"
          >
            লগইন / রেজিস্ট্রেশন করুন
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1720px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-store-primary flex items-center justify-center">
            <UserIcon size={28} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-gray-900">{user.full_name}</h1>
            <p className="text-xs text-gray-500 font-sans">
              মোবাইল: {user.phone} • {user.role_display || user.role_name}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="px-5 py-2.5 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold flex items-center gap-2 transition"
        >
          <LogOut size={14} /> লগআউট করুন
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-5">
          <h2 className="font-bold text-lg text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
            <Package size={18} className="text-store-primary" />
            <span>আমার অর্ডার ইতিহাস ({orders.length})</span>
          </h2>

          {loading ? (
            <div className="py-10 flex justify-center text-store-primary">
              <Loader2 size={24} className="animate-spin" />
            </div>
          ) : orders.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-xs text-gray-500">আপনি এখনো কোনো অর্ডার করেননি।</p>
              <Link
                to="/products"
                className="inline-block px-5 py-2 bg-store-primary text-white text-xs font-bold rounded-full"
              >
                পণ্য ব্রাউজ করুন
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="p-4 rounded-2xl border border-gray-100 bg-[#F9FBFA] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="text-sm font-sans text-gray-900">#{order.order_number}</strong>
                      <span className="block text-[11px] text-gray-500">
                        {new Date(order.created_at).toLocaleString('bn-BD')}
                      </span>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-emerald-100 text-store-primary text-[11px] font-bold">
                      {order.order_status}
                    </span>
                  </div>

                  <div className="text-xs text-gray-600 flex flex-wrap justify-between gap-2 pt-2 border-t border-gray-200/70">
                    <span>পণ্য: {order.items?.length || 0} টি</span>
                    <strong className="text-gray-900 font-sans">মোট: {formatBDT(order.total_amount)}</strong>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      to={`/orders/${encodeURIComponent(order.order_number)}/track`}
                      className="px-4 py-2 rounded-full bg-white border border-gray-200 hover:border-store-primary text-xs font-bold text-gray-800 inline-flex items-center gap-1"
                    >
                      <span>ট্র্যাক করুন</span>
                      <ArrowRight size={13} />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleReorder(order)}
                      className="px-4 py-2 rounded-full bg-emerald-50 hover:bg-emerald-100 text-store-primary text-xs font-bold inline-flex items-center gap-1"
                    >
                      <RotateCcw size={13} /> পুনরায় অর্ডার (Reorder)
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h2 className="font-bold text-lg text-gray-900 flex items-center gap-2">
              <MapPin size={18} className="text-store-primary" />
              <span>সংরক্ষিত ঠিকানা</span>
            </h2>
            <button
              type="button"
              onClick={() => setShowAddrForm(!showAddrForm)}
              className="px-3 py-1.5 rounded-full bg-emerald-50 text-store-primary text-xs font-bold flex items-center gap-1"
            >
              <Plus size={14} /> নতুন ঠিকানা
            </button>
          </div>

          {showAddrForm && (
            <form onSubmit={handleSaveAddress} className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-3 text-xs">
              <input
                type="text"
                required
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                placeholder="লেবেল (যেমন: বাসা / অফিস)"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none"
              />
              <select
                value={addrZoneId}
                onChange={(e) => setAddrZoneId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.zone_name_bn}
                  </option>
                ))}
              </select>
              <textarea
                required
                rows={2}
                value={addrDetails}
                onChange={(e) => setAddrDetails(e.target.value)}
                placeholder="বিস্তারিত ঠিকানা (মহল্লা, বাসা/রোড নং)"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none"
              />
              <input
                type="text"
                value={addrLandmark}
                onChange={(e) => setAddrLandmark(e.target.value)}
                placeholder="ল্যান্ডমার্ক (ঐচ্ছিক)"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none"
              />
              <button
                type="submit"
                className="w-full py-2.5 bg-store-primary text-white font-bold rounded-full"
              >
                ঠিকানা সেভ করুন
              </button>
            </form>
          )}

          {addresses.length === 0 ? (
            <p className="text-xs text-gray-500 py-4 text-center">
              কোনো ঠিকানা সংরক্ষিত নেই। চেকআউটে সময় বাঁচাতে ঠিকানা যোগ করুন।
            </p>
          ) : (
            <div className="space-y-3">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="p-4 rounded-2xl border border-gray-100 bg-[#F9FBFA] flex items-start justify-between gap-3 text-xs"
                >
                  <div>
                    <strong className="text-gray-900 block">{addr.address_label}</strong>
                    <span className="text-store-primary font-semibold block text-[11px]">
                      {addr.zone_name_bn}
                    </span>
                    <p className="text-gray-600 mt-1">{addr.address_details}</p>
                    {addr.landmark && <span className="text-gray-400">({addr.landmark})</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr.id)}
                    className="p-1.5 text-gray-400 hover:text-rose-500 transition"
                    title="মুছে ফেলুন"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
