import { formatBDDateTime } from '../../../lib/formatters';

export interface DiscountRow {
  id: number;
  name: string;
  product_ids: number[];
  product_names: string[];
  brand_id: number | null;
  brand_name: string | null;
  category_id: number | null;
  category_name: string | null;
  location_id: number | null;
  location_name: string | null;
  priority: number;
  discount_type: 'fixed' | 'percentage';
  discount_amount: string;
  starts_at: string | null;
  ends_at: string | null;
  is_active: number;
  spg: string | null;
  applicable_in_cg: number;
}

export interface ImportBatchRow {
  import_batch: string;
  import_time: string;
  created_by_name: string;
  invoice_count: number;
  invoices: string;
}

export interface DiscountProductItem {
  id: number;
  name: string;
  sku: string;
}

export function getDiscountColumns(isBn: boolean) {
  return [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'name', label: isBn ? 'ডিসকাউন্ট নাম' : 'Name' },
    { key: 'starts_at', label: isBn ? 'শুরুর সময়' : 'Starts At' },
    { key: 'ends_at', label: isBn ? 'শেষ সময়' : 'Ends At' },
    { key: 'amount', label: isBn ? 'ছাড়ের পরিমাণ' : 'Discount Amount' },
    { key: 'priority', label: isBn ? 'অগ্রাধিকার' : 'Priority' },
    { key: 'scope', label: isBn ? 'ব্র্যান্ড / ক্যাটাগরি / পণ্য' : 'Brand / Category / Products' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'status', label: isBn ? 'অবস্থা' : 'Status' },
  ];
}

export function buildDiscountExportConfig(isBn: boolean, rows: DiscountRow[]) {
  return {
    filename: 'discounts',
    title: isBn ? 'ডিসকাউন্ট রুলস' : 'Discounts',
    headers: [
      isBn ? 'নাম' : 'Name',
      'Starts At',
      'Ends At',
      isBn ? 'পরিমাণ' : 'Amount',
      'Priority',
      isBn ? 'ব্র্যান্ড' : 'Brand',
      isBn ? 'ক্যাটাগরি' : 'Category',
      isBn ? 'শাখা' : 'Location',
      isBn ? 'অবস্থা' : 'Status',
    ],
    rows: rows.map((d) => [
      d.name,
      d.starts_at ? formatBDDateTime(d.starts_at).full : '-',
      d.ends_at ? formatBDDateTime(d.ends_at).full : '-',
      `${Number(d.discount_amount)}${d.discount_type === 'percentage' ? '%' : ' BDT'}`,
      d.priority,
      d.brand_name ?? '-',
      d.category_name ?? '-',
      d.location_name ?? '-',
      d.is_active ? 'Active' : 'Inactive',
    ]),
  };
}
