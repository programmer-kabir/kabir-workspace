import { useCallback, useEffect, useState } from 'react';
import { Gift, Heart, Package, ShoppingBag, Star } from 'lucide-react';
import { getUserToken } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useLang } from '../lib/i18n';
import { useToast } from '../lib/toast';
import { StoreCartDrawer } from '../components/store/StoreCartDrawer';
import { StoreHeader } from '../components/store/StoreHeader';
import { StoreHero } from '../components/store/StoreHero';
import { StoreHighlights } from '../components/store/StoreHighlights';
import { StoreWishlistDrawer } from '../components/store/StoreWishlistDrawer';
import {
  StoreCategoryBanners,
  StoreCommunityBand,
  StoreFaqAndFooter,
  StoreHowToOrder,
  StoreOffersBanner,
  StoreTrustStrip,
} from '../components/store/StoreSections';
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
  type StoreSlotSummary,
} from '../components/store/storeTypes';

const EMPTY_CART: StoreCartState = { items: [], subtotal: 0, total_qty: 0, count: 0 };

function CardImg({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center text-[#CBD5CE]">
        <Package className="h-11 w-11 stroke-[1.4]" />
      </div>
    );
  }
  return (
    <img
      key={src}
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-full w-full object-contain p-3 group-hover:scale-105 transition duration-500"
    />
  );
}

