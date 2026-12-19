import { CsvImportPanel } from '../../components/ui/CsvImportPanel';

export function ImportContactsPage() {
  return (
    <CsvImportPanel
      title="Import Contacts"
      subtitle="Bulk import suppliers and customers via CSV"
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
        { col: 'city', note: 'City' },
        { col: 'state', note: 'District / Division' },
        { col: 'country', note: 'Country' },
        { col: 'address_line_1', note: 'Street address' },
        { col: 'address_line_2', note: 'Area / Landmark' },
        { col: 'zip_code', note: 'Postal code' },
        { col: 'custom_field_1..4', note: 'Optional custom fields' },
      ]}
    />
  );
}
