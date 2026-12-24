export interface ContactRow {
  id: number;
  type: 'supplier' | 'customer' | 'both';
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
  total_purchase_return: number;
  total_sell_return: number;
  is_default: number;
  created_at: string;
}

export interface ContactFormState {
  first_name: string;
  mobile: string;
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

export const EMPTY_CONTACT_FORM: ContactFormState = {
  first_name: '',
  mobile: '',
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

export function contactToFormState(c: ContactRow): ContactFormState {
  return {
    first_name: c.first_name ?? c.name ?? '',
    mobile: c.mobile ?? '',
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
    headers: ['Contact ID', 'Business Name', 'Name', 'Mobile', 'Email', 'Opening Balance', 'Due'],
    rows: contacts.map((c) => [
      c.contact_id,
      c.supplier_business_name ?? '',
      c.name,
      c.mobile ?? '',
      c.email ?? '',
      c.opening_balance,
      isSupplier ? c.purchase_due : c.sell_due,
    ]),
  };
}
