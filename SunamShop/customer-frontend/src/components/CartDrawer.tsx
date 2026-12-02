import { Link } from 'react-router-dom';
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowRight, Scale } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatBDT } from '@/lib/api';

export default function CartDrawer() {
  const {
    items,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
    subtotal,
    hasVariableWeightItems,
  } = useCart();

  if (!isDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex justify-end">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
        onClick={closeDrawer}
      />

      <div className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-[#F9FBFA]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-store-primary flex items-center justify-center">
              <ShoppingBag size={18} />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-base leading-tight">
                আপনার শপিং কার্ট
              </h3>
              <p className="text-[11px] text-gray-500 font-sans">
                {items.length} টি আইটেম নির্বাচিত
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition"
            aria-label="Close Cart"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-20 h-20 rounded-full bg-gray-50 flex items-center justify-center text-4xl mb-4">
                🛒
              </div>
              <h4 className="font-bold text-gray-800 text-base mb-1">আপনার কার্টটি খালি!</h4>
              <p className="text-xs text-gray-500 max-w-xs mb-6">
                সুনামগঞ্জ সদরের তাজা মাছ, মাংস ও গ্রোসারি পণ্য যোগ করতে শপিং শুরু করুন।
              </p>
              <Link
                to="/products"
                onClick={closeDrawer}
                className="px-6 py-2.5 bg-store-primary hover:bg-store-primaryHover text-white rounded-full text-xs font-bold transition shadow-sm"
              >
                পণ্য দেখুন (Browse Products)
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.key}
                className="flex gap-3.5 p-3.5 rounded-2xl border border-gray-100 bg-white shadow-xs"
              >
                <div className="w-16 h-16 rounded-xl bg-gray-50 flex items-center justify-center overflow-hidden flex-shrink-0 border border-gray-100">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.name_bn}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-2xl">🛍️</span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/products/${item.slug}`}
                      onClick={closeDrawer}
                      className="font-bold text-xs text-gray-900 hover:text-store-primary line-clamp-2 leading-snug"
                    >
                      {item.name_bn}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeItem(item.key)}
                      className="text-gray-400 hover:text-rose-500 p-1 transition flex-shrink-0"
                      title="মুছে ফেলুন"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] text-gray-500 font-sans">
                      {item.variant_name_bn || item.unit} • {formatBDT(item.unit_price)}
                    </span>
                    {item.is_variable_weight && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[9px] font-semibold">
                        <Scale size={10} /> ±১০% ওজন
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-gray-200 rounded-full bg-gray-50">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.key, item.quantity - (item.is_variable_weight ? 0.5 : 1))}
                        className="p-1.5 text-gray-600 hover:text-store-primary transition"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="px-2.5 text-xs font-bold text-gray-900 font-sans">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.key, item.quantity + (item.is_variable_weight ? 0.5 : 1))}
                        className="p-1.5 text-gray-600 hover:text-store-primary transition"
                      >
                        <Plus size={12} />
                      </button>
                    </div>

                    <span className="font-black text-sm text-gray-900 font-sans">
                      {formatBDT(item.unit_price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-gray-100 bg-[#F9FBFA] space-y-4">
            {hasVariableWeightItems && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/70 text-[11px] text-amber-800 leading-relaxed">
                ⚖️ কার্টে মাছ/মাংস রয়েছে: প্রকৃত ওজন অনুযায়ী বিলে সর্বোচ্চ ১০% কম বা বেশি হতে পারে।
              </div>
            )}

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-gray-600">
                <span>মোট পণ্যের দাম (Subtotal):</span>
                <span className="font-bold text-gray-900 font-sans text-sm">{formatBDT(subtotal)}</span>
              </div>
              <div className="flex justify-between text-gray-500 text-[11px]">
                <span>ডেলিভারি চার্জ:</span>
                <span>চেকআউটে জোন অনুযায়ী যুক্ত হবে (৳৩০ - ৳৫০)</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <Link
                to="/cart"
                onClick={closeDrawer}
                className="py-3 text-center rounded-full border border-gray-200 bg-white hover:bg-gray-50 text-gray-800 text-xs font-bold transition"
              >
                কার্ট দেখুন
              </Link>
              <Link
                to="/checkout"
                onClick={closeDrawer}
                className="py-3 text-center rounded-full bg-store-primary hover:bg-store-primaryHover text-white text-xs font-bold transition shadow-md flex items-center justify-center gap-1.5"
              >
                <span>চেকআউট করুন</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
