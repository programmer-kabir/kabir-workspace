import { Navigate, Route } from 'react-router-dom';
import { lazyPage, RequirePermission } from './routeGuards';

const CustomerGroupReportPage = lazyPage(() => import('../features/reports/CustomerGroupReportPage'), 'CustomerGroupReportPage');
const CustomerSupplierReportPage = lazyPage(() => import('../features/reports/CustomerSupplierReportPage'), 'CustomerSupplierReportPage');
const ProfitLossReportPage = lazyPage(() => import('../features/reports/ProfitLossReportPage'), 'ProfitLossReportPage');
const PurchaseSellReportPage = lazyPage(() => import('../features/reports/PurchaseSellReportPage'), 'PurchaseSellReportPage');
const TaxReportPage = lazyPage(() => import('../features/reports/TaxReportPage'), 'TaxReportPage');
const ItemsReportPage = lazyPage(() => import('../features/reports/ItemsReportPage'), 'ItemsReportPage');
const ProductEntryStockReportPage = lazyPage(() => import('../features/reports/ProductEntryStockReportPage'), 'ProductEntryStockReportPage');
const ProductPurchaseReportPage = lazyPage(() => import('../features/reports/ProductPurchaseReportPage'), 'ProductPurchaseReportPage');
const StockAdjustmentReportPage = lazyPage(() => import('../features/reports/StockAdjustmentReportPage'), 'StockAdjustmentReportPage');
const StockAlertReportPage = lazyPage(() => import('../features/reports/StockAlertReportPage'), 'StockAlertReportPage');
const StockReportPage = lazyPage(() => import('../features/reports/StockReportPage'), 'StockReportPage');
const LotReportPage = lazyPage(() => import('../features/reports/LotReportPage'), 'LotReportPage');
const ListAccountsPage = lazyPage(() => import('../features/accounts/ListAccountsPage'), 'ListAccountsPage');
const MasterCashbookPage = lazyPage(() => import('../features/accounts/MasterCashbookPage'), 'MasterCashbookPage');
const CashDirectionPage = lazyPage(() => import('../features/accounts/CashDirectionPage'), 'CashDirectionPage');
const BalanceSheetPage = lazyPage(() => import('../features/accounts/BalanceSheetPage'), 'BalanceSheetPage');
const PaymentAccountReportPage = lazyPage(() => import('../features/accounts/PaymentAccountReportPage'), 'PaymentAccountReportPage');
const TrendingProductsReportPage = lazyPage(() => import('../features/reports/TrendingProductsReportPage'), 'TrendingProductsReportPage');
const ActivityLogReportPage = lazyPage(() => import('../features/reports/ActivityLogReportPage'), 'ActivityLogReportPage');
const ExpenseReportPage = lazyPage(() => import('../features/reports/ExpenseReportPage'), 'ExpenseReportPage');
const ProductSellReportPage = lazyPage(() => import('../features/reports/ProductSellReportPage'), 'ProductSellReportPage');
const PurchasePaymentReportPage = lazyPage(() => import('../features/reports/PurchasePaymentReportPage'), 'PurchasePaymentReportPage');
const RegisterReportPage = lazyPage(() => import('../features/reports/RegisterReportPage'), 'RegisterReportPage');
const SalesRepresentativeReportPage = lazyPage(() => import('../features/reports/SalesRepresentativeReportPage'), 'SalesRepresentativeReportPage');
const SellPaymentReportPage = lazyPage(() => import('../features/reports/SellPaymentReportPage'), 'SellPaymentReportPage');
const BusinessSettingsPage = lazyPage(() => import('../features/settings/BusinessSettingsPage'), 'BusinessSettingsPage');
const AiSettingsPage = lazyPage(() => import('../features/settings/AiSettingsPage'), 'AiSettingsPage');
const EmailSettingsPage = lazyPage(() => import('../features/settings/EmailSettingsPage'), 'EmailSettingsPage');
const InvoiceLayoutFormPage = lazyPage(() => import('../features/settings/InvoiceLayoutFormPage'), 'InvoiceLayoutFormPage');
const InvoiceSchemesAndLayoutsPage = lazyPage(() => import('../features/settings/InvoiceSchemesAndLayoutsPage'), 'InvoiceSchemesAndLayoutsPage');
const BarcodeFormPage = lazyPage(() => import('../features/settings/BarcodesAndTemplatesPages'), 'BarcodeFormPage');
const BarcodesListPage = lazyPage(() => import('../features/settings/BarcodesAndTemplatesPages'), 'BarcodesListPage');
const NotificationTemplatesPage = lazyPage(() => import('../features/settings/BarcodesAndTemplatesPages'), 'NotificationTemplatesPage');

