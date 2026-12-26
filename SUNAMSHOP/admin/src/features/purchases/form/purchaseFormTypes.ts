export { PAYMENT_METHODS } from '../../../lib/sales-constants';

export interface PurchaseLine {
  product_id: number;
  variation_id: number;
  name: string;
  sku: string;
  quantity: number;
  current_stock?: number;
  purchase_price: number;
  discount_percent: number;
  sell_price: number;
  lot_number?: string;
}

export interface PurchaseLocation {
  id: number;
  location_id: string;
  name: string;
}

export interface PurchaseSupplier {
  id: number;
  contact_id?: string;
  name: string;
  supplier_business_name: string | null;
  mobile?: string | null;
  tax_number?: string | null;
  address_line_1?: string | null;
  address_line_2?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  zip_code?: string | null;
  purchase_due?: string | number;
  advance_balance: string;
  return_credit?: string | number;
}

export interface PurchaseCatalogProduct {
  id: number;
  name: string;
  name_en?: string;
  sku: string;
  category_id: number | null;
  primary_variation_id: number;
  default_purchase_price: string | number;
  default_sell_price?: string | number;
  sell_price_inc_tax?: string | number;
  current_stock?: string | number;
}

export interface PurchaseCatalogCategory {
  id: number;
  name: string;
  parent_id: number;
}

export function filterBulkPurchaseLines(
  prods: PurchaseCatalogProduct[],
  prev: PurchaseLine[],
  bulkCatId: string,
  onlyZeroStock: boolean
): PurchaseLine[] {
  const filtered = prods.filter((p) => {
    const catMatch = bulkCatId === 'all' || String(p.category_id ?? '') === bulkCatId;
    const stockMatch = !onlyZeroStock || Number(p.current_stock || 0) <= 0;
    return catMatch && stockMatch;
  });
  if (filtered.length === 0) return prev;
  const existingVids = new Set(prev.map((l) => l.variation_id));
  const additions: PurchaseLine[] = [];
  filtered.forEach((p) => {
    const vid = Number(p.primary_variation_id || 0);
    if (!vid || existingVids.has(vid)) return;
    existingVids.add(vid);
    additions.push({
      product_id: p.id,
      variation_id: vid,
      name: p.name,
      sku: p.sku || '',
      quantity: 0,
      current_stock: Math.round(Number(p.current_stock || 0)),
      purchase_price: Number(p.default_purchase_price || 0),
      discount_percent: 0,
      sell_price: Number(p.sell_price_inc_tax ?? p.default_sell_price ?? 0),
    });
  });
  return [...prev, ...additions];
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQ = !inQ;
      }
    } else if (ch === ',' && !inQ) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

export function parsePurchaseCsvToLines(
  text: string,
  prods: PurchaseCatalogProduct[],
  prev: PurchaseLine[]
): PurchaseLine[] {
  const rows = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map(parseCsvLine)
    .filter((r) => r.some(Boolean));
  if (rows.length < 2) return prev;
  const hdr = rows[0].map((h) => h.toLowerCase());
  const col = (k: string) => hdr.indexOf(k);
  const existingVids = new Set(prev.map((l) => l.variation_id));
  const additions: PurchaseLine[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const skuVal = col('sku') >= 0 ? r[col('sku')] ?? '' : '';
    const nameVal = col('name') >= 0 ? r[col('name')] ?? '' : '';
    const nameEnVal = col('name_en') >= 0 ? r[col('name_en')] ?? '' : '';
    const match = prods.find(
      (p) =>
        (skuVal && p.sku?.toLowerCase() === skuVal.toLowerCase()) ||
        (nameVal && p.name?.toLowerCase() === nameVal.toLowerCase()) ||
        (nameEnVal && p.name_en?.toLowerCase() === nameEnVal.toLowerCase())
    );
    if (!match || !match.primary_variation_id || existingVids.has(match.primary_variation_id)) continue;
    existingVids.add(match.primary_variation_id);
    const qtyRaw =
      (col('quantity') >= 0 ? r[col('quantity')] : '') ||
      (col('opening_stock') >= 0 ? r[col('opening_stock')] : '');
    const ppRaw = col('purchase_price') >= 0 ? r[col('purchase_price')] : '';
    const spRaw = col('sell_price') >= 0 ? r[col('sell_price')] : '';
    additions.push({
      product_id: match.id,
      variation_id: match.primary_variation_id,
      name: match.name,
      sku: match.sku || '',
      quantity: Math.max(1, Number(qtyRaw) || 1),
      current_stock: Math.round(Number(match.current_stock || 0)),
      purchase_price: ppRaw ? Number(ppRaw) : Number(match.default_purchase_price || 0),
      discount_percent: 0,
      sell_price: spRaw ? Number(spRaw) : Number(match.sell_price_inc_tax ?? match.default_sell_price ?? 0),
    });
  }
  return [...prev, ...additions];
}
