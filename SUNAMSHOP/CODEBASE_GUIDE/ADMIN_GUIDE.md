# `admin/` — React 19 + TypeScript ERP & POS Codebase Guide

> Complete file-by-file technical reference for the **SunamShop Admin Panel** (`https://admin.sunam.shop`, dev `http://localhost:5173`).

---

## 1. Bootstrapping, Providers & Global Infrastructure

| File | Responsibility & Key Exports |
| :--- | :--- |
| `admin/package.json` | Dependencies: `react` 19, `react-router-dom` 7, `@tanstack/react-query` v5, `@tanstack/react-table` v8, `i18next` + `react-i18next`, `lucide-react`, `pusher-js`, `jsbarcode`, `qrcode`, Tailwind CSS v4. |
| `admin/vite.config.ts` | Vite dev server on port `5173` proxying `/api` and `/uploads` to `VITE_API_PROXY_TARGET` (default `http://localhost/sunamshop-erp/server/public`). |
| `admin/public/.htaccess` | Apache/LiteSpeed rewrite fallback so deep routes (`/pos/create`, `/sells`, etc.) serve `/index.html` cleanly on reload. |
| `admin/src/main.tsx` | Mounts React root & loads global styles (`admin/src/index.css`) and i18n (`./lib/i18n`). |
| `admin/src/App.tsx` | Wraps app in `QueryClientProvider` (no retry on `401`/`403`/`404`) → `ThemeProvider` → `AuthProvider` → `ShortcutsProvider` → `BrowserRouter` → `AppRoutes`. |

### 1.1 Shared Utilities (`admin/src/lib/`)

| File | Exports & Purpose |
| :--- | :--- |
| `admin/src/lib/api.ts` | `apiRequest<T>()`, `ApiError`, `API_ORIGIN`, `API_BASE` (`/api/V1/Admin`), `getStoredToken()`/`setStoredToken()` (`sunamshop_admin_token`), `getDevApiTarget()`/`setDevApiTarget()`. Strips trailing `?`, injects `Authorization: Bearer`, retries once on proxy-dropped GET `401`, dispatches `sunamshop:unauthorized` on real `401`. |
| `admin/src/lib/auth-context.tsx` | `AuthProvider`, `useAuth()` — holds `user`, `business`, `locations`, `permissions`; runs `/auth/me`; syncs currency (`setMoneyFormatConfig`), business theme (`setTheme`/`patchTheme`), and i18n language (`bn`/`en`). |
| `admin/src/lib/permissions.tsx` | `usePermission(perm | perm[])`, `<Can permission="...">` — grants if `'*'` in `permissions` or any requested permission matches. |
| `admin/src/lib/theme-context.tsx` | `ThemeProvider`, `useTheme()`, `THEME_PRESETS` (`dark_slate`, `crisp_light`, `midnight_indigo`, `emerald_pos`) — applies CSS variables (`--ss-*`) live and persists to `sunamshop_theme_config`. |
| `admin/src/lib/shortcuts.tsx` | `ShortcutsProvider`, `DEFAULT_SHORTCUTS` (`F2`, `F9`, `F4`, `Shift+Delete`, `Alt+N`, `F3`), `formatKeyEvent()` — syncs custom shortcuts with `/api/V1/Admin/user/shortcuts.php`. |
| `admin/src/lib/formatters.ts` | `setMoneyFormatConfig()`, `formatBDT()`, `formatHeaderDate()`, `toLocalDateInput()`, `toLocalDateTimeInput()`, `formatBDDate()` — forces `Asia/Dhaka` (`+06:00`) parsing on MySQL dates. |
| `admin/src/lib/i18n.ts` | Initializes `i18next` with `admin/src/locales/bn.json` & `admin/src/locales/en.json` (`sunamshop_lang`, default `'bn'`). |
| `admin/src/lib/sales-constants.ts` | `PAYMENT_METHODS`, `DELIVERY_STATUSES`, `paymentMethodLabel()`, `deliveryStatusLabel()`, `amountInWords()`, `parseWeighingBarcode()` (EAN-13 `20..29` weighted barcodes). |
| `admin/src/lib/bd-locations.ts` | Bangladesh districts/divisions lookup helpers for contact/location forms. |

---

## 2. Layouts, Navigation & Shared UI Components

### 2.1 Shell & Navigation (`admin/src/layouts/`)

