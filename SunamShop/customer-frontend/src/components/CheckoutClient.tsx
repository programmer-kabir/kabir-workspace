import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Phone,
  User,
  Truck,
  Banknote,
  Scale,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShoppingBag,
} from 'lucide-react';
import { DeliveryZone, Order, UserAddress } from '@/types';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { fetchApi, formatBDT } from '@/lib/api';

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ss-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function CheckoutClient({ zones }: { zones: DeliveryZone[] }) {
  const navigate = useNavigate();
  const { items, isHydrated, subtotal, hasVariableWeightItems, clearCart, location, setLocation } =
    useCart();
  const { user, token, openAuthModal } = useAuth();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState<number>(zones[0]?.id || 1);
  const [selectedAreaName, setSelectedAreaName] = useState<string>(
    zones[0]?.areas?.[0]?.area_name_bn || ''
  );
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [weightConfirmed, setWeightConfirmed] = useState(true);
  const [savedAddresses, setSavedAddresses] = useState<UserAddress[]>([]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());

  useEffect(() => {
    if (zones.length > 0 && !zones.some((z) => z.id === selectedZoneId)) {
      setSelectedZoneId(zones[0].id);
      setSelectedAreaName(zones[0].areas?.[0]?.area_name_bn || '');
    }
  }, [zones, selectedZoneId]);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.full_name || '');
      setCustomerPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    if (isHydrated && location.zoneId && zones.length > 0) {
      const matchedZone = zones.find((z) => z.id === location.zoneId);
      if (matchedZone) {
        setSelectedZoneId(matchedZone.id);
        if (location.areaName) {
          setSelectedAreaName(location.areaName);
        }
      }
    }
  }, [isHydrated, location.zoneId, location.areaName, zones]);

  useEffect(() => {
    if (!token) {
      setSavedAddresses([]);
      return;
    }
    fetchApi<UserAddress[]>('/account/addresses').then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setSavedAddresses(res.data);
      }
    });
  }, [token]);

  const activeZone = zones.find((z) => z.id === selectedZoneId) || zones[0];
  const deliveryFee = activeZone ? Number(activeZone.delivery_charge) : 30;
  const minOrderAmount = activeZone ? Number(activeZone.min_order_amount) : 200;
  const isBelowMinOrder = subtotal < minOrderAmount;
  const grandTotal = subtotal + deliveryFee;

  const handleZoneChange = (zone: DeliveryZone) => {
    setSelectedZoneId(zone.id);
    const firstArea = zone.areas?.[0]?.area_name_bn || '';
    setSelectedAreaName(firstArea);
    setLocation(zone.id, firstArea);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (items.length === 0) {
      setError('আপনার কার্ট খালি রয়েছে।');
      return;
    }

    if (isBelowMinOrder) {
      setError(
        `এই জোনে সর্বনিম্ন অর্ডার ${formatBDT(minOrderAmount)} হতে হবে। অনুগ্রহ করে আরও কিছু পণ্য যোগ করুন।`
      );
      return;
    }

    if (hasVariableWeightItems && !weightConfirmed) {
      setError('মাছ/মাংসের ±১০% ওজন পরিবর্তনের শর্তে সম্মতি দিন।');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetchApi<Order>('/orders', {
        method: 'POST',
        headers: {
          'Idempotency-Key': idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          delivery_zone_id: selectedZoneId,
          area_name: selectedAreaName,
          delivery_address: deliveryAddress.trim(),
          payment_method: 'COD',
          customer_notes: customerNotes.trim(),
          variable_weight_confirmed: weightConfirmed,
          items: items.map((item) => ({
            product_id: item.product_id,
            variant_id: item.variant_id || null,
            quantity: item.quantity,
          })),
        }),
      });

      if (res.success && res.data?.order_number) {
        clearCart();
        idempotencyKeyRef.current = createIdempotencyKey();
        navigate(`/orders/${encodeURIComponent(res.data.order_number)}/track?new=1`);
      } else {
        setError(res.message || 'অর্ডার প্লেস করতে সমস্যা হয়েছে। তথ্যগুলো যাচাই করে আবার চেষ্টা করুন।');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isHydrated) {
    return <div className="py-16 text-center text-sm text-gray-500">চেকআউট প্রস্তুত হচ্ছে...</div>;
  }

  if (items.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-gray-100 p-14 text-center space-y-4 shadow-sm max-w-xl mx-auto my-8">
        <div className="w-20 h-20 rounded-full bg-emerald-50 text-store-primary mx-auto flex items-center justify-center">
          <ShoppingBag size={36} />
        </div>
        <h2 className="text-xl font-bold text-gray-900">চেকআউটের জন্য কার্টে কোনো পণ্য নেই</h2>
        <p className="text-xs text-gray-500">অর্ডার করতে প্রথমে পণ্য কার্টে যোগ করুন।</p>
        <Link
          to="/products"
          className="inline-block px-7 py-3 bg-store-primary text-white text-xs font-bold rounded-full"
        >
          পণ্য দেখুন
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 space-y-6">
        {!user && (
          <div className="bg-emerald-50 border border-emerald-200/80 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-emerald-900 font-medium">
              আগে থেকেই অ্যাকাউন্ট থাকলে লগইন করুন, অথবা <strong>লগইন ছাড়াই গেস্ট হিসেবে</strong> অর্ডার করুন।
            </span>
            <button
              type="button"
              onClick={openAuthModal}
              className="px-4 py-1.5 bg-store-primary text-white font-bold rounded-full hover:bg-store-primaryHover transition"
            >
              লগইন করুন
            </button>
          </div>
        )}

        {savedAddresses.length > 0 && (
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-xs space-y-3">
            <h3 className="font-bold text-sm text-gray-900">সংরক্ষিত ঠিকানা থেকে বেছে নিন</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {savedAddresses.map((addr) => (
                <button
                  key={addr.id}
                  type="button"
                  onClick={() => {
                    setSelectedZoneId(addr.delivery_zone_id);
                    if (addr.area_name_bn) setSelectedAreaName(addr.area_name_bn);
                    setDeliveryAddress(
                      addr.landmark ? `${addr.address_details} (${addr.landmark})` : addr.address_details
                    );
                  }}
                  className="text-left p-3 rounded-2xl border border-gray-200 hover:border-store-primary hover:bg-emerald-50/40 transition text-xs"
                >
                  <strong className="block text-gray-900">{addr.address_label}</strong>
                  <span className="text-gray-500 line-clamp-2">{addr.address_details}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-100 shadow-sm space-y-5">
          <h2 className="font-bold text-lg text-gray-900 border-b border-gray-100 pb-3">
            ১. গ্রাহকের তথ্য (Customer Info)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                আপনার নাম <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User size={15} className="absolute left-3.5 top-3 text-gray-400" />
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="যেমন: করিম উদ্দিন"
                  className="w-full pl-10 pr-4 py-2.5 text-xs border border-gray-200 rounded-xl focus:border-store-primary outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                মোবাইল নম্বর (১১ ডিজিট) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Phone size={15} className="absolute left-3.5 top-3 text-gray-400" />
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full pl-10 pr-4 py-2.5 text-xs border border-gray-200 rounded-xl focus:border-store-primary outline-none font-sans"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-100 shadow-sm space-y-5">
          <h2 className="font-bold text-lg text-gray-900 border-b border-gray-100 pb-3">
            ২. ডেলিভারি এলাকা ও ঠিকানা (Sunamganj Sadar)
          </h2>

          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-gray-700">ডেলিভারি জোন নির্বাচন করুন:</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {zones.map((zone) => {
                const isSelected = zone.id === selectedZoneId;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => handleZoneChange(zone)}
                    className={`p-4 rounded-2xl border text-left transition ${
                      isSelected
                        ? 'bg-emerald-50 border-store-primary ring-2 ring-emerald-100'
                        : 'bg-white border-gray-200 hover:border-emerald-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-gray-900">{zone.zone_name_bn}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-store-primary text-white text-[11px] font-bold font-sans">
                        {formatBDT(zone.delivery_charge)}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1">
                      সময়: {zone.estimated_delivery_time} • সর্বনিম্ন: {formatBDT(zone.min_order_amount)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {activeZone && activeZone.areas?.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                এলাকা / মহল্লা নির্বাচন করুন <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <MapPin size={15} className="absolute left-3.5 top-3 text-gray-400" />
                <select
                  value={selectedAreaName}
                  onChange={(e) => {
                    setSelectedAreaName(e.target.value);
                    setLocation(selectedZoneId, e.target.value);
                  }}
                  className="w-full pl-10 pr-4 py-2.5 text-xs border border-gray-200 rounded-xl bg-white focus:border-store-primary outline-none font-semibold"
                >
                  {activeZone.areas.map((area) => (
                    <option key={area.id} value={area.area_name_bn}>
                      {area.area_name_bn} ({area.area_name_en})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              বাসা / রোড নং / ল্যান্ডমার্ক <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={2}
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              placeholder="যেমন: বাসা নং ১২, মসজিদ সংলগ্ন গলি, ৩য় তলা"
              className="w-full px-4 py-2.5 text-xs border border-gray-200 rounded-xl focus:border-store-primary outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              বিশেষ নির্দেশনা (ঐচ্ছিক)
            </label>
            <input
              type="text"
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
              placeholder="যেমন: মাছ কেটে পরিষ্কার করে দিবেন, দুপুর ১২টার আগে ডেলিভারি চাই"
              className="w-full px-4 py-2.5 text-xs border border-gray-200 rounded-xl focus:border-store-primary outline-none"
            />
          </div>
        </div>

        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-100 shadow-sm space-y-4">
          <h2 className="font-bold text-lg text-gray-900 border-b border-gray-100 pb-3">
            ৩. পেমেন্ট মেথড (Payment Method)
          </h2>

          <div className="p-4 rounded-2xl border-2 border-store-primary bg-emerald-50/50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-store-primary text-white flex items-center justify-center">
                <Banknote size={20} />
              </div>
              <div>
                <strong className="text-sm text-gray-900 block">
                  ক্যাশ অন ডেলিভারি (Cash on Delivery)
                </strong>
                <span className="text-xs text-gray-500">
                  পণ্য হাতে পেয়ে যাচাই করে রাইডারের কাছে মূল্য পরিশোধ করুন
                </span>
              </div>
            </div>
            <CheckCircle2 size={20} className="text-store-primary" />
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 shadow-sm space-y-5 sticky top-24">
        <h2 className="font-bold text-lg text-gray-900 border-b border-gray-100 pb-3">
          আপনার অর্ডারের বিবরণ ({items.length} টি পণ্য)
        </h2>

        <div className="max-h-64 overflow-y-auto space-y-3 pr-1">
          {items.map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0 flex-1">
                <strong className="text-gray-900 block truncate">{item.name_bn}</strong>
                <span className="text-gray-500 font-sans">
                  {item.quantity} × {formatBDT(item.unit_price)} ({item.variant_name_bn || item.unit})
                </span>
              </div>
              <span className="font-bold text-gray-900 font-sans">
                {formatBDT(item.unit_price * item.quantity)}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-gray-100 pt-4 space-y-2 text-xs">
          <div className="flex justify-between text-gray-600">
            <span>পণ্যের মোট দাম (Subtotal):</span>
            <span className="font-bold text-gray-900 font-sans">{formatBDT(subtotal)}</span>
          </div>
          <div className="flex justify-between text-gray-600">
            <span className="flex items-center gap-1">
              <Truck size={13} className="text-store-primary" /> ডেলিভারি চার্জ:
            </span>
            <span className="font-bold text-gray-900 font-sans">{formatBDT(deliveryFee)}</span>
          </div>
          <div className="flex justify-between items-center pt-3 border-t border-gray-100 text-base font-black text-gray-900">
            <span>সর্বমোট বিল (Total):</span>
            <span className="text-xl text-store-primary font-sans">{formatBDT(grandTotal)}</span>
          </div>
        </div>

        {isBelowMinOrder && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
            <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
            <span>
              এই জোনে ডেলিভারির জন্য সর্বনিম্ন <strong>{formatBDT(minOrderAmount)}</strong> টাকার পণ্য প্রয়োজন। আরও{' '}
              <strong>{formatBDT(minOrderAmount - subtotal)}</strong> টাকার পণ্য যোগ করুন।
            </span>
          </div>
        )}

        {hasVariableWeightItems && (
          <label className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={weightConfirmed}
              onChange={(e) => setWeightConfirmed(e.target.checked)}
              className="mt-1 rounded text-store-primary"
            />
            <span>
              <strong className="flex items-center gap-1">
                <Scale size={13} /> পরিবর্তনশীল ওজন সম্মতি:
              </strong>
              মাছ/মাংসের প্রকৃত ওজন অনুযায়ী চূড়ান্ত বিল ±১০% পর্যন্ত কম বা বেশি হতে পারে — আমি এতে সম্মত আছি।
            </span>
          </label>
        )}

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting || isBelowMinOrder}
          className="w-full py-4 bg-store-primary hover:bg-store-primaryHover disabled:opacity-50 text-white font-bold text-sm rounded-full shadow-lg transition flex items-center justify-center gap-2 cursor-pointer"
        >
          {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
          <span>অর্ডার নিশ্চিত করুন ({formatBDT(grandTotal)})</span>
        </button>
      </div>
    </form>
  );
}
