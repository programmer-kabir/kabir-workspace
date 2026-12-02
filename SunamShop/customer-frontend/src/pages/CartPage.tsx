import { Link } from 'react-router-dom';
import { Trash2, Plus, Minus, ShoppingBag, ArrowRight, Scale, ShieldCheck } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatBDT } from '@/lib/api';

export default function CartPage() {
  const {
    items,
    isHydrated,
    updateQuantity,
    removeItem,
    clearCart,
    subtotal,
    hasVariableWeightItems,
  } = useCart();

  if (!isHydrated) {
    return (
      <div className="max-w-[1720px] mx-auto px-4 sm:px-8 py-16 text-center text-sm text-gray-500">
        কার্ট লোড হচ্ছে...
      </div>
    );
  }

  return (
    <div className="max-w-[1720px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900">
            আপনার শপিং কার্ট (Shopping Cart)
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            কার্টে থাকা পণ্যের পরিমাণ পরিবর্তন করে চেকআউট সম্পন্ন করুন
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="text-xs font-bold text-rose-600 hover:underline flex items-center gap-1"
          >
            <Trash2 size={14} /> কার্ট খালি করুন
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-100 p-14 text-center space-y-4 shadow-sm">
          <div className="w-24 h-24 rounded-full bg-emerald-50 text-store-primary mx-auto flex items-center justify-center">
            <ShoppingBag size={40} />
          </div>
          <h2 className="text-xl font-bold text-gray-900">আপনার কার্ট বর্তমানে খালি!</h2>
          <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
            সুনামগঞ্জ সদরের তাজা মাছ, মাংস, শাকসবজি ও খাঁটি মুদি পণ্য পছন্দ করতে আমাদের ক্যাটালগ দেখুন।
          </p>
          <div className="pt-2">
            <Link
              to="/products"
              className="inline-flex items-center gap-2 px-8 py-3.5 bg-store-primary hover:bg-store-primaryHover text-white text-xs font-bold rounded-full shadow-md transition"
            >
              <span>কেনাকাটা শুরু করুন</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => (
              <div
                key={item.key}
                className="bg-white rounded-3xl border border-gray-100 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4 shadow-xs"
              >
                <Link
                  to={`/products/${item.slug}`}
                  className="w-20 h-20 rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-center overflow-hidden flex-shrink-0"
                >
                  {item.image_url ? (
                    <img src={item.image_url} alt={item.name_bn} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-3xl">🛍️</span>
                  )}
                </Link>

                <div className="flex-1 min-w-0">
                  <Link
                    to={`/products/${item.slug}`}
                    className="font-bold text-sm sm:text-base text-gray-900 hover:text-store-primary transition block"
                  >
                    {item.name_bn}
                  </Link>
                  <p className="text-xs text-gray-400 font-sans">
                    {item.name_en} • {item.variant_name_bn || item.unit}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-xs font-bold text-store-primary font-sans">
                      {formatBDT(item.unit_price)} / {item.variant_name_bn || item.unit}
                    </span>
                    {item.is_variable_weight && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-bold">
                        <Scale size={11} /> পরিবর্তনশীল ওজন (±১০%)
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between w-full sm:w-auto gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                  <div className="inline-flex items-center border border-gray-200 rounded-full bg-gray-50 p-1">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.key, item.quantity - (item.is_variable_weight ? 0.5 : 1))}
                      className="w-8 h-8 rounded-full bg-white hover:bg-gray-100 flex items-center justify-center text-gray-700"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="px-3 text-xs font-bold font-sans">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.key, item.quantity + (item.is_variable_weight ? 0.5 : 1))}
                      className="w-8 h-8 rounded-full bg-white hover:bg-gray-100 flex items-center justify-center text-gray-700"
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  <div className="text-right min-w-[80px]">
                    <span className="font-black text-base text-gray-900 font-sans block">
                      {formatBDT(item.unit_price * item.quantity)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(item.key)}
                    className="p-2 text-gray-400 hover:text-rose-500 rounded-full hover:bg-rose-50 transition"
                    title="মুছে ফেলুন"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 shadow-sm space-y-5 sticky top-24">
            <h2 className="font-bold text-lg text-gray-900 border-b border-gray-100 pb-3">
              অর্ডার সামারি (Order Summary)
            </h2>

            {hasVariableWeightItems && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                ⚖️ কার্টে থাকা তাজা মাছ/মাংস ডিজিটাল স্কেলে মাপার পর বিলে ±১০% পর্যন্ত পরিবর্তন হতে পারে।
              </div>
            )}

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between text-gray-600">
                <span>পণ্যের মোট মূল্য (Subtotal):</span>
                <span className="font-bold text-gray-900 font-sans text-sm">{formatBDT(subtotal)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>ডেলিভারি চার্জ (সুনামগঞ্জ সদর):</span>
                <span className="font-semibold text-gray-700">৳৩০.০০ - ৳৫০.০০</span>
              </div>
              <div className="pt-3 border-t border-gray-100 flex justify-between items-center text-sm font-black text-gray-900">
                <span>আনুমানিক সর্বমোট:</span>
                <span className="text-lg text-store-primary font-sans">{formatBDT(subtotal + 30)} +</span>
              </div>
            </div>

            <Link
              to="/checkout"
              className="w-full py-3.5 bg-store-primary hover:bg-store-primaryHover text-white font-bold text-xs sm:text-sm rounded-full shadow-md transition flex items-center justify-center gap-2"
            >
              <span>চেকআউট করতে এগিয়ে যান</span>
              <ArrowRight size={16} />
            </Link>

            <div className="flex items-center justify-center gap-2 text-[11px] text-gray-500 pt-1">
              <ShieldCheck size={14} className="text-store-primary" />
              <span>১০০% নিরাপদ ক্যাশ অন ডেলিভারি (COD)</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
