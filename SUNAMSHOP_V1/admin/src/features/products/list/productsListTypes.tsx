export interface ProductRow {
  id: number;
  name: string;
  name_en?: string | null;
  description_en?: string | null;
  sku: string;
  type: string;
  unit_short_name: string | null;
  category_name: string | null;
  brand_name: string | null;
  tax_name: string | null;
  location_names: string | null;
  default_purchase_price: string;
  default_sell_price: string;
  current_stock: string;
  stock_value_purchase: number;
  stock_value_sale: number;
  potential_profit: number;
  total_sold_units: string;
  total_transferred_units: string;
  total_adjusted_units: string;
  lot_numbers?: string | null;
  custom_fields_json?: string | Record<string, unknown> | null;
  image?: string | null;
  is_inactive: number;
}

export interface CatalogMeta {
  locations: { id: number; name: string }[];
  categories: { id: number; name: string }[];
  brands: { id: number; name: string }[];
  units: { id: number; short_name: string }[];
  tax_rates?: { id: number; name: string; amount: string }[];
}

export interface ProductListSummary {
  count: number;
  activeCount: number;
  valPurchase: number;
  valSale: number;
  profit: number;
  sold: number;
  transferred: number;
  adjusted: number;
  overallMargin: number;
}

export function parseCf(raw: ProductRow['custom_fields_json'], idx: number): string {
  if (!raw) return '—';
  try {
    const obj = typeof raw === 'string' ? (JSON.parse(raw) as Record<string, unknown>) : raw;
    const val = obj[`custom_field_${idx}`] ?? obj[`cf_${idx}`] ?? '';
    return val ? String(val) : '—';
  } catch {
    return '—';
  }
}

export function renderLotChips(raw?: string | null) {
  if (!raw || !raw.trim()) return <span className="opacity-45">—</span>;
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return <span className="opacity-45">—</span>;
  const first = parts[0];
  const rest = parts.length - 1;
  return (
    <div className="inline-flex items-center gap-1 whitespace-nowrap" title={parts.join(', ')}>
      <span className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px] font-medium">
        {first}
      </span>
      {rest > 0 && (
        <span className="px-1.5 py-0.5 rounded-md bg-sky-500/12 text-sky-700 text-[10px] font-bold ss-num">
          +{rest}
        </span>
      )}
    </div>
  );
}

export function getProductColumns(isBn: boolean) {
  return [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'id', label: 'SL' },
    { key: 'image', label: isBn ? 'ছবি' : 'Image' },
    { key: 'name', label: isBn ? 'পণ্য' : 'Product' },
    { key: 'sku', label: isBn ? 'SKU কোড' : 'SKU' },
    { key: 'location', label: isBn ? 'ব্যবসার শাখা' : 'Location' },
    { key: 'purchase_price', label: isBn ? 'ক্রয়মূল্য' : 'Purchase Price' },
    { key: 'sell_price', label: isBn ? 'বিক্রয়মূল্য' : 'Sell Price' },
    { key: 'stock', label: isBn ? 'বর্তমান স্টক' : 'Current Stock' },
    { key: 'lot', label: 'Lot / IMEI' },
    { key: 'type', label: isBn ? 'ধরন' : 'Type' },
    { key: 'category', label: isBn ? 'ক্যাটাগরি' : 'Category' },
    { key: 'brand', label: isBn ? 'ব্র্যান্ড' : 'Brand' },
    { key: 'tax', label: isBn ? 'ট্যাক্স' : 'Tax' },
    { key: 'cf1', label: 'Custom Field1' },
    { key: 'cf2', label: 'Custom Field2' },
    { key: 'cf3', label: 'Custom Field3' },
    { key: 'cf4', label: 'Custom Field4' },
  ];
}

export function buildProductExportConfig(
  tab: 'all' | 'stock_report',
  isBn: boolean,
  products: ProductRow[]
) {
  return {
    filename: tab === 'all' ? 'products' : 'product_stock_report',
    title: tab === 'all' ? (isBn ? 'পণ্যের তালিকা' : 'Products') : isBn ? 'স্টক রিপোর্ট' : 'Stock Report',
    headers: [
      'SL',
      'SKU',
      isBn ? 'পণ্য' : 'Product',
      isBn ? 'ধরন' : 'Type',
      isBn ? 'শাখা' : 'Location',
      isBn ? 'ক্রয়মূল্য' : 'Purchase Price',
      isBn ? 'বিক্রয়মূল্য' : 'Sell Price',
      isBn ? 'বর্তমান স্টক' : 'Current Stock',
      'Stock Value (Sale)',
    ],
    rows: products.map((p) => [
      p.id,
      p.sku,
      p.name,
      p.type,
      p.location_names ?? '',
      p.default_purchase_price,
      p.default_sell_price,
      p.current_stock,
      p.stock_value_sale,
    ]),
  };
}
