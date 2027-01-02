export interface StockTransferRow {
  id: number;
  transaction_date: string;
  ref_no: string;
  from_location_name: string;
  to_location_name: string;
  status: string;
  shipping_charges: string;
  final_total: string;
  additional_notes: string | null;
}

export interface StockTransferLine {
  product_id: number;
  variation_id: number;
  name: string;
  quantity: number;
  unit_price: number;
}

export interface StockLocationOption {
  id: number;
  location_id: string;
  name: string;
}

export function transferStatusClasses(status: string): string {
  switch (status.toLowerCase()) {
    case 'completed':
    case 'final':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20';
    case 'in_transit':
      return 'bg-sky-500/12 text-sky-700 border-sky-500/20';
    default:
      return 'bg-amber-500/12 text-amber-700 border-amber-500/20';
  }
}
