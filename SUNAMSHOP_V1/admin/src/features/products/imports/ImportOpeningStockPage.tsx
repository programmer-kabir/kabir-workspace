import { CsvImportPanel } from '../../../components/ui/CsvImportPanel';

export function ImportOpeningStockPage() {
  return (
    <CsvImportPanel
      title="Import Opening Stock"
      subtitle="Bulk import opening stock for existing products"
      endpoint="/products/opening-stock"
      templateFilename="import_opening_stock_template.csv"
      instructions={[
        { col: 'sku', required: true, note: 'Existing product or variation SKU' },
        { col: 'location_code', note: 'Business location ID (e.g. BL0001)' },
        { col: 'quantity', required: true, note: 'Opening stock quantity' },
        { col: 'unit_cost_before_tax', required: true, note: 'Unit purchase cost before tax' },
        { col: 'lot_number', note: 'Optional lot number' },
        { col: 'expiry_date', note: 'Optional YYYY-MM-DD' },
      ]}
    />
  );
}
