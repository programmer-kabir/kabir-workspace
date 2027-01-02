export interface OnlineOrderItem {
  id: number;
  variation_id?: number;
  variation_name?: string | null;
  product_name: string;
  sku: string;
  quantity: string;
  unit_price_before_discount?: string;
  unit_price_inc_tax: string;
  line_total: string;
  sell_line_note?: string | null;
  is_free_gift?: boolean;
}

export interface OnlineOrderPayment {
  id: number;
  amount: string;
  method: string;
  payment_ref_no: string | null;
  paid_on: string;
  note: string | null;
}

export interface OnlineOrderRow {
  id: number;
  contact_id: number | null;
  invoice_no: string;
  transaction_date: string;
  status: 'draft' | 'final' | 'cancelled';
  payment_status: 'paid' | 'partial' | 'due';
  shipping_status: string | null;
  total_before_tax: number;
  discount_type: 'fixed' | 'percentage' | null;
  discount_amount: number;
  tax_id: number | null;
  tax_amount: number;
  shipping_charges: number;
  coupon_code?: string | null;
  free_shipping_applied?: boolean;
  reward_credits_earned?: number;
  reward_credits_redeemed?: number;
  reward_credit_discount?: number;
  investor_discount_percent: number;
  investor_discount_amount: number;
  final_total: number;
  paid_amount: number;
  due_amount: number;
  is_approved_investor: boolean;
  preferred_payment_method: string | null;
  preferred_payment_ref: string | null;
  shipping_details: string | null;
  additional_notes: string | null;
  customer_name: string | null;
  customer_mobile: string | null;
  item_count: number;
  items: OnlineOrderItem[];
  payments: OnlineOrderPayment[];
}

export interface TaxRateOption {
  id: number;
  name: string;
  amount: string;
}

export const CHECKOUT_METHODS: [string, string][] = [
  ['cash', 'ক্যাশ (Cash)'],
  ['bkash', 'বিকাশ (bKash)'],
  ['nagad', 'নগদ (Nagad)'],
  ['bank_transfer', 'ব্যাংক ট্রান্সফার'],
  ['card', 'কার্ড (Card)'],
];

export function fmtBDT2(n: number): string {
  return `৳ ${Number(n || 0).toLocaleString('en-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
