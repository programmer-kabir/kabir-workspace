export interface StaffUserOption {
  id: number;
  name: string;
}

export interface ContactRow {
  id: number;
  type: 'supplier' | 'customer' | 'both';
  contact_kind?: 'individual' | 'business';
  alternate_number?: string | null;
  landline?: string | null;
  dob?: string | null;
  crm_source?: string | null;
  life_stage?: string | null;
  shipping_address?: string | null;
  assigned_to?: number[];
  is_active?: number;
  contact_is_active?: number;
  contact_id: string;
  supplier_business_name: string | null;
  prefix: string | null;
  first_name: string;
  middle_name: string | null;
  last_name: string | null;
  name: string;
  email: string | null;
  mobile: string | null;
  tax_number: string | null;
  pay_term_number: number | null;
  pay_term_type: string | null;
  credit_limit: string | null;
  opening_balance: string;
  advance_balance: string;
  customer_group_id: number | null;
  customer_group_name: string | null;
  address_line_1: string | null;
  address_line_2: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  zip_code: string | null;
  custom_fields_json: Record<string, string>;
  purchase_due: number;
  sell_due: number;
  purchase_return_due?: number;
  sell_return_due?: number;
  total_purchase_return: number;
  total_sell_return: number;
  is_default: number;
  created_at: string;
}

export interface ContactFormState {
  type: 'customer' | 'supplier' | 'both';
  contact_kind: 'individual' | 'business';
  prefix: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  mobile: string;
  alternate_number: string;
  landline: string;
  dob: string;
  crm_source: string;
  life_stage: string;
  shipping_address: string;
  assigned_to: number[];
  supplier_business_name: string;
  email: string;
  tax_number: string;
  opening_balance: string;
  credit_limit: string;
  contact_id: string;
  customer_group_id: string;
  pay_term_number: string;
  pay_term_type: string;
  address_line_1: string;
  address_line_2: string;
  city: string;
  state: string;
  country: string;
  zip_code: string;
}

export function createEmptyContactForm(defaultType: 'customer' | 'supplier' = 'customer'): ContactFormState {
  return {
    type: defaultType,
    contact_kind: 'individual',
    prefix: '',
    first_name: '',
    middle_name: '',
    last_name: '',
    mobile: '',
    alternate_number: '',
    landline: '',
    dob: '',
    crm_source: '',
    life_stage: '',
    shipping_address: '',
    assigned_to: [],
    supplier_business_name: '',
    email: '',
    tax_number: '',
    opening_balance: '0',
    credit_limit: '',
    contact_id: '',
    customer_group_id: '',
    pay_term_number: '',
    pay_term_type: 'days',
    address_line_1: '',
    address_line_2: '',
    city: '',
    state: '',
    country: 'Bangladesh',
    zip_code: '',
  };
}

export const EMPTY_CONTACT_FORM: ContactFormState = createEmptyContactForm('customer');

export function contactToFormState(c: ContactRow): ContactFormState {
  return {
    type: c.type ?? 'customer',
    contact_kind: c.contact_kind === 'business' ? 'business' : 'individual',
    prefix: c.prefix ?? '',
    first_name: c.first_name ?? c.name ?? '',
    middle_name: c.middle_name ?? '',
    last_name: c.last_name ?? '',
    mobile: c.mobile ?? '',
    alternate_number: c.alternate_number ?? '',
    landline: c.landline ?? '',
    dob: c.dob ? String(c.dob).slice(0, 10) : '',
    crm_source: c.crm_source ?? '',
    life_stage: c.life_stage ?? '',
    shipping_address: c.shipping_address ?? '',
    assigned_to: Array.isArray(c.assigned_to) ? c.assigned_to.map(Number) : [],
    supplier_business_name: c.supplier_business_name ?? '',
    email: c.email ?? '',
    tax_number: c.tax_number ?? '',
    opening_balance: String(c.opening_balance ?? '0'),
    credit_limit: c.credit_limit ?? '',
    contact_id: c.contact_id ?? '',
    customer_group_id: c.customer_group_id ? String(c.customer_group_id) : '',
    pay_term_number: c.pay_term_number ? String(c.pay_term_number) : '',
    pay_term_type: c.pay_term_type ?? 'days',
    address_line_1: c.address_line_1 ?? '',
    address_line_2: c.address_line_2 ?? '',
    city: c.city ?? '',
    state: c.state ?? '',
    country: c.country ?? 'Bangladesh',
    zip_code: c.zip_code ?? '',
  };
}

