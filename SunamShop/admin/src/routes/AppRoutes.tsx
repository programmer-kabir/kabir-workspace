import React, { Suspense } from 'react';
import { Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { AdminLayout } from '../layouts/AdminLayout';
import { useAuth } from '../lib/auth-context';
import { usePermission } from '../lib/permissions';
import { LoginPage } from '../features/auth/LoginPage';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyPage<T extends Record<string, React.ComponentType<any>>, K extends keyof T>(
  loader: () => Promise<T>,
  exportName: K
) {
  return React.lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] };
  });
}

const ProfilePage = lazyPage(() => import('../features/auth/ProfilePage'), 'ProfilePage');
const DashboardPage = lazyPage(() => import('../features/dashboard/DashboardPage'), 'DashboardPage');
const DownloadAppPage = lazyPage(() => import('../features/support/DownloadAppPage'), 'DownloadAppPage');
const UserGuidesPage = lazyPage(() => import('../features/support/UserGuidesPage'), 'UserGuidesPage');
const UsersListPage = lazyPage(() => import('../features/settings/UsersListPage'), 'UsersListPage');
const UserFormPage = lazyPage(() => import('../features/settings/UserFormPage'), 'UserFormPage');
const RolesListPage = lazyPage(() => import('../features/settings/RolesListPage'), 'RolesListPage');
const RoleFormPage = lazyPage(() => import('../features/settings/RoleFormPage'), 'RoleFormPage');
const LocationsListPage = lazyPage(() => import('../features/settings/LocationsListPage'), 'LocationsListPage');
const LocationSettingsPage = lazyPage(() => import('../features/settings/LocationSettingsPage'), 'LocationSettingsPage');
const TaxRatesPage = lazyPage(() => import('../features/settings/TaxRatesPage'), 'TaxRatesPage');
const ContactsListPage = lazyPage(() => import('../features/contacts/ContactsListPage'), 'ContactsListPage');
const ContactViewPage = lazyPage(() => import('../features/contacts/ContactViewPage'), 'ContactViewPage');
const CustomerGroupsPage = lazyPage(() => import('../features/contacts/CustomerGroupsPage'), 'CustomerGroupsPage');
const ImportContactsPage = lazyPage(() => import('../features/contacts/ImportContactsPage'), 'ImportContactsPage');
const ProductsListPage = lazyPage(() => import('../features/products/ProductsListPage'), 'ProductsListPage');
const ProductFormPage = lazyPage(() => import('../features/products/ProductFormPage'), 'ProductFormPage');
const PrintLabelsPage = lazyPage(() => import('../features/products/PrintLabelsPage'), 'PrintLabelsPage');
const BrandsPage = lazyPage(() => import('../features/products/CatalogMetaPages'), 'BrandsPage');
const CategoriesPage = lazyPage(() => import('../features/products/CatalogMetaPages'), 'CategoriesPage');
const SellingPriceGroupsPage = lazyPage(() => import('../features/products/CatalogMetaPages'), 'SellingPriceGroupsPage');
const UnitsPage = lazyPage(() => import('../features/products/CatalogMetaPages'), 'UnitsPage');
const VariationsPage = lazyPage(() => import('../features/products/CatalogMetaPages'), 'VariationsPage');
const WarrantiesPage = lazyPage(() => import('../features/products/CatalogMetaPages'), 'WarrantiesPage');
const ImportOpeningStockPage = lazyPage(() => import('../features/products/ProductImportsPages'), 'ImportOpeningStockPage');
const ImportProductsPage = lazyPage(() => import('../features/products/ProductImportsPages'), 'ImportProductsPage');
const PurchasesListPage = lazyPage(() => import('../features/purchases/PurchasesListPage'), 'PurchasesListPage');
const PurchaseFormPage = lazyPage(() => import('../features/purchases/PurchaseFormPage'), 'PurchaseFormPage');
const AddPurchaseReturnPage = lazyPage(() => import('../features/purchases/PurchaseReturnsPage'), 'AddPurchaseReturnPage');
const PurchaseReturnsListPage = lazyPage(() => import('../features/purchases/PurchaseReturnsPage'), 'PurchaseReturnsListPage');
const AddStockTransferPage = lazyPage(() => import('../features/stock/StockTransfersPage'), 'AddStockTransferPage');
const StockTransfersListPage = lazyPage(() => import('../features/stock/StockTransfersPage'), 'StockTransfersListPage');
const AddStockAdjustmentPage = lazyPage(() => import('../features/stock/StockAdjustmentsPage'), 'AddStockAdjustmentPage');
const StockAdjustmentsListPage = lazyPage(() => import('../features/stock/StockAdjustmentsPage'), 'StockAdjustmentsListPage');
const StockRepairPage = lazyPage(() => import('../features/stock/StockRepairPage'), 'StockRepairPage');
const CashRegisterPage = lazyPage(() => import('../features/pos/CashRegisterPage'), 'CashRegisterPage');
const PosListPage = lazyPage(() => import('../features/pos/PosListPage'), 'PosListPage');
const PosTerminalPage = lazyPage(() => import('../features/pos/PosTerminalPage'), 'PosTerminalPage');
const SalesListPage = lazyPage(() => import('../features/sales/SalesListPage'), 'SalesListPage');
const SaleFormPage = lazyPage(() => import('../features/sales/SaleFormPage'), 'SaleFormPage');
const DraftsListPage = lazyPage(() => import('../features/sales/DraftsQuotationsPages'), 'DraftsListPage');
const QuotationsListPage = lazyPage(() => import('../features/sales/DraftsQuotationsPages'), 'QuotationsListPage');
const SellReturnsListPage = lazyPage(() => import('../features/sales/SellReturnsShipmentsPages'), 'SellReturnsListPage');
const ShipmentsListPage = lazyPage(() => import('../features/sales/SellReturnsShipmentsPages'), 'ShipmentsListPage');
const OnlineOrdersPage = lazyPage(() => import('../features/sales/OnlineOrdersPage'), 'OnlineOrdersPage');
const DiscountsListPage = lazyPage(() => import('../features/sales/DiscountsImportPages'), 'DiscountsListPage');
const ImportSalesPage = lazyPage(() => import('../features/sales/DiscountsImportPages'), 'ImportSalesPage');
const CommissionAgentsPage = lazyPage(() => import('../features/sales/CommissionAgentsPage'), 'CommissionAgentsPage');
const InvestorsListPage = lazyPage(() => import('../features/investors/InvestorsListPage'), 'InvestorsListPage');
const ExpenseCategoriesPage = lazyPage(() => import('../features/expenses/ExpensesPages'), 'ExpenseCategoriesPage');
const ExpenseFormPage = lazyPage(() => import('../features/expenses/ExpensesPages'), 'ExpenseFormPage');
const ExpensesListPage = lazyPage(() => import('../features/expenses/ExpensesPages'), 'ExpensesListPage');
const CustomerGroupReportPage = lazyPage(() => import('../features/reports/FinancialReportsPages'), 'CustomerGroupReportPage');
const CustomerSupplierReportPage = lazyPage(() => import('../features/reports/FinancialReportsPages'), 'CustomerSupplierReportPage');
const ProfitLossReportPage = lazyPage(() => import('../features/reports/FinancialReportsPages'), 'ProfitLossReportPage');
const PurchaseSellReportPage = lazyPage(() => import('../features/reports/FinancialReportsPages'), 'PurchaseSellReportPage');
const TaxReportPage = lazyPage(() => import('../features/reports/FinancialReportsPages'), 'TaxReportPage');
const ItemsReportPage = lazyPage(() => import('../features/reports/InventoryReportsPages'), 'ItemsReportPage');
const ProductEntryStockReportPage = lazyPage(() => import('../features/reports/InventoryReportsPages'), 'ProductEntryStockReportPage');
const ProductPurchaseReportPage = lazyPage(() => import('../features/reports/InventoryReportsPages'), 'ProductPurchaseReportPage');
const StockAdjustmentReportPage = lazyPage(() => import('../features/reports/InventoryReportsPages'), 'StockAdjustmentReportPage');
const StockAlertReportPage = lazyPage(() => import('../features/reports/InventoryReportsPages'), 'StockAlertReportPage');
const StockReportPage = lazyPage(() => import('../features/reports/InventoryReportsPages'), 'StockReportPage');
const TrendingProductsReportPage = lazyPage(() => import('../features/reports/InventoryReportsPages'), 'TrendingProductsReportPage');
const ActivityLogReportPage = lazyPage(() => import('../features/reports/OperationsReportsPages'), 'ActivityLogReportPage');
const ExpenseReportPage = lazyPage(() => import('../features/reports/OperationsReportsPages'), 'ExpenseReportPage');
const ProductSellReportPage = lazyPage(() => import('../features/reports/OperationsReportsPages'), 'ProductSellReportPage');
const PurchasePaymentReportPage = lazyPage(() => import('../features/reports/OperationsReportsPages'), 'PurchasePaymentReportPage');
const RegisterReportPage = lazyPage(() => import('../features/reports/OperationsReportsPages'), 'RegisterReportPage');
const SalesRepresentativeReportPage = lazyPage(() => import('../features/reports/OperationsReportsPages'), 'SalesRepresentativeReportPage');
const SellPaymentReportPage = lazyPage(() => import('../features/reports/OperationsReportsPages'), 'SellPaymentReportPage');
const BusinessSettingsPage = lazyPage(() => import('../features/settings/BusinessSettingsPage'), 'BusinessSettingsPage');
const AiSettingsPage = lazyPage(() => import('../features/settings/AiSettingsPage'), 'AiSettingsPage');
const EmailSettingsPage = lazyPage(() => import('../features/settings/EmailSettingsPage'), 'EmailSettingsPage');
const InvoiceLayoutFormPage = lazyPage(() => import('../features/settings/InvoiceSettingsPages'), 'InvoiceLayoutFormPage');
const InvoiceSchemesAndLayoutsPage = lazyPage(() => import('../features/settings/InvoiceSettingsPages'), 'InvoiceSchemesAndLayoutsPage');
const BarcodeFormPage = lazyPage(() => import('../features/settings/BarcodesAndTemplatesPages'), 'BarcodeFormPage');
const BarcodesListPage = lazyPage(() => import('../features/settings/BarcodesAndTemplatesPages'), 'BarcodesListPage');
const NotificationTemplatesPage = lazyPage(() => import('../features/settings/BarcodesAndTemplatesPages'), 'NotificationTemplatesPage');

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 text-sm text-slate-600">
        Loading SunamShop ERP...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RequirePermission({
  permission,
  children,
}: {
  permission: string | string[];
  children: React.ReactNode;
}) {
  const allowed = usePermission(permission);
  if (!allowed) {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-6 text-center space-y-2">
        <h2 className="text-base font-bold text-rose-700">Access Denied (403)</h2>
        <p className="text-xs text-slate-600">
          Your role does not have permission:{' '}
          <code>{Array.isArray(permission) ? permission.join(' or ') : permission}</code>
        </p>
      </div>
    );
  }
  return <>{children}</>;
}