export function renderReportsAndSettingsRoutes() {
  return (
    <>
      <Route path="reports/profit-loss" element={<RequirePermission permission="report.view"><ProfitLossReportPage /></RequirePermission>} />
      <Route path="reports/purchase-sell" element={<RequirePermission permission="report.view"><PurchaseSellReportPage /></RequirePermission>} />
      <Route path="reports/tax-report" element={<RequirePermission permission="report.view"><TaxReportPage /></RequirePermission>} />
      <Route path="reports/customer-supplier" element={<RequirePermission permission="report.view"><CustomerSupplierReportPage /></RequirePermission>} />
      <Route path="reports/customer-group" element={<RequirePermission permission="report.view"><CustomerGroupReportPage /></RequirePermission>} />
      <Route path="reports/stock-report" element={<RequirePermission permission="report.view"><StockReportPage /></RequirePermission>} />
      <Route path="reports/lot-report" element={<RequirePermission permission="report.view"><LotReportPage /></RequirePermission>} />
      <Route path="cash/in" element={<RequirePermission permission={['account.view', 'account.manage', 'account.approve']}><CashDirectionPage direction="in" /></RequirePermission>} />
      <Route path="cash/out" element={<RequirePermission permission={['account.view', 'account.manage', 'account.approve']}><CashDirectionPage direction="out" /></RequirePermission>} />
      <Route path="cash/report" element={<RequirePermission permission={['account.view', 'account.manage', 'account.approve']}><MasterCashbookPage /></RequirePermission>} />
      <Route path="account/cashbook" element={<Navigate to="/cash/report" replace />} />
      <Route path="account/account" element={<RequirePermission permission={['account.view', 'account.manage']}><ListAccountsPage /></RequirePermission>} />
      <Route path="account/balance-sheet" element={<RequirePermission permission={['account.view', 'account.manage']}><BalanceSheetPage /></RequirePermission>} />
      <Route path="account/cash-flow" element={<Navigate to="/cash/report" replace />} />
      <Route path="account/payment-account-report" element={<RequirePermission permission={['account.view', 'account.manage']}><PaymentAccountReportPage /></RequirePermission>} />
      <Route path="reports/stock-adjustment-report" element={<RequirePermission permission="report.view"><StockAdjustmentReportPage /></RequirePermission>} />
      <Route path="reports/trending-products" element={<RequirePermission permission="report.view"><TrendingProductsReportPage /></RequirePermission>} />
      <Route path="reports/product-entry-stock-report" element={<RequirePermission permission="report.view"><ProductEntryStockReportPage /></RequirePermission>} />
      <Route path="reports/items-report" element={<RequirePermission permission="report.view"><ItemsReportPage /></RequirePermission>} />
      <Route path="reports/product-purchase-report" element={<RequirePermission permission="report.view"><ProductPurchaseReportPage /></RequirePermission>} />
      <Route path="reports/product-sell-report" element={<RequirePermission permission="report.view"><ProductSellReportPage /></RequirePermission>} />
      <Route path="reports/purchase-payment-report" element={<RequirePermission permission="report.view"><PurchasePaymentReportPage /></RequirePermission>} />
      <Route path="reports/sell-payment-report" element={<RequirePermission permission="report.view"><SellPaymentReportPage /></RequirePermission>} />
      <Route path="reports/expense-report" element={<RequirePermission permission="report.view"><ExpenseReportPage /></RequirePermission>} />
      <Route path="reports/register-report" element={<RequirePermission permission={['report.view', 'cash_register.view']}><RegisterReportPage /></RequirePermission>} />
      <Route path="reports/sales-representative-report" element={<RequirePermission permission="report.view"><SalesRepresentativeReportPage /></RequirePermission>} />
      <Route path="reports/activity-log" element={<RequirePermission permission={['report.view', 'settings.manage']}><ActivityLogReportPage /></RequirePermission>} />
      <Route path="reports/product-stock-alert" element={<RequirePermission permission={['report.view', 'product.view', 'home.view']}><StockAlertReportPage /></RequirePermission>} />
      <Route path="reports/*" element={<Navigate to="/reports/profit-loss" replace />} />

      <Route path="business/settings" element={<RequirePermission permission="settings.manage"><BusinessSettingsPage /></RequirePermission>} />
      <Route path="ai-settings" element={<RequirePermission permission="settings.manage"><AiSettingsPage /></RequirePermission>} />
      <Route path="email-settings" element={<RequirePermission permission="settings.manage"><EmailSettingsPage /></RequirePermission>} />
      <Route path="invoice-schemes" element={<RequirePermission permission="settings.manage"><InvoiceSchemesAndLayoutsPage /></RequirePermission>} />
      <Route path="invoice-layouts/create" element={<RequirePermission permission="settings.manage"><InvoiceLayoutFormPage /></RequirePermission>} />
      <Route path="invoice-layouts/:id/edit" element={<RequirePermission permission="settings.manage"><InvoiceLayoutFormPage /></RequirePermission>} />
      <Route path="barcodes" element={<RequirePermission permission="settings.manage"><BarcodesListPage /></RequirePermission>} />
      <Route path="barcodes/create" element={<RequirePermission permission="settings.manage"><BarcodeFormPage /></RequirePermission>} />
      <Route path="notification-templates" element={<RequirePermission permission="settings.manage"><NotificationTemplatesPage /></RequirePermission>} />
    </>
  );
}
