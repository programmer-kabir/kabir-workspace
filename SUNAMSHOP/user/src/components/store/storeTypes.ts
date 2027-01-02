import { API_ORIGIN as RESOLVED_API_ORIGIN } from '../../lib/api';

export const LIVE_ORIGIN =
  (import.meta.env.VITE_API_ORIGIN ?? '').trim().replace(/\/+$/, '') || 'https://api.sunam.shop';

export const API_ORIGIN = RESOLVED_API_ORIGIN;

export function resolveStoreImg(path: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const clean = path.replace(/^\/+/, '');
  if (RESOLVED_API_ORIGIN === '') {
    return `/${clean}`;
  }
  return `${RESOLVED_API_ORIGIN}/${clean}`;
}

export function fmtBDT(amount: number): string {
  const n = Number.isFinite(amount) ? amount : 0;
  return `৳ ${n.toLocaleString('en-US', {
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function getOrCreateGuestToken(): string {
  if (typeof window === 'undefined') return '';
  const key = 'sunamshop_guest_cart_token';
  let tok = localStorage.getItem(key) || '';
  if (!/^[a-zA-Z0-9_-]{12,64}$/.test(tok)) {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    tok = 'g_' + Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(key, tok);
  }
  return tok;
}

export function buildProductPath(p: { id: number; name_en?: string; name?: string; sku?: string }): string {
  const source = (p.name_en || p.sku || p.name || '').toLowerCase();
  const slug = source
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return slug ? `/product/${slug}-${p.id}` : `/product/${p.id}`;
}

export function extractProductIdFromPath(pathname: string): number | null {
  const m = pathname.match(/^\/product\/(?:[a-z0-9-]+-)?(\d+)$/i);
  if (!m) return null;
  const id = Number(m[1]);
  return Number.isFinite(id) && id > 0 ? id : null;
}

const LOCAL_WISHLIST_KEY = 'sunamshop_local_wishlist';

export function getLocalWishlist(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_WISHLIST_KEY) || '[]');
    return Array.isArray(raw) ? raw.map(Number).filter((n) => Number.isFinite(n) && n > 0) : [];
  } catch {
    return [];
  }
}

export function toggleLocalWishlist(productId: number): number[] {
  const cur = getLocalWishlist();
  const next = cur.includes(productId) ? cur.filter((id) => id !== productId) : [productId, ...cur];
  try {
    localStorage.setItem(LOCAL_WISHLIST_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export interface StoreCat {
  id: number;
  name: string;
  parent_id: number;
  image: string | null;
  product_count: number;
}

export interface StoreBxgyBadge {
  id: number;
  buy_qty: number;
  get_qty: number;
  get_mode: string;
  name_bn: string;
  name_en: string;
  label_bn: string;
  label_en: string;
}

export interface StoreProd {
  id: number;
  name: string;
  name_en: string;
  sku: string;
  category_id: number | null;
  category_name: string;
  unit: string;
  sell_price: number;
  image: string | null;
  in_stock: boolean;
  sold_qty?: number;
  bxgy_badge?: StoreBxgyBadge | null;
}

export interface StoreCoupon {
  code: string;
  title: string;
  discount_type: string;
  discount_value: number;
  min_order_amount: number;
}

export interface StoreDeliveryOffer {
  default_delivery_charge: number;
  free_delivery_enabled: boolean;
  free_delivery_min_amount: number;
  promo_banner_bn: string;
  promo_banner_en: string;
}

export interface StoreRewardCredit {
  enabled: boolean;
  earn_per_amount: number;
  earn_credits: number;
  credit_value_taka: number;
}

export interface StoreData {
  business: { name: string; address: string; mobile: string; email: string };
  delivery_offer: StoreDeliveryOffer;
  reward_credit: StoreRewardCredit;
  categories: StoreCat[];
  products: StoreProd[];
  top_selling?: StoreProd[];
  trending?: StoreProd[];
  new_arrivals?: StoreProd[];
  active_coupons: StoreCoupon[];
}

export interface StoreCartItem {
  product_id: number;
  name: string;
  name_en: string;
  sku: string;
  unit: string;
  image: string | null;
  sell_price: number;
  quantity: number;
  line_total: number;
  in_stock: boolean;
}

export interface StoreCartState {
  items: StoreCartItem[];
  subtotal: number;
  total_qty: number;
  count: number;
}

export interface StoreSlotSummary {
  total_slots: number;
  approved_slots: number;
  active_pending_slots: number;
  available_slots: number;
}
