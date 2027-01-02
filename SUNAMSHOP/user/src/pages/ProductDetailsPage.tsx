import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Copy,
  Gift,
  Heart,
  MessageCircle,
  Minus,
  Package,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import { getUserToken } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useLang } from '../lib/i18n';
import { useToast } from '../lib/toast';
import { StoreCartDrawer } from '../components/store/StoreCartDrawer';
import { StoreHeader } from '../components/store/StoreHeader';
import { StoreFaqAndFooter } from '../components/store/StoreSections';
import { StoreWishlistDrawer } from '../components/store/StoreWishlistDrawer';
import {
  API_ORIGIN,
  buildProductPath,
  fmtBDT,
  getLocalWishlist,
  getOrCreateGuestToken,
  resolveStoreImg,
  toggleLocalWishlist,
  type StoreCartState,
  type StoreData,
  type StoreProd,
} from '../components/store/storeTypes';

const EMPTY_CART: StoreCartState = { items: [], subtotal: 0, total_qty: 0, count: 0 };

export function ProductDetailsPage({
  productId,
  onNavigate,
}: {
  productId: number;
  onNavigate: (path: string) => void;
}) {
  const { user } = useAuth();
  const { lang, toggleLang } = useLang();
  const { showToast } = useToast();
  const bn = lang === 'bn';

  const [guestToken] = useState(() => getOrCreateGuestToken());
  const [store, setStore] = useState<StoreData>({
    business: { name: 'সুনামশপ', address: 'সুনামগঞ্জ, বাংলাদেশ', mobile: '', email: '' },
    delivery_offer: {
      default_delivery_charge: 50,
      free_delivery_enabled: true,
      free_delivery_min_amount: 1000,
      promo_banner_bn: '৳ ১,০০০+ অর্ডারে সম্পূর্ণ ফ্রি ডেলিভারি!',
      promo_banner_en: 'Free delivery on orders of ৳ 1,000+!',
    },
    reward_credit: { enabled: true, earn_per_amount: 100, earn_credits: 1, credit_value_taka: 1 },
    categories: [],
    products: [],
    active_coupons: [],
  });
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);

  const [cart, setCart] = useState<StoreCartState>(EMPTY_CART);
  const [cartBusy, setCartBusy] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<number[]>(() => getLocalWishlist());

  const unwrap = <T,>(raw: unknown): T => {
    if (raw && typeof raw === 'object' && 'data' in raw && (raw as { data?: T }).data) {
      return (raw as { data: T }).data;
    }
    return raw as T;
  };

  useEffect(() => {
    setQty(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [productId]);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      try {
        const resp = await fetch(`${API_ORIGIN}/api/V1/User/public/storefront.php?limit=120`);
        if (!resp.ok) return;
        const data = unwrap<StoreData>(await resp.json());
        if (data?.business) setStore(data);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const loadCart = useCallback(async () => {
    const token = getUserToken();
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (guestToken) headers['X-Guest-Token'] = guestToken;
    try {
      const resp = await fetch(
        `${API_ORIGIN}/api/V1/User/public/cart.php?guest_token=${encodeURIComponent(guestToken)}`,
        { headers },
      );
      if (!resp.ok) return;
      const data = unwrap<StoreCartState>(await resp.json());
      if (data && Array.isArray(data.items)) setCart(data);
    } catch {
      // ignore
    }
  }, [guestToken]);

  const loadWishlist = useCallback(async () => {
    const token = getUserToken();
    if (!token) {
      setWishlistIds(getLocalWishlist());
      return;
    }
    try {
      const resp = await fetch(`${API_ORIGIN}/api/V1/User/public/wishlist.php`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) return;
      const data = unwrap<{ product_ids?: number[] }>(await resp.json());
      if (Array.isArray(data.product_ids)) setWishlistIds(data.product_ids);
    } catch {
      setWishlistIds(getLocalWishlist());
    }
  }, []);

  useEffect(() => {
    void loadCart();
    void loadWishlist();
  }, [user, loadCart, loadWishlist]);

  const postCart = async (body: Record<string, unknown>) => {
    setCartBusy(true);
    try {
      const token = getUserToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      if (guestToken) headers['X-Guest-Token'] = guestToken;
      const resp = await fetch(`${API_ORIGIN}/api/V1/User/public/cart.php`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...body, guest_token: guestToken }),
      });
      if (!resp.ok) return;
      const data = unwrap<StoreCartState>(await resp.json());
      if (data && Array.isArray(data.items)) setCart(data);
    } finally {
      setCartBusy(false);
    }
  };

  const handleToggleWishlist = async (pid: number) => {
    const token = getUserToken();
    if (!token || !user) {
      // Guest wishlist works immediately in localStorage — NO login required!
      setWishlistIds(toggleLocalWishlist(pid));
      return;
    }
    const resp = await fetch(`${API_ORIGIN}/api/V1/User/public/wishlist.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ product_id: pid }),
    });
    if (!resp.ok) return;
    const data = unwrap<{ product_ids?: number[] }>(await resp.json());
    if (Array.isArray(data.product_ids)) setWishlistIds(data.product_ids);
  };

  const requireLoginForCart = async (pid: number, q: number, goCheckout = false) => {
    const token = getUserToken();
    if (!token || !user) {
      onNavigate('/login');
      return;
    }
    await postCart({ action: 'add', product_id: pid, quantity: q });
    if (goCheckout) {
      onNavigate('/dashboard/order');
    } else {
      const prod = store.products.find((p) => p.id === pid);
      showToast(
        bn ? 'কার্টে যোগ হয়েছে!' : 'Added to cart!',
        {
          tone: 'success',
          message: prod ? (bn ? prod.name : prod.name_en || prod.name) : undefined,
          durationMs: 2200,
        },
      );
    }
  };

  const product: StoreProd | null = useMemo(
    () => store.products.find((p) => p.id === productId) ?? null,
    [store.products, productId],
  );

  const related = useMemo(() => {
    if (!product) return [];
    const sameCat = store.products.filter(
      (p) => p.id !== product.id && p.category_id && p.category_id === product.category_id,
    );
    const pool = sameCat.length >= 4 ? sameCat : store.products.filter((p) => p.id !== product.id);
    return pool.slice(0, 5);
  }, [store.products, product]);

  const imgUrl = product ? resolveStoreImg(product.image) : null;
  const wished = product ? wishlistIds.includes(product.id) : false;

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const waShare = product
    ? `https://wa.me/?text=${encodeURIComponent(`${product.name} — ${fmtBDT(product.sell_price)}\n${shareUrl}`)}`
    : '#';

  const handleCopy = () => {
    void navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#18201C]">
      <StoreHeader
        bn={bn}
        toggleLang={toggleLang}
        userName={user ? user.first_name : null}
        categories={store.categories}
        deliveryOffer={store.delivery_offer}
        rewardCredit={store.reward_credit}
        coupons={store.active_coupons}
        cartCount={cart.count}
        cartSubtotal={cart.subtotal}
        wishlistCount={wishlistIds.length}
        search={search}
        onSearchChange={setSearch}
        onSearchSubmit={() => onNavigate('/')}
        onPickCategory={() => onNavigate('/')}
        onOpenCart={() => setCartOpen(true)}
        onOpenWishlist={() => setWishlistOpen(true)}
        onNavigate={onNavigate}
      />

      <main className="flex-1 w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-8 sm:py-12 space-y-14">
        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#5E6B64]">
            <button type="button" onClick={() => onNavigate('/')} className="hover:text-[#106030] cursor-pointer">
              {bn ? 'হোম' : 'Home'}
            </button>
            <ChevronRight className="h-3.5 w-3.5" />
            {product?.category_name && (
              <>
                <span className="text-[#5E6B64]">{product.category_name.split('(')[0].trim()}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </>
            )}
            <span className="text-[#106030] truncate max-w-[260px]">
              {product ? (bn ? product.name : product.name_en || product.name) : bn ? 'পণ্যের বিবরণ' : 'Product'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5E6B64] hover:text-[#106030] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {bn ? 'শপে ফিরে যান' : 'Back to Shop'}
          </button>
        </div>

        {/* Product Detail Content */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 animate-pulse">
            <div className="lg:col-span-5 aspect-square rounded-3xl bg-[#F2F6F3]" />
            <div className="lg:col-span-7 space-y-4">
              <div className="h-5 w-32 bg-[#F2F6F3]" />
              <div className="h-10 w-3/4 bg-[#F2F6F3]" />
              <div className="h-8 w-40 bg-[#F2F6F3]" />
              <div className="h-14 w-full max-w-md bg-[#F2F6F3]" />
            </div>
          </div>
        ) : !product ? (
          <div className="rounded-3xl border border-dashed border-[#E5EBE7] py-20 text-center space-y-4">
            <Package className="h-12 w-12 mx-auto text-[#CBD5CE]" />
            <div className="text-base font-bold text-[#5E6B64]">
              {bn ? 'পণ্যটি পাওয়া যায়নি।' : 'Product not found.'}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="rounded-xl bg-[#106030] px-7 py-3 text-xs font-extrabold uppercase tracking-[0.1em] text-white cursor-pointer"
            >
              {bn ? 'হোম পেজে যান' : 'GO HOME'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 xl:gap-14 items-start">
            {/* Left Studio Image Frame */}
            <div className="lg:col-span-5">
              <div className="relative overflow-hidden rounded-3xl border border-[#E5EBE7] bg-white aspect-square shadow-[0_24px_50px_-28px_rgba(11,72,35,0.22)]">
                {imgUrl ? (
                  <img
                    src={imgUrl}
                    alt={product.name}
                    className="h-full w-full object-contain p-6"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[#CBD5CE]">
                    <Package className="h-20 w-20 stroke-[1.2]" />
                  </div>
                )}
                <span
                  className={`absolute top-4 left-4 rounded-full px-3.5 py-1 text-[10.5px] font-black uppercase tracking-wider text-white shadow-sm ${
                    product.in_stock ? 'bg-[#2E9A46]' : 'bg-[#5E6B64]'
                  }`}
                >
                  {product.in_stock ? (bn ? 'স্টকে আছে' : 'IN STOCK') : bn ? 'স্টক শেষ' : 'OUT OF STOCK'}
                </span>
              </div>
            </div>

            {/* Right Info & Actions */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#F89810]">
                    {product.category_name || (bn ? 'নিত্যপণ্য' : 'Grocery')}
                  </span>
                  {product.bxgy_badge && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
                      <Gift className="h-3 w-3" />
                      {bn ? product.bxgy_badge.label_bn : product.bxgy_badge.label_en}
                    </span>
                  )}
                </div>
                <h1 className="text-2xl sm:text-4xl font-black text-[#18201C] leading-tight">
                  {bn ? product.name : product.name_en || product.name}
                </h1>
                {product.name_en && bn && (
                  <div className="text-sm font-semibold text-[#5E6B64]">{product.name_en}</div>
                )}
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#5E6B64]">
                  <div className="flex items-center gap-0.5 text-[#F89810]">
                    <Star className="h-4 w-4 fill-[#F89810]" />
                    <Star className="h-4 w-4 fill-[#F89810]" />
                    <Star className="h-4 w-4 fill-[#F89810]" />
                    <Star className="h-4 w-4 fill-[#F89810]" />
                    <Star className="h-4 w-4 fill-[#F89810]/40" />
                  </div>
                  <span className="h-3.5 w-px bg-[#E5EBE7]" />
                  <span>SKU: <strong className="text-[#18201C] font-mono">{product.sku}</strong></span>
                  <span className="h-3.5 w-px bg-[#E5EBE7]" />
                  <span>{bn ? 'ইউনিট:' : 'Unit:'} <strong className="text-[#18201C]">{product.unit}</strong></span>
                </div>
              </div>

              {/* Price Box */}
              <div className="inline-flex items-baseline gap-3 rounded-2xl border border-[#E5EBE7] bg-[#FAF9F5] px-6 py-4">
                <span className="text-3xl sm:text-4xl font-black text-[#106030] tabular-nums">
                  {fmtBDT(product.sell_price)}
                </span>
                <span className="text-xs font-bold text-[#5E6B64]">/ {product.unit}</span>
              </div>

              {/* Quantity & CTA Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <div className="inline-flex items-center rounded-xl border-2 border-[#E5EBE7] bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="p-3 text-[#18201C] hover:bg-[#F2F6F3] cursor-pointer transition"
                    aria-label="Decrease"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="px-5 text-sm font-black tabular-nums">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(99, q + 1))}
                    className="p-3 text-[#18201C] hover:bg-[#F2F6F3] cursor-pointer transition"
                    aria-label="Increase"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!product.in_stock || cartBusy}
                  onClick={() => void requireLoginForCart(product.id, qty, false)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#106030] px-8 py-3.5 text-xs font-extrabold uppercase tracking-[0.12em] text-white shadow-[0_14px_26px_-10px_rgba(16,96,48,0.55)] hover:bg-[#0B4823] disabled:bg-[#5E6B64] cursor-pointer transition"
                >
                  <ShoppingBag className="h-4 w-4 text-[#F89810]" />
                  {product.in_stock ? (bn ? 'কার্টে যোগ করুন' : 'ADD TO CART') : bn ? 'স্টক শেষ' : 'OUT OF STOCK'}
                </button>

                <button
                  type="button"
                  disabled={!product.in_stock || cartBusy}
                  onClick={() => void requireLoginForCart(product.id, qty, true)}
                  className="inline-flex items-center justify-center rounded-xl bg-[#F89810] px-7 py-3.5 text-xs font-extrabold uppercase tracking-[0.12em] text-white hover:bg-[#e0860b] disabled:opacity-50 cursor-pointer transition shadow-sm"
                >
                  {bn ? 'এখনই কিনুন' : 'BUY NOW'}
                </button>

                <button
                  type="button"
                  onClick={() => void handleToggleWishlist(product.id)}
                  aria-label="Wishlist"
                  className={`flex h-12 w-12 items-center justify-center rounded-xl border-2 cursor-pointer transition ${
                    wished
                      ? 'border-[#F89810] bg-[#FFF9F0] text-[#F89810]'
                      : 'border-[#E5EBE7] bg-white text-[#5E6B64] hover:border-[#F89810] hover:text-[#F89810]'
                  }`}
                >
                  <Heart className={`h-5 w-5 ${wished ? 'fill-[#F89810]' : ''}`} />
                </button>
              </div>

              {/* Delivery & Guarantee Highlights */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="flex items-center gap-3 rounded-2xl border border-[#E5EBE7] bg-[#FAF9F5] p-3.5">
                  <Truck className="h-5 w-5 text-[#F89810] shrink-0" />
                  <div className="text-xs">
                    <div className="font-extrabold text-[#18201C]">{bn ? 'দ্রুত হোম ডেলিভারি' : 'Fast Home Delivery'}</div>
                    <div className="text-[#5E6B64]">
                      {store.delivery_offer.free_delivery_enabled
                        ? bn
                          ? `${fmtBDT(store.delivery_offer.free_delivery_min_amount)}+ অর্ডারে ফ্রি`
                          : `Free on ${fmtBDT(store.delivery_offer.free_delivery_min_amount)}+`
                        : `${fmtBDT(store.delivery_offer.default_delivery_charge)}`}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-[#E5EBE7] bg-[#FAF9F5] p-3.5">
                  <Gift className="h-5 w-5 text-[#2E9A46] shrink-0" />
                  <div className="text-xs">
                    <div className="font-extrabold text-[#18201C]">{bn ? 'Reward Credit সুবিধা' : 'Reward Credit'}</div>
                    <div className="text-[#5E6B64]">
                      {store.reward_credit.enabled
                        ? bn
                          ? `প্রতি ${fmtBDT(store.reward_credit.earn_per_amount)} = ${store.reward_credit.earn_credits} ক্রেডিট`
                          : `${store.reward_credit.earn_credits} cr / ${fmtBDT(store.reward_credit.earn_per_amount)}`
                        : bn
                          ? 'বিশেষ সদস্য ছাড়'
                          : 'Member perks'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-[#E5EBE7] bg-[#FAF9F5] p-3.5">
                  <ShieldCheck className="h-5 w-5 text-[#106030] shrink-0" />
                  <div className="text-xs">
                    <div className="font-extrabold text-[#18201C]">{bn ? '১০০% আসল পণ্য' : '100% Authentic'}</div>
                    <div className="text-[#5E6B64]">{bn ? 'সুনামশপের যাচাইকৃত মান' : 'Quality checked by SunamShop'}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-[#E5EBE7] bg-[#FAF9F5] p-3.5">
                  <RotateCcw className="h-5 w-5 text-[#106030] shrink-0" />
                  <div className="text-xs">
                    <div className="font-extrabold text-[#18201C]">{bn ? 'সহজ রিটার্ন পলিসি' : 'Easy Returns'}</div>
                    <div className="text-[#5E6B64]">{bn ? 'ডিজিটাল ইনভয়েস ও রিফান্ড' : 'Digital invoice & refunds'}</div>
                  </div>
                </div>
              </div>

              {/* Share Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E5EBE7]">
                <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5E6B64]">
                  {bn ? 'শেয়ার করুন:' : 'SHARE:'}
                </span>
                <a
                  href={waShare}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E9A46] px-3.5 py-2 text-[11px] font-bold text-white hover:bg-[#24823a] transition"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EBE7] bg-white px-3.5 py-2 text-[11px] font-bold text-[#18201C] hover:border-[#106030] cursor-pointer transition"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#2E9A46]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? (bn ? 'লিংক কপি হয়েছে!' : 'Copied!') : bn ? 'লিংক কপি' : 'Copy Link'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Related Products */}
        {related.length > 0 && (
          <section className="pt-8 border-t border-[#E5EBE7] space-y-6">
            <div>
              <div className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#F89810]">
                {bn ? 'আপনার পছন্দ হতে পারে' : 'YOU MAY ALSO LIKE'}
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-[#18201C]">
                {bn ? 'একই ধরনের আরও পণ্য' : 'Related Products'}
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
              {related.map((rp) => {
                const rImg = resolveStoreImg(rp.image);
                return (
                  <button
                    key={rp.id}
                    type="button"
                    onClick={() => onNavigate(buildProductPath(rp))}
                    className="group flex flex-col text-center cursor-pointer"
                  >
                    <div className="relative w-full overflow-hidden rounded-xl bg-white border border-[#E5EBE7] aspect-[4/4.6]">
                      {rImg ? (
                        <img
                          src={rImg}
                          alt={rp.name}
                          loading="lazy"
                          className="h-full w-full object-contain p-3 group-hover:scale-105 transition duration-500"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#CBD5CE]">
                          <Package className="h-10 w-10 stroke-[1.4]" />
                        </div>
                      )}
                    </div>
                    <div className="pt-2.5 w-full space-y-0.5">
                      <div className="text-[13px] font-bold text-[#18201C] truncate group-hover:text-[#106030]">
                        {bn ? rp.name : rp.name_en || rp.name}
                      </div>
                      <div className="text-[14px] font-black text-[#106030] tabular-nums">
                        {fmtBDT(rp.sell_price)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <StoreFaqAndFooter bn={bn} business={store.business} onNavigate={onNavigate} />

      <StoreCartDrawer
        bn={bn}
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        busy={cartBusy}
        deliveryOffer={store.delivery_offer}
        isLoggedIn={Boolean(user)}
        onUpdateQty={(pid, q) => void postCart({ action: 'update', product_id: pid, quantity: q })}
        onRemove={(pid) => void postCart({ action: 'remove', product_id: pid })}
        onClear={() => void postCart({ action: 'clear' })}
        onCheckout={() => {
          setCartOpen(false);
          onNavigate(user ? '/dashboard/order' : '/login');
        }}
      />

      <StoreWishlistDrawer
        bn={bn}
        open={wishlistOpen}
        onClose={() => setWishlistOpen(false)}
        wishlistIds={wishlistIds}
        products={store.products}
        isLoggedIn={Boolean(user)}
        onRemove={(pid) => void handleToggleWishlist(pid)}
        onMoveToCart={(pid) => {
          setWishlistOpen(false);
          void requireLoginForCart(pid, 1, false);
        }}
        onOpenProduct={(path) => onNavigate(path)}
      />
    </div>
  );
}
