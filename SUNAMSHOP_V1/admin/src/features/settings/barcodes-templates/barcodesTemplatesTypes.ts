export interface BarcodeRow {
  id: number;
  name: string;
  description: string | null;
  width: string;
  height: string;
  paper_width: string;
  stickers_in_one_row: number;
  stickers_in_one_sheet: number | null;
  is_continuous: number;
  is_default: number;
}

export function getBarcodeColumns(isBn: boolean) {
  return [
    { key: 'name', label: isBn ? 'সেটিং নাম' : 'Setting Name' },
    { key: 'description', label: isBn ? 'বিবরণ' : 'Description' },
    { key: 'dimensions', label: 'Sticker (W × H)' },
    { key: 'paper_width', label: isBn ? 'পেপার প্রস্থ' : 'Paper Width' },
    { key: 'row_sheet', label: 'Row / Sheet' },
  ];
}

export function buildBarcodeExportConfig(rows: BarcodeRow[]) {
  return {
    filename: 'barcode-settings',
    title: 'Barcode Sticker Settings',
    headers: ['Name', 'Description', 'Sticker (W x H)', 'Paper Width', 'Row / Sheet', 'Default'],
    rows: rows.map((b) => [
      b.name,
      b.description ?? '-',
      `${b.width}" x ${b.height}"`,
      `${b.paper_width}"`,
      `${b.stickers_in_one_row} / ${b.is_continuous ? 'Continuous Roll' : b.stickers_in_one_sheet}`,
      b.is_default ? 'Yes' : 'No',
    ]),
  };
}

export interface NotificationTemplateItem {
  template_for: string;
  sms_body: string;
  auto_send_sms: number;
  auto_send_authority: number;
  authority_numbers: string;
  email_subject?: string;
  email_body?: string;
  cc?: string;
  bcc?: string;
  auto_send_email?: number;
  whatsapp_body?: string;
  auto_send_whatsapp?: number;
}

export const CUSTOMER_TABS = [
  ['new_sale', 'New Sale', ['{customer_name}', '{invoice_number}', '{total_amount}', '{paid_amount}', '{due_amount}', '{business_name}']],
  ['payment_received', 'Payment Received', ['{customer_name}', '{invoice_number}', '{received_amount}', '{payment_method}', '{business_name}']],
  ['payment_reminder', 'Payment Reminder', ['{customer_name}', '{due_amount}', '{business_name}']],
  ['new_booking', 'New Booking', ['{customer_name}', '{booking_time}', '{business_name}']],
  ['new_quotation', 'New Quotation', ['{customer_name}', '{invoice_number}', '{total_amount}', '{business_name}']],
] as const;

export const SUPPLIER_TABS = [
  ['new_order', 'New Order', ['{supplier_name}', '{order_ref_number}', '{total_amount}', '{business_name}']],
  ['payment_paid', 'Payment Paid', ['{supplier_name}', '{order_ref_number}', '{paid_amount}', '{business_name}']],
  ['items_received', 'Items Received', ['{supplier_name}', '{order_ref_number}', '{business_name}']],
  ['items_pending', 'Items Pending', ['{supplier_name}', '{order_ref_number}', '{business_name}']],
  ['purchase_order', 'Purchase Order', ['{supplier_name}', '{order_ref_number}', '{business_name}']],
] as const;
