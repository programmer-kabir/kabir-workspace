import { CsvImportPanel } from '../../components/ui/CsvImportPanel';

export function ImportContactsPage() {
  return (
    <CsvImportPanel
      title="Import Contacts"
      subtitle="Bulk import suppliers and customers via CSV (all 27 columns supported)"
      endpoint="/contacts/import"
      templateFilename="import_contacts_template.csv"
      instructions={[
        { col: 'contact_type', required: true, note: 'customer, supplier, or both' },
        { col: 'prefix', note: 'Mr / Mrs / Miss' },
        { col: 'first_name', required: true, note: 'First or full name' },
        { col: 'middle_name', note: 'Optional' },
        { col: 'last_name', note: 'Optional' },
        { col: 'business_name', note: 'Required if supplier business' },
        { col: 'contact_id', note: 'Leave blank to auto-generate' },
        { col: 'tax_number', note: 'Tax / BIN / VAT number' },
        { col: 'opening_balance', note: 'Numeric opening balance' },
        { col: 'pay_term', note: 'Integer pay term' },
        { col: 'pay_term_period', note: 'days or months' },
        { col: 'credit_limit', note: 'Numeric credit limit' },
        { col: 'email', note: 'Email address' },
        { col: 'mobile', note: 'Mobile number' },
        { col: 'alternate_number', note: 'Alternate contact phone number' },
        { col: 'landline', note: 'Landline / office phone number' },
        { col: 'city', note: 'City / District' },
        { col: 'state', note: 'State / Division' },
        { col: 'country', note: 'Country' },
        { col: 'address_line_1', note: 'Street address' },
        { col: 'address_line_2', note: 'Area / Landmark' },
        { col: 'zip_code', note: 'Postal code' },
        { col: 'dob', note: 'Date of birth (YYYY-MM-DD)' },
        { col: 'custom_field_1', note: 'Optional custom field 1' },
        { col: 'custom_field_2', note: 'Optional custom field 2' },
        { col: 'custom_field_3', note: 'Optional custom field 3' },
        { col: 'custom_field_4', note: 'Optional custom field 4' },
      ]}
    />
  );
}
