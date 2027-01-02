import { Minus, Plus, ShoppingCart, Trash2, Truck, X } from 'lucide-react';
import {
  fmtBDT,
  resolveStoreImg,
  type StoreCartState,
  type StoreDeliveryOffer,
} from './storeTypes';

interface StoreCartDrawerProps {
  bn: boolean;
  open: boolean;
  onClose: () => void;
  cart: StoreCartState;
  busy: boolean;
  deliveryOffer: StoreDeliveryOffer;
  isLoggedIn: boolean;
  onUpdateQty: (productId: number, qty: number) => void;
  onRemove: (productId: number) => void;
  onClear: () => void;
  onCheckout: () => void;
}

export function StoreCartDrawer({
  bn,
  open,
  onClose,
  cart,
  busy,
  deliveryOffer,
  isLoggedIn,
  onUpdateQty,
  onRemove,
  onClear,
  onCheckout,
}: StoreCartDrawerProps) {
  if (!open) return null;

  const freeMin = deliveryOffer.free_delivery_min_amount || 1000;
  const remaining = Math.max(0, freeMin - cart.subtotal);
  const pct = Math.min(100, Math.round((cart.subtotal / freeMin) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-[#0E2216]/45 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl ss-drawer-in">
        <div className="flex items-center justify-between border-b border-[#E5EBE7] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingCart className="h-5 w-5 text-[#106030]" />
            <h2 className="text-sm font-black uppercase tracking-[0.1em] text-[#18201C]">
              {bn ? 'আপনার কার্ট' : 'SHOPPING CART'} ({cart.count})
            </h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-[#5E6B64] hover:text-[#18201C] cursor-pointer" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {deliveryOffer.free_delivery_enabled && (
          <div className="border-b border-[#E5EBE7] bg-[#F2F6F3] px-6 py-3 space-y-1.5">
            <div className="flex items-center gap-2 text-[11.5px] font-bold text-[#18201C]">
              <Truck className="h-4 w-4 text-[#F89810] shrink-0" />
              {remaining <= 0 ? (
                <span className="text-[#106030]">
                  {bn ? 'অভিনন্দন! আপনি ফ্রি ডেলিভারি পেয়েছেন 🎉' : 'FREE delivery unlocked! 🎉'}
                </span>
              ) : (
                <span>
                  {bn
                    ? `আরও ${fmtBDT(remaining)} যোগ করলেই ফ্রি ডেলিভারি!`
                    : `Add ${fmtBDT(remaining)} more for FREE delivery!`}
                </span>
              )}
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#DCE6DF] overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-[#106030] to-[#F89810] transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {cart.items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center space-y-3 py-12">
              <ShoppingCart className="h-12 w-12 text-[#D5DED8] stroke-[1.3]" />
              <div className="text-sm font-bold text-[#5E6B64]">
                {bn ? 'আপনার কার্ট এখনো খালি!' : 'Your cart is empty.'}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#106030] px-6 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-white cursor-pointer"
              >
                {bn ? 'কেনাকাটা শুরু করুন' : 'START SHOPPING'}
              </button>
            </div>
          ) : (
            cart.items.map((it) => {
              const img = resolveStoreImg(it.image);
              return (
                <div key={it.product_id} className="flex gap-3.5 border-b border-[#F2F6F3] pb-4">
                  <div className="h-20 w-16 shrink-0 rounded-lg bg-[#F4F6F5] overflow-hidden">
                    {img ? (
                      <img src={img} alt={it.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#CBD5CE]">
                        <ShoppingCart className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[#18201C] truncate">
                          {bn ? it.name : it.name_en || it.name}
                        </div>
                        <div className="text-[11px] text-[#5E6B64] tabular-nums">
                          {fmtBDT(it.sell_price)} / {it.unit}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onRemove(it.product_id)}
                        className="text-[#9AA69F] hover:text-rose-600 cursor-pointer p-0.5"
                        aria-label="Remove"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <div className="inline-flex items-center rounded-lg border border-[#E5EBE7]">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onUpdateQty(it.product_id, it.quantity - 1)}
                          className="p-1.5 text-[#18201C] hover:bg-[#F2F6F3] cursor-pointer"
                          aria-label="Decrease"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-3 text-xs font-bold tabular-nums">{it.quantity}</span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onUpdateQty(it.product_id, it.quantity + 1)}
                          className="p-1.5 text-[#18201C] hover:bg-[#F2F6F3] cursor-pointer"
                          aria-label="Increase"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="text-[13.5px] font-extrabold text-[#106030] tabular-nums">
                        {fmtBDT(it.line_total)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {cart.items.length > 0 && (
          <div className="border-t border-[#E5EBE7] bg-[#FAF9F5] px-6 py-5 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-bold uppercase tracking-[0.06em] text-[#5E6B64]">
                {bn ? 'সাবটোটাল' : 'SUBTOTAL'}
              </span>
              <span className="text-lg font-black text-[#18201C] tabular-nums">{fmtBDT(cart.subtotal)}</span>
            </div>
            <button
              type="button"
              onClick={onCheckout}
              className="w-full rounded-xl bg-[#106030] py-3.5 text-xs font-extrabold uppercase tracking-[0.12em] text-white hover:bg-[#0B4823] cursor-pointer transition shadow-md"
            >
              {isLoggedIn
                ? bn
                  ? 'ড্যাশবোর্ডে চেকআউট →'
                  : 'PROCEED TO CHECKOUT →'
                : bn
                  ? 'লগইন / রেজিস্টার করে অর্ডার করুন'
                  : 'LOGIN / REGISTER TO CHECKOUT'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onClear}
              className="w-full text-[11px] font-bold uppercase tracking-[0.08em] text-[#5E6B64] hover:text-rose-600 cursor-pointer"
            >
              {bn ? 'কার্ট খালি করুন' : 'CLEAR CART'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
