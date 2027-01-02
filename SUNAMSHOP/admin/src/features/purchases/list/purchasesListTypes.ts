import { formatBDDateTime } from '../../../lib/formatters';

export interface PurchaseRow {
  id: number;
  ref_no: string;
  transaction_date: string;
  location_name: string;
  supplier_name: string;
  supplier_business_name: string | null;
  status: string;
  document?: string | string[] | null;
  payment_status: string;
  final_total: string;
  paid_amount: string;
  due_amount: number;
  added_by_name: string | null;
}

export interface PurchaseFilters {
  location_id: string;
  supplier_id: string;
  status: string;
  payment_status: string;
  start_date: string;
  end_date: string;
}

export interface PurchaseDetailRes {
  purchase: PurchaseRow & { additional_notes: string | null };
  lines: { id: number; product_name: string; sub_sku: string; quantity: string; purchase_price: string }[];
  payments: { id: number; amount: string; method: string; paid_on: string }[];
}

export function purchaseStatusClasses(status: string): string {
  switch (status.toLowerCase()) {
    case 'received':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20';
    case 'ordered':
      return 'bg-sky-500/12 text-sky-700 border-sky-500/20';
    default:
      return 'bg-amber-500/12 text-amber-700 border-amber-500/20';
  }
}

export function paymentStatusClasses(status: string): string {
  switch (status.toLowerCase()) {
    case 'paid':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20';
    case 'partial':
      return 'bg-amber-500/12 text-amber-700 border-amber-500/20';
    default:
      return 'bg-rose-500/12 text-rose-700 border-rose-500/20';
  }
}

export function parsePurchaseDocs(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  if (typeof raw === 'string') {
    const t = raw.trim();
    if (!t) return [];
    try {
      const parsed = JSON.parse(t);
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    } catch {
      return [t];
    }
    return [t];
  }
  return [];
}

export function getPurchaseColumns(isBn: boolean) {
  return [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Reference No' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'supplier', label: isBn ? 'সাপ্লায়ার' : 'Supplier' },
    { key: 'status', label: isBn ? 'ক্রয়ের অবস্থা' : 'Purchase Status' },
    { key: 'payment_status', label: isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status' },
    { key: 'total', label: isBn ? 'সর্বমোট বিল' : 'Grand Total' },
    { key: 'paid', label: isBn ? 'পরিশোধিত' : 'Paid' },
    { key: 'due', label: isBn ? 'বাকি পেমেন্ট' : 'Purchase Due' },
    { key: 'added_by', label: isBn ? 'যোগ করেছেন' : 'Added By' },
  ];
}

export function buildPurchasesExportConfig(isBn: boolean, purchases: PurchaseRow[]) {
  return {
    filename: 'purchases',
    title: isBn ? 'সকল ক্রয় তালিকা' : 'List Purchases',
    headers: [
      isBn ? 'তারিখ ও সময়' : 'Date & Time',
      isBn ? 'রেফারেন্স নং' : 'Ref No',
      isBn ? 'শাখা' : 'Location',
      isBn ? 'সাপ্লায়ার' : 'Supplier',
      isBn ? 'ক্রয়ের অবস্থা' : 'Status',
      isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status',
      isBn ? 'সর্বমোট' : 'Total',
      isBn ? 'পরিশোধিত' : 'Paid',
      isBn ? 'বাকি' : 'Due',
    ],
    rows: purchases.map((p) => [
      formatBDDateTime(p.transaction_date).full,
      p.ref_no,
      p.location_name,
      p.supplier_business_name || p.supplier_name,
      p.status,
      p.payment_status,
      p.final_total,
      p.paid_amount ?? Math.max(0, Number(p.final_total) - Number(p.due_amount || 0)),
      p.due_amount,
    ]),
  };
}
