import type { SearchProductItem } from '../../../components/ui/ProductSearchBox';
import type { CartLine, DiscountRule } from './usePosTerminalData';

export function matchProductDiscount(
  item: SearchProductItem,
  activeDiscounts: DiscountRule[],
  locationId: number
): { type: 'fixed' | 'percentage'; amount: number } {
  for (const d of activeDiscounts) {
    if (d.location_id && Number(d.location_id) !== locationId) continue;
    const matchesProd = d.product_ids?.includes(item.product_id);
    const matchesCat = d.category_id && item.category_id && Number(d.category_id) === Number(item.category_id);
    const matchesBrand = d.brand_id && item.brand_id && Number(d.brand_id) === Number(item.brand_id);
    if (matchesProd || matchesCat || matchesBrand) {
      return { type: d.discount_type, amount: Number(d.discount_amount) };
    }
  }
  return { type: 'fixed', amount: 0 };
}

export function resolveNextCart(
  cart: CartLine[],
  item: SearchProductItem,
  qtyOverride: number,
  activeDiscounts: DiscountRule[],
  locationId: number
): { error?: string; nextCart?: CartLine[] } {
  const avail = Number(item.qty_available);
  const enableStock = Number(item.enable_stock ?? 1) === 1;
  if (enableStock && avail <= 0) {
    return { error: `"${item.product_name}"-এর স্টক ০ (স্টক নেই), তাই কার্টে যোগ করা যাবে না।` };
  }
  const existing = cart.find((c) => c.variation_id === item.variation_id);
  if (enableStock && existing && existing.quantity + qtyOverride > avail) {
    return { error: `"${item.product_name}"-এর স্টক মাত্র ${avail} টি আছে।` };
  }
  if (enableStock && !existing && qtyOverride > avail) {
    return { error: `"${item.product_name}"-এর স্টক মাত্র ${avail} টি আছে।` };
  }
  const price = item.group_price_inc_tax
    ? Number(item.group_price_inc_tax)
    : Number(item.sell_price_inc_tax ?? item.default_sell_price ?? 0);
  const disc = matchProductDiscount(item, activeDiscounts, locationId);

  const idx = cart.findIndex((c) => c.variation_id === item.variation_id);
  if (idx >= 0) {
    const next = [...cart];
    next[idx] = { ...next[idx], quantity: Number((next[idx].quantity + qtyOverride).toFixed(3)) };
    return { nextCart: next };
  }
  return {
    nextCart: [
      ...cart,
      {
        product_id: item.product_id,
        variation_id: item.variation_id,
        name:
          item.variation_name && item.variation_name !== 'DUMMY'
            ? `${item.product_name} (${item.variation_name})`
            : item.product_name,
        sku: item.sub_sku,
        unit_short_name: item.unit_short_name ?? 'Pc',
        available_qty: Number(item.qty_available),
        enable_stock: Number(item.enable_stock ?? 1) === 1,
        quantity: qtyOverride,
        unit_price: price,
        line_discount_type: disc.type,
        line_discount_amount: disc.amount,
        tax_id: item.tax_id ?? null,
        tax_rate: Number(item.tax_rate ?? 0),
        sell_line_note: '',
      },
    ],
  };
}

export function lineNetTotal(l: CartLine) {
  const afterDisc =
    l.line_discount_type === 'percentage'
      ? l.unit_price * (1 - Math.min(100, l.line_discount_amount) / 100)
      : Math.max(0, l.unit_price - l.line_discount_amount);
  const incTax = afterDisc * (1 + l.tax_rate / 100);
  return l.quantity * incTax;
}

export function computeCartSummary(cart: CartLine[]) {
  let gross = 0;
  let prodDisc = 0;
  let lTax = 0;
  let sub = 0;
  for (const l of cart) {
    const unitGross = Math.max(0, l.unit_price);
    const discPerUnit =
      l.line_discount_type === 'percentage'
        ? unitGross * (Math.min(100, Math.max(0, l.line_discount_amount)) / 100)
        : Math.min(unitGross, Math.max(0, l.line_discount_amount));
    const afterDisc = Math.max(0, unitGross - discPerUnit);
    const taxPerUnit = afterDisc * (l.tax_rate / 100);
    gross += l.quantity * unitGross;
    prodDisc += l.quantity * discPerUnit;
    lTax += l.quantity * taxPerUnit;
    sub += l.quantity * (afterDisc + taxPerUnit);
  }
  return {
    itemsGross: gross,
    productDiscountTotal: prodDisc,
    lineTaxTotal: lTax,
    subtotal: sub,
  };
}
