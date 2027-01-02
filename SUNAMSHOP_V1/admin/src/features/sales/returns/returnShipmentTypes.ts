export interface SellReturnRow {
  id: number;
  return_parent_id?: number | null;
  transaction_date: string;
  invoice_no: string;
  parent_invoice_no: string | null;
  customer_name: string;
  location_name: string;
  payment_status: string;
  final_total: string;
  paid_amount?: string;
  payment_due: number;
  additional_notes?: string | null;
}

export interface ReturnLineDraft {
  product_id: number;
  variation_id: number;
  name: string;
  quantity: number;
  unit_price: number;
  sell_line_id?: number;
  is_free_gift?: boolean;
}

export interface ShipmentRow {
  id: number;
  transaction_date: string;
  invoice_no: string;
  customer_name: string;
  customer_mobile: string | null;
  location_name: string;
  shipping_status: string | null;
  shipping_details: string | null;
  delivered_to: string | null;
  payment_status: string;
  final_total: string;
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

export function shippingPillClasses(status: string | null): string {
  switch ((status ?? '').toLowerCase()) {
    case 'delivered':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20';
    case 'shipped':
      return 'bg-sky-500/12 text-sky-700 border-sky-500/20';
    case 'packed':
      return 'bg-indigo-500/12 text-indigo-700 border-indigo-500/20';
    case 'cancelled':
    case 'returned':
      return 'bg-rose-500/12 text-rose-700 border-rose-500/20';
    default:
      return 'bg-amber-500/12 text-amber-700 border-amber-500/20';
  }
}
