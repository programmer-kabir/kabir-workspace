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
