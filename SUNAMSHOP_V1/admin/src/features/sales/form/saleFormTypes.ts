export interface SaleLine {
  product_id: number;
  variation_id: number;
  name: string;
  sku: string;
  current_stock?: number;
  quantity: number;
  unit_price_before_discount: number;
  line_discount_type: 'fixed' | 'percentage';
  line_discount_amount: number;
  tax_id: string;
  sell_line_note: string;
}

export interface SaleCatalogProduct {
  id: number;
  name: string;
  sku: string;
  category_id: number | null;
  primary_variation_id: number;
  default_sell_price?: string | number;
  sell_price_inc_tax?: string | number;
  current_stock?: string | number;
}

export interface SaleCatalogCategory {
  id: number;
  name: string;
  parent_id: number;
}

export interface SaleCustomerItem {
  id: number;
  name: string;
  mobile: string | null;
  advance_balance?: string | number;
  is_default?: number | boolean;
  is_approved_investor?: boolean;
}

export interface SaleTaxRate {
  id: number;
  name: string;
  amount: string;
}

export interface SaleCommissionAgent {
  id: number;
  name: string;
  cmmsn_percent: number;
}

export function calcSaleLineTotal(l: SaleLine, taxMap: Record<string, number>): number {
  const afterDisc =
    l.line_discount_type === 'percentage'
      ? l.unit_price_before_discount * (1 - Math.min(100, l.line_discount_amount) / 100)
      : Math.max(0, l.unit_price_before_discount - l.line_discount_amount);
  const pct = l.tax_id ? taxMap[l.tax_id] ?? 0 : 0;
  return l.quantity * (afterDisc * (1 + pct / 100));
}

export function computeSaleLineTotals(lines: SaleLine[], taxMap: Record<string, number>) {
  let itemsGross = 0, productDiscountTotal = 0, lineTaxTotal = 0, subtotal = 0;
  for (const l of lines) {
    const unitGross = Math.max(0, l.unit_price_before_discount);
    const discPerUnit =
      l.line_discount_type === 'percentage'
        ? unitGross * (Math.min(100, Math.max(0, l.line_discount_amount)) / 100)
        : Math.min(unitGross, Math.max(0, l.line_discount_amount));
    const afterDisc = Math.max(0, unitGross - discPerUnit);
    const pct = l.tax_id ? taxMap[l.tax_id] ?? 0 : 0;
    const taxPerUnit = afterDisc * (pct / 100);
    itemsGross += l.quantity * unitGross;
    productDiscountTotal += l.quantity * discPerUnit;
    lineTaxTotal += l.quantity * taxPerUnit;
    subtotal += l.quantity * (afterDisc + taxPerUnit);
  }
  return { itemsGross, productDiscountTotal, lineTaxTotal, subtotal };
}

export function filterSaleBulkLines(
  prods: SaleCatalogProduct[],
  prev: SaleLine[],
  bulkCatId: string
): SaleLine[] {
  const filtered = prods.filter((p) => {
    const catMatch = bulkCatId === 'all' || String(p.category_id ?? '') === bulkCatId;
    return catMatch && Number(p.current_stock || 0) > 0;
  });
  if (filtered.length === 0) return prev;
  const existingVids = new Set(prev.map((l) => l.variation_id));
  const additions: SaleLine[] = filtered
    .filter((p) => p.primary_variation_id && !existingVids.has(p.primary_variation_id))
    .map((p) => ({
      product_id: p.id,
      variation_id: p.primary_variation_id,
      name: p.name,
      sku: p.sku || '',
      current_stock: Math.round(Number(p.current_stock || 0)),
      quantity: 1,
      unit_price_before_discount: Number(p.sell_price_inc_tax ?? p.default_sell_price ?? 0),
      line_discount_type: 'fixed' as const,
      line_discount_amount: 0,
      tax_id: '',
      sell_line_note: '',
    }));
  return [...prev, ...additions];
}
