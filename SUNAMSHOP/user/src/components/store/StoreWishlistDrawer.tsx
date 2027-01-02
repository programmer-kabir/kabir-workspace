import { Heart, Package, ShoppingBag, Trash2, X } from 'lucide-react';
import {
  buildProductPath,
  fmtBDT,
  resolveStoreImg,
  type StoreProd,
} from './storeTypes';

interface StoreWishlistDrawerProps {
  bn: boolean;
  open: boolean;
  onClose: () => void;
  wishlistIds: number[];
  products: StoreProd[];
  isLoggedIn: boolean;
  onRemove: (productId: number) => void;
  onMoveToCart: (productId: number) => void;
  onOpenProduct: (path: string) => void;
}

export function StoreWishlistDrawer({
  bn,
  open,
  onClose,
  wishlistIds,
  products,
  isLoggedIn,
  onRemove,
  onMoveToCart,
  onOpenProduct,
}: StoreWishlistDrawerProps) {
  if (!open) return null;

  const items = wishlistIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is StoreProd => Boolean(p));

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-[#0E2216]/45 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl ss-drawer-in">
        <div className="flex items-center justify-between border-b border-[#E5EBE7] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Heart className="h-5 w-5 text-[#F89810] fill-[#F89810]" />
            <h2 className="text-sm font-black uppercase tracking-[0.1em] text-[#18201C]">
              {bn ? 'পছন্দের তালিকা (Wishlist)' : 'MY WISHLIST'} ({items.length})
            </h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-[#5E6B64] hover:text-[#18201C] cursor-pointer" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {!isLoggedIn && items.length > 0 && (
          <div className="border-b border-[#E5EBE7] bg-[#FFF9F0] px-6 py-2.5 text-[11.5px] font-semibold text-[#9A5B06]">
            {bn
              ? 'উইশলিস্ট এই ব্রাউজারে সেভ থাকবে। কার্টে নিতে হলে লগইন করতে হবে।'
              : 'Saved in this browser. Login is required to move items to Cart.'}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center space-y-3 py-12">
              <Heart className="h-12 w-12 text-[#E0E7E2] stroke-[1.3]" />
              <div className="text-sm font-bold text-[#5E6B64]">
                {bn ? 'আপনার উইশলিস্ট এখনো খালি!' : 'Your wishlist is empty.'}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#106030] px-6 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-white cursor-pointer"
              >
                {bn ? 'পণ্য দেখুন' : 'BROWSE PRODUCTS'}
              </button>
            </div>
          ) : (
            items.map((p) => {
              const img = resolveStoreImg(p.image);
              return (
                <div key={p.id} className="flex gap-3.5 border-b border-[#F2F6F3] pb-4">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProduct(buildProductPath(p));
                    }}
                    className="h-20 w-16 shrink-0 rounded-lg bg-[#F4F6F5] overflow-hidden cursor-pointer"
                  >
                    {img ? (
                      <img src={img} alt={p.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#CBD5CE]">
                        <Package className="h-5 w-5" />
                      </div>
                    )}
                  </button>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenProduct(buildProductPath(p));
                        }}
                        className="text-left min-w-0 cursor-pointer"
                      >
                        <div className="text-[13px] font-bold text-[#18201C] truncate hover:text-[#106030]">
                          {bn ? p.name : p.name_en || p.name}
                        </div>
                        <div className="text-[12.5px] font-black text-[#106030] tabular-nums">
                          {fmtBDT(p.sell_price)}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(p.id)}
                        className="text-[#9AA69F] hover:text-rose-600 cursor-pointer p-0.5"
                        aria-label="Remove from wishlist"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="pt-2">
                      <button
                        type="button"
                        disabled={!p.in_stock}
                        onClick={() => onMoveToCart(p.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#106030] px-3 py-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-white hover:bg-[#0B4823] disabled:bg-[#5E6B64] cursor-pointer transition"
                      >
                        <ShoppingBag className="h-3 w-3 text-[#F89810]" />
                        {!p.in_stock
                          ? bn
                            ? 'স্টক শেষ'
                            : 'OUT OF STOCK'
                          : isLoggedIn
                            ? bn
                              ? 'কার্টে নিন'
                              : 'MOVE TO CART'
                            : bn
                              ? 'লগইন করে কার্টে নিন'
                              : 'LOGIN TO ADD CART'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
