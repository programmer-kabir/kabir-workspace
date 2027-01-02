import { useState } from 'react';
import { Flame, Heart, Package, ShoppingBag, Sparkles, TrendingUp } from 'lucide-react';
import { buildProductPath, fmtBDT, resolveStoreImg, type StoreProd } from './storeTypes';

interface StoreHighlightsProps {
  bn: boolean;
  topSelling: StoreProd[];
  trending: StoreProd[];
  newArrivals: StoreProd[];
  wishlistIds: number[];
  cartBusy: boolean;
  onAddToCart: (productId: number) => void;
  onToggleWishlist: (productId: number) => void;
  onOpenProduct: (path: string) => void;
}

function HighlightCard({
  bn,
  p,
  badge,
  badgeTone,
  wished,
  cartBusy,
  onAdd,
  onWish,
  onOpen,
}: {
  bn: boolean;
  p: StoreProd;
  badge?: string;
  badgeTone?: string;
  wished: boolean;
  cartBusy: boolean;
  onAdd: () => void;
  onWish: () => void;
  onOpen: () => void;
}) {
  const img = resolveStoreImg(p.image);
  return (
    <div className="group flex flex-col shrink-0 w-[200px] sm:w-auto rounded-2xl border border-[#E5EBE7] bg-white p-2.5 shadow-[0_12px_28px_-20px_rgba(11,72,35,0.2)] hover:border-[#106030]/40 ss-store-card">
      <div className="relative overflow-hidden rounded-xl bg-white aspect-[4/4.4] border border-[#F2F6F3]">
        <button type="button" onClick={onOpen} className="block h-full w-full cursor-pointer">
          {img ? (
            <img
              src={img}
              alt={p.name}
              loading="lazy"
              className="h-full w-full object-contain p-2.5 group-hover:scale-105 transition duration-500"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[#CBD5CE]">
              <Package className="h-10 w-10 stroke-[1.4]" />
            </div>
          )}
        </button>

        {badge && (
          <span
            className={`absolute top-2 left-2 rounded-full px-2.5 py-0.5 text-[9.5px] font-black uppercase tracking-wider text-white shadow-xs ${badgeTone || 'bg-[#F89810]'}`}
          >
            {badge}
          </span>
        )}

        <button
          type="button"
          onClick={onWish}
          aria-label="Wishlist"
          className={`absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 shadow-sm cursor-pointer transition ${
            wished ? 'text-[#F89810] ss-heart-pop' : 'text-[#5E6B64] hover:text-[#F89810]'
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${wished ? 'fill-[#F89810]' : ''}`} />
        </button>

        <button
          type="button"
          disabled={!p.in_stock || cartBusy}
          onClick={onAdd}
          className="w-full absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-[#106030]/95 py-2 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-white translate-y-full group-hover:translate-y-0 hover:bg-[#F89810] disabled:bg-[#5E6B64] cursor-pointer transition duration-300"
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          {p.in_stock ? (bn ? 'কার্টে দিন' : 'ADD TO CART') : bn ? 'শেষ' : 'OUT'}
        </button>
      </div>

      <button
        type="button"
        onClick={onOpen}
        className="pt-2.5 px-1 text-center space-y-0.5 cursor-pointer"
      >
        <div className="text-[13px] font-bold text-[#18201C] truncate group-hover:text-[#106030] transition">
          {bn ? p.name : p.name_en || p.name}
        </div>
        <div className="text-[11px] text-[#5E6B64] truncate">
          {p.category_name} · {p.unit}
        </div>
        <div className="text-[14.5px] font-black text-[#106030] tabular-nums">
          {fmtBDT(p.sell_price)}
        </div>
      </button>

      {/* Mobile-friendly Add button */}
      <button
        type="button"
        disabled={!p.in_stock || cartBusy}
        onClick={onAdd}
        className="mt-2 sm:hidden w-full rounded-xl bg-[#106030] py-2 text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-white disabled:bg-[#5E6B64]"
      >
        {p.in_stock ? (bn ? '+ কার্টে দিন' : '+ Add to Cart') : bn ? 'স্টক শেষ' : 'Out'}
      </button>
    </div>
  );
}

export function StoreHighlights({
  bn,
  topSelling,
  trending,
  newArrivals,
  wishlistIds,
  cartBusy,
  onAddToCart,
  onToggleWishlist,
  onOpenProduct,
}: StoreHighlightsProps) {
  const [tab, setTab] = useState<'trending' | 'new'>('trending');
  const activeTabList = tab === 'trending' ? trending : newArrivals;

  if (topSelling.length === 0 && trending.length === 0 && newArrivals.length === 0) {
    return null;
  }

  return (
    <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 pt-10 pb-2 space-y-12">
      {/* 1. TOP SELLING (Real DB sales rank #1 - #5) */}
      {topSelling.length > 0 && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5EBE7] pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F89810]/15 text-[#F89810]">
                <Flame className="h-5 w-5" />
              </span>
              <div>
                <div className="text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-[#F89810]">
                  {bn ? 'বেস্টসেলার র‍্যাংকিং' : 'BESTSELLERS'}
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-[#18201C]">
                  {bn ? 'সর্বাধিক বিক্রিত পণ্য' : 'Top Selling Products'}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })}
              className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#106030] hover:text-[#F89810] cursor-pointer transition"
            >
              {bn ? 'সব দেখুন →' : 'VIEW ALL →'}
            </button>
          </div>

          <div className="flex sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 overflow-x-auto pb-2 sm:overflow-visible">
            {topSelling.slice(0, 5).map((p, idx) => (
              <HighlightCard
                key={p.id}
                bn={bn}
                p={p}
                badge={`#${idx + 1} ${bn ? 'বেস্ট' : 'TOP'}`}
                badgeTone={idx === 0 ? 'bg-[#F89810]' : idx < 3 ? 'bg-[#106030]' : 'bg-[#2E9A46]'}
                wished={wishlistIds.includes(p.id)}
                cartBusy={cartBusy}
                onAdd={() => onAddToCart(p.id)}
                onWish={() => onToggleWishlist(p.id)}
                onOpen={() => onOpenProduct(buildProductPath(p))}
              />
            ))}
          </div>
        </section>
      )}

      {/* 2. TRENDING NOW / NEW ARRIVALS (Compact Tabbed 5-Col Row) */}
      {(trending.length > 0 || newArrivals.length > 0) && (
        <section className="rounded-3xl border border-[#E5EBE7] bg-[#FAF9F5] p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5EBE7] pb-3.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTab('trending')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold uppercase tracking-[0.06em] cursor-pointer transition ${
                  tab === 'trending'
                    ? 'bg-[#106030] text-white shadow-sm'
                    : 'bg-white text-[#5E6B64] hover:text-[#106030] border border-[#E5EBE7]'
                }`}
              >
                <TrendingUp className="h-3.5 w-3.5" />
                {bn ? 'ট্রেন্ডিং পণ্য' : 'TRENDING NOW'}
              </button>
              <button
                type="button"
                onClick={() => setTab('new')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold uppercase tracking-[0.06em] cursor-pointer transition ${
                  tab === 'new'
                    ? 'bg-[#106030] text-white shadow-sm'
                    : 'bg-white text-[#5E6B64] hover:text-[#106030] border border-[#E5EBE7]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {bn ? 'নতুন আসা পণ্য' : 'NEW ARRIVALS'}
              </button>
            </div>
            <span className="text-[11.5px] font-semibold text-[#5E6B64]">
              {tab === 'trending'
                ? bn
                  ? 'গত ৩০ দিনের সবচেয়ে জনপ্রিয় পছন্দ'
                  : 'Most popular over the last 30 days'
                : bn
                  ? 'সম্প্রতি স্টকে যুক্ত হওয়া পণ্য'
                  : 'Freshly added to our shelves'}
            </span>
          </div>

          <div className="flex sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 overflow-x-auto pb-2 sm:overflow-visible">
            {activeTabList.slice(0, 5).map((p) => (
              <HighlightCard
                key={`${tab}-${p.id}`}
                bn={bn}
                p={p}
                badge={tab === 'trending' ? (bn ? 'ট্রেন্ডিং' : 'HOT') : bn ? 'নতুন' : 'NEW'}
                badgeTone={tab === 'trending' ? 'bg-[#F89810]' : 'bg-[#2E9A46]'}
                wished={wishlistIds.includes(p.id)}
                cartBusy={cartBusy}
                onAdd={() => onAddToCart(p.id)}
                onWish={() => onToggleWishlist(p.id)}
                onOpen={() => onOpenProduct(buildProductPath(p))}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
