import { formatBDDateTime } from '../../../lib/formatters';

export interface SaleRow {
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
  shipping_details: string | null;
  total_items: string;
  added_by_name: string;
  additional_notes: string | null;
  staff_note: string | null;
  delivered_to?: string | null;
}

export function getSalesColumns(isBn: boolean) {
  return [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'invoice', label: isBn ? 'চালান নং' : 'Invoice No' },
    { key: 'customer', label: isBn ? 'কাস্টমারের নাম' : 'Customer Name' },
    { key: 'mobile', label: isBn ? 'ফোন নম্বর' : 'Mobile' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'payment_status', label: isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status' },
    { key: 'payment_methods', label: isBn ? 'পেমেন্ট মাধ্যম' : 'Payment Method' },
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total Amount' },
    { key: 'paid', label: isBn ? 'পরিশোধিত' : 'Total Paid' },
    { key: 'due', label: isBn ? 'বাকি (Due)' : 'Sell Due' },
    { key: 'return_due', label: isBn ? 'রিটার্ন বাকি' : 'Sell Return Due' },
    { key: 'shipping_status', label: isBn ? 'ডেলিভারির অবস্থা' : 'Shipping Status' },
    { key: 'items', label: isBn ? 'মোট আইটেম' : 'Total Items' },
    { key: 'added_by', label: isBn ? 'যোগ করেছেন' : 'Added By' },
    { key: 'sale_note', label: isBn ? 'বিক্রয়ের নোট' : 'Sale Note' },
    { key: 'staff_note', label: isBn ? 'স্টাফ নোট' : 'Staff Note' },
    { key: 'shipping_info', label: isBn ? 'ডেলিভারির তথ্য' : 'Shipping Info' },
  ];
}

export function getSalesExportConfig(isBn: boolean, rows: SaleRow[]) {
  return {
    filename: 'all-sales',
    title: isBn ? 'সকল বিক্রয়' : 'All Sales',
    headers: [
      isBn ? 'তারিখ ও সময়' : 'Date & Time',
      isBn ? 'চালান নং' : 'Invoice No',
      isBn ? 'কাস্টমার' : 'Customer',
      isBn ? 'ফোন' : 'Mobile',
      isBn ? 'শাখা' : 'Location',
      isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status',
      isBn ? 'মোট টাকা' : 'Total',
      isBn ? 'পরিশোধিত' : 'Paid',
      'Sell Due',
    ],
    rows: rows.map((r) => [
      formatBDDateTime(r.transaction_date).full,
      r.invoice_no,
      r.customer_name,
      r.customer_mobile ?? '',
      r.location_name,
      r.payment_status,
      r.final_total,
      r.paid_amount,
      r.sell_due,
    ]),
  };
}