| File | Responsibility |
| :--- | :--- |
| `admin/src/layouts/navigation.ts` | Single source of truth for `NAV_SECTIONS` (`main`, `operations`, `analytics`, `system`), `SIDEBAR_MENU` (all sidebar groups/items/permissions), `SETTINGS_TAB_SHORTCUTS` (all 14 tabs), and `QUICK_LINKS` (17 dashboard shortcuts). |
| `admin/src/layouts/AdminLayout.tsx` | Responsive shell combining `AdminSidebar`, `AdminTopbar`, `AdminBreadcrumb`, `Outlet`, and global theme/shortcut modals + font scale persistence (`fs-sm` to `fs-xl`). |
| `admin/src/layouts/admin/AdminSidebar.tsx` | Collapsible & mobile drawer sidebar with hover flyouts and permission filtering (`hasPerm`). |
| `admin/src/layouts/admin/AdminTopbar.tsx` | Quick actions, language switcher (`bn`/`en`), `AdminGlobalSearch`, `AdminNotificationsMenu`, `ThemeQuickPopover`, keyboard shortcut trigger, user menu. |
| `admin/src/layouts/admin/AdminGlobalSearch.tsx` | Instant command palette across routes & settings tabs (`buildSearchEntries()`). |
| `admin/src/layouts/admin/AdminNotificationsMenu.tsx` | Hybrid real-time notifications bell: Pusher (`private-sunamshop-admin-${businessId}`, `authEndpoint: ${API_BASE}/pusher-auth.php`) + `30s` polling fallback (`refetchInterval: 30_000`, `/notifications.php`). |
| `admin/src/layouts/admin/AdminBreadcrumb.tsx` | Dynamic breadcrumbs driven by `computeBreadcrumb()`. |
| `admin/src/layouts/admin/layoutNavHelpers.ts` | `ICONS`, `FONT_SCALES`, `isRouteActive()`, `groupContainsActiveRoute()`, `computeBreadcrumb()`, `buildSearchEntries()`. |
| `admin/src/layouts/admin/ThemeQuickPopover.tsx` | Inline color/preset switcher in topbar. |

### 2.2 Routes & Guards (`admin/src/routes/`)

| File | Routes Covered |
| :--- | :--- |
| `admin/src/routes/routeGuards.tsx` | `lazyPage()` helper, `<RequireAuth>` (redirects unauthenticated users to `/login`), `<RequirePermission>` (renders inline 403 card). |
| `admin/src/routes/AppRoutes.tsx` | `/login`, `/home`, `/user/profile`, `/download-app`, `/user-guides`, `/investors`, `/investors/profit-distribution`, `/investors/agreement`, plus composed route groups. |
| `admin/src/routes/operationsRoutes.tsx` | Purchases, Purchase Returns, Stock Transfers, Stock Adjustments, Stock Repair, Cash Register Open (`/cash-register/create`), Sales, POS (`/pos`, `/pos/create`), Drafts, Quotations, Sell Returns, Shipments, Online Orders, Discounts, Offers (`/offers`), Import Sales, Commission Agents, Expenses & Expense Categories. |
| `admin/src/routes/adminAndCatalogRoutes.tsx` | Users, Roles, Business Locations + Location Settings, Contacts (`/contacts`, `/contacts/customers`, `/contacts/suppliers`, `/contacts/:id`, Customer Groups, Import Contacts), Products + Forms, Print Labels, Variations, Imports, Selling Price Groups, Units, Categories (`/taxonomies`), Brands, Warranties, Tax Rates. |
| `admin/src/routes/reportsAndSettingsRoutes.tsx` | All 20 `/reports/*` routes (`lot-report`, `profit-loss`, `stock-report`, etc.), Master Cashbook (`/cash/in`, `/cash/out`, `/cash/report` with redirects from `/account/cashbook` & `/account/cash-flow`), Payment Accounts (`/account/account`, `/account/balance-sheet`, `/account/payment-account-report`), Business Settings, AI Settings, Email Settings, Invoice Schemes/Layouts, Barcodes, Notification Templates. |

### 2.3 Reusable Components & Print Engine (`admin/src/components/`)

- **Print System (`components/print/`):**
  - `receiptTypes.ts` (`PrintLayoutMode = '80mm' | '58mm' | 'classic' | 'packing_slip'`, `PrintableSaleDetail`, `InvoiceLayoutConfig`, `resolveUploadUrl()`, `inferInitialPrintMode()`)
  - `ReceiptPrintModal.tsx` (modal wrapper + Print/PDF trigger), `ReceiptDocumentCard.tsx` (renders 80mm thermal, 58mm thermal, Classic A4 invoice, and Packing Slip with QR code, reward credit lines & free gifts), `amountToWords.ts`.
