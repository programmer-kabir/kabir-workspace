import { formatBDDateTime } from '../../../lib/formatters';

export interface PurchaseReturnRow {
  id: number;
  transaction_date: string;
  ref_no: string;
  parent_purchase_ref: string | null;
  location_name: string;
  supplier_name: string;
  payment_status: string;
  final_total: string;
  due_amount: number;
  document?: string | null;
}

export interface PurchaseReturnLine {
  product_id: number;
  variation_id: number;
  name: string;
  current_stock?: number;
  quantity: number;
  unit_price: number;
  lot_number?: string;
}

export interface ReturnCatalogProduct {
  id: number;
  name: string;
  category_id: number | null;
  primary_variation_id: number;
  default_purchase_price: string | number;
  current_stock?: string | number;
}

export function statusPillClasses(status: string): string {
  switch (status.toLowerCase()) {
    case 'paid':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20';
    case 'partial':
      return 'bg-amber-500/12 text-amber-700 border-amber-500/20';
    default:
      return 'bg-rose-500/12 text-rose-700 border-rose-500/20';
  }
}

export function getPurchaseReturnColumns(isBn: boolean) {
  return [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Reference No' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'supplier', label: isBn ? 'সাপ্লায়ার' : 'Supplier' },
    { key: 'status', label: isBn ? 'পরিশোধের অবস্থা' : 'Payment Status' },
    { key: 'total', label: isBn ? 'সর্বমোট' : 'Total Return' },
    { key: 'due', label: isBn ? 'বাকি পেমেন্ট' : 'Due Amount' },
    { key: 'document', label: isBn ? 'ডকুমেন্ট' : 'Document' },
  ];
}

export function buildPurchaseReturnsExportConfig(isBn: boolean, rows: PurchaseReturnRow[]) {
  return {
    filename: 'purchase-returns',
    title: isBn ? 'ক্রয় ফেরত তালিকা' : 'Purchase Returns',
    headers: [
      isBn ? 'তারিখ ও সময়' : 'Date & Time',
      isBn ? 'রেফারেন্স নং' : 'Ref No',
      isBn ? 'শাখা' : 'Location',
      isBn ? 'সাপ্লায়ার' : 'Supplier',
      isBn ? 'অবস্থা' : 'Payment Status',
      isBn ? 'সর্বমোট' : 'Total',
      isBn ? 'বাকি' : 'Due',
    ],
    rows: rows.map((r) => [
      formatBDDateTime(r.transaction_date).full,
      r.ref_no,
      r.location_name,
      r.supplier_name,
      r.payment_status,
      r.final_total,
      r.due_amount,
    ]),
  };
}

export function filterInStockReturnLines(
  prods: ReturnCatalogProduct[],
  prev: PurchaseReturnLine[],
  bulkCatId: string
): PurchaseReturnLine[] {
  const filtered = prods.filter((p) => {
    const catMatch = bulkCatId === 'all' || String(p.category_id ?? '') === bulkCatId;
    return catMatch && Number(p.current_stock || 0) > 0;
  });
  if (filtered.length === 0) return prev;
  const existingVids = new Set(prev.map((l) => l.variation_id));
  const additions: PurchaseReturnLine[] = filtered
    .filter((p) => p.primary_variation_id && !existingVids.has(p.primary_variation_id))
    .map((p) => ({
      product_id: p.id,
      variation_id: p.primary_variation_id,
      name: p.name,
      current_stock: Math.round(Number(p.current_stock || 0)),
      quantity: 1,
      unit_price: Number(p.default_purchase_price || 0),
    }));
  return [...prev, ...additions];
}
