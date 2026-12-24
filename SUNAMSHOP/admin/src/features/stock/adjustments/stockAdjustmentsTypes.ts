import { formatBDDateTime } from '../../../lib/formatters';

export interface StockAdjustmentRow {
  id: number;
  transaction_date: string;
  ref_no: string;
  location_name: string;
  sub_type: string;
  adjustment_type: string;
  final_total: string;
  total_amount_recovered: string;
  total_qty: string;
  details_text: string | null;
  additional_notes: string | null;
  added_by_name: string | null;
}

export interface AdjustmentLine {
  product_id: number;
  variation_id: number;
  name: string;
  quantity: number;
  unit_price: number;
}

export function getAdjustmentColumns(isBn: boolean) {
  return [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Reference No' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'type', label: isBn ? 'অ্যাডজাস্টমেন্ট ধরন' : 'Adjustment Type' },
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total Amount' },
    { key: 'recovered', label: isBn ? 'ফেরত পাওয়া টাকা' : 'Amount Recovered' },
    { key: 'details', label: isBn ? 'পণ্যের বিবরণ' : 'Stock Details' },
    { key: 'reason', label: isBn ? 'কারণ (Reason)' : 'Reason' },
    { key: 'added_by', label: isBn ? 'যোগ করেছেন' : 'Added By' },
  ];
}

export function buildAdjustmentsExportConfig(isBn: boolean, rows: StockAdjustmentRow[]) {
  return {
    filename: 'stock-adjustments',
    title: isBn ? 'স্টক অ্যাডজাস্টমেন্ট তালিকা' : 'Stock Adjustments',
    headers: [
      isBn ? 'তারিখ ও সময়' : 'Date & Time',
      isBn ? 'রেফারেন্স নং' : 'Ref No',
      isBn ? 'শাখা' : 'Location',
      isBn ? 'ধরন' : 'Type',
      isBn ? 'মোট টাকা' : 'Total Amount',
      isBn ? 'ফেরত পাওয়া টাকা' : 'Recovered',
      isBn ? 'বিবরণ' : 'Details',
      isBn ? 'কারণ' : 'Reason',
    ],
    rows: rows.map((a) => [
      formatBDDateTime(a.transaction_date).full,
      a.ref_no,
      a.location_name,
      `${a.sub_type === 'increase' ? 'Product (+)' : 'Product (-)'} · ${a.adjustment_type}`,
      a.final_total,
      a.total_amount_recovered,
      a.details_text ?? '',
      a.additional_notes ?? '',
    ]),
  };
}
