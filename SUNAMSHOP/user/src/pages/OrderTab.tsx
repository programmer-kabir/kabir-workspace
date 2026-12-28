import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Heart,
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { API_ORIGIN, formatMoney, userApi } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatBilingualName, useLang } from '../lib/i18n';

interface CatalogProduct {
  product_id: number;
  variation_id: number;
  variation_name?: string | null;
  product_type?: string;
  name: string;
  name_en?: string | null;
  description?: string | null;
  description_en?: string | null;
  sku: string;
  image: string | null;
  category_name: string | null;
  unit_name: string | null;
  price: number;
  stock_qty: number;
  enable_stock: number;
}

function formatVariationLabel(name?: string | null): string | null {
  const clean = String(name ?? '').trim();
  if (!clean) return null;
  const upper = clean.toUpperCase();
  if (upper === 'DUMMY' || upper === 'SINGLE') return null;
  return clean;
}

function getCategoryEmoji(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('চাল') || n.includes('grocery')) return '🌾';
  if (n.includes('তেল') || n.includes('ঘি') || n.includes('oil')) return '🫗';
  if (n.includes('মসলা') || n.includes('spice')) return '🌶️';
  if (n.includes('দুগ্ধ') || n.includes('dairy')) return '🥛';
  if (n.includes('পানীয়') || n.includes('চা') || n.includes('beverage') || n.includes('cold')) return '🥤';
  if (n.includes('বিস্কুট') || n.includes('স্ন্যাক') || n.includes('biscuit')) return '🍪';
  if (n.includes('মাছ') || n.includes('মাংস') || n.includes('fish')) return '🐟';
  if (n.includes('সবজি') || n.includes('ফল') || n.includes('fruit')) return '🥬';
  if (n.includes('বেকারি') || n.includes('ব্রেড') || n.includes('bakery')) return '🥐';
  if (n.includes('ফ্রোজেন') || n.includes('frozen')) return '❄️';
  if (n.includes('ব্যক্তিগত') || n.includes('personal')) return '🧴';
  if (n.includes('ওরাল') || n.includes('স্কিন') || n.includes('oral')) return '✨';
  if (n.includes('শিশু') || n.includes('baby')) return '👶';
  if (n.includes('গৃহস্থালী') || n.includes('পরিষ্কার') || n.includes('clean')) return '🧹';
  if (n.includes('মশা') || n.includes('pest')) return '🌀';
  if (n.includes('ইলেকট্রনিক্স') || n.includes('electronic')) return '💡';
  if (n.includes('ইলেকট্রিক্যাল') || n.includes('hardware')) return '🔌';
  if (n.includes('স্টেশনারি') || n.includes('stationery')) return '📓';
  if (n.includes('রান্নাঘর') || n.includes('kitchen')) return '🍽️';
  if (n.includes('স্বাস্থ্য') || n.includes('ফার্মেসি') || n.includes('health')) return '🩺';
  if (n.includes('পোষা') || n.includes('pet')) return '🐾';
  if (n.includes('শীত') || n.includes('winter')) return '❄️';
  if (n.includes('মিষ্টি') || n.includes('চকলেট') || n.includes('sweet')) return '🍫';
  if (n.includes('গিফট') || n.includes('gift')) return '🎁';
  return '🏷️';
}

function getProductVisual(name: string, category: string | null): { emoji: string; bg: string } {
  const n = `${name} ${category ?? ''}`.toLowerCase();
  if (n.includes('ঘি') || n.includes('ghee')) return { emoji: '🧈', bg: 'bg-amber-50' };
  if (n.includes('দুধ') || n.includes('milk')) return { emoji: '🥛', bg: 'bg-sky-50' };
  if (n.includes('চা') || n.includes('tea')) return { emoji: '🍵', bg: 'bg-emerald-50' };
  if (n.includes('জুস') || n.includes('juice') || n.includes('ম্যাঙ্গো')) return { emoji: '🥭', bg: 'bg-orange-50' };
  if (n.includes('তেল') || n.includes('oil') || n.includes('সয়াবিন')) return { emoji: '🫗', bg: 'bg-yellow-50' };
  if (n.includes('চাল') || n.includes('rice') || n.includes('মিনিকেট') || n.includes('নাজিরশাইল')) return { emoji: '🌾', bg: 'bg-lime-50' };
  if (n.includes('ডাল') || n.includes('মসুর') || n.includes('lentil')) return { emoji: '🫘', bg: 'bg-orange-50' };
  if (n.includes('লবণ') || n.includes('salt')) return { emoji: '🧂', bg: 'bg-slate-100' };
  if (n.includes('বাল্ব') || n.includes('bulb') || n.includes('led')) return { emoji: '💡', bg: 'bg-amber-50' };
  if (n.includes('মাল্টিপ্লাগ') || n.includes('সকেট') || n.includes('cable') || n.includes('কেবল')) return { emoji: '🔌', bg: 'bg-indigo-50' };
  if (n.includes('কয়েল') || n.includes('coil')) return { emoji: '🌀', bg: 'bg-teal-50' };
  if (n.includes('হ্যান্ডওয়াশ') || n.includes('ডেটল') || n.includes('সাবান') || n.includes('soap')) return { emoji: '🧴', bg: 'bg-cyan-50' };
  if (n.includes('ডায়াপার') || n.includes('diaper')) return { emoji: '👶', bg: 'bg-pink-50' };
  if (n.includes('খাতা') || n.includes('পেজ') || n.includes('notebook')) return { emoji: '📓', bg: 'bg-violet-50' };
  if (n.includes('বলপেন') || n.includes('pen')) return { emoji: '🖊️', bg: 'bg-blue-50' };
  if (n.includes('electronics') || n.includes('ইলেকট্রনিক্স')) return { emoji: '⚡', bg: 'bg-indigo-50' };
  if (n.includes('dairy') || n.includes('পানীয়')) return { emoji: '🥤', bg: 'bg-sky-50' };
  if (n.includes('grocery') || n.includes('মুদি')) return { emoji: '🛒', bg: 'bg-emerald-50' };
  return { emoji: '📦', bg: 'bg-indigo-50' };
}

