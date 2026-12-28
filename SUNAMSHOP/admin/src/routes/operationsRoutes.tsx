import { Route } from 'react-router-dom';
import { lazyPage, RequirePermission } from './routeGuards';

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
const SellReturnsListPage = lazyPage(() => import('../features/sales/SellReturnsListPage'), 'SellReturnsListPage');
const ShipmentsListPage = lazyPage(() => import('../features/sales/ShipmentsListPage'), 'ShipmentsListPage');
const OnlineOrdersPage = lazyPage(() => import('../features/sales/OnlineOrdersPage'), 'OnlineOrdersPage');
const DiscountsListPage = lazyPage(() => import('../features/sales/DiscountsImportPages'), 'DiscountsListPage');
const OffersPage = lazyPage(() => import('../features/offers/OffersPage'), 'OffersPage');
const ImportSalesPage = lazyPage(() => import('../features/sales/DiscountsImportPages'), 'ImportSalesPage');
const CommissionAgentsPage = lazyPage(() => import('../features/sales/CommissionAgentsPage'), 'CommissionAgentsPage');
const ExpenseCategoriesPage = lazyPage(() => import('../features/expenses/ExpenseCategoriesPage'), 'ExpenseCategoriesPage');
const ExpenseFormPage = lazyPage(() => import('../features/expenses/ExpenseFormPage'), 'ExpenseFormPage');
const ExpensesListPage = lazyPage(() => import('../features/expenses/ExpensesListPage'), 'ExpensesListPage');

export function renderOperationsRoutes() {
  return (
    <>
      <Route path="purchases" element={<RequirePermission permission="purchase.view"><PurchasesListPage /></RequirePermission>} />
      <Route path="purchases/create" element={<RequirePermission permission="purchase.create"><PurchaseFormPage /></RequirePermission>} />
      <Route path="purchases/:id/edit" element={<RequirePermission permission="purchase.update"><PurchaseFormPage /></RequirePermission>} />
      <Route path="purchase-return" element={<RequirePermission permission="purchase.view"><PurchaseReturnsListPage /></RequirePermission>} />
      <Route path="purchase-return/create" element={<RequirePermission permission="purchase.create"><AddPurchaseReturnPage /></RequirePermission>} />
      <Route path="stock-transfers" element={<RequirePermission permission="purchase.view"><StockTransfersListPage /></RequirePermission>} />
      <Route path="stock-transfers/create" element={<RequirePermission permission="purchase.create"><AddStockTransferPage /></RequirePermission>} />
      <Route path="stock-adjustments" element={<RequirePermission permission="purchase.view"><StockAdjustmentsListPage /></RequirePermission>} />
      <Route path="stock-adjustments/create" element={<RequirePermission permission="purchase.create"><AddStockAdjustmentPage /></RequirePermission>} />
      <Route path="products/stock-repair" element={<RequirePermission permission="settings.manage"><StockRepairPage /></RequirePermission>} />

      <Route path="cash-register/create" element={<RequirePermission permission={['pos.create', 'cash_register.view']}><CashRegisterPage /></RequirePermission>} />
      <Route path="sells" element={<RequirePermission permission={['sell.view', 'pos.view']}><SalesListPage /></RequirePermission>} />
      <Route path="sells/create" element={<RequirePermission permission={['sell.create', 'pos.create']}><SaleFormPage /></RequirePermission>} />
      <Route path="sells/:id/edit" element={<RequirePermission permission={['sell.update', 'pos.update']}><SaleFormPage /></RequirePermission>} />
      <Route path="pos" element={<RequirePermission permission={['pos.view', 'sell.view']}><PosListPage /></RequirePermission>} />
      <Route path="pos/create" element={<RequirePermission permission="pos.create"><PosTerminalPage /></RequirePermission>} />
      <Route path="sells/drafts" element={<RequirePermission permission={['draft.view', 'sell.view']}><DraftsListPage /></RequirePermission>} />
      <Route path="sells/quotations" element={<RequirePermission permission={['quotation.view', 'sell.view']}><QuotationsListPage /></RequirePermission>} />
      <Route path="sell-return" element={<RequirePermission permission={['sell.view', 'pos.view']}><SellReturnsListPage /></RequirePermission>} />
      <Route path="shipments" element={<RequirePermission permission={['shipment.view', 'sell.view']}><ShipmentsListPage /></RequirePermission>} />
      <Route path="online-orders" element={<RequirePermission permission="sell.view"><OnlineOrdersPage /></RequirePermission>} />
      <Route path="discount" element={<RequirePermission permission={['sell.view', 'settings.manage']}><DiscountsListPage /></RequirePermission>} />
      <Route path="offers" element={<RequirePermission permission={['sell.view', 'settings.manage']}><OffersPage /></RequirePermission>} />
      <Route path="import-sales" element={<RequirePermission permission="sell.create"><ImportSalesPage /></RequirePermission>} />
      <Route path="sales-commission-agents" element={<RequirePermission permission={['user.view', 'settings.manage']}><CommissionAgentsPage /></RequirePermission>} />
      <Route path="expenses" element={<RequirePermission permission="expense.manage"><ExpensesListPage /></RequirePermission>} />
      <Route path="expenses/create" element={<RequirePermission permission="expense.manage"><ExpenseFormPage /></RequirePermission>} />
      <Route path="expense-categories" element={<RequirePermission permission="expense.manage"><ExpenseCategoriesPage /></RequirePermission>} />
    </>
  );
}
