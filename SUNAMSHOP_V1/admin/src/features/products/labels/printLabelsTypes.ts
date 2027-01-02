export interface LabelCandidate {
  product_id: number;
  product_name: string;
  sku: string;
  barcode_type?: string;
  variation_id: number;
  variation_name: string;
  sub_sku: string;
  default_sell_price: string;
  sell_price_inc_tax: string;
  lot_numbers?: string;
  group_prices: Record<number, number>;
}

export interface BarcodeSheetSetting {
  id: number;
  name: string;
  description: string | null;
  width: string;
  height: string;
  is_continuous: number;
  stickers_in_one_row: number;
  stickers_in_one_sheet: number | null;
  is_default: number;
}

export interface LabelRow extends LabelCandidate {
  qty: number;
  price_group_id: string;
}

export const DEFAULT_PRESET_COLS: Record<string, number> = {
  '20': 4,
  '30': 5,
  '32': 4,
  '40': 5,
  '50': 5,
  roll: 1,
};
