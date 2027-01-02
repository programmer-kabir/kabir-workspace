export interface LocationRow {
  id: number;
  location_id: string;
  name: string;
  landmark: string | null;
  city: string | null;
  zip_code: string | null;
  state: string | null;
  country: string;
  mobile: string | null;
  alternate_number: string | null;
  email: string | null;
  website: string | null;
  invoice_scheme_id: number | null;
  invoice_layout_id: number | null;
  sale_invoice_layout_id: number | null;
  selling_price_group_id: number | null;
  invoice_scheme_name: string | null;
  invoice_layout_pos_name: string | null;
  invoice_layout_sale_name: string | null;
  selling_price_group_name: string | null;
  default_payment_accounts: Record<string, number>;
  default_account_map?: Record<string, number>;
  receipt_settings_json?: { featured_products?: number[]; [k: string]: unknown };
  custom_fields_json: Record<string, string>;
  is_active: number;
}

export interface SelectOption {
  id: number;
  name: string;
}

export interface LocationFormState {
  name: string;
  location_id: string;
  landmark: string;
  city: string;
  zip_code: string;
  state: string;
  country: string;
  mobile: string;
  alternate_number: string;
  email: string;
  website: string;
  invoice_scheme_id: string;
  invoice_layout_id: string;
  sale_invoice_layout_id: string;
  selling_price_group_id: string;
}

export const PAYMENT_OPTIONS = [
  ['cash', 'নগদ (Cash)', 'Cash'],
  ['bkash', 'বিকাশ (bKash)', 'bKash'],
  ['nagad', 'নগদ অ্যাপ (Nagad)', 'Nagad'],
  ['card', 'কার্ড (Card)', 'Card'],
  ['cheque', 'চেক (Cheque)', 'Cheque'],
  ['bank_transfer', 'ব্যাংক ট্রান্সফার', 'Bank Transfer'],
  ['other', 'অন্যান্য (Other)', 'Other'],
  ['custom_pay_1', 'Custom Payment 1', 'Custom Payment 1'],
  ['custom_pay_2', 'Custom Payment 2', 'Custom Payment 2'],
  ['custom_pay_3', 'Custom Payment 3', 'Custom Payment 3'],
  ['custom_pay_4', 'Custom Payment 4', 'Custom Payment 4'],
  ['custom_pay_5', 'Custom Payment 5', 'Custom Payment 5'],
  ['custom_pay_6', 'Custom Payment 6', 'Custom Payment 6'],
  ['custom_pay_7', 'Custom Payment 7', 'Custom Payment 7'],
] as const;

export function createEmptyLocationForm(
  schemeId: number | string = 1,
  layoutId: number | string = 1
): LocationFormState {
  return {
    name: '',
    location_id: '',
    landmark: '',
    city: '',
    zip_code: '',
    state: '',
    country: 'Bangladesh',
    mobile: '',
    alternate_number: '',
    email: '',
    website: '',
    invoice_scheme_id: String(schemeId),
    invoice_layout_id: String(layoutId),
    sale_invoice_layout_id: String(layoutId),
    selling_price_group_id: '',
  };
}

export function locationToForm(loc: LocationRow): LocationFormState {
  return {
    name: loc.name ?? '',
    location_id: loc.location_id ?? '',
    landmark: loc.landmark ?? '',
    city: loc.city ?? '',
    zip_code: loc.zip_code ?? '',
    state: loc.state ?? '',
    country: loc.country ?? 'Bangladesh',
    mobile: loc.mobile ?? '',
    alternate_number: loc.alternate_number ?? '',
    email: loc.email ?? '',
    website: loc.website ?? '',
    invoice_scheme_id: String(loc.invoice_scheme_id ?? 1),
    invoice_layout_id: String(loc.invoice_layout_id ?? 1),
    sale_invoice_layout_id: String(loc.sale_invoice_layout_id ?? 1),
    selling_price_group_id: loc.selling_price_group_id ? String(loc.selling_price_group_id) : '',
  };
}

export function getLocationColumns(isBn: boolean) {
  return [
    { key: 'name', label: isBn ? 'শাখার নাম' : 'Location Name' },
    { key: 'location_id', label: 'Location ID' },
    { key: 'landmark', label: isBn ? 'এলাকার পরিচিত স্থান' : 'Landmark' },
    { key: 'city_state', label: isBn ? 'শহর / জেলা' : 'City / State' },
    { key: 'country', label: isBn ? 'দেশ' : 'Country' },
    { key: 'scheme', label: 'Invoice Scheme' },
    { key: 'pos_layout', label: 'POS Layout' },
    { key: 'sale_layout', label: 'Sale Layout' },
    { key: 'status', label: isBn ? 'অবস্থা' : 'Status' },
  ];
}

export function buildLocationsExportConfig(rows: LocationRow[]) {
  return {
    filename: 'business-locations',
    title: 'Business Locations',
    headers: [
      'Name', 'Location ID', 'Landmark', 'City / State', 'Country',
      'Invoice Scheme', 'POS Layout', 'Sale Layout', 'Status',
    ],
    rows: rows.map((l) => [
      l.name,
      l.location_id,
      l.landmark ?? '-',
      `${l.city ?? '-'} / ${l.state ?? '-'}`,
      l.country,
      l.invoice_scheme_name ?? 'Default',
      l.invoice_layout_pos_name ?? 'Default',
      l.invoice_layout_sale_name ?? 'Default',
      l.is_active ? 'Active' : 'Inactive',
    ]),
  };
}