- **UI Primitives (`components/ui/` & `ShortcutSettingsModal.tsx`):**
  - `Modal.tsx`, `SelectField.tsx`, `ProductSearchBox.tsx` (barcode/name autocomplete), `LuxuryToast.tsx` (`useLuxuryToast`), `DataTableToolbar.tsx` + `dataTable/DataTablePagination.tsx` + `dataTable/tableExportUtils.ts` (`exportRowsToCsv/Excel/Pdf`, `useDataTableState`), `CsvImportPanel.tsx` + `csv/CsvInstructionsCard.tsx` + `csv/CsvQuickChecklist.tsx`.

---

## 3. Feature Modules (`admin/src/features/`) — Module & File Map

### 3.1 `auth/` & `dashboard/`
- **`features/auth/`:** `LoginPage.tsx`, `ProfilePage.tsx` (composed from `profile/EditProfileFormCard.tsx`, `ChangePasswordFormCard.tsx`, `ProfileInputField.tsx`).
- **`features/dashboard/`:** `DashboardPage.tsx` — checks `home.view`/`report.view`; **auto-redirects POS-only cashiers** (`!canHomeOrReport && (canPosCreate || canPosView)`) to `/pos/create` or `/pos`! Subcomponents in `components/`: `DashboardHeaderBar.tsx`, `DashboardKpiAndChart.tsx`, `DashboardQuickLinksCard.tsx`, `DashboardAlertTabsBar.tsx`, `DashboardAlertTables.tsx`, `dashboardTypes.ts`.

### 3.2 `pos/` & `sales/` & `offers/`
- **`features/pos/`:**
  - `CashRegisterPage.tsx` (`OpenRegisterInfo` + `CloseRegisterModal` for opening/closing drawer).
  - `PosTerminalPage.tsx` — full POS workspace orchestrated by `components/usePosTerminalData.ts` and `usePosActions.ts`, with helpers `posCartHelpers.ts` (`matchProductDiscount`, `resolveNextCart`, `computeCartSummary`), `PosTopBar.tsx`, `PosProductGrid.tsx`, `PosCartSection.tsx`, `PosTotalsBar.tsx`, `PosCheckoutModal.tsx`, `PosAuxModals.tsx`.
  - `PosListPage.tsx` + `list/PosListTable.tsx` + `posListTypes.ts`.
- **`features/sales/`:**
  - **All Sales:** `SalesListPage.tsx` + `list/SalesListFilterBar.tsx`, `SalesListTable.tsx`, `SalesBulkPrintBar.tsx`, `SaleAddPaymentModal.tsx`, `SaleDeleteConfirmModal.tsx`, `salesListTypes.ts`.
  - **Add / Edit Sale:** `SaleFormPage.tsx` + `form/useSaleForm.ts`, `SaleMetaSection.tsx`, `SaleItemsSection.tsx`, `SaleDeliverySection.tsx`, `SalePaymentSummaryCard.tsx`, `SaleQuickCustomerModal.tsx`, `saleFormTypes.ts`.
  - **Online Orders:** `OnlineOrdersPage.tsx` + `online-orders/OnlineOrderCard.tsx`, `OnlineOrderApproveModal.tsx`, `OnlineOrderActionModals.tsx`, `onlineOrdersTypes.ts`.
  - **Drafts & Quotations:** `DraftsQuotationsPages.tsx` + `drafts/DraftOrQuotationBoard.tsx` (1-click `Convert to Sale` sends `POST /sales/update?id={id}` with `{ convert_to_final: true }`), `DraftQuotationFilterBar.tsx`, `DraftQuotationKpiStrip.tsx`, `DraftQuotationTable.tsx`, `DraftQuotationDeleteModal.tsx`, `draftsQuotationsTypes.ts`.
  - **Sell Returns & Shipments:** `SellReturnsListPage.tsx`, `ShipmentsListPage.tsx` + `returns/SellReturnsFilterAndKpis.tsx`, `SellReturnsTableSection.tsx`, `CreateSellReturnModal.tsx` (locks BXGY gifts at ৳ 0 & defaults Reward Credit restore ON), `SellReturnDetailModal.tsx`, `ShipmentsFilterAndKpis.tsx`, `ShipmentsTableSection.tsx`, `returnShipmentTypes.ts`.
  - **Discounts, Import Sales & Commission Agents:** `DiscountsImportPages.tsx` + `discounts-import/DiscountsListPage.tsx`, `DiscountsFilterAndKpis.tsx`, `DiscountsTableSection.tsx`, `DiscountFormModal.tsx`, `DiscountProductPicker.tsx`, `discountsImportTypes.ts`, `ImportSalesPage.tsx`; `CommissionAgentsPage.tsx` + `agents/CommissionAgentsKpiStrip.tsx`, `CommissionAgentsTable.tsx`, `CommissionAgentFormModal.tsx`, `CommissionAgentDeleteModal.tsx`, `commissionAgentsTypes.ts`.