function ContactsSubRoute({ defaultType }: { defaultType: 'customer' | 'supplier' }) {
  const [searchParams] = useSearchParams();
  if (searchParams.get('details')) {
    return <ContactViewPage />;
  }
  return <ContactsListPage defaultType={defaultType} />;
}

export function AppRoutes() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] flex items-center justify-center text-xs text-slate-500">
          লোড হচ্ছে...
        </div>
      }
    >
      <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/"
        element={
          <RequireAuth>
            <AdminLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/home" replace />} />
        <Route path="home" element={<DashboardPage />} />
        <Route path="user/profile" element={<ProfilePage />} />
        <Route path="download-app" element={<DownloadAppPage />} />
        <Route path="user-guides" element={<UserGuidesPage />} />
        <Route
          path="investors"
          element={
            <RequirePermission permission="investor.view">
              <InvestorsListPage />
            </RequirePermission>
          }
        />

        {/* Step 2: Users, Roles & Business Locations (RBAC Protected) */}
        <Route
          path="users"
          element={
            <RequirePermission permission="user.view">
              <UsersListPage />
            </RequirePermission>
          }
        />
        <Route
          path="users/create"
          element={
            <RequirePermission permission="user.create">
              <UserFormPage />
            </RequirePermission>
          }
        />
        <Route
          path="users/:id/edit"
          element={
            <RequirePermission permission="user.update">
              <UserFormPage />
            </RequirePermission>
          }
        />
        <Route
          path="roles"
          element={
            <RequirePermission permission="role.view">
              <RolesListPage />
            </RequirePermission>
          }
        />
        <Route
          path="roles/create"
          element={
            <RequirePermission permission="role.create">
              <RoleFormPage />
            </RequirePermission>
          }
        />
        <Route
          path="roles/:id/edit"
          element={
            <RequirePermission permission="role.update">
              <RoleFormPage />
            </RequirePermission>
          }
        />
        <Route
          path="business-location"
          element={
            <RequirePermission permission="settings.manage">
              <LocationsListPage />
            </RequirePermission>
          }
        />
        <Route
          path="business-location/:id/settings"
          element={
            <RequirePermission permission="settings.manage">
              <LocationSettingsPage />
            </RequirePermission>
          }
        />

        {/* Step 3: Contacts & Products */}
        <Route
          path="contacts"
          element={
            <RequirePermission permission={['customer.view', 'supplier.view']}>
              <ContactsListPage />
            </RequirePermission>
          }
        />
        <Route
          path="contacts/customers"
          element={
            <RequirePermission permission={['customer.view', 'supplier.view']}>
              <ContactsSubRoute defaultType="customer" />
            </RequirePermission>
          }
        />
        <Route
          path="contacts/suppliers"
          element={
            <RequirePermission permission={['customer.view', 'supplier.view']}>
              <ContactsSubRoute defaultType="supplier" />
            </RequirePermission>
          }
        />
        <Route
          path="contact/customers"
          element={
            <RequirePermission permission={['customer.view', 'supplier.view']}>
              <ContactsSubRoute defaultType="customer" />
            </RequirePermission>
          }
        />
        <Route
          path="contact/suppliers"
          element={
            <RequirePermission permission={['customer.view', 'supplier.view']}>
              <ContactsSubRoute defaultType="supplier" />
            </RequirePermission>
          }
        />
        <Route
          path="contacts/:id"
          element={
            <RequirePermission permission={['customer.view', 'supplier.view']}>
              <ContactViewPage />
            </RequirePermission>
          }
        />
        <Route
          path="customers/:id"
          element={
            <RequirePermission permission={['customer.view', 'supplier.view']}>
              <ContactViewPage />
            </RequirePermission>
          }
        />
        <Route
          path="suppliers/:id"
          element={
            <RequirePermission permission={['customer.view', 'supplier.view']}>
              <ContactViewPage />
            </RequirePermission>
          }
        />
        <Route
          path="customer-group"
          element={
            <RequirePermission permission="customer.view">
              <CustomerGroupsPage />
            </RequirePermission>
          }
        />
        <Route
          path="contacts/import"
          element={
            <RequirePermission permission="customer.create">
              <ImportContactsPage />
            </RequirePermission>
          }
        />
        <Route
          path="products"
          element={
            <RequirePermission permission="product.view">
              <ProductsListPage />
            </RequirePermission>
          }
        />
        <Route
          path="products/create"
          element={
            <RequirePermission permission="product.create">
              <ProductFormPage />
            </RequirePermission>
          }
        />
        <Route
          path="products/:id/edit"
          element={
            <RequirePermission permission="product.update">
              <ProductFormPage />
            </RequirePermission>
          }
        />
        <Route
          path="labels/show"
          element={
            <RequirePermission permission="product.view">
              <PrintLabelsPage />
            </RequirePermission>
          }
        />
        <Route
          path="variation-templates"
          element={
            <RequirePermission permission="product.view">
              <VariationsPage />
            </RequirePermission>
          }
        />
        <Route
          path="import-products"
          element={
            <RequirePermission permission="product.create">
              <ImportProductsPage />
            </RequirePermission>
          }
        />
        <Route
          path="import-opening-stock"
          element={
            <RequirePermission permission="product.create">
              <ImportOpeningStockPage />
            </RequirePermission>
          }
        />
        <Route
          path="selling-price-group"
          element={
            <RequirePermission permission="selling_price_group.view">
              <SellingPriceGroupsPage />
            </RequirePermission>
          }
        />
        <Route
          path="units"
          element={
            <RequirePermission permission="unit.manage">
              <UnitsPage />
            </RequirePermission>
          }
        />
        <Route
          path="taxonomies"
          element={
            <RequirePermission permission="category.manage">
              <CategoriesPage />
            </RequirePermission>
          }
        />
        <Route
          path="brands"
          element={
            <RequirePermission permission="brand.manage">
              <BrandsPage />
            </RequirePermission>
          }
        />
        <Route
          path="warranties"
          element={
            <RequirePermission permission="product.view">
              <WarrantiesPage />
            </RequirePermission>
          }
        />
        <Route
          path="tax-rates"
          element={
            <RequirePermission permission="tax_rate.manage">
              <TaxRatesPage />
            </RequirePermission>
          }
        />

        {/* Step 4: Purchases & Stock */}
        <Route
          path="purchases"
          element={
            <RequirePermission permission="purchase.view">
              <PurchasesListPage />
            </RequirePermission>
          }
        />
        <Route
          path="purchases/create"
          element={
            <RequirePermission permission="purchase.create">
              <PurchaseFormPage />
            </RequirePermission>
          }
        />
        <Route
          path="purchases/:id/edit"
          element={
            <RequirePermission permission="purchase.update">
              <PurchaseFormPage />
            </RequirePermission>
          }
        />
        <Route
          path="purchase-return"
          element={
            <RequirePermission permission="purchase.view">
              <PurchaseReturnsListPage />
            </RequirePermission>
          }
        />
        <Route
          path="purchase-return/create"
          element={
            <RequirePermission permission="purchase.create">
              <AddPurchaseReturnPage />
            </RequirePermission>
          }
        />
        <Route
          path="stock-transfers"
          element={
            <RequirePermission permission="purchase.view">
              <StockTransfersListPage />
            </RequirePermission>
          }
        />
        <Route
          path="stock-transfers/create"
          element={
            <RequirePermission permission="purchase.create">
              <AddStockTransferPage />
            </RequirePermission>
          }
        />
        <Route
          path="stock-adjustments"
          element={
            <RequirePermission permission="purchase.view">
              <StockAdjustmentsListPage />
            </RequirePermission>
          }
        />
        <Route
          path="stock-adjustments/create"
          element={
            <RequirePermission permission="purchase.create">
              <AddStockAdjustmentPage />
            </RequirePermission>
          }
        />
        <Route
          path="products/stock-repair"
          element={
            <RequirePermission permission="settings.manage">
              <StockRepairPage />
            </RequirePermission>
          }
        />

        {/* Step 5: Sales, POS, Cash Register & Expenses */}
        <Route
          path="cash-register/create"
          element={
            <RequirePermission permission={['pos.create', 'cash_register.view']}>
              <CashRegisterPage />
            </RequirePermission>
          }
        />
        <Route
          path="sells"
          element={
            <RequirePermission permission={['sell.view', 'pos.view']}>
              <SalesListPage />
            </RequirePermission>
          }
        />
        <Route
          path="sells/create"
          element={
            <RequirePermission permission={['sell.create', 'pos.create']}>
              <SaleFormPage />
            </RequirePermission>
          }
        />
        <Route
          path="sells/:id/edit"
          element={
            <RequirePermission permission={['sell.update', 'pos.update']}>
              <SaleFormPage />
            </RequirePermission>
          }
        />
        <Route
          path="pos"
          element={
            <RequirePermission permission={['pos.view', 'sell.view']}>
              <PosListPage />
            </RequirePermission>
          }
        />
        <Route
          path="pos/create"
          element={
            <RequirePermission permission="pos.create">
              <PosTerminalPage />
            </RequirePermission>
          }
        />
        <Route
          path="sells/drafts"
          element={
            <RequirePermission permission={['draft.view', 'sell.view']}>
              <DraftsListPage />
            </RequirePermission>
          }
        />
        <Route
          path="sells/quotations"
          element={
            <RequirePermission permission={['quotation.view', 'sell.view']}>
              <QuotationsListPage />
            </RequirePermission>
          }
        />
        <Route
          path="sell-return"
          element={
            <RequirePermission permission={['sell.view', 'pos.view']}>
              <SellReturnsListPage />
            </RequirePermission>
          }
        />
        <Route
          path="shipments"
          element={
            <RequirePermission permission={['shipment.view', 'sell.view']}>
              <ShipmentsListPage />
            </RequirePermission>
          }
        />
        <Route
          path="online-orders"
          element={
            <RequirePermission permission="sell.view">
              <OnlineOrdersPage />
            </RequirePermission>
          }
        />
        <Route
          path="discount"
          element={
            <RequirePermission permission={['sell.view', 'settings.manage']}>
              <DiscountsListPage />
            </RequirePermission>
          }
        />
        <Route
          path="import-sales"
          element={
            <RequirePermission permission="sell.create">
              <ImportSalesPage />
            </RequirePermission>
          }
        />
        <Route
          path="sales-commission-agents"
          element={
            <RequirePermission permission={['user.view', 'settings.manage']}>
              <CommissionAgentsPage />
            </RequirePermission>
          }
        />
        <Route
          path="expenses"
          element={
            <RequirePermission permission="expense.manage">
              <ExpensesListPage />
            </RequirePermission>
          }
        />
        <Route
          path="expenses/create"
          element={
            <RequirePermission permission="expense.manage">
              <ExpenseFormPage />
            </RequirePermission>
          }
        />
        <Route
          path="expense-categories"
          element={
            <RequirePermission permission="expense.manage">
              <ExpenseCategoriesPage />
            </RequirePermission>
          }
        />

        {/* Step 6: All 19 Reports */}
        <Route path="reports/profit-loss" element={<RequirePermission permission="report.view"><ProfitLossReportPage /></RequirePermission>} />
        <Route path="reports/purchase-sell" element={<RequirePermission permission="report.view"><PurchaseSellReportPage /></RequirePermission>} />
        <Route path="reports/tax-report" element={<RequirePermission permission="report.view"><TaxReportPage /></RequirePermission>} />
        <Route path="reports/customer-supplier" element={<RequirePermission permission="report.view"><CustomerSupplierReportPage /></RequirePermission>} />
        <Route path="reports/customer-group" element={<RequirePermission permission="report.view"><CustomerGroupReportPage /></RequirePermission>} />
        <Route path="reports/stock-report" element={<RequirePermission permission="report.view"><StockReportPage /></RequirePermission>} />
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

        {/* Step 7: Settings & Templates */}
        <Route path="business/settings" element={<RequirePermission permission="settings.manage"><BusinessSettingsPage /></RequirePermission>} />
        <Route path="ai-settings" element={<RequirePermission permission="settings.manage"><AiSettingsPage /></RequirePermission>} />
        <Route path="email-settings" element={<RequirePermission permission="settings.manage"><EmailSettingsPage /></RequirePermission>} />
        <Route path="invoice-schemes" element={<RequirePermission permission="settings.manage"><InvoiceSchemesAndLayoutsPage /></RequirePermission>} />
        <Route path="invoice-layouts/create" element={<RequirePermission permission="settings.manage"><InvoiceLayoutFormPage /></RequirePermission>} />
        <Route path="invoice-layouts/:id/edit" element={<RequirePermission permission="settings.manage"><InvoiceLayoutFormPage /></RequirePermission>} />
        <Route path="barcodes" element={<RequirePermission permission="settings.manage"><BarcodesListPage /></RequirePermission>} />
        <Route path="barcodes/create" element={<RequirePermission permission="settings.manage"><BarcodeFormPage /></RequirePermission>} />
        <Route path="notification-templates" element={<RequirePermission permission="settings.manage"><NotificationTemplatesPage /></RequirePermission>} />

        <Route path="*" element={<Navigate to="/home" replace />} />
      </Route>
    </Routes>
    </Suspense>
  );
}
