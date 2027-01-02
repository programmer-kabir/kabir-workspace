import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Coins,
  Gift,
  Heart,
  Lock,
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { formatMoney, userApi } from '../lib/api';
import { resolveStoreImg } from '../components/store/storeTypes';
import { useAuth } from '../lib/auth';
import { formatBilingualName, useLang } from '../lib/i18n';
import { useToast } from '../lib/toast';
import { CategoryIcon, ProductPlaceholderIcon } from '../components/ProductVisual';

interface BxgyBadge {
  id: number;
  buy_qty: number;
  get_qty: number;
  get_mode: string;
  name_bn: string;
  name_en: string;
  label_bn: string;
  label_en: string;
}

interface DeliveryOfferInfo {
  default_delivery_charge: number;
  free_delivery_enabled: boolean;
  free_delivery_min_amount: number;
  allow_coupon_stack_with_bxgy: boolean;
  promo_banner_bn: string;
  promo_banner_en: string;
}

interface OfferPreviewLine {
  product_id: number;
  variation_id: number;
  quantity: number;
  unit_price_before_discount: number;
  name: string;
  name_en?: string | null;
  variation_name?: string | null;
  offer_name_bn: string;
  offer_name_en: string;
}

interface OfferPreviewResponse {
  tables_ready: boolean;
  subtotal: number;
  free_lines: OfferPreviewLine[];
  applied_coupon: {
    id: number;
    code: string;
    title_bn: string;
    title_en: string;
    discount_type: string;
    discount_amount: number;
    free_shipping: boolean;
  } | null;
  coupon_discount: number;
  coupon_error: string | null;
  base_delivery_charge: number;
  shipping_charges: number;
  free_shipping_applied: boolean;
  free_threshold_active: boolean;
  free_delivery_min: number;
  amount_to_free_delivery: number;
  investor_discount_percent: number;
  investor_discount_amount: number;
  final_total: number;
  warnings: string[];
  reward_credit?: {
    eligible: boolean;
    balance: number;
    taka_value: number;
    min_redeem_credits: number;
    credit_value_taka: number;
    max_redeem_percent: number;
    allow_stack_coupon: boolean;
    credits_applied: number;
    discount_amount: number;
    error: string | null;
    estimated_earn: number;
  };
}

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
  bxgy_badge?: BxgyBadge | null;
}

function getStockBadgeCls(outOfStock: boolean, lowStock: boolean): string {
  if (outOfStock) return 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80';
  if (lowStock) return 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80';
  return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70';
}

function formatVariationLabel(name?: string | null): string | null {
  const clean = String(name ?? '').trim();
  if (!clean) return null;
  const upper = clean.toUpperCase();
  if (upper === 'DUMMY' || upper === 'SINGLE') return null;
  return clean;
}