- **`features/offers/`:**
  - `OffersPage.tsx` hosts 4 tabs: `CouponsTab.tsx`, `BxgyTab.tsx`, `FreeDeliveryTab.tsx`, `RewardCreditsTab.tsx` (typed in `offersTypes.ts`).
  - `AdminCouponBxgyPanel.tsx` (`useAdminOfferPreview()` + UI panel) is embedded inside both POS and Sale Form for live coupon/BXGY/reward credit evaluation.

### 3.3 `purchases/`, `products/` & `stock/`
- **`features/purchases/`:**
  - `PurchasesListPage.tsx` + `list/PurchasesFilterAndKpis.tsx`, `PurchasesTableSection.tsx`, `PurchaseActionModals.tsx`, `PurchaseDetailAndMemoModals.tsx`, `purchasesListTypes.ts`.
  - `PurchaseFormPage.tsx` + `form/usePurchaseForm.ts`, `PurchaseMetaSection.tsx`, `PurchaseItemsToolbar.tsx`, `PurchaseItemsTable.tsx`, `PurchaseTotalsAndDocs.tsx`, `PurchasePaymentAndFooter.tsx`, `PurchaseQuickModals.tsx`, `purchaseFormTypes.ts`.
  - `PurchaseReturnsPage.tsx` + `returns/PurchaseReturnsListPage.tsx`, `AddPurchaseReturnPage.tsx`, `AddPurchaseReturnItemsCard.tsx`, `PurchaseReturnsModals.tsx`, `PurchaseReturnsTable.tsx`, `purchaseReturnsTypes.ts`.
- **`features/products/`:**
  - `ProductsListPage.tsx` (All Products + Stock Report tabs) + `list/ProductsAllTable.tsx`, `ProductsStockReportTab.tsx`, `ProductsListFilterAndKpis.tsx`, `ProductsDeleteModals.tsx`, `productsListTypes.tsx`.
  - `ProductFormPage.tsx` + `form/useProductForm.ts`, `ProductBasicInfoCard.tsx`, `ProductPricingMediaCard.tsx`, `ProductExtraAndComboSection.tsx` (handles `combo` item picker), `ProductField.tsx`, `productFormTypes.ts`.
  - `PrintLabelsPage.tsx` + `labels/LabelQueueCard.tsx`, `LabelSettingsCard.tsx`, `LabelPreviewGrid.tsx`, `printLabelsTypes.ts`.
  - `ProductImportsPages.tsx` + `imports/ImportProductsPage.tsx`, `ImportOpeningStockPage.tsx`, `ImportProductsDraftTable.tsx`, `ImportDraftDetailModal.tsx`, `productImportsActions.ts`, `productImportsTypes.ts`.
  - Catalog Metadata CRUD pages: `CategoriesPage.tsx` (`meta/CategoryModals.tsx`, `CategoryTableBody.tsx`), `BrandsPage.tsx`, `UnitsPage.tsx`, `VariationsPage.tsx`, `WarrantiesPage.tsx`, `SellingPriceGroupsPage.tsx`, shared in `meta/CatalogMetaShared.tsx`.
- **`features/stock/`:**
  - `StockTransfersPage.tsx` + `transfers/StockTransfersListPage.tsx`, `AddStockTransferPage.tsx`, `StockTransferItemsCard.tsx`, `StockTransfersTable.tsx`, `stockTransfersTypes.ts`.
  - `StockAdjustmentsPage.tsx` + `adjustments/StockAdjustmentsListPage.tsx`, `AddStockAdjustmentPage.tsx`, `AddStockAdjustmentItemsCard.tsx`, `StockAdjustmentsFilterAndKpis.tsx`, `StockAdjustmentsTableSection.tsx`, `stockAdjustmentsTypes.ts`.
  - `StockRepairPage.tsx` (`/products/stock-repair`).

