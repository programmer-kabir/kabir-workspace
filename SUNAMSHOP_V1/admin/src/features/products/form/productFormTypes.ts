export interface ProductMeta {
  locations: { id: number; location_id: string; name: string }[];
  categories: { id: number; name: string; parent_id: number }[];
  brands: { id: number; name: string }[];
  units: { id: number; actual_name: string; short_name: string }[];
  tax_rates: { id: number; name: string; amount: string }[];
  warranties: { id: number; name: string }[];
}

export interface VariationRow {
  id?: number;
  name: string;
  sub_sku: string;
  default_purchase_price: string;
  profit_percent: string;
  default_sell_price: string;
  opening_stock: string;
}

export interface ComboItemRow {
  component_product_id: number;
  component_variation_id: number;
  product_name: string;
  variation_name?: string;
  sku: string;
  quantity: string;
  unit_purchase_price: number;
  unit_sell_price: number;
}

export const BARCODE_TYPES = [
  ['C128', 'Code 128 (C128)'],
  ['C39', 'Code 39 (C39)'],
  ['EAN-13', 'EAN-13'],
  ['EAN-8', 'EAN-8'],
  ['UPC-A', 'UPC-A'],
  ['UPC-E', 'UPC-E'],
] as const;