interface ProductGroup {
  product_id: number;
  primary: CatalogProduct;
  variants: CatalogProduct[];
  minPrice: number;
  maxPrice: number;
  totalStock: number;
  allOutOfStock: boolean;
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
  emptyText,
  accent = false,
  align = 'left',
  disabled = false,
}: {
  value: string;
  onChange: (val: string) => void;
  options: Array<{ value: string; label: string; emoji?: string }>;
  placeholder: string;
  searchPlaceholder: string;
  emptyText?: string;
  accent?: boolean;
  align?: 'left' | 'right';
  disabled?: boolean;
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
    <div ref={ref} className="relative w-full sm:w-44 lg:w-48">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${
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
        <div
          className={`absolute z-50 mt-1.5 w-full min-w-[220px] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {options.length > 0 && (
            <div className="border-b border-slate-100 p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  aria-label={searchPlaceholder}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-indigo-400 focus:bg-white"
                />
              </div>
            </div>
          )}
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
            {filtered.length === 0 ? (
              <div className="px-2.5 py-3 text-center text-[11px] font-medium text-slate-400">
                {emptyText || 'No options found'}
              </div>
            ) : (
              filtered.map((opt) => (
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
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function OrderTab({ onOrderSuccess }: { onOrderSuccess: () => void }) {
  const qc = useQueryClient();
  const { user, isApprovedInvestor, investorDiscountPercent } = useAuth();
  const { lang } = useLang();
  const { showToast } = useToast();
  const bn = lang === 'bn';

  const [search, setSearch] = useState('');
  const [detailProduct, setDetailProduct] = useState<CatalogProduct | null>(null);
  const [quickSelectGroup, setQuickSelectGroup] = useState<ProductGroup | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    if (!quickSelectGroup && !cartOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (quickSelectGroup) setQuickSelectGroup(null);
        else if (cartOpen) setCartOpen(false);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [quickSelectGroup, cartOpen]);
  const [pendingProductId, setPendingProductId] = useState<number | null>(() => {
    const m = window.location.pathname.match(/^\/product\/(\d+)/);
    return m ? Number(m[1]) : null;
  });
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewErr, setReviewErr] = useState<string | null>(null);
  const wishlistKey = user?.id ? `sunamshop_wishlist_${user.id}` : 'sunamshop_wishlist_guest';
  const [wishlist, setWishlist] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(wishlistKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [showWishlistOnly, setShowWishlistOnly] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(wishlistKey);
      setWishlist(raw ? JSON.parse(raw) : []);
    } catch {
      setWishlist([]);
    }
    setShowWishlistOnly(false);
  }, [wishlistKey]);

  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc' | 'name_asc' | 'stock_desc'>('default');

  const toggleWishlist = (productId: number) => {
    setWishlist((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      try {
        localStorage.setItem(wishlistKey, JSON.stringify(next));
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
      showToast(bn ? 'রিভিউ সফলভাবে জমা হয়েছে!' : 'Review saved successfully!', { tone: 'success' });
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
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [offerPreview, setOfferPreview] = useState<OfferPreviewResponse | null>(null);
  const [offerLoading, setOfferLoading] = useState(false);
  const [couponUiError, setCouponUiError] = useState<string | null>(null);
  const [rcInput, setRcInput] = useState('');
  const [appliedRcCredits, setAppliedRcCredits] = useState(0);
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
        delivery_offer?: DeliveryOfferInfo;
        offers_enabled?: boolean;
      }>(`/portal/catalog.php?${qs.toString()}`);
    },
  });

  const products = data?.products ?? [];
  const deliveryOffer = data?.delivery_offer;
  const serverCartHydratedRef = useRef(false);

  // Hydrate OrderTab cart from real server-side user_carts (/public/cart.php)
  // so items added on "/", "/shop", or "/product/..." ALWAYS appear here!
  useEffect(() => {
    if (serverCartHydratedRef.current || products.length === 0) return;
    serverCartHydratedRef.current = true;
    void (async () => {
      try {
        const res = await userApi<{ items?: Array<{ product_id: number; quantity: number }> }>('/public/cart.php');
        const serverItems = Array.isArray(res?.items) ? res.items : [];
        if (serverItems.length === 0) return;
        const hydrated: CartItem[] = [];
        for (const si of serverItems) {
          const match = products.find((p) => p.product_id === Number(si.product_id));
          if (!match) continue;
          const desired = Math.max(1, Math.round(Number(si.quantity) || 1));
          const maxQ = match.enable_stock === 1 ? Math.max(0, match.stock_qty) : desired;
          const qty = Math.min(desired, maxQ > 0 ? maxQ : desired);
          if (qty > 0) hydrated.push({ ...match, qty });
        }
        if (hydrated.length > 0) {
          setCart(hydrated);
        }
      } catch {
        // Non-blocking fallback to existing state
      }
    })();
  }, [products]);

  // Sync OrderTab wishlist with real server-side wishlist.php
  useEffect(() => {
    void (async () => {
      try {
        const res = await userApi<{ product_ids?: number[] }>('/public/wishlist.php');
        if (Array.isArray(res?.product_ids) && res.product_ids.length > 0) {
          setWishlist(res.product_ids.map(Number));
        }
      } catch {
        // ignore
      }
    })();
  }, []);

  const syncServerCart = (action: 'add' | 'update' | 'remove' | 'clear', productId?: number, quantity?: number) => {
    void userApi('/public/cart.php', {
      method: 'POST',
      body: JSON.stringify({ action, product_id: productId, quantity }),
    }).catch(() => {});
  };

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

  // Group variable products into 1 clean storefront card per product_id
  const productGroups: ProductGroup[] = (() => {
    const map = new Map<number, CatalogProduct[]>();
    for (const p of visibleProducts) {
      const list = map.get(p.product_id) ?? [];
      list.push(p);
      map.set(p.product_id, list);
    }
    const groups: ProductGroup[] = [];
    for (const [productId, variants] of map.entries()) {
      const sorted = [...variants].sort((a, b) => {
        const aIn = a.enable_stock === 0 || a.stock_qty > 0 ? 1 : 0;
        const bIn = b.enable_stock === 0 || b.stock_qty > 0 ? 1 : 0;
        if (aIn !== bIn) return bIn - aIn;
        return a.price - b.price;
      });
      const prices = variants.map((v) => v.price);
      const totalStock = variants.reduce((s, v) => s + (v.enable_stock === 1 ? Math.max(0, v.stock_qty) : 999999), 0);
      const allOutOfStock = variants.every((v) => v.enable_stock === 1 && v.stock_qty <= 0);
      groups.push({
        product_id: productId,
        primary: sorted[0],
        variants,
        minPrice: Math.min(...prices),
        maxPrice: Math.max(...prices),
        totalStock,
        allOutOfStock,
      });
    }
    return groups;
  })();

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
  const allSubCategories = allCategories.filter((c) => (c.parent_id ?? 0) > 0);
  const subCategories = categoryId
    ? allSubCategories.filter((c) => c.parent_id === Number(categoryId))
    : allSubCategories;

  const getCartQty = (variationId: number) =>
    cart.find((c) => c.variation_id === variationId)?.qty ?? 0;

  const addToCart = (prod: CatalogProduct) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.variation_id === prod.variation_id);
      if (existing) {
        if (prod.enable_stock === 1 && existing.qty >= prod.stock_qty) {
          return prev;
        }
        const nextQty = existing.qty + 1;
        syncServerCart('update', prod.product_id, nextQty);
        return prev.map((c) =>
          c.variation_id === prod.variation_id ? { ...c, qty: nextQty } : c
        );
      }
      syncServerCart('add', prod.product_id, 1);
      return [...prev, { ...prod, qty: 1 }];
    });
  };

  const updateQty = (variationId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.variation_id !== variationId) return c;
          const next = c.qty + delta;
          if (next <= 0) {
            syncServerCart('remove', c.product_id);
            return null;
          }
          if (delta > 0 && c.enable_stock === 1 && next > c.stock_qty) return c;
          syncServerCart('update', c.product_id, next);
          return { ...c, qty: next };
        })
        .filter((x): x is CartItem => x !== null)
    );
  };

  const totalItems = cart.reduce((acc, c) => acc + c.qty, 0);
  const cartTotal = cart.reduce((acc, c) => acc + c.price * c.qty, 0);
  const invDiscPct = isApprovedInvestor ? Math.max(0, Number(investorDiscountPercent ?? 0)) : 0;
  const invDiscAmt = offerPreview
    ? Number(offerPreview.investor_discount_amount ?? 0)
    : isApprovedInvestor
      ? Math.round(cartTotal * (invDiscPct / 100) * 100) / 100
      : 0;
  const couponDiscAmt = offerPreview ? Number(offerPreview.coupon_discount ?? 0) : 0;
  const freeLines = offerPreview?.free_lines ?? [];
  const shippingChg = offerPreview
    ? Number(offerPreview.shipping_charges ?? 0)
    : cart.length > 0 && deliveryOffer
      ? deliveryOffer.free_delivery_enabled && cartTotal >= deliveryOffer.free_delivery_min_amount
        ? 0
        : Number(deliveryOffer.default_delivery_charge ?? 0)
      : 0;
  const baseDeliveryFee = offerPreview
    ? Number(offerPreview.base_delivery_charge ?? 0)
    : Number(deliveryOffer?.default_delivery_charge ?? 0);
  const freeShippingApplied = offerPreview
    ? Boolean(offerPreview.free_shipping_applied)
    : Boolean(deliveryOffer?.free_delivery_enabled && cartTotal > 0 && cartTotal >= deliveryOffer.free_delivery_min_amount);
  const freeThresholdActive = offerPreview
    ? Boolean(offerPreview.free_threshold_active)
    : Boolean(deliveryOffer?.free_delivery_enabled);
  const freeDeliveryMin = offerPreview
    ? Number(offerPreview.free_delivery_min ?? 0)
    : Number(deliveryOffer?.free_delivery_min_amount ?? 0);
  const amountToFree = offerPreview
    ? Number(offerPreview.amount_to_free_delivery ?? 0)
    : freeThresholdActive && !freeShippingApplied
      ? Math.max(0, freeDeliveryMin - Math.max(0, cartTotal - couponDiscAmt))
      : 0;
  const freeProgressPct =
    freeShippingApplied
      ? 100
      : freeDeliveryMin > 0
        ? Math.min(100, Math.round((Math.max(0, cartTotal - couponDiscAmt) / freeDeliveryMin) * 100))
        : 0;
  const rcInfo = offerPreview?.reward_credit;
  const rcDiscAmt = rcInfo ? Number(rcInfo.discount_amount ?? 0) : 0;
  const rcApplied = rcInfo ? Number(rcInfo.credits_applied ?? 0) : 0;
  const netPayable = offerPreview
    ? Number(offerPreview.final_total ?? 0)
    : Math.ceil(Math.max(0, Math.round((cartTotal - couponDiscAmt - invDiscAmt - rcDiscAmt + shippingChg) * 100) / 100));

  // Live server-side offer preview (debounced 250ms)
  useEffect(() => {
    if (cart.length === 0) {
      setOfferPreview(null);
      setCouponUiError(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setOfferLoading(true);
      void userApi<OfferPreviewResponse>('/portal/apply-offer.php', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((c) => ({ variation_id: c.variation_id, quantity: c.qty })),
          coupon_code: appliedCouponCode || '',
          reward_credits_to_use: appliedRcCredits > 0 ? appliedRcCredits : 0,
        }),
      })
        .then((res) => {
          if (cancelled) return;
          setOfferPreview(res);
          if (appliedCouponCode && res.coupon_error) {
            setCouponUiError(res.coupon_error);
          } else {
            setCouponUiError(null);
          }
        })
        .catch(() => {
          if (!cancelled) setOfferPreview(null);
        })
        .finally(() => {
          if (!cancelled) setOfferLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cart, appliedCouponCode, appliedRcCredits]);

  const handleApplyCoupon = () => {
    const clean = couponInput.trim().toUpperCase().replace(/\s+/g, '');
    if (!clean) return;
    setCouponUiError(null);
    setAppliedCouponCode(clean);
  };

  const handleRemoveCoupon = () => {
    setAppliedCouponCode('');
    setCouponInput('');
    setCouponUiError(null);
  };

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
            coupon_code: offerPreview?.applied_coupon ? appliedCouponCode : '',
            reward_credits_to_use: rcApplied > 0 ? rcApplied : 0,
          }),
        }
      );
      setCart([]);
      setNote('');
      setPaymentRef('');
      setAppliedCouponCode('');
      setCouponInput('');
      setAppliedRcCredits(0);
      setRcInput('');
      setOfferPreview(null);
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
                src={resolveStoreImg(detailProduct.image) ?? ''}
                alt={title}
                className="max-h-72 w-full object-contain"
              />
            ) : (
              <ProductPlaceholderIcon
                name={detailProduct.name}
                category={detailProduct.category_name}
                size="lg"
              />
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
                  className={`rounded-lg px-2.5 py-1 font-semibold ${getStockBadgeCls(
                    isOut,
                    !isOut && detailProduct.enable_stock === 1 && detailProduct.stock_qty <= 10
                  )}`}
                >
                  {isOut
                    ? bn
                      ? 'স্টক শেষ'
                      : 'Out of Stock'
                    : `${detailProduct.stock_qty} ${detailProduct.unit_name ?? ''}`}
                </span>
              </div>

              <h1 className="mt-3 text-xl sm:text-2xl font-extrabold text-slate-900">{title}</h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {formatVariationLabel(detailProduct.variation_name) && (
                  <span className="inline-flex items-center rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                    {formatVariationLabel(detailProduct.variation_name)}
                  </span>
                )}
                {detailProduct.bxgy_badge && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                    <Gift className="h-3.5 w-3.5" />
                    {bn ? detailProduct.bxgy_badge.label_bn : detailProduct.bxgy_badge.label_en}
                  </span>
                )}
              </div>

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
                    aria-label="Decrease quantity"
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
                    aria-label="Increase quantity"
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
                  onClick={() => {
                    addToCart(detailProduct);
                    showToast(bn ? 'কার্টে যোগ হয়েছে' : 'Added to cart', {
                      tone: 'success',
                      message: title,
                      durationMs: 2000,
                    });
                  }}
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

        {/* Reviews Section (Obsidian Summary + Elevated Cards) */}
        <div className="ss-card-3d rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-extrabold text-slate-900">
              {bn ? 'গ্রাহকদের রিভিউ ও রেটিং' : 'Customer Reviews & Ratings'}
            </h2>
            {(reviewsQuery.data?.total_reviews ?? 0) > 0 && (
              <div className="ss-hero-3d inline-flex items-center gap-2.5 rounded-2xl px-4 py-2 text-white">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span className="text-sm font-extrabold tabular-nums">
                  {Number(reviewsQuery.data?.avg_rating ?? 0).toFixed(1)}
                </span>
                <span className="text-[11px] font-semibold text-slate-300">
                  ({reviewsQuery.data?.total_reviews}{' '}
                  {bn ? 'টি রিভিউ' : reviewsQuery.data?.total_reviews === 1 ? 'review' : 'reviews'})
                </span>
              </div>
            )}
          </div>

          {/* Add Review Form */}
          <form onSubmit={handleReviewSubmit} className="ss-stage-3d rounded-2xl border border-slate-200/70 p-4 space-y-3">
            {reviewErr && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700">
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
                    aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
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
              id="product-review-comment"
              name="comment"
              rows={2}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder={
                bn ? 'পণ্যটি কেমন লেগেছে লিখুন (ঐচ্ছিক)...' : 'Write your review (optional)...'
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={reviewSubmitting}
                className="ss-btn-dark-3d rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50"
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

        {/* Sticky Mobile Add-to-Cart Footer (portaled to body so transform never traps it!) */}
        {createPortal(
          <div className="ss-dock-3d fixed inset-x-3 bottom-[98px] z-40 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-white lg:hidden">
            <div className="min-w-0">
              <div className="truncate text-[11px] font-medium text-slate-300">
                {title}
                {formatVariationLabel(detailProduct.variation_name) ? ` · ${formatVariationLabel(detailProduct.variation_name)}` : ''}
              </div>
              <div className="text-base font-extrabold tabular-nums">{formatMoney(detailProduct.price)}</div>
            </div>
            {inCartQty > 0 ? (
              <button
                type="button"
                onClick={() => closeProductDetail()}
                className="shrink-0 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm active:scale-95"
              >
                {bn ? `কার্টে আছে (${inCartQty})` : `In Cart (${inCartQty})`}
              </button>
            ) : (
              <button
                type="button"
                disabled={isOut}
                onClick={() => {
                  addToCart(detailProduct);
                  showToast(bn ? 'কার্টে যোগ হয়েছে' : 'Added to cart', {
                    tone: 'success',
                    message: title,
                    durationMs: 2000,
                  });
                }}
                className="shrink-0 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm active:scale-95 disabled:opacity-50"
              >
                {isOut ? (bn ? 'স্টক শেষ' : 'Out') : (bn ? '+ কার্টে নিন' : '+ Add to Cart')}
              </button>
            )}
          </div>,
          document.body
        )}
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 pb-28 lg:pb-24">
      {/* Full-Width Product Catalog */}
      <div className="space-y-4">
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

        {/* Dedicated Cart & Checkout Hub (Browse products on /shop, manage Cart & Checkout here!) */}
        <div className="rounded-3xl border border-[#E5EBE7] bg-white p-5 sm:p-6 shadow-[0_18px_40px_-24px_rgba(11,72,35,0.2)] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EBE7] pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#106030] text-white shadow-sm">
                <ShoppingCart className="h-5 w-5 text-[#F89810]" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#18201C]">
                  {bn ? 'আপনার অর্ডার কার্ট' : 'Your Order Cart'} ({totalItems})
                </h2>
                <p className="text-xs text-[#5E6B64]">
                  {bn
                    ? 'শপ থেকে যোগ করা সব পণ্য এখানে সিঙ্ক থাকে — এখান থেকেই অর্ডার কনফার্ম করুন।'
                    : 'All items added from /shop sync here automatically — review & checkout below.'}
                </p>
              </div>
            </div>
            <a
              href="/shop"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#106030] bg-[#F2F6F3] px-4 py-2 text-xs font-extrabold text-[#106030] hover:bg-[#106030] hover:text-white transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {bn ? 'শপে আরও পণ্য দেখুন' : 'Browse More in Shop'}
            </a>
          </div>

          {cart.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#DCE6DF] bg-[#FAF9F5] py-14 px-6 text-center space-y-4">
              <ShoppingBag className="h-12 w-12 mx-auto text-[#106030]/35" />
              <div className="space-y-1">
                <div className="text-sm font-extrabold text-[#18201C]">
                  {bn ? 'আপনার কার্টে এখনো কোনো পণ্য নেই' : 'Your cart is currently empty'}
                </div>
                <p className="text-xs text-[#5E6B64]">
                  {bn
                    ? 'পছন্দের পণ্য যোগ করতে আমাদের শপ পেজে যান, তারপর এখানে এসে অর্ডার কনফার্ম করুন।'
                    : 'Head to the Shop page to add items, then return here to place your order.'}
                </p>
              </div>
              <a
                href="/shop"
                className="inline-flex items-center gap-2 rounded-xl bg-[#106030] px-7 py-3 text-xs font-extrabold uppercase tracking-[0.08em] text-white shadow-md hover:bg-[#0B4823] transition"
              >
                <ShoppingBag className="h-4 w-4 text-[#F89810]" />
                {bn ? 'শপ পেজে যান →' : 'Go to Shop →'}
              </a>
            </div>
          ) : (
            <div className="space-y-3">
              {cart.map((item) => {
                const img = resolveStoreImg(item.image);
                const title = (lang === 'en' && item.name_en ? item.name_en : item.name) || item.name;
                return (
                  <div
                    key={item.variation_id}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 rounded-2xl border border-[#E5EBE7] bg-[#FAF9F5]/70 p-3.5"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div className="h-16 w-16 shrink-0 rounded-xl border border-[#E5EBE7] bg-white overflow-hidden flex items-center justify-center p-1.5">
                        {img ? (
                          <img src={img} alt={title} className="h-full w-full object-contain" />
                        ) : (
                          <Package className="h-6 w-6 text-slate-300" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-[#18201C] truncate">{title}</div>
                        <div className="text-xs text-[#5E6B64] tabular-nums">
                          {formatMoney(item.price)} / {item.unit_name || 'pc'} · SKU {item.sku}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="inline-flex items-center rounded-xl border border-[#E5EBE7] bg-white">
                        <button
                          type="button"
                          onClick={() => updateQty(item.variation_id, -1)}
                          className="p-2 text-[#18201C] hover:bg-[#F2F6F3] cursor-pointer rounded-l-xl"
                          aria-label="Decrease"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3.5 text-xs font-black tabular-nums">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.variation_id, 1)}
                          className="p-2 text-[#18201C] hover:bg-[#F2F6F3] cursor-pointer rounded-r-xl"
                          aria-label="Increase"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="min-w-[82px] text-right text-sm font-black text-[#106030] tabular-nums">
                        {formatMoney(item.price * item.qty)}
                      </div>
                      <button
                        type="button"
                        onClick={() => updateQty(item.variation_id, -item.qty)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="Remove"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E5EBE7] pt-4">
                <div>
                  <div className="text-xs font-bold text-[#5E6B64]">
                    {bn ? 'কার্ট সাবটোটাল (ছাড় ও ডেলিভারির আগে)' : 'Cart Subtotal (before discounts & delivery)'}
                  </div>
                  <div className="text-2xl font-black text-[#106030] tabular-nums">{formatMoney(cartTotal)}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setCartOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#106030] px-7 py-3.5 text-xs font-extrabold uppercase tracking-[0.1em] text-white shadow-md hover:bg-[#0B4823] cursor-pointer transition"
                >
                  {bn ? 'কুপন, পেমেন্ট ও অর্ডার কনফার্ম →' : 'Proceed to Payment & Confirm →'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Hide duplicate product catalog inside /dashboard/order */}
        {false && (
        <>
        {/* 1. Dark-Obsidian 3D Storefront Hero Search Banner (dropdowns kept OUTSIDE overflow-hidden!) */}
        <div className="ss-hero-3d rounded-3xl p-4 text-white sm:p-5">
          <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-indigo-500/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 left-1/4 h-36 w-36 rounded-full bg-emerald-400/20 blur-3xl" />

          <div className="relative space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                  {bn ? 'সুনামশপ স্টোর' : 'SunamShop Store'}
                </h2>
                <p
                  className={`text-[11px] font-medium text-indigo-200/90 ${
                    bn ? 'tracking-normal' : ''
                  }`}
                >
                  {bn ? 'পছন্দের পণ্য বেছে সহজেই অর্ডার করুন' : 'Browse fresh stock & order in seconds'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10.5px] font-bold text-white backdrop-blur-md tabular-nums">
                  {productGroups.length}{' '}
                  {bn ? 'টি পণ্য' : productGroups.length === 1 ? 'product' : 'products'}
                </span>
                {totalItems > 0 && (
                  <span className="rounded-full border border-emerald-400/35 bg-emerald-500/20 px-2.5 py-1 text-[10.5px] font-bold text-emerald-200 tabular-nums">
                    {totalItems} {bn ? 'টি কার্টে' : 'in cart'}
                  </span>
                )}
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="catalog-search-input"
                name="search"
                type="text"
                aria-label={bn ? 'পণ্য খুঁজুন' : 'Search products'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={bn ? 'পণ্যের নাম বা SKU লিখে খুঁজুন...' : 'Search by product name or SKU...'}
                className="w-full rounded-2xl border border-white/20 bg-white py-3 pl-10 pr-10 text-sm font-medium text-slate-900 shadow-lg outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-400/25"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Free Delivery Live Progress Strip */}
        {freeThresholdActive && (
          <div className="ss-glass rounded-2xl border border-emerald-200/70 bg-gradient-to-r from-emerald-50/85 via-white to-indigo-50/70 px-4 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-800">
              <span className="inline-flex items-center gap-1.5">
                <Truck className={`h-4 w-4 shrink-0 ${freeShippingApplied ? 'text-emerald-600' : 'text-indigo-600'}`} />
                {freeShippingApplied
                  ? bn
                    ? 'অভিনন্দন! আপনার অর্ডারে ফ্রি ডেলিভারি আনলক হয়েছে!'
                    : 'Free Delivery unlocked on your order!'
                  : cart.length > 0 && amountToFree > 0
                    ? bn
                      ? `আর ${formatMoney(amountToFree)} যোগ করলেই ফ্রি ডেলিভারি!`
                      : `Add ${formatMoney(amountToFree)} more for Free Delivery!`
                    : bn
                      ? deliveryOffer?.promo_banner_bn || `${formatMoney(freeDeliveryMin)}+ অর্ডারে ফ্রি ডেলিভারি!`
                      : deliveryOffer?.promo_banner_en || `Free delivery on orders of ${formatMoney(freeDeliveryMin)}+!`}
              </span>
              {cart.length > 0 && (
                <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-700 ring-1 ring-emerald-200 tabular-nums">
                  {freeProgressPct}%
                </span>
              )}
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200/70">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-300"
                style={{ width: `${cart.length > 0 ? freeProgressPct : 0}%` }}
              />
            </div>
          </div>
        )}

        {/* 2. Sibling Frosted Filter Bar (relative z-20 overflow-visible — dropdowns NEVER clip!) */}
        <div className="ss-glass relative z-20 space-y-2.5 overflow-visible rounded-3xl border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
              <button
                type="button"
                onClick={() => setInStockOnly((prev) => !prev)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-bold transition ${
                  inStockOnly
                    ? 'border-emerald-500 bg-emerald-600 text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-700'
                }`}
              >
                {bn ? 'স্টকে আছে' : 'In Stock'}
              </button>
              <button
                type="button"
                onClick={() => setShowWishlistOnly((prev) => !prev)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-bold transition ${
                  showWishlistOnly
                    ? 'border-rose-500 bg-rose-600 text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-rose-300 hover:text-rose-600'
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${showWishlistOnly ? 'fill-white text-white' : ''}`} />
                {bn ? 'পছন্দ' : 'Wishlist'}
                {wishlist.length > 0 && (
                  <span
                    className={`rounded-full px-1.5 text-[10px] font-extrabold ${
                      showWishlistOnly ? 'bg-white/25 text-white' : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {wishlist.length}
                  </span>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:flex-1 sm:justify-end">
              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
                <CategorySelect
                  value={categoryId}
                  onChange={(val) => {
                    setCategoryId(val);
                    setSubCategoryId('');
                  }}
                  placeholder={bn ? 'সব ক্যাটাগরি' : 'All Categories'}
                  searchPlaceholder={bn ? 'ক্যাটাগরি খুঁজুন...' : 'Search category...'}
                  emptyText={bn ? 'কোনো ক্যাটাগরি পাওয়া যায়নি' : 'No categories found'}
                  align="left"
                  options={mainCategories.map((cat) => ({
                    value: String(cat.id),
                    label: formatBilingualName(cat.name, lang),
                  }))}
                />

                <CategorySelect
                  value={subCategoryId}
                  onChange={(val) => {
                    setSubCategoryId(val);
                    if (val) {
                      const picked = allSubCategories.find((s) => String(s.id) === val);
                      if (picked?.parent_id && picked.parent_id > 0) {
                        setCategoryId(String(picked.parent_id));
                      }
                    }
                  }}
                  placeholder={bn ? 'সব সাব-ক্যাটাগরি' : 'All Sub-Categories'}
                  searchPlaceholder={bn ? 'সাব-ক্যাটাগরি খুঁজুন...' : 'Search sub-category...'}
                  emptyText={
                    categoryId
                      ? bn
                        ? 'এই ক্যাটাগরিতে সাব-ক্যাটাগরি নেই'
                        : 'No sub-categories here'
                      : bn
                        ? 'কোনো সাব-ক্যাটাগরি নেই'
                        : 'No sub-categories yet'
                  }
                  align="left"
                  options={subCategories.map((sub) => ({
                    value: String(sub.id),
                    label: formatBilingualName(sub.name, lang),
                  }))}
                />
              </div>

              <CategorySelect
                value={sortBy === 'default' ? '' : sortBy}
                onChange={(val) =>
                  setSortBy((val || 'default') as 'default' | 'price_asc' | 'price_desc' | 'name_asc' | 'stock_desc')
                }
                placeholder={bn ? 'সাজান: ডিফল্ট' : 'Sort: Default'}
                searchPlaceholder={bn ? 'সর্টিং খুঁজুন...' : 'Search sort...'}
                align="right"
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
                  aria-label="Reset filters"
                  onClick={() => {
                    setSearch('');
                    setCategoryId('');
                    setSubCategoryId('');
                    setShowWishlistOnly(false);
                    setInStockOnly(false);
                    setSortBy('default');
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-2xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{bn ? 'রিসেট' : 'Reset'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Horizontal Scrollable 3D Category Pills */}
          {mainCategories.length > 0 && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pt-0.5 pb-0.5">
              <button
                type="button"
                onClick={() => {
                  setCategoryId('');
                  setSubCategoryId('');
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold transition ${
                  categoryId === ''
                    ? 'ss-nav-active text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:text-indigo-700'
                }`}
              >
                {bn ? 'সব' : 'All'}
              </button>
              {mainCategories.map((cat) => {
                const active = categoryId === String(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategoryId(active ? '' : String(cat.id));
                      setSubCategoryId('');
                    }}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? 'ss-nav-active text-white'
                        : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:text-indigo-700'
                    }`}
                  >
                    <CategoryIcon name={cat.name} className="h-3 w-3 shrink-0" />
                    <span>{formatBilingualName(cat.name, lang)}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Horizontal Sub-Category Pills (when selected category has sub-categories) */}
          {categoryId && subCategories.length > 0 && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 pt-2 pb-0.5">
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-400 pr-1">
                {bn ? 'সাব:' : 'Sub:'}
              </span>
              <button
                type="button"
                onClick={() => setSubCategoryId('')}
                className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-[10.5px] font-bold transition ${
                  subCategoryId === ''
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'border border-indigo-100 bg-indigo-50/60 text-indigo-700 hover:bg-indigo-100'
                }`}
              >
                {bn ? 'সব' : 'All'}
              </button>
              {subCategories.map((sub) => {
                const active = subCategoryId === String(sub.id);
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSubCategoryId(active ? '' : String(sub.id))}
                    className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-[10.5px] font-bold transition ${
                      active
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'border border-indigo-100 bg-indigo-50/60 text-indigo-700 hover:bg-indigo-100'
                    }`}
                  >
                    {formatBilingualName(sub.name, lang)}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Product Grid (High-Density Full Width: 2 → 3 → 4 → 5 columns) */}
        {isLoading ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-4 xl:grid-cols-5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
              <div key={i} className="h-52 animate-pulse rounded-2xl bg-slate-200/70" />
            ))}
          </div>
        ) : productGroups.length === 0 ? (
          <div className="ss-fade-up rounded-3xl border border-slate-200/80 bg-white p-12 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Package className="h-7 w-7" />
            </div>
            <div className="text-sm font-bold text-slate-700">
              {showWishlistOnly
                ? bn
                  ? 'আপনার পছন্দের তালিকায় এখনো কোনো পণ্য নেই।'
                  : 'Your wishlist is empty.'
                : bn
                  ? 'কোনো পণ্য পাওয়া যায়নি।'
                  : 'No matching products found.'}
            </div>
            {(search || categoryId || subCategoryId || showWishlistOnly || inStockOnly) && (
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
                className="mt-3 inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              >
                {bn ? 'সব ফিল্টার রিসেট করুন' : 'Clear all filters'}
              </button>
            )}
          </div>
        ) : (
          <div className="ss-fade-up grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-4 xl:grid-cols-5">
            {productGroups.map((group) => {
              const p = group.primary;
              const isMulti = group.variants.length > 1;
              const outOfStock = group.allOutOfStock;
              const lowStock =
                !outOfStock &&
                p.enable_stock === 1 &&
                group.totalStock > 0 &&
                group.totalStock <= 10;
              const groupInCartQty = group.variants.reduce(
                (s, v) => s + getCartQty(v.variation_id),
                0
              );
              const singleInCartQty = getCartQty(p.variation_id);
              const cardTitle = lang === 'en' && p.name_en ? p.name_en : p.name;
              const priceLabel =
                isMulti && group.minPrice !== group.maxPrice
                  ? `${formatMoney(group.minPrice)} – ${formatMoney(group.maxPrice)}`
                  : formatMoney(p.price);

              return (
                <div
                  key={group.product_id}
                  className={`group flex flex-col justify-between rounded-3xl p-2.5 sm:p-3.5 ss-card-3d ss-card-3d-hover ${
                    groupInCartQty > 0
                      ? 'ring-2 ring-indigo-500/45 border-indigo-400'
                      : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-500">
                        {p.sku}
                      </span>
                      <button
                        type="button"
                        aria-label={bn ? 'পছন্দের তালিকায় রাখুন' : 'Toggle wishlist'}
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
                        className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${getStockBadgeCls(outOfStock, lowStock)}`}
                      >
                        {outOfStock
                          ? bn
                            ? 'স্টক শেষ'
                            : 'Out'
                          : isMulti
                            ? `${group.totalStock} ${p.unit_name ?? ''}`
                            : `${p.stock_qty} ${p.unit_name ?? ''}`}
                      </span>
                    </div>

                    {/* Centered Large Product Image */}
                    <div
                      onClick={() => openProductDetail(p)}
                      className="cursor-pointer"
                    >
                      <div className="ss-stage-3d my-2.5 flex h-24 sm:h-28 items-center justify-center rounded-2xl p-2">
                        {p.image ? (
                          <img
                            src={resolveStoreImg(p.image) ?? ''}
                            alt={cardTitle}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105"
                          />
                        ) : (
                          <ProductPlaceholderIcon
                            name={p.name}
                            category={p.category_name}
                            size="md"
                          />
                        )}
                      </div>

                      <div className="text-center">
                        <h4 className="line-clamp-2 min-h-[2.4em] text-xs sm:text-[13px] font-bold leading-snug text-slate-900 group-hover:text-indigo-700 transition-colors">
                          {cardTitle}
                        </h4>
                        {isMulti ? (
                          <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                            {bn
                              ? `${group.variants.length}টি অপশন`
                              : `${group.variants.length} options`}
                          </div>
                        ) : (
                          formatVariationLabel(p.variation_name) && (
                            <div className="mt-0.5 inline-block rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                              {formatVariationLabel(p.variation_name)}
                            </div>
                          )
                        )}
                        {p.category_name && (
                          <div className="mt-0.5 truncate text-[10px] font-medium text-slate-400">
                            {formatBilingualName(p.category_name, lang)}
                          </div>
                        )}
                        <div className="mt-1.5 text-[13px] sm:text-[15px] font-extrabold tabular-nums text-indigo-700">
                          {priceLabel}
                        </div>
                        {p.bxgy_badge && (
                          <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[9.5px] font-extrabold text-emerald-700 ring-1 ring-emerald-200/80">
                            <Gift className="h-2.5 w-2.5 shrink-0" />
                            <span>{bn ? p.bxgy_badge.label_bn : p.bxgy_badge.label_en}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-100">
                    {isMulti ? (
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => setQuickSelectGroup(group)}
                        className={`flex w-full items-center justify-center gap-1.5 rounded-2xl py-2 text-xs font-bold ${
                          outOfStock
                            ? 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-500'
                            : groupInCartQty > 0
                              ? 'ss-btn-3d'
                              : 'ss-btn-dark-3d'
                        }`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {groupInCartQty > 0
                          ? bn
                            ? `কার্টে ${groupInCartQty}টি · বদলান`
                            : `${groupInCartQty} in cart · Options`
                          : bn
                            ? 'সাইজ / অপশন নিন'
                            : 'Select Option'}
                      </button>
                    ) : singleInCartQty > 0 ? (
                      <div className="flex items-center justify-between gap-1 rounded-xl bg-indigo-50 p-1 ring-1 ring-indigo-200">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => updateQty(p.variation_id, -1)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-indigo-700 shadow-2xs transition hover:bg-indigo-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="text-xs font-extrabold tabular-nums text-indigo-900">
                          {singleInCartQty}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          disabled={p.enable_stock === 1 && singleInCartQty >= p.stock_qty}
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
                        onClick={() => {
                          addToCart(p);
                          showToast(bn ? 'কার্টে যোগ হয়েছে' : 'Added to cart', {
                            tone: 'success',
                            message: cardTitle,
                            durationMs: 1800,
                          });
                        }}
                        className={`flex w-full items-center justify-center gap-1 rounded-2xl py-2 text-xs font-bold ${
                          outOfStock
                            ? 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-500'
                            : 'ss-btn-dark-3d'
                        }`}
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
        </>
        )}
      </div>

      {/* Checkout Drawer Portal (Redundant bottom dock removed on /dashboard/order!) */}
      {createPortal(
        <>
          {/* Slide-Over Cart Drawer (Desktop Right Drawer / Mobile Bottom Sheet) */}
          {cartOpen && (
            <div
              className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:justify-end sm:p-4"
              onClick={() => setCartOpen(false)}
            >
              <div
                className="ss-sheet-up flex max-h-[86vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:h-full sm:max-h-[calc(100vh-2rem)] sm:max-w-md sm:rounded-3xl"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Drawer Obsidian Header */}
                <div className="bg-gradient-to-br from-[#0c4a26] via-[#0d351e] to-[#092114] px-5 pb-4 pt-2.5 text-white sm:pt-4">
                  <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/30 sm:hidden" />
                  <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/12 text-indigo-200 ring-1 ring-white/15">
                      <ShoppingCart className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-white">
                        {bn ? 'অর্ডার কার্ট' : 'Order Cart'}
                      </h3>
                      <div className="text-[11px] font-medium text-indigo-200/85 tabular-nums">
                        {totalItems}{' '}
                        {bn ? 'টি পণ্য' : totalItems === 1 ? 'item' : 'items'} ·{' '}
                        {formatMoney(netPayable)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close cart"
                    onClick={() => setCartOpen(false)}
                    className="rounded-xl bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                  </div>
                </div>

                {cart.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
                    <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-300">
                      <ShoppingBag className="h-7 w-7" />
                    </div>
                    <div className="text-sm font-bold text-slate-700">
                      {bn ? 'আপনার কার্ট খালি' : 'Your cart is empty'}
                    </div>
                    <p className="mt-1 max-w-xs text-xs text-slate-400">
                      {bn
                        ? 'পণ্যের তালিকা থেকে পছন্দমতো পণ্য "+ যোগ করুন" বাটনে ক্লিক করে কার্টে নিন।'
                        : 'Tap "+ Add" on any product in the store to start building your order.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setCartOpen(false)}
                      className="ss-btn-dark-3d mt-5 rounded-xl px-5 py-2.5 text-xs font-bold"
                    >
                      {bn ? 'পণ্য দেখুন' : 'Browse Products'}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          {bn ? 'নির্বাচিত পণ্য' : 'Selected Items'}
                        </span>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => {
                            setCart([]);
                            syncServerCart('clear');
                          }}
                          className="text-[11px] font-bold text-rose-600 hover:underline disabled:opacity-40"
                        >
                          {bn ? 'সব মুছুন' : 'Clear all'}
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {cart.map((c) => (
                          <div
                            key={c.variation_id}
                            className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/80 p-2.5 text-xs"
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
                                aria-label={`Decrease quantity for ${c.name}`}
                                disabled={submitting}
                                onClick={() => updateQty(c.variation_id, -1)}
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-6 text-center font-bold tabular-nums">{c.qty}</span>
                              <button
                                type="button"
                                aria-label={`Increase quantity for ${c.name}`}
                                disabled={submitting || (c.enable_stock === 1 && c.qty >= c.stock_qty)}
                                onClick={() => updateQty(c.variation_id, 1)}
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Remove ${c.name} from cart`}
                                disabled={submitting}
                                onClick={() => updateQty(c.variation_id, -c.qty)}
                                className="ml-0.5 rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}

                        {/* Auto-Added Free BXGY Gift Lines (Locked) */}
                        {freeLines.map((fl, idx) => (
                          <div
                            key={`free-${fl.variation_id}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/75 p-2.5 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 font-bold text-emerald-900">
                                <span className="inline-flex items-center gap-0.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">
                                  <Gift className="h-2.5 w-2.5" />
                                  {bn ? 'ফ্রি' : 'FREE'}
                                </span>
                                <span className="truncate">
                                  {lang === 'en' && fl.name_en ? fl.name_en : fl.name}
                                  {formatVariationLabel(fl.variation_name) ? ` (${formatVariationLabel(fl.variation_name)})` : ''}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[10.5px] font-semibold text-emerald-700 tabular-nums">
                                <span className="line-through opacity-60 mr-1.5">
                                  {formatMoney(fl.unit_price_before_discount * fl.quantity)}
                                </span>
                                <span>{formatMoney(0)} · {bn ? fl.offer_name_bn : fl.offer_name_en}</span>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1 rounded-lg bg-white/80 px-2 py-1 text-[11px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
                              <Lock className="h-3 w-3" />
                              <span>×{fl.quantity}</span>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Offer Stock Warnings */}
                      {(offerPreview?.warnings ?? []).length > 0 && (
                        <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
                          {offerPreview!.warnings.map((w, i) => (
                            <div key={i}>⚠ {w}</div>
                          ))}
                        </div>
                      )}

                      {/* Coupon / Promo Code Box */}
                      <div className="space-y-2 border-t border-slate-100 pt-3">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600">
                            <Tag className="h-3 w-3 text-indigo-600" />
                            {bn ? 'কুপন / প্রোমো কোড' : 'Coupon / Promo Code'}
                          </span>
                          {offerLoading && (
                            <span className="text-[10px] text-slate-400">
                              {bn ? 'যাচাই হচ্ছে...' : 'Checking...'}
                            </span>
                          )}
                        </div>
                        {offerPreview?.applied_coupon ? (
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
                            <span className="truncate">
                              <span className="font-mono">{offerPreview.applied_coupon.code}</span>
                              {' · '}
                              {offerPreview.applied_coupon.free_shipping
                                ? bn ? 'ফ্রি ডেলিভারি!' : 'Free Delivery!'
                                : `-${formatMoney(offerPreview.applied_coupon.discount_amount)}`}
                            </span>
                            <button
                              type="button"
                              onClick={handleRemoveCoupon}
                              className="shrink-0 rounded-md p-0.5 text-emerald-700 hover:bg-emerald-100"
                              aria-label="Remove coupon"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-1.5">
                            <input
                              id="cart-drawer-coupon"
                              name="coupon_code"
                              type="text"
                              value={couponInput}
                              onChange={(e) => {
                                setCouponInput(e.target.value.toUpperCase());
                                if (couponUiError) setCouponUiError(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleApplyCoupon();
                                }
                              }}
                              placeholder={bn ? 'কোড লিখুন (যেমন: WELCOME10)' : 'Enter code (e.g. WELCOME10)'}
                              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 font-mono text-xs uppercase outline-none focus:border-indigo-500 focus:bg-white"
                            />
                            <button
                              type="button"
                              disabled={!couponInput.trim() || offerLoading}
                              onClick={handleApplyCoupon}
                              className="shrink-0 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-600 disabled:opacity-45"
                            >
                              {bn ? 'প্রয়োগ' : 'Apply'}
                            </button>
                          </div>
                        )}
                        {couponUiError && (
                          <div className="text-[11px] font-semibold text-rose-600">
                            {couponUiError}
                          </div>
                        )}
                      </div>

                      {/* Customer-Only Reward Credit Redemption Box */}
                      {rcInfo?.eligible && (
                        <div className="space-y-2 rounded-2xl border border-amber-200/80 bg-amber-50/55 p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-900">
                              <Coins className="h-3.5 w-3.5 text-amber-600" />
                              {bn ? 'রিওয়ার্ড ক্রেডিট' : 'Reward Credits'}
                            </span>
                            <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-extrabold text-amber-800 ring-1 ring-amber-200 tabular-nums">
                              {rcInfo.balance} cr (= {formatMoney(rcInfo.taka_value)})
                            </span>
                          </div>
                          {rcInfo.balance > 0 ? (
                            <>
                              <div className="flex gap-1.5">
                                <input
                                  type="number"
                                  min="0"
                                  max={Math.floor(rcInfo.balance)}
                                  step="1"
                                  value={rcInput}
                                  onChange={(e) => setRcInput(e.target.value)}
                                  placeholder={bn ? `কত ক্রেডিট ব্যবহার করবেন (সর্বনিম্ন ${Math.floor(rcInfo.min_redeem_credits)})` : `Credits to use (min ${Math.floor(rcInfo.min_redeem_credits)})`}
                                  className="w-full rounded-xl border border-amber-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-amber-500"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const whole = Math.max(0, Math.floor(Number(rcInput || 0)));
                                    setRcInput(whole > 0 ? String(whole) : '');
                                    setAppliedRcCredits(whole);
                                  }}
                                  className="shrink-0 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                                >
                                  {bn ? 'ব্যবহার' : 'Apply'}
                                </button>
                              </div>
                              <div className="flex items-center justify-between gap-2 text-[10.5px]">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const whole = Math.max(0, Math.floor(rcInfo.balance));
                                    setRcInput(String(whole));
                                    setAppliedRcCredits(whole);
                                  }}
                                  className="font-bold text-amber-800 underline hover:text-amber-950"
                                >
                                  {bn ? `সব ব্যবহার করুন (${Math.floor(rcInfo.balance)} cr)` : `Use all (${Math.floor(rcInfo.balance)} cr)`}
                                </button>
                                {appliedRcCredits > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRcInput('');
                                      setAppliedRcCredits(0);
                                    }}
                                    className="font-bold text-rose-600 hover:underline"
                                  >
                                    {bn ? 'বাদ দিন' : 'Remove'}
                                  </button>
                                )}
                              </div>
                              {rcInfo.error && (
                                <div className="text-[11px] font-semibold text-rose-600">{rcInfo.error}</div>
                              )}
                            </>
                          ) : (
                            <div className="text-[11px] text-amber-800/80">
                              {bn ? 'ক্রেডিট জমা হলে পরের অর্ডারে খরচ করতে পারবেন।' : 'Earn credits from orders and spend them anytime here!'}
                            </div>
                          )}
                          {rcInfo.estimated_earn > 0 && (
                            <div className="text-[10.5px] font-bold text-emerald-700">
                              ✨ {bn
                                ? `এই অর্ডারে আনুমানিক +${rcInfo.estimated_earn} ক্রেডিট পাবেন!`
                                : `Earn ~+${rcInfo.estimated_earn} credits on this order!`}
                            </div>
                          )}
                        </div>
                      )}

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
                            id="cart-drawer-payref"
                            name="payment_ref"
                            type="text"
                            aria-label="Payment reference"
                            value={paymentRef}
                            onChange={(e) => setPaymentRef(e.target.value)}
                            placeholder={bn ? 'TxID / রেফারেন্স (ঐচ্ছিক)' : 'TxID / Reference (optional)'}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                          />
                        )}
                        <div className="relative">
                          <MapPin className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                          <input
                            id="cart-drawer-address"
                            name="delivery_address"
                            type="text"
                            aria-label="Delivery address"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder={bn ? 'ডেলিভারি ঠিকানা (ঐচ্ছিক)' : 'Delivery address (optional)'}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-8 pr-3 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                          />
                        </div>
                        <input
                          id="cart-drawer-note"
                          name="note"
                          type="text"
                          aria-label="Order note"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder={bn ? 'অর্ডার নোট (ঐচ্ছিক)' : 'Order note (optional)'}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                        />
                      </div>
                    </div>

                    {/* Sticky Drawer Footer: Totals & Place Order */}
                    <div className="space-y-3 border-t border-slate-100 bg-white p-4 sm:p-5">
                      <div className="space-y-1.5 rounded-2xl bg-slate-50 p-3.5 text-xs">
                        <div className="flex items-center justify-between text-slate-500">
                          <span>{bn ? 'সাবটোটাল' : 'Subtotal'}</span>
                          <span className="font-semibold tabular-nums">{formatMoney(cartTotal)}</span>
                        </div>
                        {couponDiscAmt > 0 && offerPreview?.applied_coupon && (
                          <div className="flex items-center justify-between font-bold text-emerald-700">
                            <span>
                              {bn ? `কুপন (${offerPreview.applied_coupon.code})` : `Coupon (${offerPreview.applied_coupon.code})`}
                            </span>
                            <span className="tabular-nums">-{formatMoney(couponDiscAmt)}</span>
                          </div>
                        )}
                        {(baseDeliveryFee > 0 || shippingChg > 0 || freeShippingApplied) && (
                          <div className="flex items-center justify-between text-slate-500">
                            <span>{bn ? 'ডেলিভারি চার্জ' : 'Delivery Charge'}</span>
                            <span className="font-semibold tabular-nums">
                              {freeShippingApplied ? (
                                <>
                                  {baseDeliveryFee > 0 && (
                                    <span className="mr-1.5 line-through opacity-55">
                                      {formatMoney(baseDeliveryFee)}
                                    </span>
                                  )}
                                  <span className="font-extrabold text-emerald-700">
                                    {bn ? 'ফ্রি!' : 'FREE!'}
                                  </span>
                                </>
                              ) : (
                                `+${formatMoney(shippingChg)}`
                              )}
                            </span>
                          </div>
                        )}
                        {invDiscAmt > 0 && (
                          <div className="flex items-center justify-between font-bold text-emerald-700">
                            <span>
                              {bn ? `ইনভেস্টর ছাড় (${invDiscPct}%)` : `Investor Discount (${invDiscPct}%)`}
                            </span>
                            <span className="tabular-nums">-{formatMoney(invDiscAmt)}</span>
                          </div>
                        )}
                        {rcDiscAmt > 0 && (
                          <div className="flex items-center justify-between font-bold text-amber-700">
                            <span>
                              {bn ? `রিওয়ার্ড ক্রেডিট (${rcApplied} cr)` : `Reward Credit (${rcApplied} cr)`}
                            </span>
                            <span className="tabular-nums">-{formatMoney(rcDiscAmt)}</span>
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
                        className="ss-btn-3d w-full rounded-2xl py-3 text-sm font-bold disabled:opacity-60"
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
                  </>
                )}
              </div>
            </div>
          )}
        </>,
        document.body
      )}

      {/* 6. Full-Viewport Portal Quick-Select Variation Modal (z-[100] + Escape) */}
      {quickSelectGroup &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={() => setQuickSelectGroup(null)}
          >
            <div
              className="ss-sheet-up w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />
              <div className="flex items-start justify-between gap-3 bg-gradient-to-br from-[#0c4a26] via-[#0d351e] to-[#092114] px-5 py-4 text-white">
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    {lang === 'en' && quickSelectGroup.primary.name_en
                      ? quickSelectGroup.primary.name_en
                      : quickSelectGroup.primary.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-indigo-200/85">
                    {bn ? 'পছন্দের সাইজ বা অপশন বেছে নিন' : 'Choose your preferred option'}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close options"
                  onClick={() => setQuickSelectGroup(null)}
                  className="rounded-xl bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="max-h-[60vh] space-y-2.5 overflow-y-auto p-4">
                {quickSelectGroup.variants.map((v) => {
                  const vLabel = formatVariationLabel(v.variation_name) ?? v.sku;
                  const vOut = v.enable_stock === 1 && v.stock_qty <= 0;
                  const vLow = !vOut && v.enable_stock === 1 && v.stock_qty <= 10;
                  const vQty = getCartQty(v.variation_id);
                  return (
                    <div
                      key={v.variation_id}
                      className={`flex items-center justify-between gap-3 rounded-2xl border p-3 ${
                        vQty > 0
                          ? 'border-indigo-300 bg-indigo-50/40'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold text-slate-900">{vLabel}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${getStockBadgeCls(vOut, vLow)}`}
                          >
                            {vOut
                              ? bn
                                ? 'স্টক শেষ'
                                : 'Out'
                              : `${v.stock_qty} ${v.unit_name ?? ''}`}
                          </span>
                        </div>
                        <div className="mt-0.5 text-sm font-extrabold tabular-nums text-indigo-700">
                          {formatMoney(v.price)}
                        </div>
                      </div>

                      {vQty > 0 ? (
                        <div className="flex items-center gap-1.5 rounded-xl bg-white p-1 ring-1 ring-indigo-200">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => updateQty(v.variation_id, -1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-50 text-indigo-700 hover:bg-indigo-100"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-5 text-center text-xs font-extrabold tabular-nums text-indigo-900">
                            {vQty}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            disabled={v.enable_stock === 1 && vQty >= v.stock_qty}
                            onClick={() => addToCart(v)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={vOut}
                          onClick={() => {
                            addToCart(v);
                            showToast(bn ? 'কার্টে যোগ হয়েছে' : 'Added to cart', {
                              tone: 'success',
                              message: `${v.name} · ${vLabel}`,
                              durationMs: 1800,
                            });
                          }}
                          className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                            vOut
                              ? 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-500'
                              : 'ss-btn-dark-3d'
                          }`}
                        >
                          {bn ? '+ যোগ' : '+ Add'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="border-t border-slate-100 p-4">
                <button
                  type="button"
                  onClick={() => setQuickSelectGroup(null)}
                  className="ss-btn-3d w-full rounded-2xl py-2.5 text-sm font-bold"
                >
                  {bn ? 'সম্পন্ন' : 'Done'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