### 3.4 `contacts/` & `expenses/`
- **`features/contacts/`:**
  - `ContactsListPage.tsx` + `list/ContactsFilterAndKpis.tsx`, `ContactsTableSection.tsx`, `ContactTableRow.tsx`, `ContactFormModal.tsx`, `ContactPayModal.tsx`, `ContactSmsModal.tsx`, `contactsListTypes.ts`.
  - `ContactViewPage.tsx` + `view/ContactViewHeaderAndKpis.tsx`, `ContactLedgerTab.tsx`, `ContactTransactionsTab.tsx`, `ContactPaymentsTab.tsx`, `ContactDocumentsTab.tsx`, `contactViewTypes.ts`.
  - `CustomerGroupsPage.tsx` + `groups/CustomerGroupsKpiStrip.tsx`, `CustomerGroupsTable.tsx`, `CustomerGroupFormModal.tsx`, `CustomerGroupDeleteModal.tsx`, `customerGroupsTypes.ts`.
  - `ImportContactsPage.tsx`.
- **`features/expenses/`:**
  - `ExpensesListPage.tsx`, `ExpenseFormPage.tsx`, `ExpenseCategoriesPage.tsx`, `types.ts` + `components/ExpenseFilterPanel.tsx`, `ExpensesListTable.tsx`, `ExpenseListModals.tsx`, `ExpenseLinesSection.tsx`, `ExpensePaymentRecurringSection.tsx`, `ExpenseCategoriesTable.tsx`, `ExpenseCategoryModals.tsx`.

### 3.5 `investors/`
- `InvestorsListPage.tsx` (100-slot board, filters, AI scan/passport buttons) + `components/InvestorsKpiHeader.tsx`, `InvestorsTable.tsx`, `InvestorTableRow.tsx`, `InvestorEntryModal.tsx`, `InvestorEntryFields.tsx`, `InvestorDetailModal.tsx`, `InvestorDetailNotesSection.tsx`, `InvestorActionModals.tsx`, `InvestorMedia.tsx`, `ShareSettingsModal.tsx`.
- `ProfitDistributionPage.tsx` + `components/ProfitDistributionTable.tsx` (Clause 6.2 `80:20`/`60:40` breakdown, lock & payouts).
- `CompanyAgreementPage.tsx` (PDF preview, summary sidebar, fullscreen, download, drag-drop upload).

### 3.6 `accounts/` (Payment Accounts & Master Cashbook)
- Payment Accounts: `ListAccountsPage.tsx`, `BalanceSheetPage.tsx`, `PaymentAccountReportPage.tsx`, `CashFlowPage.tsx`, and shared `usePaymentAccounts.tsx` (`usePaymentAccounts`, `matchPaymentAccountId`, `<PaymentAccountSelect>` — powers auto-matching across POS, Sales, Purchases, Expenses & Returns).
- Master Cashbook: `CashDirectionPage.tsx` (`/cash/in`, `/cash/out`), `MasterCashbookPage.tsx` (`/cash/report`), supported by `CashEntryModal.tsx` (transfer MFS fee presets: `No Fee 0%`, `bKash 1.85%`, `bKash 1.49%`, `Nagad 1.50%`, `Nagad 1.15%`, plus custom amount & `from_received` / `from_source` mode), `CashApprovalsTab.tsx`, `HawlatTab.tsx`, `RecurringBillsTab.tsx`, `DailyCashCloseTab.tsx`, `CashReportCharts.tsx`, `cashPrintHelpers.ts`, and `cashbookTypes.ts`.

