export interface CouponRow {
  id: number;
  code: string;
  title_bn: string;
  title_en: string | null;
  discount_type: 'percentage' | 'fixed' | 'free_shipping';
  discount_value: number;
  max_discount_amount: number | null;
  min_order_amount: number;
  usage_limit_total: number | null;
  usage_limit_per_user: number | null;
  used_count: number;
  active_redemptions: number;
  total_discount_given: number;
  first_order_only: number;
  applies_to_type: 'all' | 'category' | 'product';
  applies_to_ids: number[];
  starts_at: string | null;
  ends_at: string | null;
  is_active: number;
}

export interface CouponsSummary {
  total: number;
  active: number;
  total_redemptions: number;
  total_discount: number;
}

export interface BxgyOfferRow {
  id: number;
  name_bn: string;
  name_en: string | null;
  buy_scope: 'product' | 'variation' | 'category';
  buy_target_id: number;
  buy_target_label?: string;
  buy_qty: number;
  get_mode: 'same_item' | 'specific_variation';
  get_product_id: number | null;
  get_variation_id: number | null;
  get_target_label?: string;
  get_qty: number;
  max_gift_qty_per_order: number | null;
  priority: number;
  starts_at: string | null;
  ends_at: string | null;
  is_active: number;
}

export interface DeliveryOfferSettings {
  default_delivery_charge: number;
  free_delivery_enabled: boolean;
  free_delivery_min_amount: number;
  free_delivery_starts_at: string | null;
  free_delivery_ends_at: string | null;
  allow_coupon_stack_with_bxgy: boolean;
  promo_banner_bn: string;
  promo_banner_en: string;
}

export interface OfferVariationOption {
  product_id: number;
  product_name: string;
  sku: string;
  variation_id: number;
  variation_name: string;
  sell_price_inc_tax: number;
  qty_available: number;
}

export function toDatetimeLocal(val?: string | null): string {
  if (!val) return '';
  return val.replace(' ', 'T').slice(0, 16);
}

export function formatVariationOptionLabel(v: OfferVariationOption): string {
  const vn = (v.variation_name ?? '').trim();
  const upper = vn.toUpperCase();
  const varTag = vn && upper !== 'DUMMY' && upper !== 'SINGLE' ? ` (${vn})` : '';
  return `${v.product_name}${varTag} [${v.sku}]`;
}

export function fmtMoney(val: number): string {
  return `৳ ${Number(val ?? 0).toLocaleString('en-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