export const DEFAULT_HIDDEN_CONTACT_COLS = [
  'tax_number',
  'pay_term',
  'added_on',
  'return_due',
  ...Array.from({ length: 10 }, (_, i) => `cf_${i + 1}`),
];

export function getContactColumns(isSupplier: boolean, isBn: boolean) {
  return [
    { key: 'contact', label: isSupplier ? (isBn ? 'সাপ্লায়ার' : 'Supplier') : isBn ? 'কাস্টমার' : 'Customer' },
    { key: 'mobile', label: isBn ? 'যোগাযোগ তথ্য' : 'Contact Info' },
    ...(!isSupplier
      ? [
          { key: 'group', label: isBn ? 'ক্রেতার গ্রুপ' : 'Group' },
          { key: 'credit_limit', label: isBn ? 'ক্রেডিট লিমিট ও ব্যবহার' : 'Credit Limit & Usage' },
        ]
      : []),
    { key: 'opening', label: isBn ? 'ওপেনিং / অ্যাডভান্স' : 'Opening / Advance' },
    { key: 'due', label: isSupplier ? (isBn ? 'ক্রয় বাকি ও অবস্থা' : 'Payable & Status') : isBn ? 'বিক্রয় বাকি ও অবস্থা' : 'Due & Status' },
    { key: 'tax_number', label: isBn ? 'ট্যাক্স নম্বর' : 'Tax No.' },
    { key: 'pay_term', label: isBn ? 'পে টার্ম' : 'Pay Term' },
    { key: 'added_on', label: isBn ? 'যুক্ত তারিখ' : 'Added On' },
    { key: 'return_due', label: isBn ? 'রিটার্ন বাকি' : 'Return Due' },
    ...Array.from({ length: 10 }, (_, i) => ({
      key: `cf_${i + 1}`,
      label: `Custom Field ${i + 1}`,
    })),
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
  ];
}

export function buildContactsExportConfig(
  contactType: 'customer' | 'supplier',
  isSupplier: boolean,
  isBn: boolean,
  contacts: ContactRow[]
) {
  return {
    filename: `${contactType}s`,
    title: isSupplier
      ? isBn
        ? 'সাপ্লায়ার তালিকা'
        : 'Suppliers'
      : isBn
        ? 'কাস্টমার তালিকা'
        : 'Customers',
    headers: [
      'Contact ID', 'Type', 'Kind', 'Business Name', 'Name', 'Mobile',
      'Alternate Phone', 'Landline', 'Email', 'Tax No.', 'Pay Term',
      'Opening Balance', 'Advance Balance', 'Due', 'Return Due', 'Status', 'Added On',
    ],
    rows: contacts.map((c) => [
      c.contact_id,
      c.type,
      c.contact_kind ?? 'individual',
      c.supplier_business_name ?? '',
      c.name,
      c.mobile ?? '',
      c.alternate_number ?? '',
      c.landline ?? '',
      c.email ?? '',
      c.tax_number ?? '',
      c.pay_term_number ? `${c.pay_term_number} ${c.pay_term_type ?? 'days'}` : '',
      c.opening_balance,
      c.advance_balance ?? '0',
      isSupplier ? c.purchase_due : c.sell_due,
      isSupplier ? (c.purchase_return_due ?? 0) : (c.sell_return_due ?? 0),
      Number(c.is_active ?? 1) === 1 ? 'Active' : 'Inactive',
      c.created_at ? c.created_at.slice(0, 10) : '',
    ]),
  };
}
