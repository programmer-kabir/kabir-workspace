import { CsvImportPanel } from '../../components/ui/CsvImportPanel';

export function ImportProductsPage() {
  return (
    <CsvImportPanel
      title="পণ্য ইমপোর্ট (Import Products)"
      subtitle="Bulk import product catalog via CSV"
      endpoint="/products/import"
      templateFilename="import_products_template.csv"
      instructions={[
        { col: 'name', required: true, note: 'Name of the product' },
        { col: 'brand', note: 'Brand name' },
        { col: 'unit', note: 'Unit short name' },
        { col: 'category', note: 'Category name' },
        { col: 'sub_category', note: 'Sub-category name' },
        { col: 'sku', note: 'SKU (auto-generated if empty)' },
        { col: 'barcode_type', note: 'C128 / EAN13 / UPCA' },
        { col: 'manage_stock', note: '1 = Yes, 0 = No' },
        { col: 'alert_quantity', note: 'Low stock threshold' },
        { col: 'product_type', note: 'single or variable' },
        { col: 'tax_type', note: 'exclusive or inclusive' },
        { col: 'purchase_price', note: 'Default purchase price' },
        { col: 'profit_percent', note: 'Default profit margin %' },
        { col: 'selling_price', note: 'Default selling price' },
        { col: 'opening_stock', note: 'Initial stock quantity' },
      ]}
    />
  );
}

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