### 3.7 `reports/` (All 20 Reports)
- Shared wrapper & table components: `ReportLayout.tsx` (`<ReportShell>`) + `components/CustomerSupplierTableSection.tsx`, `ItemsReportTable.tsx`, `PaymentMethodBadge.tsx`, `PaymentReportBase.tsx`, `PaymentReportTable.tsx`, `ProductSellSummary.tsx`, `ProductSellTable.tsx`, `ProfitLossBreakdownRow.tsx`, `ProfitLossBreakdownTable.tsx`, `ProfitLossStatementSection.tsx`, `PurchaseLineReportBase.tsx`, `PurchaseLineReportTable.tsx`, `RegisterDetailModal.tsx`, `RegisterReportTable.tsx`, `SalesRepSummary.tsx`, `SalesRepTable.tsx`, `StockAdjustmentTable.tsx`, `StockAlertTable.tsx`, `StockReportTable.tsx`, `TaxReportTableSection.tsx`.
- Pages (`20` files matching `SIDEBAR_MENU`):
  - Financial & Tax (5): `ProfitLossReportPage.tsx`, `PurchaseSellReportPage.tsx`, `TaxReportPage.tsx`, `CustomerSupplierReportPage.tsx`, `CustomerGroupReportPage.tsx`
  - Stock & Products (7): `StockReportPage.tsx`, `StockAlertReportPage.tsx`, `StockAdjustmentReportPage.tsx`, `LotReportPage.tsx`, `TrendingProductsReportPage.tsx`, `ProductEntryStockReportPage.tsx`, `ItemsReportPage.tsx`
  - Purchases & Sales (4): `ProductPurchaseReportPage.tsx`, `ProductSellReportPage.tsx`, `PurchasePaymentReportPage.tsx`, `SellPaymentReportPage.tsx`
  - Operations & Audit (4): `ExpenseReportPage.tsx`, `RegisterReportPage.tsx`, `SalesRepresentativeReportPage.tsx`, `ActivityLogReportPage.tsx`

### 3.8 `settings/` & `support/` & `common/`
- **`features/settings/`:**
  - `BusinessSettingsPage.tsx` + `business/businessSettingsConfig.tsx`, `BusinessSettingsChrome.tsx`, `BusinessProfileTab.tsx`, `BusinessProfileExtras.tsx`, `CatalogContactPurchaseTabs.tsx`, `SalePosPaymentTabs.tsx`, `SystemThemeTab.tsx`, `ExtensionsLabelsTabs.tsx`, `DemoResetSection.tsx` (14 tabs total).
  - `AiSettingsPage.tsx`.
  - `EmailSettingsPage.tsx` + `email/EmailTestCard.tsx`, `EmailLogsTable.tsx`, `emailSettingsTypes.ts`.
  - `LocationsListPage.tsx` + `LocationSettingsPage.tsx` + `locations/LocationsHeaderAndKpis.tsx`, `LocationsTableSection.tsx`, `LocationFormModal.tsx`, `locationsTypes.ts`.
  - `InvoiceSchemesAndLayoutsPage.tsx` + `InvoiceLayoutFormPage.tsx` + `invoice/InvoiceSchemesTableCard.tsx`, `InvoiceSchemeModals.tsx`, `InvoiceLayoutsTabCard.tsx`, `InvoiceLayoutFormSections.tsx`, `invoiceSettingsTypes.ts`.
  - `BarcodesAndTemplatesPages.tsx` + `barcodes-templates/BarcodesListPage.tsx`, `BarcodeFormPage.tsx`, `BarcodesTableAndModal.tsx`, `NotificationTemplatesPage.tsx`, `NotificationTemplateCard.tsx`, `barcodesTemplatesTypes.ts`.
  - `TaxRatesPage.tsx` + `tax-rates/TaxRatesHeaderAndKpis.tsx`, `TaxRatesTableSection.tsx`, `TaxGroupsTableSection.tsx`, `TaxRatesModals.tsx`, `taxRatesTypes.ts`.
  - `UsersListPage.tsx` + `users/UsersListKpiStrip.tsx`, `UsersListTable.tsx`, `UserViewModal.tsx`, `UserDeleteConfirmModal.tsx`, `usersListTypes.ts`.
  - `UserFormPage.tsx` + `userForm/UserFormBasicAndRoleSections.tsx`, `UserFormSalesAndHrmSections.tsx`, `UserFormPrimitives.tsx`.
  - `RolesListPage.tsx` + `RoleFormPage.tsx` + `roles/RolesListTable.tsx`, `RolePermissionsMatrix.tsx`, `rolesListTypes.ts`.
- **`features/support/`:**
  - `UserGuidesPage.tsx` (`/user-guides`) — renders `guides/admin-guide.md` & `guides/user-guide.md` via `guideMarkdownParser.ts`, `GuideHeaderBanner.tsx`, and `GuideArticleView.tsx`.
  - `DownloadAppPage.tsx`, `PaymentHistoryPage.tsx`, `SubscriptionPage.tsx` + `features/common/ModulePlaceholderPage.tsx`.
