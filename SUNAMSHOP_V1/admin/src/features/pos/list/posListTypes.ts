import { formatBDDateTime } from '../../../lib/formatters';

export interface PosSaleRow {
  id: number;
  transaction_date: string;
  invoice_no: string;
  customer_name: string;
  customer_mobile: string | null;
  location_name: string;
  payment_status: string;
  payment_methods: string;
  final_total: string;
  paid_amount: string;
  sell_due: number;
  total_return_amount: string;
  shipping_status: string | null;
  total_items: string;
  added_by_name: string;
}

export function getPosColumns(isBn: boolean) {
  return [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'invoice', label: isBn ? 'চালান নং' : 'Invoice No' },
    { key: 'customer', label: isBn ? 'কাস্টমারের নাম' : 'Customer' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'payment_status', label: isBn ? 'অবস্থা' : 'Status' },
    { key: 'payment_methods', label: isBn ? 'পেমেন্ট মাধ্যম' : 'Method' },
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total' },
    { key: 'paid', label: isBn ? 'পরিশোধিত' : 'Paid' },
    { key: 'due', label: isBn ? 'বাকি' : 'Sell Due' },
    { key: 'items', label: isBn ? 'আইটেম' : 'Items' },
    { key: 'added_by', label: isBn ? 'যোগ করেছেন' : 'Added By' },
  ];
}

export function getPosExportConfig(isBn: boolean, rows: PosSaleRow[]) {
  return {
    filename: 'pos-sales',
    title: isBn ? 'POS বিক্রয় তালিকা' : 'POS Sales List',
    headers: [
      isBn ? 'তারিখ ও সময়' : 'Date & Time',
      isBn ? 'চালান নং' : 'Invoice No',
      isBn ? 'কাস্টমার' : 'Customer',
      isBn ? 'শাখা' : 'Location',
      isBn ? 'অবস্থা' : 'Status',
      isBn ? 'মোট টাকা' : 'Total',
      isBn ? 'পরিশোধিত' : 'Paid',
      'Sell Due',
    ],
    rows: rows.map((r) => [
      formatBDDateTime(r.transaction_date).full,
      r.invoice_no,
      r.customer_name,
      r.location_name,
      r.payment_status,
      r.final_total,
      r.paid_amount,
      r.sell_due,
    ]),
  };
}
