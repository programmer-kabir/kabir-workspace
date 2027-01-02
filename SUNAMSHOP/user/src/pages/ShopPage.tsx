import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  Gift,
  Heart,
  Package,
  RotateCcw,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Truck,
  X,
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
} from '../components/store/storeTypes';

type SortOption = 'default' | 'price_asc' | 'price_desc' | 'name_asc';
const EMPTY_CART: StoreCartState = { items: [], subtotal: 0, total_qty: 0, count: 0 };

function readShopQuery() {
  if (typeof window === 'undefined') return { catId: null as number | null, q: '' };
  const params = new URLSearchParams(window.location.search);
  const c = Number(params.get('category') || 0);
  return { catId: c > 0 ? c : null, q: params.get('q') || '' };
}

export function ShopPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { user } = useAuth();
  const { lang, toggleLang } = useLang();
  const { showToast } = useToast();
  const bn = lang === 'bn';

  const initial = readShopQuery();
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
  const [selectedCat, setSelectedCat] = useState<number | null>(initial.catId);
  const [search, setSearch] = useState(initial.q);
  const [catFilter, setCatFilter] = useState('');
  const [expandedIds, setExpandedIds] = useState<number[]>([]);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [priceRange, setPriceRange] = useState<'all' | 'under100' | '100to300' | 'over300'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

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

  const syncUrl = (catId: number | null, q: string) => {
    const params = new URLSearchParams();
    if (catId && catId > 0) params.set('category', String(catId));
    if (q.trim()) params.set('q', q.trim());
    const qs = params.toString();
    window.history.replaceState(null, '', qs ? `/shop?${qs}` : '/shop');
  };

  const loadStore = useCallback(async (catId: number | null, q: string) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '120' });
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

  useEffect(() => {
    const t = setTimeout(() => void loadStore(selectedCat, search), search ? 250 : 0);
    return () => clearTimeout(t);
  }, [selectedCat, search, loadStore]);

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

  const mainCats = useMemo(() => store.categories.filter((c) => c.parent_id === 0), [store.categories]);
  const subsOf = (pid: number) => store.categories.filter((c) => c.parent_id === pid);

  const selectedCatObj = useMemo(
    () => store.categories.find((c) => c.id === selectedCat) ?? null,
    [store.categories, selectedCat],
  );

  const visibleSubsStrip = useMemo(() => {
    if (!selectedCatObj) return [];
    const targetParent = selectedCatObj.parent_id === 0 ? selectedCatObj.id : selectedCatObj.parent_id;
    return store.categories.filter((c) => c.parent_id === targetParent);
  }, [store.categories, selectedCatObj]);

  const filteredSidebarCats = useMemo(() => {
    const kw = catFilter.trim().toLowerCase();
    const base = mainCats.length > 0 ? mainCats : store.categories;
    if (!kw) return base;
    return base.filter((m) => {
      if (m.name.toLowerCase().includes(kw)) return true;
      return subsOf(m.id).some((s) => s.name.toLowerCase().includes(kw));
    });
  }, [mainCats, store.categories, catFilter]);

  const displayedProducts = useMemo(() => {
    let list = [...store.products];
    if (inStockOnly) list = list.filter((p) => p.in_stock);
    if (priceRange === 'under100') list = list.filter((p) => p.sell_price <= 100);
    else if (priceRange === '100to300') list = list.filter((p) => p.sell_price > 100 && p.sell_price <= 300);
    else if (priceRange === 'over300') list = list.filter((p) => p.sell_price > 300);
    if (sortBy === 'price_asc') list.sort((a, b) => a.sell_price - b.sell_price);
    else if (sortBy === 'price_desc') list.sort((a, b) => b.sell_price - a.sell_price);
    else if (sortBy === 'name_asc') {
      list.sort((a, b) => (bn ? a.name : a.name_en || a.name).localeCompare(bn ? b.name : b.name_en || b.name));
    }
    return list;
  }, [store.products, inStockOnly, priceRange, sortBy, bn]);

  const activeFilterCount =
    (selectedCat !== null ? 1 : 0) +
    (search.trim() !== '' ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (priceRange !== 'all' ? 1 : 0);

  const resetAllFilters = () => {
    setSelectedCat(null);
    setSearch('');
    setCatFilter('');
    setInStockOnly(false);
    setPriceRange('all');
    setSortBy('default');
    syncUrl(null, '');
  };

  const pickCat = (id: number | null) => {
    setSelectedCat(id);
    syncUrl(id, search);
    setMobileFilterOpen(false);
  };

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const sidebarContent = (
    <div className="space-y-5">
      {/* Product Search */}
      <div className="relative">
        <Search className="h-4 w-4 text-[#106030] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            syncUrl(selectedCat, e.target.value);
          }}
          placeholder={bn ? 'পণ্য বা SKU খুঁজুন...' : 'Search product or SKU...'}
          className="w-full rounded-xl border border-[#E5EBE7] bg-[#FAF9F5] pl-10 pr-8 py-2.5 text-xs font-medium text-[#18201C] placeholder:text-[#5E6B64]/70 focus:outline-none focus:bg-white focus:border-[#106030] focus:ring-2 focus:ring-[#106030]/10 transition"
        />
        {search && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              syncUrl(selectedCat, '');
            }}
            aria-label="Clear"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9AA69F] hover:text-[#18201C] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Category Tree Filter */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black uppercase tracking-[0.14em] text-[#106030]">
            {bn ? 'ক্যাটাগরি' : 'CATEGORIES'}
          </span>
          <span className="rounded-full bg-[#F2F6F3] px-2 py-0.5 text-[10px] font-bold text-[#5E6B64]">
            {mainCats.length || store.categories.length}
          </span>
        </div>

        {mainCats.length > 6 && (
          <input
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            placeholder={bn ? 'ক্যাটাগরি ফিল্টার...' : 'Filter categories...'}
            className="w-full rounded-lg border border-dashed border-[#D8E2DC] bg-white px-3 py-1.5 text-[11.5px] focus:outline-none focus:border-[#106030] transition"
          />
        )}

        <div className="space-y-1 max-h-[380px] overflow-y-auto pr-1.5 ss-thin-scroll">
          <button
            type="button"
            onClick={() => pickCat(null)}
            className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs cursor-pointer transition ${
              selectedCat === null
                ? 'bg-gradient-to-r from-[#106030] to-[#0B4823] text-white font-extrabold shadow-[0_8px_18px_-8px_rgba(16,96,48,0.55)]'
                : 'bg-[#FAF9F5] text-[#18201C] hover:bg-[#F2F6F3] font-bold'
            }`}
          >
            <span>{bn ? 'সব পণ্য' : 'All Products'}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums ${
                selectedCat === null ? 'bg-white/20 text-white' : 'bg-white text-[#106030]'
              }`}
            >
              {mainCats.reduce((acc, c) => acc + c.product_count, 0) || store.products.length}
            </span>
          </button>

          {filteredSidebarCats.map((cat) => {
            const subs = subsOf(cat.id);
            const active = selectedCat === cat.id;
            const hasActiveSub = subs.some((s) => s.id === selectedCat);
            const expanded = expandedIds.includes(cat.id) || active || hasActiveSub;
            const thumb = resolveStoreImg(cat.image);
            return (
              <div key={cat.id} className="space-y-0.5">
                <div
                  className={`flex items-center gap-1 rounded-xl transition ${
                    active
                      ? 'bg-[#106030]/10 ring-1 ring-[#106030]/25'
                      : hasActiveSub
                        ? 'bg-[#FFF9F0]'
                        : 'hover:bg-[#F2F6F3]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => pickCat(cat.id)}
                    className={`flex-1 flex items-center justify-between gap-2 px-2 py-1.5 text-xs cursor-pointer min-w-0 ${
                      active ? 'text-[#106030] font-extrabold' : 'text-[#18201C] font-semibold'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="h-7 w-7 shrink-0 overflow-hidden rounded-lg bg-[#FAF9F5] border border-[#E5EBE7] flex items-center justify-center shadow-2xs">
                        {thumb ? (
                          <img src={thumb} alt={cat.name} className="h-full w-full object-cover" />
                        ) : (
                          <Folder className="h-3.5 w-3.5 text-[#106030]/50" />
                        )}
                      </span>
                      <span className="truncate text-left">{cat.name.split('(')[0].trim()}</span>
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums shrink-0 ${
                        active ? 'bg-[#106030] text-white' : 'bg-[#F2F6F3] text-[#5E6B64]'
                      }`}
                    >
                      {cat.product_count}
                    </span>
                  </button>
                  {subs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => toggleExpand(cat.id)}
                      className="pr-2 pl-1 py-2 text-[#5E6B64] hover:text-[#106030] cursor-pointer"
                      aria-label="Toggle subcategories"
                    >
                      <ChevronDown className={`h-3.5 w-3.5 transition ${expanded ? 'rotate-180 text-[#F89810]' : ''}`} />
                    </button>
                  )}
                </div>

                {expanded && subs.length > 0 && (
                  <div className="ml-5 pl-3 border-l-2 border-[#E5EBE7] space-y-0.5 py-1">
                    {subs.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => pickCat(sub.id)}
                        className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11.5px] cursor-pointer transition ${
                          selectedCat === sub.id
                            ? 'bg-[#F89810] text-white font-bold shadow-xs'
                            : 'text-[#5E6B64] hover:text-[#106030] hover:bg-[#FAF9F5] font-medium'
                        }`}
                      >
                        <span className="truncate text-left">{sub.name.split('(')[0].trim()}</span>
                        <span
                          className={`text-[10px] tabular-nums font-bold ${
                            selectedCat === sub.id ? 'text-white/90' : 'text-[#9AA69F]'
                          }`}
                        >
                          {sub.product_count}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Price Range Quick Chips */}
      <div className="space-y-2.5 border-t border-[#F0F4F1] pt-4">
        <div className="text-[11px] font-black uppercase tracking-[0.14em] text-[#106030]">
          {bn ? 'দামের সীমা' : 'PRICE RANGE'}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { id: 'all', label: bn ? 'সব দাম' : 'All Prices' },
            { id: 'under100', label: bn ? '৳ ০ – ১০০' : '৳ 0 – 100' },
            { id: '100to300', label: bn ? '৳ ১০০ – ৩০০' : '৳ 100 – 300' },
            { id: 'over300', label: bn ? '৳ ৩০০+' : '৳ 300+' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPriceRange(opt.id as typeof priceRange)}
              className={`rounded-lg py-1.5 px-2 text-[11px] font-bold cursor-pointer transition border ${
                priceRange === opt.id
                  ? 'border-[#106030] bg-[#106030] text-white'
                  : 'border-[#E5EBE7] bg-[#FAF9F5] text-[#5E6B64] hover:border-[#106030] hover:text-[#106030]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Modern Pill Toggle for In Stock Only */}
      <div className="border-t border-[#F0F4F1] pt-4">
        <button
          type="button"
          onClick={() => setInStockOnly((v) => !v)}
          className="w-full flex items-center justify-between gap-3 cursor-pointer"
        >
          <span className="text-xs font-bold text-[#18201C]">
            {bn ? 'শুধু স্টকে থাকা পণ্য' : 'In Stock Only'}
          </span>
          <span
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
              inStockOnly ? 'bg-[#106030]' : 'bg-[#D8E2DC]'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                inStockOnly ? 'translate-x-4.5' : 'translate-x-1'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Free Delivery Mini Promo Card */}
      {store.delivery_offer.free_delivery_enabled && (
        <div className="rounded-xl border border-[#106030]/15 bg-gradient-to-br from-[#F2F6F3] to-[#FAF9F5] p-3 flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F89810]/15 text-[#F89810]">
            <Truck className="h-4 w-4" />
          </span>
          <div className="text-[11px] leading-snug">
            <div className="font-extrabold text-[#106030]">{bn ? 'ফ্রি হোম ডেলিভারি' : 'Free Delivery'}</div>
            <div className="text-[#5E6B64]">
              {bn
                ? `${fmtBDT(store.delivery_offer.free_delivery_min_amount)}+ অর্ডারে`
                : `On orders ${fmtBDT(store.delivery_offer.free_delivery_min_amount)}+`}
            </div>
          </div>
        </div>
      )}
    </div>
  );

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
        onSearchChange={(val) => {
          setSearch(val);
          syncUrl(selectedCat, val);
        }}
        onSearchSubmit={() => syncUrl(selectedCat, search)}
        onPickCategory={pickCat}
        onOpenCart={() => setCartOpen(true)}
        onOpenWishlist={() => setWishlistOpen(true)}
        onNavigate={onNavigate}
      />

      {/* Main Edge-to-Edge Catalog Layout (Sidebar docked flush left under Navbar) */}
      <main className="flex-1 w-full flex flex-col lg:flex-row">
        <aside className="hidden lg:flex lg:flex-col w-72 shrink-0 bg-white border-r border-[#E5EBE7] sticky top-[106px] h-[calc(100vh-106px)] overflow-y-auto ss-thin-scroll">
          <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#0B4823] to-[#106030] px-4 py-3 text-white sticky top-0 z-10">
            <div className="flex items-center gap-2 min-w-0">
              <SlidersHorizontal className="h-4 w-4 text-[#F89810] shrink-0" />
              <span className="text-xs font-black uppercase tracking-[0.08em] whitespace-nowrap">
                {bn ? 'ফিল্টার' : 'Filters'}
              </span>
              {activeFilterCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F89810] px-1.5 text-[10px] font-black text-white shrink-0">
                  {activeFilterCount}
                </span>
              )}
            </div>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 text-[10.5px] font-bold text-white/85 hover:text-[#F89810] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                {bn ? 'রিসেট' : 'Reset'}
              </button>
            )}
          </div>
          <div className="p-4 flex-1">{sidebarContent}</div>
        </aside>

        <div className="flex-1 min-w-0 px-4 sm:px-8 lg:px-10 py-6 space-y-5">
            {/* Compact inline breadcrumb */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-bold text-[#5E6B64]">
              <button type="button" onClick={() => onNavigate('/')} className="hover:text-[#106030] cursor-pointer">
                {bn ? 'হোম' : 'Home'}
              </button>
              <ChevronRight className="h-3.5 w-3.5" />
              <button type="button" onClick={() => pickCat(null)} className={`cursor-pointer ${!selectedCatObj ? 'text-[#106030]' : 'hover:text-[#106030]'}`}>
                {bn ? 'শপ' : 'Shop'}
              </button>
              {selectedCatObj && (
                <>
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span className="text-[#106030]">{selectedCatObj.name}</span>
                </>
              )}
            </div>
            {/* Sub-category Visual Chips */}
            {visibleSubsStrip.length > 0 && (
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {visibleSubsStrip.map((sub) => {
                  const thumb = resolveStoreImg(sub.image);
                  const active = selectedCat === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => pickCat(sub.id)}
                      className={`shrink-0 flex items-center gap-2 rounded-full border px-3 py-1.5 cursor-pointer transition ${
                        active
                          ? 'border-[#106030] bg-[#106030] text-white'
                          : 'border-[#E5EBE7] bg-[#FAF9F5] text-[#18201C] hover:border-[#106030]'
                      }`}
                    >
                      <span className="h-6 w-6 rounded-full overflow-hidden bg-white flex items-center justify-center shrink-0">
                        {thumb ? (
                          <img src={thumb} alt={sub.name} className="h-full w-full object-cover" />
                        ) : (
                          <Folder className="h-3 w-3 text-[#106030]/60" />
                        )}
                      </span>
                      <span className="text-xs font-bold whitespace-nowrap">{sub.name.split('(')[0].trim()}</span>
                      <span className="text-[10.5px] opacity-75">({sub.product_count})</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EBE7] pb-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(true)}
                  className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-[#E5EBE7] px-3.5 py-2 text-xs font-bold text-[#18201C]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#106030]" />
                  {bn ? 'ফিল্টার' : 'Filters'}
                </button>
                <span className="text-xs font-semibold text-[#5E6B64]">
                  {bn ? `মোট ${displayedProducts.length} টি পণ্য` : `${displayedProducts.length} products`}
                </span>
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-xl border border-[#E5EBE7] bg-white px-3.5 py-2 text-xs font-bold text-[#18201C] focus:outline-none focus:border-[#106030] cursor-pointer"
              >
                <option value="default">{bn ? 'সাজান: ডিফল্ট' : 'Sort: Default'}</option>
                <option value="price_asc">{bn ? 'দাম: কম থেকে বেশি' : 'Price: Low to High'}</option>
                <option value="price_desc">{bn ? 'দাম: বেশি থেকে কম' : 'Price: High to Low'}</option>
                <option value="name_asc">{bn ? 'নাম (A–Z)' : 'Name (A–Z)'}</option>
              </select>
            </div>

            {/* Product Grid */}
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="space-y-2 animate-pulse">
                    <div className="aspect-[4/4.8] rounded-xl bg-[#F2F6F3]" />
                    <div className="h-3.5 w-3/4 mx-auto bg-[#F2F6F3]" />
                  </div>
                ))}
              </div>
            ) : displayedProducts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E5EBE7] py-20 text-center space-y-3">
                <Package className="h-12 w-12 mx-auto text-[#CBD5CE]" />
                <div className="text-sm font-bold text-[#5E6B64]">
                  {bn ? 'এই ফিল্টারে কোনো পণ্য পাওয়া যায়নি।' : 'No products match your filters.'}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-x-5 gap-y-9">
                {displayedProducts.map((p) => {
                  const img = resolveStoreImg(p.image);
                  const wished = wishlistIds.includes(p.id);
                  return (
                    <div key={p.id} className="group flex flex-col">
                      <div className="relative overflow-hidden rounded-xl bg-white border border-[#E5EBE7] aspect-[4/4.8]">
                        <button
                          type="button"
                          onClick={() => onNavigate(buildProductPath(p))}
                          className="block h-full w-full cursor-pointer"
                        >
                          {img ? (
                            <img src={img} alt={p.name} loading="lazy" className="h-full w-full object-contain p-3 group-hover:scale-105 transition duration-500" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[#CBD5CE]">
                              <Package className="h-11 w-11 stroke-[1.4]" />
                            </div>
                          )}
                        </button>
                        <span className={`absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[9px] font-black uppercase text-white ${p.in_stock ? 'bg-[#2E9A46]' : 'bg-[#5E6B64]'}`}>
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
                          className="w-full absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-[#106030]/95 py-2.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-white translate-y-full group-hover:translate-y-0 hover:bg-[#F89810] disabled:bg-[#5E6B64] cursor-pointer transition duration-300"
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          {p.in_stock ? (bn ? 'কার্টে যোগ করুন' : 'ADD TO CART') : bn ? 'স্টক শেষ' : 'OUT'}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate(buildProductPath(p))}
                        className="pt-2.5 text-center space-y-0.5 cursor-pointer"
                      >
                        <div className="text-[13.5px] font-bold text-[#18201C] truncate group-hover:text-[#106030]">{bn ? p.name : p.name_en || p.name}</div>
                        <div className="text-[11px] text-[#5E6B64] truncate">{p.category_name} · {p.unit}</div>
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
          </div>
      </main>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="absolute inset-0 bg-[#0E2216]/45" onClick={() => setMobileFilterOpen(false)} />
          <div className="relative w-80 max-w-[85vw] bg-white h-full overflow-y-auto p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5EBE7] pb-3">
              <span className="text-sm font-black text-[#106030]">{bn ? 'ফিল্টার ও ক্যাটাগরি' : 'Filters'}</span>
              <button type="button" onClick={() => setMobileFilterOpen(false)} className="p-1 text-[#5E6B64]" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}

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
          void handleAddToCart(pid);
        }}
        onOpenProduct={(path) => onNavigate(path)}
      />
    </div>
  );
}