interface CartItem extends CatalogProduct {
  qty: number;
}

type PayMethod = 'cash' | 'bkash' | 'nagad' | 'bank_transfer';

function CategorySelect({
  value,
  onChange,
  options,
  placeholder,
  searchPlaceholder,
  accent = false,
}: {
  value: string;
  onChange: (val: string) => void;
  options: Array<{ value: string; label: string; emoji?: string }>;
  placeholder: string;
  searchPlaceholder: string;
  accent?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const selected = options.find((o) => o.value === value);
  const filtered = q.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()))
    : options;

  return (
    <div ref={ref} className="relative w-full sm:w-52">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-bold transition ${
          accent
            ? 'border-indigo-200 bg-indigo-50/70 text-indigo-800 hover:border-indigo-300'
            : value
              ? 'border-indigo-300 bg-indigo-50/40 text-indigo-900'
              : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-white'
        }`}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {selected?.emoji && <span>{selected.emoji}</span>}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 opacity-60 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-1.5 w-full min-w-[230px] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl">
          <div className="border-b border-slate-100 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-indigo-400 focus:bg-white"
              />
            </div>
          </div>
          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
                setQ('');
              }}
              className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition ${
                value === ''
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>{placeholder}</span>
              {value === '' && <Check className="h-3.5 w-3.5 text-indigo-600" />}
            </button>
            {filtered.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                  setQ('');
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition ${
                  value === opt.value
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                  {opt.emoji && <span className="shrink-0">{opt.emoji}</span>}
                  <span className="truncate">{opt.label}</span>
                </span>
                {value === opt.value && <Check className="h-3.5 w-3.5 shrink-0 text-indigo-600" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function OrderTab({ onOrderSuccess }: { onOrderSuccess: () => void }) {
  const qc = useQueryClient();
  const { isApprovedInvestor, investorDiscountPercent } = useAuth();
  const { lang } = useLang();
  const bn = lang === 'bn';

  const [search, setSearch] = useState('');
  const [detailProduct, setDetailProduct] = useState<CatalogProduct | null>(null);
  const [pendingProductId, setPendingProductId] = useState<number | null>(() => {
    const m = window.location.pathname.match(/^\/product\/(\d+)/);
    return m ? Number(m[1]) : null;
  });
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewErr, setReviewErr] = useState<string | null>(null);
  const [wishlist, setWishlist] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem('sunamshop_wishlist');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [showWishlistOnly, setShowWishlistOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc' | 'name_asc' | 'stock_desc'>('default');

  const toggleWishlist = (productId: number) => {
    setWishlist((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      try {
        localStorage.setItem('sunamshop_wishlist', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const variantsQuery = useQuery({
    queryKey: ['product-variants', detailProduct?.product_id],
    enabled: Boolean(detailProduct?.product_id),
    queryFn: () =>
      userApi<{ products: CatalogProduct[] }>(
        `/portal/catalog.php?product_id=${detailProduct?.product_id}`
      ),
  });

  const reviewsQuery = useQuery({
    queryKey: ['product-reviews', detailProduct?.product_id],
    enabled: Boolean(detailProduct?.product_id),
    queryFn: () =>
      userApi<{
        reviews: Array<{
          id: number;
          reviewer_name: string;
          rating: number;
          comment: string | null;
          created_at: string;
        }>;
        total_reviews: number;
        avg_rating: number;
      }>(`/portal/reviews.php?product_id=${detailProduct?.product_id}`),
  });

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailProduct) return;
    setReviewSubmitting(true);
    setReviewErr(null);
    try {
      await userApi('/portal/reviews.php', {
        method: 'POST',
        body: JSON.stringify({
          product_id: detailProduct.product_id,
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      setReviewComment('');
      await qc.invalidateQueries({ queryKey: ['product-reviews', detailProduct.product_id] });
    } catch (err) {
      setReviewErr(
        err instanceof Error ? err.message : bn ? 'রিভিউ সেভ করা যায়নি।' : 'Failed to submit review.'
      );
    } finally {
      setReviewSubmitting(false);
    }
  };

  const openProductDetail = (p: CatalogProduct) => {
    setDetailProduct(p);
    const target = `/product/${p.product_id}`;
    if (window.location.pathname !== target) {
      window.history.pushState(null, '', target);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeProductDetail = () => {
    setPendingProductId(null);
    setDetailProduct(null);
    if (window.location.pathname.startsWith('/product/')) {
      window.history.pushState(null, '', '/order');
    }
  };

  useEffect(() => {
    const onPopState = () => {
      const m = window.location.pathname.match(/^\/product\/(\d+)/);
      if (m) {
        setPendingProductId(Number(m[1]));
      } else {
        setPendingProductId(null);
        setDetailProduct(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [categoryId, setCategoryId] = useState('');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem('sunamshop_user_cart');
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('sunamshop_user_cart', JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PayMethod>('cash');
  const [paymentRef, setPaymentRef] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const orderSuccessTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (orderSuccessTimerRef.current !== null) {
        window.clearTimeout(orderSuccessTimerRef.current);
      }
    };
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ['portal-catalog', search, categoryId, subCategoryId],
    queryFn: () => {
      const qs = new URLSearchParams({
        ...(search ? { search } : {}),
        ...(categoryId ? { category_id: categoryId } : {}),
        ...(subCategoryId ? { sub_category_id: subCategoryId } : {}),
      });
      return userApi<{
        products: CatalogProduct[];
        categories: Array<{ id: number; name: string; parent_id?: number }>;
      }>(`/portal/catalog.php?${qs.toString()}`);
    },
  });

  const products = data?.products ?? [];

  // Keep localStorage cart items synced with latest server prices & stock
  useEffect(() => {
    if (products.length === 0) return;
    const removedNames: string[] = [];
    const adjustedNames: string[] = [];
    let didChange = false;

    const synced = cart.map((item) => {
      const fresh = products.find((p) => p.variation_id === item.variation_id);
      if (!fresh) return item;
      const maxQty = fresh.enable_stock === 1 ? Math.max(0, fresh.stock_qty) : item.qty;
      const clampedQty = fresh.enable_stock === 1 ? Math.min(item.qty, maxQty) : item.qty;
      const label = (lang === 'en' && fresh.name_en ? fresh.name_en : fresh.name) || item.name;
      if (clampedQty <= 0) {
        removedNames.push(label);
        didChange = true;
        return { ...fresh, qty: 0 };
      }
      if (clampedQty < item.qty) {
        adjustedNames.push(`${label} (${clampedQty})`);
      }
      if (
        fresh.price !== item.price ||
        fresh.stock_qty !== item.stock_qty ||
        fresh.enable_stock !== item.enable_stock ||
        fresh.name !== item.name ||
        fresh.name_en !== item.name_en ||
        fresh.variation_name !== item.variation_name ||
        clampedQty !== item.qty
      ) {
        didChange = true;
        return { ...fresh, qty: clampedQty };
      }
      return item;
    }).filter((it) => it.qty > 0);

    if (didChange) {
      setCart(synced);
    }
    if (removedNames.length > 0 || adjustedNames.length > 0) {
      const parts: string[] = [];
      if (removedNames.length > 0) {
        parts.push(
          bn
            ? `স্টক শেষ হওয়ায় কার্ট থেকে সরানো হয়েছে: ${removedNames.join(', ')}`
            : `Removed from cart (out of stock): ${removedNames.join(', ')}`
        );
      }
      if (adjustedNames.length > 0) {
        parts.push(
          bn
            ? `স্টক অনুযায়ী পরিমাণ কমানো হয়েছে: ${adjustedNames.join(', ')}`
            : `Quantity adjusted to available stock: ${adjustedNames.join(', ')}`
        );
      }
      setFeedback({ type: 'err', text: parts.join(' · ') });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products]);
  const visibleProducts = products
    .filter((p) => {
      if (showWishlistOnly && !wishlist.includes(p.product_id)) return false;
      if (inStockOnly && p.enable_stock === 1 && p.stock_qty <= 0) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      if (sortBy === 'stock_desc') return b.stock_qty - a.stock_qty;
      return 0;
    });

  useEffect(() => {
    if (!pendingProductId) return;
    const match = products.find((p) => p.product_id === pendingProductId);
    if (match) {
      setDetailProduct(match);
      setPendingProductId(null);
      return;
    }
    if (isLoading) return;
    let cancelled = false;
    void userApi<{ products: CatalogProduct[] }>(`/portal/catalog.php?product_id=${pendingProductId}`)
      .then((res) => {
        if (cancelled) return;
        const found = res.products?.[0] ?? null;
        if (found) setDetailProduct(found);
        setPendingProductId(null);
      })
      .catch(() => {
        if (!cancelled) setPendingProductId(null);
      });
    return () => {
      cancelled = true;
    };
  }, [pendingProductId, products, isLoading]);

  useEffect(() => {
    if (isLoading) return;
    const raw = sessionStorage.getItem('sunamshop_reorder_items');
    if (!raw) return;
    sessionStorage.removeItem('sunamshop_reorder_items');

    let reorderList: Array<{ variation_id?: number; sku?: string; qty: number }> = [];
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) reorderList = parsed;
    } catch {
      return;
    }
    if (reorderList.length === 0) return;

    const applyReorder = (catalogPool: CatalogProduct[]) => {
      setCart((prev) => {
        const next = [...prev];
        for (const item of reorderList) {
          const vid = Number(item.variation_id || 0);
          const prod = vid > 0
            ? catalogPool.find((p) => p.variation_id === vid)
            : catalogPool.find((p) => item.sku && p.sku === item.sku);
          if (!prod) continue;
          if (prod.enable_stock && prod.stock_qty <= 0) continue;
          const existingIdx = next.findIndex((c) => c.variation_id === prod.variation_id);
          if (existingIdx >= 0) {
            const cur = next[existingIdx];
            const desired = cur.qty + item.qty;
            const capped = prod.enable_stock ? Math.min(desired, prod.stock_qty) : desired;
            next[existingIdx] = { ...cur, qty: capped };
          } else {
            const capped = prod.enable_stock ? Math.min(item.qty, prod.stock_qty) : item.qty;
            next.push({ ...prod, qty: Math.max(1, capped) });
          }
        }
        return next;
      });
    };

    const missingVarIds = reorderList
      .map((it) => Number(it.variation_id || 0))
      .filter((vid) => vid > 0 && !products.some((p) => p.variation_id === vid));

    if (missingVarIds.length === 0) {
      applyReorder(products);
      return;
    }

    void userApi<{ products: CatalogProduct[] }>(
      `/portal/catalog.php?variation_ids=${Array.from(new Set(missingVarIds)).join(',')}`
    )
      .then((res) => applyReorder([...products, ...(res.products ?? [])]))
      .catch(() => applyReorder(products));
  }, [products, isLoading]);
  const allCategories = data?.categories ?? [];
  const mainCategories = allCategories.filter((c) => !c.parent_id || c.parent_id === 0);
  const subCategories = categoryId
    ? allCategories.filter((c) => c.parent_id === Number(categoryId))
    : [];

  const getCartQty = (variationId: number) =>
    cart.find((c) => c.variation_id === variationId)?.qty ?? 0;

  const addToCart = (prod: CatalogProduct) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.variation_id === prod.variation_id);
      if (existing) {
        if (prod.enable_stock === 1 && existing.qty >= prod.stock_qty) {
          return prev;
        }
        return prev.map((c) =>
          c.variation_id === prod.variation_id ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [...prev, { ...prod, qty: 1 }];
    });
  };

  const updateQty = (variationId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.variation_id !== variationId) return c;
          const next = c.qty + delta;
          if (next <= 0) return null;
          if (delta > 0 && c.enable_stock === 1 && next > c.stock_qty) return c;
          return { ...c, qty: next };
        })
        .filter((x): x is CartItem => x !== null)
    );
  };

  const totalItems = cart.reduce((acc, c) => acc + c.qty, 0);
  const cartTotal = cart.reduce((acc, c) => acc + c.price * c.qty, 0);
  const invDiscPct = isApprovedInvestor ? Math.max(0, Number(investorDiscountPercent ?? 0)) : 0;
  const invDiscAmt = isApprovedInvestor ? Math.round(cartTotal * (invDiscPct / 100) * 100) / 100 : 0;
  const netPayable = Math.ceil(Math.max(0, Math.round((cartTotal - invDiscAmt) * 100) / 100));

  const paymentOptions: Array<[PayMethod, string]> = bn
    ? [
        ['cash', 'ক্যাশ (COD)'],
        ['bkash', 'বিকাশ'],
        ['nagad', 'নগদ'],
        ['bank_transfer', 'ব্যাংক'],
      ]
    : [
        ['cash', 'Cash (COD)'],
        ['bkash', 'bKash'],
        ['nagad', 'Nagad'],
        ['bank_transfer', 'Bank'],
      ];

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await userApi<{ order: { invoice_no: string; final_total: number } }>(
        '/portal/place-order.php',
        {
          method: 'POST',
          body: JSON.stringify({
            items: cart.map((c) => ({ variation_id: c.variation_id, quantity: c.qty })),
            delivery_address: address,
            note,
            payment_method: paymentMethod,
            payment_ref: paymentRef,
          }),
        }
      );
      setCart([]);
      setNote('');
      setPaymentRef('');
      setCartOpen(false);
      setFeedback({
        type: 'ok',
        text: bn
          ? `অর্ডার #${res.order.invoice_no} (${formatMoney(res.order.final_total)}) সফলভাবে জমা হয়েছে!`
          : `Order #${res.order.invoice_no} (${formatMoney(res.order.final_total)}) placed!`,
      });
      await qc.invalidateQueries({ queryKey: ['portal-overview'] });
      await qc.invalidateQueries({ queryKey: ['portal-purchases'] });
      await qc.invalidateQueries({ queryKey: ['portal-dues'] });
      await qc.invalidateQueries({ queryKey: ['portal-catalog'] });
      if (orderSuccessTimerRef.current !== null) {
        window.clearTimeout(orderSuccessTimerRef.current);
      }
      orderSuccessTimerRef.current = window.setTimeout(() => {
        orderSuccessTimerRef.current = null;
        onOrderSuccess();
      }, 1200);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to place order.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (detailProduct) {
    const variants = (variantsQuery.data?.products ?? []).filter(
      (v) => v.product_id === detailProduct.product_id
    );
    const inCartQty = cart.find((c) => c.variation_id === detailProduct.variation_id)?.qty ?? 0;
    const isOut = detailProduct.enable_stock === 1 && detailProduct.stock_qty <= 0;
    const title = lang === 'en' && detailProduct.name_en ? detailProduct.name_en : detailProduct.name;
    const desc =
      (lang === 'en' && detailProduct.description_en
        ? detailProduct.description_en
        : detailProduct.description) ||
      (bn ? 'এই পণ্যের কোনো বিস্তারিত বিবরণ দেওয়া হয়নি।' : 'No description available for this product.');

    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={closeProductDetail}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {bn ? 'পণ্যের তালিকায় ফিরে যান' : 'Back to Products'}
        </button>

        <div className="grid gap-6 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-2xs lg:grid-cols-12">
          {/* Left: Product Image */}
          <div className="flex items-center justify-center rounded-2xl bg-slate-50 p-6 lg:col-span-5 min-h-[260px] sm:min-h-[320px]">
            {detailProduct.image ? (
              <img
                src={
                  detailProduct.image.startsWith('http')
                    ? detailProduct.image
                    : `${API_ORIGIN}${detailProduct.image.startsWith('/') ? '' : '/'}${detailProduct.image}`
                }
                alt={title}
                className="max-h-72 w-full object-contain"
              />
            ) : (
              (() => {
                const vis = getProductVisual(detailProduct.name, detailProduct.category_name);
                return (
                  <div className={`flex h-36 w-36 items-center justify-center rounded-3xl text-7xl ${vis.bg}`}>
                    {vis.emoji}
                  </div>
                );
              })()
            )}
          </div>

          {/* Right: Product Info */}
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {detailProduct.category_name && (
                  <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700">
                    {formatBilingualName(detailProduct.category_name, lang)}
                  </span>
                )}
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono font-medium text-slate-600">
                  SKU: {detailProduct.sku}
                </span>
                <span
                  className={`rounded-lg px-2.5 py-1 font-semibold ${
                    isOut ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {isOut
                    ? bn
                      ? 'স্টক শেষ'
                      : 'Out of Stock'
                    : `${detailProduct.stock_qty} ${detailProduct.unit_name ?? ''}`}
                </span>
              </div>

              <h1 className="mt-3 text-xl sm:text-2xl font-extrabold text-slate-900">{title}</h1>
              {formatVariationLabel(detailProduct.variation_name) && (
                <div className="mt-1.5 inline-flex items-center rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                  {formatVariationLabel(detailProduct.variation_name)}
                </div>
              )}

              <div className="mt-3 text-2xl sm:text-3xl font-black tabular-nums text-indigo-700">
                {formatMoney(detailProduct.price)}
              </div>

              {variants.length > 1 && (
                <div className="mt-4">
                  <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                    {bn ? 'ভ্যারিয়েন্ট বেছে নিন' : 'Select Variation'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {variants.map((v) => {
                      const active = v.variation_id === detailProduct.variation_id;
                      const vLabel = formatVariationLabel(v.variation_name) ?? v.sku;
                      const vOut = v.enable_stock === 1 && v.stock_qty <= 0;
                      return (
                        <button
                          key={v.variation_id}
                          type="button"
                          onClick={() => setDetailProduct(v)}
                          className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                            active
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-500/20'
                              : vOut
                                ? 'border-slate-200 bg-slate-50 text-slate-400 hover:border-slate-300'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40'
                          }`}
                        >
                          <span className="text-xs font-bold">{vLabel}</span>
                          <span className="text-[11px] font-semibold tabular-nums">
                            {formatMoney(v.price)}
                            {vOut ? ` · ${bn ? 'শেষ' : 'Out'}` : ` · ${v.stock_qty}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="mt-5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {bn ? 'পণ্যের বিবরণ' : 'Product Description'}
                </h2>
                <p className="mt-2 whitespace-pre-line rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
                  {desc}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100">
              {inCartQty > 0 ? (
                <div className="flex items-center gap-2 rounded-xl bg-indigo-50 p-1.5 ring-1 ring-indigo-200">
                  <button
                    type="button"
                    onClick={() => updateQty(detailProduct.variation_id, -1)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-indigo-700 shadow-2xs transition hover:bg-indigo-100"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-[2.5rem] text-center text-sm font-extrabold tabular-nums text-indigo-900">
                    {inCartQty}
                  </span>
                  <button
                    type="button"
                    disabled={detailProduct.enable_stock === 1 && inCartQty >= detailProduct.stock_qty}
                    onClick={() => updateQty(detailProduct.variation_id, 1)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-2xs transition hover:bg-indigo-700 disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isOut}
                  onClick={() => addToCart(detailProduct)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-bold text-white transition hover:bg-indigo-600 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {bn ? 'কার্টে যোগ করুন' : 'Add to Cart'}
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleWishlist(detailProduct.product_id)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-3 text-xs font-bold transition ${
                  wishlist.includes(detailProduct.product_id)
                    ? 'border-rose-200 bg-rose-50 text-rose-600'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-rose-200 hover:text-rose-600'
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${
                    wishlist.includes(detailProduct.product_id) ? 'fill-rose-500 text-rose-500' : ''
                  }`}
                />
                {wishlist.includes(detailProduct.product_id)
                  ? bn
                    ? 'পছন্দে আছে'
                    : 'Saved'
                  : bn
                    ? 'পছন্দে রাখুন'
                    : 'Wishlist'}
              </button>
            </div>
          </div>
        </div>

        {/* Reviews Section */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900">
              {bn ? 'গ্রাহকদের রিভিউ ও রেটিং' : 'Customer Reviews & Ratings'}
            </h2>
            {(reviewsQuery.data?.total_reviews ?? 0) > 0 && (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 ring-1 ring-amber-200">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                <span>{reviewsQuery.data?.avg_rating}</span>
                <span className="text-amber-600/75">
                  ({reviewsQuery.data?.total_reviews})
                </span>
              </div>
            )}
          </div>

          {/* Add Review Form */}
          <form onSubmit={handleReviewSubmit} className="rounded-xl bg-slate-50 p-4 space-y-3">
            {reviewErr && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700">
                {reviewErr}
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">
                {bn ? 'আপনার রেটিং দিন:' : 'Your Rating:'}
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-0.5 transition hover:scale-110"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        star <= reviewRating
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={2}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder={
                bn ? 'পণ্যটি কেমন লেগেছে লিখুন (ঐচ্ছিক)...' : 'Write your review (optional)...'
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-400 focus:outline-none"
            />

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={reviewSubmitting}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-indigo-600 disabled:opacity-50"
              >
                {reviewSubmitting
                  ? bn
                    ? 'জমা হচ্ছে...'
                    : 'Submitting...'
                  : bn
                    ? 'রিভিউ জমা দিন'
                    : 'Submit Review'}
              </button>
            </div>
          </form>

          {/* Reviews List */}
          {reviewsQuery.isLoading ? (
            <p className="text-xs text-slate-400">
              {bn ? 'রিভিউ লোড হচ্ছে...' : 'Loading reviews...'}
            </p>
          ) : (reviewsQuery.data?.reviews ?? []).length === 0 ? (
            <p className="text-xs text-slate-500">
              {bn
                ? 'এই পণ্যের জন্য এখনো কোনো রিভিউ নেই। আপনিই প্রথম রিভিউ দিন!'
                : 'No reviews yet for this product. Be the first to review!'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {(reviewsQuery.data?.reviews ?? []).map((rev) => (
                <div key={rev.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      {rev.reviewer_name}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-3.5 w-3.5 ${
                            s <= rev.rating
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  {rev.comment && (
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {rev.comment}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Product Catalog */}
      <div className="space-y-4 lg:col-span-8">
        {feedback && (
          <div
            className={`flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold shadow-xs ${
              feedback.type === 'ok'
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        {isApprovedInvestor && invDiscPct > 0 && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50 to-teal-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              {bn
                ? `অভিনন্দন! আপনার প্রতিটি অর্ডারে অটোমেটিক ${invDiscPct}% অতিরিক্ত ইনভেস্টর ছাড় যুক্ত হবে।`
                : `Approved Investor perk: Extra ${invDiscPct}% discount applies automatically at checkout!`}
            </span>
          </div>
        )}

        {/* Unified Search & Category Dropdown + Quick Pills Card */}
        <div className="space-y-2.5 rounded-3xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={bn ? 'পণ্য খুঁজুন (নাম বা SKU)...' : 'Search products by name or SKU...'}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-9 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {mainCategories.length > 0 && (
              <CategorySelect
                value={categoryId}
                onChange={(val) => {
                  setCategoryId(val);
                  setSubCategoryId('');
                }}
                placeholder={bn ? 'সব ক্যাটাগরি' : 'All Categories'}
                searchPlaceholder={bn ? 'ক্যাটাগরি খুঁজুন...' : 'Search category...'}
                options={mainCategories.map((cat) => ({
                  value: String(cat.id),
                  label: formatBilingualName(cat.name, lang),
                  emoji: getCategoryEmoji(cat.name),
                }))}
              />
            )}

            {subCategories.length > 0 && (
              <CategorySelect
                value={subCategoryId}
                onChange={setSubCategoryId}
                placeholder={bn ? 'সব সাব-ক্যাটাগরি' : 'All Sub-Categories'}
                searchPlaceholder={bn ? 'সাব-ক্যাটাগরি খুঁজুন...' : 'Search sub-category...'}
                accent
                options={subCategories.map((sub) => ({
                  value: String(sub.id),
                  label: formatBilingualName(sub.name, lang),
                }))}
              />
            )}
            <button
              type="button"
              onClick={() => setShowWishlistOnly((prev) => !prev)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                showWishlistOnly
                  ? 'border-rose-300 bg-rose-50 text-rose-600'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-rose-200 hover:text-rose-600'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${showWishlistOnly ? 'fill-rose-500 text-rose-500' : ''}`} />
              {bn ? 'পছন্দ' : 'Wishlist'}
              {wishlist.length > 0 && (
                <span className="rounded-full bg-rose-100 px-1.5 py-0.2 text-[10px] text-rose-700">
                  {wishlist.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setInStockOnly((prev) => !prev)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                inStockOnly
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-200 hover:text-emerald-700'
              }`}
            >
              {bn ? 'শুধু স্টকে আছে' : 'In Stock'}
            </button>
            <CategorySelect
              value={sortBy === 'default' ? '' : sortBy}
              onChange={(val) =>
                setSortBy((val || 'default') as 'default' | 'price_asc' | 'price_desc' | 'name_asc' | 'stock_desc')
              }
              placeholder={bn ? 'সাজান: ডিফল্ট' : 'Sort: Default'}
              searchPlaceholder={bn ? 'সর্টিং খুঁজুন...' : 'Search sort...'}
              options={[
                { value: 'price_asc', label: bn ? 'দাম: কম → বেশি' : 'Price: Low → High' },
                { value: 'price_desc', label: bn ? 'দাম: বেশি → কম' : 'Price: High → Low' },
                { value: 'name_asc', label: bn ? 'নাম: A → Z' : 'Name: A → Z' },
                { value: 'stock_desc', label: bn ? 'স্টক: বেশি → কম' : 'Stock: High → Low' },
              ]}
            />
            {(search || categoryId || subCategoryId || showWishlistOnly || inStockOnly || sortBy !== 'default') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategoryId('');
                  setSubCategoryId('');
                  setShowWishlistOnly(false);
                  setInStockOnly(false);
                  setSortBy('default');
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-3.5 w-3.5" />
                {bn ? 'রিসেট' : 'Reset'}
              </button>
            )}
          </div>
        </div>

        {/* Product Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-36 animate-pulse rounded-3xl bg-slate-200/70" />
            ))}
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="rounded-3xl border border-slate-200/80 bg-white p-12 text-center">
            <Package className="mx-auto mb-2 h-9 w-9 text-slate-300" />
            <div className="text-sm font-semibold text-slate-500">
              {showWishlistOnly
                ? bn
                  ? 'আপনার পছন্দের তালিকায় এখনো কোনো পণ্য নেই।'
                  : 'Your wishlist is empty.'
                : bn
                  ? 'কোনো পণ্য পাওয়া যায়নি।'
                  : 'No matching products found.'}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3">
            {visibleProducts.map((p) => {
              const outOfStock = p.enable_stock === 1 && p.stock_qty <= 0;
              const lowStock = p.enable_stock === 1 && p.stock_qty > 0 && p.stock_qty <= 10;
              const inCartQty = getCartQty(p.variation_id);

              return (
                <div
                  key={p.variation_id}
                  className={`group flex flex-col justify-between rounded-2xl border bg-white p-2.5 sm:p-3.5 shadow-xs transition-all duration-150 ${
                    inCartQty > 0
                      ? 'border-indigo-400 ring-2 ring-indigo-500/15 shadow-sm'
                      : 'border-slate-200/80 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-500">
                        {p.sku}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWishlist(p.product_id);
                        }}
                        className="ml-auto rounded-full p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500"
                        title={bn ? 'পছন্দের তালিকায় রাখুন' : 'Toggle Wishlist'}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${
                            wishlist.includes(p.product_id) ? 'fill-rose-500 text-rose-500' : ''
                          }`}
                        />
                      </button>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                          outOfStock
                            ? 'bg-rose-50 text-rose-600 ring-1 ring-rose-200'
                            : lowStock
                              ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                              : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {outOfStock
                          ? bn
                            ? 'স্টক শেষ'
                            : 'Out'
                          : `${p.stock_qty} ${p.unit_name ?? ''}`}
                      </span>
                    </div>

                    {/* Centered Large Product Image */}
                    <div
                      onClick={() => openProductDetail(p)}
                      className="cursor-pointer"
                    >
                      <div className="my-2.5 flex h-24 sm:h-28 items-center justify-center rounded-xl bg-white p-1">
                        {p.image ? (
                          <img
                            src={p.image.startsWith('http') ? p.image : `${API_ORIGIN}${p.image.startsWith('/') ? '' : '/'}${p.image}`}
                            alt={p.name}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105"
                          />
                        ) : (
                          (() => {
                            const vis = getProductVisual(p.name, p.category_name);
                            return (
                              <div
                                className={`flex h-20 w-20 items-center justify-center rounded-2xl text-4xl ${vis.bg}`}
                              >
                                {vis.emoji}
                              </div>
                            );
                          })()
                        )}
                      </div>

                      <div className="text-center">
                        <h4 className="line-clamp-2 min-h-[2.4em] text-xs sm:text-[13px] font-bold leading-snug text-slate-900 group-hover:text-indigo-700 transition-colors">
                          {lang === 'en' && p.name_en ? p.name_en : p.name}
                        </h4>
                        {formatVariationLabel(p.variation_name) && (
                          <div className="mt-0.5 inline-block rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                            {formatVariationLabel(p.variation_name)}
                          </div>
                        )}
                        {p.category_name && (
                          <div className="mt-0.5 truncate text-[10px] font-medium text-slate-400">
                            {formatBilingualName(p.category_name, lang)}
                          </div>
                        )}
                        <div className="mt-1.5 text-sm sm:text-base font-extrabold tabular-nums text-indigo-700">
                          {formatMoney(p.price)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-100">
                    {inCartQty > 0 ? (
                      <div className="flex items-center justify-between gap-1 rounded-xl bg-indigo-50 p-1 ring-1 ring-indigo-200">
                        <button
                          type="button"
                          onClick={() => updateQty(p.variation_id, -1)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-indigo-700 shadow-2xs transition hover:bg-indigo-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="text-xs font-extrabold tabular-nums text-indigo-900">
                          {inCartQty}
                        </span>
                        <button
                          type="button"
                          disabled={p.enable_stock === 1 && inCartQty >= p.stock_qty}
                          onClick={() => addToCart(p)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-2xs transition hover:bg-indigo-700 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addToCart(p)}
                        className="flex w-full items-center justify-center gap-1 rounded-xl bg-slate-900 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-indigo-600 active:scale-95 disabled:bg-slate-200 disabled:text-slate-400"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {bn ? 'যোগ করুন' : 'Add'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop Sticky Cart Panel */}
      <div className="hidden lg:col-span-4 lg:block">
        <div className="sticky top-24 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <ShoppingCart className="h-4 w-4" />
              </div>
              <span className="text-sm font-extrabold text-slate-900">
                {bn ? 'অর্ডার কার্ট' : 'Order Cart'}
              </span>
            </div>
            <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
              {totalItems}
            </span>
          </div>

          {cart.length === 0 ? (
            <div className="py-12 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-300">
                <ShoppingBag className="h-6 w-6" />
              </div>
              <div className="text-sm font-bold text-slate-600">
                {bn ? 'আপনার কার্ট খালি' : 'Your cart is empty'}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {bn ? 'বাম পাশের তালিকা থেকে পণ্য যোগ করুন' : 'Tap "+ Add" on any product to start'}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
                {cart.map((c) => (
                  <div
                    key={c.variation_id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-bold text-slate-900">
                        {lang === 'en' && c.name_en ? c.name_en : c.name}
                        {formatVariationLabel(c.variation_name) && (
                          <span className="ml-1 text-[10px] font-semibold text-indigo-600">
                            ({formatVariationLabel(c.variation_name)})
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                        {formatMoney(c.price)} × {c.qty} ={' '}
                        <span className="text-indigo-700">{formatMoney(c.price * c.qty)}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateQty(c.variation_id, -1)}
                        className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center font-bold tabular-nums">{c.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(c.variation_id, 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateQty(c.variation_id, -c.qty)}
                        className="ml-0.5 rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Payment Method Tiles */}
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <div className="text-[11px] font-bold text-slate-600">
                  {bn ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {paymentOptions.map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPaymentMethod(val)}
                      className={`rounded-xl border px-2 py-2 text-[11px] font-bold transition ${
                        paymentMethod === val
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/10'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {paymentMethod !== 'cash' && (
                  <input
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder={bn ? 'TxID / রেফারেন্স (ঐচ্ছিক)' : 'TxID / Reference (optional)'}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                  />
                )}
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={bn ? 'ডেলিভারি ঠিকানা (ঐচ্ছিক)' : 'Delivery address (optional)'}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-8 pr-3 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={bn ? 'অর্ডার নোট (ঐচ্ছিক)' : 'Order note (optional)'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              {/* Totals Breakdown */}
              <div className="space-y-1.5 rounded-2xl bg-slate-50 p-3.5 text-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span>{bn ? 'সাবটোটাল' : 'Subtotal'}</span>
                  <span className="font-semibold tabular-nums">{formatMoney(cartTotal)}</span>
                </div>
                {invDiscAmt > 0 && (
                  <div className="flex items-center justify-between font-bold text-emerald-700">
                    <span>
                      {bn ? `ইনভেস্টর ছাড় (${invDiscPct}%)` : `Investor Discount (${invDiscPct}%)`}
                    </span>
                    <span className="tabular-nums">-{formatMoney(invDiscAmt)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                  <span className="text-sm font-bold text-slate-700">
                    {bn ? 'সর্বমোট' : 'Total'}
                  </span>
                  <span className="text-lg font-extrabold tabular-nums text-indigo-700">
                    {formatMoney(netPayable)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handlePlaceOrder}
                className="w-full rounded-2xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-60"
              >
                {submitting
                  ? bn
                    ? 'অর্ডার হচ্ছে...'
                    : 'Placing Order...'
                  : bn
                    ? 'অর্ডার কনফার্ম করুন'
                    : 'Place Order'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Floating Cart Bar & Bottom Sheet (APK Friendly) */}
      {cart.length > 0 && (
        <div className="fixed inset-x-3 bottom-20 z-30 lg:hidden">
          {cartOpen && (
            <div className="mb-2 rounded-3xl bg-white p-4 shadow-2xl ring-1 ring-slate-200">
              <div className="mb-3 flex items-center justify-between text-sm font-extrabold">
                <span>
                  {bn ? `আপনার কার্ট (${totalItems})` : `Your Cart (${totalItems})`}
                </span>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"
                >
                  {bn ? 'বন্ধ করুন' : 'Close'}
                </button>
              </div>
              <div className="max-h-40 space-y-2 overflow-y-auto text-xs">
                {cart.map((c) => (
                  <div key={c.variation_id} className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-slate-800">
                      {lang === 'en' && c.name_en ? c.name_en : c.name}
                      {formatVariationLabel(c.variation_name) && (
                        <span className="ml-1 text-[10px] font-semibold text-indigo-600">
                          ({formatVariationLabel(c.variation_name)})
                        </span>
                      )}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateQty(c.variation_id, -1)}
                        className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 font-bold text-slate-700"
                      >
                        -
                      </button>
                      <span className="w-5 text-center font-bold tabular-nums">{c.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(c.variation_id, 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 font-bold text-slate-700"
                      >
                        +
                      </button>
                      <span className="ml-1 font-bold tabular-nums text-indigo-700">
                        {formatMoney(c.price * c.qty)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                <div className="grid grid-cols-2 gap-1.5">
                  {paymentOptions.map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPaymentMethod(val)}
                      className={`rounded-xl border px-2 py-1.5 text-[11px] font-bold ${
                        paymentMethod === val
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {paymentMethod !== 'cash' && (
                  <input
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder={bn ? 'TxID / রেফারেন্স (ঐচ্ছিক)' : 'TxID / Reference (optional)'}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                )}
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={bn ? 'ডেলিভারি ঠিকানা (ঐচ্ছিক)' : 'Delivery address (optional)'}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={bn ? 'অর্ডার নোট (ঐচ্ছিক)' : 'Order note (optional)'}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between rounded-2xl bg-slate-950 px-4 py-3 text-white shadow-xl">
            <button
              type="button"
              onClick={() => setCartOpen((o) => !o)}
              className="text-left"
            >
              <div className="text-[10px] font-medium text-slate-400">
                {totalItems} {bn ? 'টি পণ্য' : 'items'}
                {invDiscAmt > 0 ? ` · Investor -${invDiscPct}%` : ''}
              </div>
              <div className="text-base font-extrabold tabular-nums">{formatMoney(netPayable)}</div>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                if (!cartOpen) {
                  setCartOpen(true);
                  return;
                }
                void handlePlaceOrder();
              }}
              className="rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm active:scale-95 disabled:opacity-60"
            >
              {submitting
                ? bn
                  ? 'হচ্ছে...'
                  : 'Placing...'
                : !cartOpen
                  ? bn
                    ? 'কার্ট দেখুন →'
                    : 'Review Cart →'
                  : bn
                    ? 'অর্ডার করুন →'
                    : 'Place Order →'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
