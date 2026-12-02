import { useEffect, useState, useCallback } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { fetchApi, formatBDT } from '@/lib/api';
import { Order } from '@/types';
import {
  CheckCircle2,
  Package,
  Truck,
  MapPin,
  Phone,
  Clock,
  ShoppingBag,
  ArrowLeft,
  Scale,
} from 'lucide-react';

const STATUS_STEPS = [
  { key: 'NEW', label: 'অর্ডার গৃহীত' },
  { key: 'CONFIRMED', label: 'নিশ্চিতকৃত' },
  { key: 'SOURCING', label: 'পণ্য সংগ্রহ' },
  { key: 'PACKING', label: 'প্যাকিং সম্পন্ন' },
  { key: 'READY_FOR_DELIVERY', label: 'ডেলিভারির জন্য প্রস্তুত' },
  { key: 'OUT_FOR_DELIVERY', label: 'ডেলিভারির পথে' },
  { key: 'DELIVERED', label: 'ডেলিভারি সম্পন্ন' },
];

export default function OrderTrackDetailPage() {
  const { orderNumber = '' } = useParams<{ orderNumber: string }>();
  const [searchParams] = useSearchParams();
  const isNew = searchParams.get('new') === '1';

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [weightActionLoading, setWeightActionLoading] = useState(false);

  const loadOrder = useCallback(() => {
    setLoading(true);
    fetchApi<Order>(`/orders/${encodeURIComponent(orderNumber)}/track`)
      .then((res) => {
        if (res.success && res.data && !Array.isArray(res.data)) {
          setOrder(res.data);
        } else {
          setOrder(null);
        }
      })
      .finally(() => setLoading(false));
  }, [orderNumber]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleWeightDecision = async (approved: boolean) => {
    if (!order) return;
    setWeightActionLoading(true);
    try {
      const res = await fetchApi(`/orders/${encodeURIComponent(order.order_number)}/approve-weight`, {
        method: 'POST',
        body: JSON.stringify({
          approved,
          customer_phone: order.customer_phone,
        }),
      });
      if (res.success) {
        loadOrder();
      }
    } finally {
      setWeightActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-12">
        <div className="bg-white rounded-3xl h-80 animate-pulse border border-gray-100" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl border border-gray-100 p-10 text-center space-y-4 shadow-sm">
          <span className="text-5xl block">🔎</span>
          <h1 className="text-xl font-bold text-gray-900">অর্ডারটি খুঁজে পাওয়া যায়নি</h1>
          <p className="text-xs text-gray-500">
            অর্ডার নম্বর <strong className="font-sans">{orderNumber}</strong> সঠিক কিনা অনুগ্রহ করে যাচাই করুন।
          </p>
          <Link
            to="/orders/track"
            className="inline-flex items-center gap-2 px-6 py-3 bg-store-primary text-white text-xs font-bold rounded-full"
          >
            <ArrowLeft size={14} /> আবার খুঁজুন
          </Link>
        </div>
      </div>
    );
  }

  const currentIdx = STATUS_STEPS.findIndex((s) => s.key === order.order_status);
  const isCancelled = order.order_status === 'CANCELLED' || order.order_status === 'REFUNDED';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      {isNew && (
        <div className="bg-emerald-600 text-white rounded-3xl p-6 sm:p-8 shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center flex-shrink-0">
              <CheckCircle2 size={28} />
            </div>
            <div>
              <h2 className="text-xl font-black">অভিনন্দন! আপনার অর্ডার সফল হয়েছে</h2>
              <p className="text-xs text-emerald-100 mt-1">
                অর্ডার নম্বর <strong className="font-sans text-white">{order.order_number}</strong>। আমাদের টিম শীঘ্রই প্রস্তুতি শুরু করবে।
              </p>
            </div>
          </div>
          <Link
            to="/products"
            className="px-5 py-2.5 bg-white text-emerald-700 font-bold text-xs rounded-full flex-shrink-0"
          >
            আরও কেনাকাটা করুন
          </Link>
        </div>
      )}

      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-5">
          <div>
            <span className="text-xs font-bold text-store-primary uppercase tracking-wider block">
              ORDER TRACKING
            </span>
            <h1 className="text-2xl font-black text-gray-900 font-sans mt-0.5">
              #{order.order_number}
            </h1>
            <p className="text-xs text-gray-500 mt-1 flex items-center gap-1.5">
              <Clock size={13} /> অর্ডার সময়: {new Date(order.created_at).toLocaleString('bn-BD')}
            </p>
          </div>

          <div className="text-left sm:text-right">
            <span className="inline-block px-4 py-1.5 rounded-full bg-emerald-50 text-store-primary text-xs font-bold border border-emerald-200">
              {STATUS_STEPS.find((s) => s.key === order.order_status)?.label || order.order_status}
            </span>
            <p className="text-xs text-gray-500 mt-1">
              আনুমানিক সময়: {order.estimated_delivery_time || '৩০-৬০ মিনিট'}
            </p>
          </div>
        </div>

        {isCancelled ? (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
            এই অর্ডারটি বাতিল/রিফান্ড করা হয়েছে ({order.order_status})।
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
            {STATUS_STEPS.map((step, idx) => {
              const reached = currentIdx >= idx;
              return (
                <div
                  key={step.key}
                  className={`p-3 rounded-2xl border text-center transition ${
                    reached
                      ? 'bg-emerald-50 border-emerald-300 text-store-primary'
                      : 'bg-gray-50 border-gray-100 text-gray-400'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-full mx-auto mb-2 flex items-center justify-center text-xs font-bold ${
                      reached ? 'bg-store-primary text-white' : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <strong className="text-[11px] block leading-tight">{step.label}</strong>
                </div>
              );
            })}
          </div>
        )}

        {order.weight_approval_status === 'PENDING_CUSTOMER' && (
          <div className="p-5 rounded-2xl bg-amber-50 border border-amber-300 space-y-3">
            <div className="flex items-start gap-3">
              <Scale size={20} className="text-amber-700 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-amber-950 space-y-1">
                <strong className="text-sm block">
                  ওজন সমন্বয়ের অনুমোদন প্রয়োজন (Weight Adjustment Approval Required)
                </strong>
                <p>
                  স্কেলে মাপার পর প্রকৃত ওজন অনুমোদিত ১০% সীমা অতিক্রম করেছে। নতুন সমন্বিত মোট বিল:{' '}
                  <strong className="font-sans text-sm">
                    {formatBDT(order.final_adjusted_amount || order.total_amount)}
                  </strong>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 pl-8">
              <button
                type="button"
                disabled={weightActionLoading}
                onClick={() => handleWeightDecision(true)}
                className="px-5 py-2 rounded-full bg-store-primary hover:bg-store-primaryHover text-white text-xs font-bold transition"
              >
                নতুন বিল অনুমোদন করুন
              </button>
              <button
                type="button"
                disabled={weightActionLoading}
                onClick={() => handleWeightDecision(false)}
                className="px-5 py-2 rounded-full bg-white border border-rose-300 text-rose-600 hover:bg-rose-50 text-xs font-bold transition"
              >
                অর্ডার বাতিল করুন
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-[#F9FBFA] border border-gray-100 space-y-1.5 text-xs">
            <span className="font-bold text-gray-900 flex items-center gap-1.5">
              <MapPin size={14} className="text-store-primary" /> ডেলিভারি ঠিকানা
            </span>
            <p className="font-semibold text-gray-800">{order.customer_name}</p>
            <p className="text-gray-600 font-sans">{order.customer_phone}</p>
            <p className="text-gray-600">
              {order.zone_name_bn} — {order.delivery_address}
            </p>
            {order.customer_notes && (
              <p className="text-amber-700 pt-1">নোট: {order.customer_notes}</p>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-[#F9FBFA] border border-gray-100 space-y-2 text-xs">
            <span className="font-bold text-gray-900 flex items-center gap-1.5">
              <Truck size={14} className="text-store-primary" /> পেমেন্ট ও বিল সামারি
            </span>
            <div className="flex justify-between text-gray-600">
              <span>পেমেন্ট মাধ্যম:</span>
              <strong className="text-gray-900">
                {order.payment_method} ({order.payment_status})
              </strong>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>পণ্যের মূল্য:</span>
              <span className="font-sans font-bold">{formatBDT(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>ডেলিভারি চার্জ:</span>
              <span className="font-sans font-bold">{formatBDT(order.delivery_fee)}</span>
            </div>
            <div className="flex justify-between text-sm font-black text-gray-900 border-t border-gray-200 pt-2">
              <span>সর্বমোট বিল:</span>
              <span className="text-store-primary font-sans">
                {formatBDT(order.final_adjusted_amount || order.total_amount)}
              </span>
            </div>
          </div>
        </div>

        {/* Assigned Delivery Rider Tracking Card */}
        {order.delivery && order.delivery.rider_name && (
          <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-store-primary text-white flex items-center justify-center flex-shrink-0">
                <Truck size={20} />
              </div>
              <div className="text-xs space-y-0.5">
                <span className="text-emerald-800 font-bold uppercase tracking-wide block text-[11px]">
                  ডেলিভারি রাইডার অ্যাসাইন করা হয়েছে
                </span>
                <strong className="text-sm text-gray-900 block">{order.delivery.rider_name}</strong>
                <span className="text-gray-600 font-sans block">
                  অবস্থা: <strong className="text-store-primary">{order.delivery.status}</strong>
                  {order.delivery.delivered_at &&
                    ` • ডেলিভার্ড: ${new Date(order.delivery.delivered_at).toLocaleString('bn-BD')}`}
                </span>
              </div>
            </div>

            {order.delivery.rider_phone && (
              <a
                href={`tel:${order.delivery.rider_phone}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-store-primary hover:bg-store-primaryHover text-white font-bold text-xs shadow-sm transition"
              >
                <Phone size={14} /> রাইডারকে কল করুন ({order.delivery.rider_phone})
              </a>
            )}
          </div>
        )}
      </div>

      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-4">
        <h3 className="font-bold text-base text-gray-900 flex items-center gap-2">
          <ShoppingBag size={18} className="text-store-primary" />
          <span>অর্ডারকৃত পণ্যসমূহ</span>
        </h3>

        <div className="divide-y divide-gray-100">
          {order.items?.map((item) => (
            <div key={item.id} className="py-3.5 flex items-center justify-between gap-4 text-xs">
              <div>
                <strong className="text-gray-900 text-sm block">{item.product_name_bn}</strong>
                <span className="text-gray-500 font-sans">
                  {item.ordered_quantity} {item.unit} × {formatBDT(item.unit_price_snapshot)}
                </span>
              </div>
              <span className="font-black text-sm text-gray-900 font-sans">
                {formatBDT(item.line_total)}
              </span>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4">
          <a
            href="tel:+8801700000000"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-50 text-store-primary font-bold text-xs hover:bg-emerald-100 transition"
          >
            <Phone size={14} /> সহায়তার জন্য কল করুন: 01700-000000
          </a>

          <Link
            to="/products"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-store-dark text-white font-bold text-xs hover:bg-black transition"
          >
            <Package size={14} /> আরও পণ্য অর্ডার করুন
          </Link>
        </div>
      </div>
    </div>
  );
}
