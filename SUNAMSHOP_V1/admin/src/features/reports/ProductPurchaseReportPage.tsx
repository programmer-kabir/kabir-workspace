import { useTranslation } from 'react-i18next';
import { PurchaseLineReportBase } from './components/PurchaseLineReportBase';

export function ProductPurchaseReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  return (
    <PurchaseLineReportBase
      title={isBn ? 'পণ্য ক্রয় রিপোর্ট (Product Purchase Report)' : 'Product Purchase Report'}
      subtitle={isBn ? 'আইটেম ভিত্তিক ক্রয় ইতিহাস, সাপ্লায়ার ও মূল্য তালিকা' : 'Itemized product purchase log & supplier cost breakdown'}
      endpoint="/reports/product-purchase"
      csvName="product-purchase-report.csv"
    />
  );
}
