import { formatBDDateTime } from '../../../lib/formatters';

export interface DraftQuotationRow {
  id: number;
  transaction_date: string;
  invoice_no: string;
  ref_no: string;
  customer_name: string;
  customer_mobile: string | null;
  total_items: string;
  final_total: string;
  added_by_name: string;
  location_name: string;
  additional_notes?: string | null;
}

export interface DraftQuotationSummary {
  count: number;
  totalAmount: number;
  totalItems: number;
  avgAmount: number;
}

export function getDraftQuotationColumns(isBn: boolean) {
  return [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Reference No' },
    { key: 'customer', label: isBn ? 'কাস্টমার' : 'Customer' },
    { key: 'items', label: isBn ? 'মোট আইটেম' : 'Total Items' },
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total Amount' },
    { key: 'notes', label: isBn ? 'নোট' : 'Note' },
    { key: 'added_by', label: isBn ? 'যোগ করেছেন' : 'Added By' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
  ];
}

export function getDraftQuotationExportConfig(
  isBn: boolean,
  isDraft: boolean,
  rows: DraftQuotationRow[]
) {
  return {
    filename: isDraft ? 'draft-orders' : 'quotations',
    title: isDraft
      ? isBn
        ? 'ড্রাফট অর্ডার তালিকা'
        : 'Order List (Draft)'
      : isBn
        ? 'কোটেশনের তালিকা'
        : 'Quotations List',
    headers: [
      isBn ? 'তারিখ ও সময়' : 'Date & Time',
      isBn ? 'রেফারেন্স নং' : 'Reference No',
      isBn ? 'কাস্টমার' : 'Customer',
      isBn ? 'ফোন' : 'Mobile',
      isBn ? 'মোট আইটেম' : 'Total Items',
      isBn ? 'মোট টাকা' : 'Total Amount',
      isBn ? 'নোট' : 'Note',
      isBn ? 'শাখা' : 'Location',
    ],
    rows: rows.map((r) => [
      formatBDDateTime(r.transaction_date).full,
      r.ref_no || r.invoice_no,
      r.customer_name,
      r.customer_mobile ?? '',
      r.total_items,
      r.final_total,
      r.additional_notes ?? '',
      r.location_name,
    ]),
  };
}
