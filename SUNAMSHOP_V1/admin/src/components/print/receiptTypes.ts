import { API_ORIGIN } from '../../lib/api';

export function resolveUploadUrl(path?: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path) || /^data:image\//i.test(path)) return path;
  if (path.trim().toLowerCase().startsWith('data:')) return null;
  const cleaned = path.replace(/^\/+/, '');
  const rel = cleaned.startsWith('uploads/') ? `/${cleaned}` : `/uploads/${cleaned}`;
  return `${API_ORIGIN}${rel}`;
}

export interface InvoiceLayoutConfig {
  id?: number;
  name?: string;
  design?: string;
  logo?: string | null;
  header_text?: string | null;
  footer_text?: string | null;
  show_logo?: number;
  show_business_name?: number;
  show_location_name?: number;
  show_customer?: number;
  show_payment_info?: number;
  show_qr_code?: number;
  settings?: Record<string, unknown>;
}

export interface PrintableSaleDetail {
  sale: {
    id: number;
    invoice_no: string | null;
    ref_no: string | null;
    status: string;
    payment_status: string;
    transaction_date: string;
    business_name?: string;
    business_code?: string;
    business_logo?: string | null;
    location_name?: string;
    location_landmark?: string | null;
    location_city?: string | null;
    location_state?: string | null;
    location_zip?: string | null;
    location_country?: string | null;
    location_mobile?: string | null;
    tax_name?: string | null;
    tax_rate?: string | number | null;
    customer_name?: string;
    customer_mobile?: string | null;
    customer_address?: string | null;
    customer_tax_number?: string | null;
    total_before_tax: string;
    discount_type?: string | null;
    discount_amount: string;
    investor_discount_percent?: string | number | null;
    investor_discount_amount?: string | number | null;
    reward_credits_redeemed?: string | number | null;
    reward_credit_discount?: string | number | null;
    reward_credits_earned?: string | number | null;
    tax_amount: string;
    shipping_charges: string;
    final_total: string;
    paid_amount?: number | string;
    sell_due?: number | string;
    additional_notes?: string | null;
    shipping_details?: string | null;
    delivered_to?: string | null;
    added_by_name?: string | null;
  };
  lines: {
    id?: number;
    product_name: string;
    variation_name: string;
    sku?: string;
    sub_sku: string;
    category_name?: string | null;
    unit_short_name?: string | null;
    quantity: string;
    unit_price_inc_tax: string;
    unit_price_before_discount: string;
    line_discount_type?: string | null;
    line_discount_amount: string;
    item_tax?: string | number | null;
    sell_line_note?: string | null;
  }[];
  payments?: {
    method: string;
    amount: string;
    paid_on: string;
  }[];
  layout?: InvoiceLayoutConfig | null;
  receipt_settings?: {
    auto_print?: number;
    printer_type?: string;
  } | null;
}

export type PrintLayoutMode = '80mm' | '58mm' | 'classic' | 'packing_slip';

export function inferInitialPrintMode(
  initialMode: PrintLayoutMode,
  invoices: PrintableSaleDetail[]
): PrintLayoutMode {
  if (initialMode === 'packing_slip') return 'packing_slip';
  const design = invoices[0]?.layout?.design;
  if (design === 'slim' || design === 'slim2') return '58mm';
  if (
    design === 'classic' ||
    design === 'elegant' ||
    design === 'detailed' ||
    design === 'columnize_taxes'
  ) {
    return initialMode === '80mm' ? '80mm' : 'classic';
  }
  return initialMode;
}
