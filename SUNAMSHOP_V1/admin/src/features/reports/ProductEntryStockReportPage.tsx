import { useTranslation } from 'react-i18next';
import { PurchaseLineReportBase } from './components/PurchaseLineReportBase';

export function ProductEntryStockReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  return (
    <PurchaseLineReportBase
      title={isBn ? 'পণ্য এন্ট্রি স্টক রিপোর্ট (Product Entry Stock)' : 'Product Entry Stock Report'}
      subtitle={isBn ? 'স্টকে প্রবেশ করা সব পণ্যের ব্যাচ ও লট বিবরণ' : 'Stock intake history with unit costs & lot tracking'}
      endpoint="/reports/product-entry-stock"
      csvName="product-entry-stock.csv"
    />
  );
}