export function PublicLandingPage({ onNavigate }: { onNavigate: (path: string) => void }) {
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
  const [summary, setSummary] = useState<StoreSlotSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCat, setSelectedCat] = useState<number | null>(null);
  const [search, setSearch] = useState('');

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

  const loadStore = useCallback(async (catId: number | null, q: string) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '80' });
      if (catId) qs.set('category_id', String(catId));
      if (q.trim()) qs.set('q', q.trim());
      const resp = await fetch(`${API_ORIGIN}/api/V1/User/public/storefront.php?${qs.toString()}`);
      if (!resp.ok) return;
      const data = unwrap<StoreData>(await resp.json());
      if (data?.business) setStore(data);
    } finally {
      setLoading(false);
    }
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
      // ignore transient errors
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
    const t = setTimeout(() => void loadStore(selectedCat, search), search ? 250 : 0);
    return () => clearTimeout(t);
  }, [selectedCat, search, loadStore]);

  useEffect(() => {
    void loadCart();
    void loadWishlist();
    void (async () => {
      try {
        const resp = await fetch(`${API_ORIGIN}/api/V1/User/public/summary.php`);
        if (!resp.ok) return;
        const raw = unwrap<{ summary?: StoreSlotSummary }>(await resp.json());
        if (raw.summary) setSummary(raw.summary);
      } catch {
        // optional
      }
    })();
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

  const handleAddToCart = async (productId: number) => {
    const token = getUserToken();
    if (!token || !user) {
      onNavigate('/login');
      return;
    }
    await postCart({ action: 'add', product_id: productId, quantity: 1 });
    const prod = store.products.find((p) => p.id === productId);
    showToast(
      bn ? 'কার্টে যোগ হয়েছে!' : 'Added to cart!',
      {
        tone: 'success',
        message: prod ? (bn ? prod.name : prod.name_en || prod.name) : undefined,
        durationMs: 2200,
      },
    );
  };

  const handleToggleWishlist = async (productId: number) => {
    const token = getUserToken();
    if (!token || !user) {
      // Guest wishlist works immediately in localStorage — NO login required!
      const next = toggleLocalWishlist(productId);
      setWishlistIds(next);
      const saved = next.includes(productId);
      showToast(
        saved
          ? bn ? 'উইশলিস্টে সেভ হয়েছে' : 'Saved to wishlist'
          : bn ? 'উইশলিস্ট থেকে সরানো হয়েছে' : 'Removed from wishlist',
        { tone: saved ? 'success' : 'info', durationMs: 1800 },
      );
      return;
    }
    const resp = await fetch(`${API_ORIGIN}/api/V1/User/public/wishlist.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ product_id: productId }),
    });
    if (!resp.ok) return;
    const data = unwrap<{ product_ids?: number[] }>(await resp.json());
    if (Array.isArray(data.product_ids)) setWishlistIds(data.product_ids);
  };

  const mainCats = store.categories.filter((c) => c.parent_id === 0);
  const handleOrderClick = () => onNavigate(user ? '/dashboard/order' : '/login');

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
        onSearchSubmit={() => document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })}
        onPickCategory={setSelectedCat}
        onOpenCart={() => setCartOpen(true)}
        onOpenWishlist={() => setWishlistOpen(true)}
        onNavigate={onNavigate}
      />

      <StoreHero
        bn={bn}
        deliveryOffer={store.delivery_offer}
        rewardCredit={store.reward_credit}
        featuredProducts={store.products}
        search={search}
        onSearchChange={setSearch}
        onSearchSubmit={() => document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })}
        onOrderClick={handleOrderClick}
        onOpenProduct={(path) => onNavigate(path)}
      />

      <StoreTrustStrip
        bn={bn}
        deliveryOffer={store.delivery_offer}
        rewardCredit={store.reward_credit}
      />

      <StoreCategoryBanners
        bn={bn}
        categories={store.categories}
        products={store.products}
        onPickCategory={setSelectedCat}
      />

      <StoreHighlights
        bn={bn}
        topSelling={store.top_selling ?? []}
        trending={store.trending ?? []}
        newArrivals={store.new_arrivals ?? []}
        wishlistIds={wishlistIds}
        cartBusy={cartBusy}
        onAddToCart={(pid) => void handleAddToCart(pid)}
        onToggleWishlist={(pid) => void handleToggleWishlist(pid)}
        onOpenProduct={(path) => onNavigate(path)}
      />

      {/* Full-Width Product Catalog */}
      <section id="catalog" className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-14 space-y-8 flex-1">
        <div className="text-center space-y-1.5">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#F89810]">
            {bn ? 'সুনামশপ কালেকশন' : 'SUNAMSHOP COLLECTIONS'}
          </div>
          <h2 className="text-2xl sm:text-[30px] font-black uppercase tracking-[0.04em] text-[#18201C]">
            {bn ? 'জনপ্রিয় নিত্যপণ্যসমূহ' : 'FEATURED PRODUCTS'}
          </h2>
        </div>

        {/* Underlined Category Filter Tabs */}
        <div className="flex items-center justify-start sm:justify-center gap-6 overflow-x-auto border-b border-[#E5EBE7] pb-px">
          <button
            type="button"
            onClick={() => setSelectedCat(null)}
            className={`shrink-0 pb-3 text-[12px] font-bold uppercase tracking-[0.08em] border-b-2 cursor-pointer transition ${
              selectedCat === null ? 'border-[#106030] text-[#106030]' : 'border-transparent text-[#5E6B64] hover:text-[#18201C]'
            }`}
          >
            {bn ? 'সব পণ্য' : 'ALL'}
          </button>
          {(mainCats.length > 0 ? mainCats : store.categories).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCat(c.id)}
              className={`shrink-0 pb-3 text-[12px] font-bold uppercase tracking-[0.08em] border-b-2 cursor-pointer transition ${
                selectedCat === c.id ? 'border-[#106030] text-[#106030]' : 'border-transparent text-[#5E6B64] hover:text-[#18201C]'
              }`}
            >
              {c.name.split('(')[0].trim()}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="space-y-2 animate-pulse">
                <div className="aspect-[4/4.8] rounded-xl bg-[#F2F6F3]" />
                <div className="h-3.5 w-3/4 mx-auto bg-[#F2F6F3]" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-6 gap-y-10">
            {store.products.slice(0, 15).map((p) => {
              const wished = wishlistIds.includes(p.id);
              return (
                <div key={p.id} className="group flex flex-col">
                  <div className="relative overflow-hidden rounded-xl bg-white border border-[#E5EBE7] aspect-[4/4.8]">
                    <button
                      type="button"
                      onClick={() => onNavigate(buildProductPath(p))}
                      className="block h-full w-full cursor-pointer"
                    >
                      <CardImg src={resolveStoreImg(p.image)} alt={p.name} />
                    </button>
                    <span
                      className={`absolute top-2.5 left-2.5 rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-white shadow-xs ${
                        p.in_stock ? 'bg-[#2E9A46]' : 'bg-[#5E6B64]'
                      }`}
                    >
                      {p.in_stock ? (bn ? 'স্টকে আছে' : 'IN STOCK') : bn ? 'শেষ' : 'OUT'}
                    </span>
                    {p.bxgy_badge && (
                      <span className="absolute bottom-10 left-2.5 right-2.5 inline-flex items-center justify-center gap-1 rounded-full bg-emerald-600/95 px-2.5 py-0.5 text-[9.5px] font-extrabold text-white shadow-sm">
                        <Gift className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">{bn ? p.bxgy_badge.label_bn : p.bxgy_badge.label_en}</span>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleToggleWishlist(p.id)}
                      aria-label="Wishlist"
                      className={`absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm cursor-pointer transition ${
                        wished ? 'text-[#F89810] ss-heart-pop' : 'text-[#5E6B64] hover:text-[#F89810]'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${wished ? 'fill-[#F89810]' : ''}`} />
                    </button>
                    <button
                      type="button"
                      disabled={!p.in_stock || cartBusy}
                      onClick={() => void handleAddToCart(p.id)}
                      className="w-full absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-[#106030]/95 py-2.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white translate-y-full group-hover:translate-y-0 hover:bg-[#F89810] disabled:bg-[#5E6B64] cursor-pointer transition duration-300"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      {p.in_stock ? (bn ? 'কার্টে যোগ করুন' : 'ADD TO CART') : bn ? 'স্টক শেষ' : 'OUT OF STOCK'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(buildProductPath(p))}
                    className="pt-3 text-center space-y-1 cursor-pointer"
                  >
                    <div className="text-[13.5px] font-bold text-[#18201C] truncate group-hover:text-[#106030] transition">
                      {bn ? p.name : p.name_en || p.name}
                    </div>
                    <div className="text-[11.5px] text-[#5E6B64] truncate">
                      {p.category_name} · {p.unit}
                    </div>
                    <div className="flex items-center justify-center gap-0.5 text-[#F89810]">
                      <Star className="h-3 w-3 fill-[#F89810]" />
                      <Star className="h-3 w-3 fill-[#F89810]" />
                      <Star className="h-3 w-3 fill-[#F89810]" />
                      <Star className="h-3 w-3 fill-[#F89810]" />
                      <Star className="h-3 w-3 fill-[#F89810]/35" />
                    </div>
                    <div className="text-[15px] font-black text-[#106030] tabular-nums">{fmtBDT(p.sell_price)}</div>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="text-center pt-4">
          <button
            type="button"
            onClick={() => onNavigate(selectedCat ? `/shop?category=${selectedCat}` : '/shop')}
            className="inline-flex items-center justify-center rounded-xl border-2 border-[#106030] px-10 py-3.5 text-xs font-extrabold uppercase tracking-[0.12em] text-[#106030] hover:bg-[#106030] hover:text-white cursor-pointer transition"
          >
            {bn ? 'সম্পূর্ণ শপ পেজে সব পণ্য দেখুন →' : 'VIEW ALL IN SHOP →'}
          </button>
        </div>
      </section>

      <StoreOffersBanner
        bn={bn}
        deliveryOffer={store.delivery_offer}
        rewardCredit={store.reward_credit}
        coupons={store.active_coupons}
        sampleProduct={store.products.find((p) => Boolean(p.image))}
        onOrderClick={handleOrderClick}
      />

      <StoreHowToOrder bn={bn} />

      <StoreCommunityBand bn={bn} summary={summary} onNavigate={onNavigate} />

      <StoreFaqAndFooter bn={bn} business={store.business} onNavigate={onNavigate} />

      <StoreCartDrawer
        bn={bn}
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        busy={cartBusy}
        deliveryOffer={store.delivery_offer}
        isLoggedIn={Boolean(user)}
        onUpdateQty={(pid, qty) => void postCart({ action: 'update', product_id: pid, quantity: qty })}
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
          void handleAddToCart(pid);
        }}
        onOpenProduct={(path) => onNavigate(path)}
      />
    </div>
  );
}
