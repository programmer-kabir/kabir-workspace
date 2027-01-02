export interface NavItem {
  labelKey: string;
  to?: string;
  href?: string;
  permission?: string;
  subGroup?: string;
  subGroupEn?: string;
}

export type NavSectionId = 'main' | 'operations' | 'analytics' | 'system';

export interface NavGroup {
  id: string;
  section: NavSectionId;
  labelKey: string;
  icon: string;
  to?: string;
  permission?: string;
  items?: NavItem[];
}

export const NAV_SECTIONS: { id: NavSectionId; labelBn: string; labelEn: string }[] = [
  { id: 'main', labelBn: 'প্রধান', labelEn: 'MAIN' },
  { id: 'operations', labelBn: 'ব্যবসা পরিচালনা', labelEn: 'OPERATIONS' },
  { id: 'analytics', labelBn: 'অ্যানালিটিক্স', labelEn: 'INSIGHTS' },
  { id: 'system', labelBn: 'প্রশাসন ও সেটিংস', labelEn: 'ADMINISTRATION' },
];

export const SIDEBAR_MENU: NavGroup[] = [
  {
    id: 'dashboard',
    section: 'main',
    labelKey: 'menu.dashboard',
    icon: 'LayoutDashboard',
    to: '/home',
    permission: 'home.view',
  },
  {
    id: 'pos_terminal',
    section: 'main',
    labelKey: 'menu.pos_mode',
    icon: 'MonitorSmartphone',
    to: '/pos/create',
    permission: 'pos.create',
  },
  {
    id: 'sales',
    section: 'operations',
    labelKey: 'menu.sales',
    icon: 'ShoppingCart',
    items: [
      { labelKey: 'menu.all_sales', to: '/sells', permission: 'sell.view', subGroup: 'বিক্রয়', subGroupEn: 'Sales' },
      { labelKey: 'menu.online_orders', to: '/online-orders', permission: 'sell.view', subGroup: 'বিক্রয়', subGroupEn: 'Sales' },
      { labelKey: 'menu.add_sale', to: '/sells/create', permission: 'sell.create', subGroup: 'বিক্রয়', subGroupEn: 'Sales' },
      { labelKey: 'menu.list_pos', to: '/pos', permission: 'pos.view', subGroup: 'POS', subGroupEn: 'POS' },
      { labelKey: 'menu.pos_mode', to: '/pos/create', permission: 'pos.create', subGroup: 'POS', subGroupEn: 'POS' },
      { labelKey: 'menu.drafts', to: '/sells/drafts', permission: 'draft.view', subGroup: 'ড্রাফট ও কোটেশন', subGroupEn: 'Drafts & Quotations' },
      { labelKey: 'menu.add_draft', to: '/sells/create?status=draft', permission: 'sell.create', subGroup: 'ড্রাফট ও কোটেশন', subGroupEn: 'Drafts & Quotations' },
      { labelKey: 'menu.quotations', to: '/sells/quotations', permission: 'quotation.view', subGroup: 'ড্রাফট ও কোটেশন', subGroupEn: 'Drafts & Quotations' },
      { labelKey: 'menu.add_quotation', to: '/sells/create?status=quotation', permission: 'sell.create', subGroup: 'ড্রাফট ও কোটেশন', subGroupEn: 'Drafts & Quotations' },
      { labelKey: 'menu.sell_returns', to: '/sell-return', permission: 'sell.view', subGroup: 'ফেরত ও অন্যান্য', subGroupEn: 'Returns & Others' },
      { labelKey: 'menu.shipments', to: '/shipments', permission: 'shipment.view', subGroup: 'ফেরত ও অন্যান্য', subGroupEn: 'Returns & Others' },
      { labelKey: 'menu.discounts', to: '/discount', permission: 'sell.update', subGroup: 'ফেরত ও অন্যান্য', subGroupEn: 'Returns & Others' },
      { labelKey: 'menu.offers', to: '/offers', permission: 'sell.view', subGroup: 'ফেরত ও অন্যান্য', subGroupEn: 'Returns & Others' },
      { labelKey: 'menu.import_sales', to: '/import-sales', permission: 'sell.create', subGroup: 'ফেরত ও অন্যান্য', subGroupEn: 'Returns & Others' },
    ],
  },
  {
    id: 'purchases',
    section: 'operations',
    labelKey: 'menu.purchases',
    icon: 'ShoppingBag',
    items: [
      { labelKey: 'menu.list_purchases', to: '/purchases', permission: 'purchase.view' },
      { labelKey: 'menu.add_purchase', to: '/purchases/create', permission: 'purchase.create' },
      { labelKey: 'menu.purchase_returns', to: '/purchase-return', permission: 'purchase.view' },
    ],
  },
  {
    id: 'products',
    section: 'operations',
    labelKey: 'menu.products',
    icon: 'Package',
    items: [
      { labelKey: 'menu.products_list', to: '/products', permission: 'product.view', subGroup: 'ক্যাটালগ', subGroupEn: 'Catalog' },
      { labelKey: 'menu.add_product', to: '/products/create', permission: 'product.create', subGroup: 'ক্যাটালগ', subGroupEn: 'Catalog' },
      { labelKey: 'menu.print_labels', to: '/labels/show', permission: 'product.view', subGroup: 'ক্যাটালগ', subGroupEn: 'Catalog' },
      { labelKey: 'menu.import_products', to: '/import-products', permission: 'product.create', subGroup: 'ইমপোর্ট', subGroupEn: 'Imports' },
      { labelKey: 'menu.import_opening_stock', to: '/import-opening-stock', permission: 'product.create', subGroup: 'ইমপোর্ট', subGroupEn: 'Imports' },
      { labelKey: 'menu.categories', to: '/taxonomies?type=product', permission: 'category.manage', subGroup: 'সেটআপ ও অ্যাট্রিবিউট', subGroupEn: 'Setup & Attributes' },
      { labelKey: 'menu.brands', to: '/brands', permission: 'brand.manage', subGroup: 'সেটআপ ও অ্যাট্রিবিউট', subGroupEn: 'Setup & Attributes' },
      { labelKey: 'menu.units', to: '/units', permission: 'unit.manage', subGroup: 'সেটআপ ও অ্যাট্রিবিউট', subGroupEn: 'Setup & Attributes' },
      { labelKey: 'menu.variations', to: '/variation-templates', permission: 'product.view', subGroup: 'সেটআপ ও অ্যাট্রিবিউট', subGroupEn: 'Setup & Attributes' },
      { labelKey: 'menu.warranties', to: '/warranties', permission: 'product.view', subGroup: 'সেটআপ ও অ্যাট্রিবিউট', subGroupEn: 'Setup & Attributes' },
      { labelKey: 'menu.selling_price_groups', to: '/selling-price-group', permission: 'selling_price_group.view', subGroup: 'সেটআপ ও অ্যাট্রিবিউট', subGroupEn: 'Setup & Attributes' },
    ],
  },
  {
    id: 'stock_management',
    section: 'operations',
    labelKey: 'menu.stock_management',
    icon: 'ArrowLeftRight',
    items: [
      { labelKey: 'menu.list_transfers', to: '/stock-transfers', permission: 'purchase.view', subGroup: 'স্টক ট্রান্সফার', subGroupEn: 'Stock Transfers' },
      { labelKey: 'menu.add_transfer', to: '/stock-transfers/create', permission: 'purchase.create', subGroup: 'স্টক ট্রান্সফার', subGroupEn: 'Stock Transfers' },
      { labelKey: 'menu.list_adjustments', to: '/stock-adjustments', permission: 'purchase.view', subGroup: 'স্টক অ্যাডজাস্টমেন্ট', subGroupEn: 'Stock Adjustments' },
      { labelKey: 'menu.add_adjustment', to: '/stock-adjustments/create', permission: 'purchase.create', subGroup: 'স্টক অ্যাডজাস্টমেন্ট', subGroupEn: 'Stock Adjustments' },
      { labelKey: 'menu.stock_repair', to: '/products/stock-repair', permission: 'settings.manage', subGroup: 'রিপেয়ার', subGroupEn: 'Repair' },
    ],
  },
  {
    id: 'contacts',
    section: 'operations',
    labelKey: 'menu.contacts',
    icon: 'Users',
    items: [
      { labelKey: 'menu.customers', to: '/contacts?type=customer', permission: 'customer.view' },
      { labelKey: 'menu.suppliers', to: '/contacts?type=supplier', permission: 'supplier.view' },
      { labelKey: 'menu.customer_groups', to: '/customer-group', permission: 'customer.view' },
      { labelKey: 'menu.import_contacts', to: '/contacts/import', permission: 'customer.create' },
    ],
  },
  {
    id: 'expenses',
    section: 'operations',
    labelKey: 'menu.expenses',
    icon: 'Wallet',
    items: [
      { labelKey: 'menu.list_expenses', to: '/expenses', permission: 'expense.manage' },
      { labelKey: 'menu.add_expense', to: '/expenses/create', permission: 'expense.manage' },
      { labelKey: 'menu.expense_categories', to: '/expense-categories', permission: 'expense.manage' },
    ],
  },
  {
    id: 'investors',
    section: 'operations',
    labelKey: 'menu.investors',
    icon: 'Landmark',
    items: [
      { labelKey: 'menu.investors', to: '/investors', permission: 'investor.view' },
      { labelKey: 'menu.profit_distribution', to: '/investors/profit-distribution', permission: 'investor.view' },
      { labelKey: 'menu.company_agreement', to: '/investors/agreement', permission: 'agreement.view' },
    ],
  },
  {
    id: 'cash',
    section: 'operations',
    labelKey: 'menu.cash',
    icon: 'Coins',
    permission: 'account.view',
    items: [
      { labelKey: 'menu.cash_in', to: '/cash/in', permission: 'account.view' },
      { labelKey: 'menu.cash_out', to: '/cash/out', permission: 'account.view' },
      { labelKey: 'menu.cash_report', to: '/cash/report', permission: 'account.view' },
    ],
  },
  {
    id: 'payment_accounts',
    section: 'analytics',
    labelKey: 'menu.payment_accounts',
    icon: 'Wallet',
    permission: 'account.view',
    items: [
      { labelKey: 'menu.acc_list', to: '/account/account', permission: 'account.view' },
      { labelKey: 'menu.acc_balance_sheet', to: '/account/balance-sheet', permission: 'account.view' },
      { labelKey: 'menu.acc_payment_report', to: '/account/payment-account-report', permission: 'account.view' },
    ],
  },
  {
    id: 'reports',
    section: 'analytics',
    labelKey: 'menu.reports',
    icon: 'BarChart3',
    permission: 'report.view',
    items: [
      { labelKey: 'menu.rep_profit_loss', to: '/reports/profit-loss', permission: 'report.view', subGroup: 'আর্থিক ও ট্যাক্স', subGroupEn: 'Financial & Tax' },
      { labelKey: 'menu.rep_purchase_sell', to: '/reports/purchase-sell', permission: 'report.view', subGroup: 'আর্থিক ও ট্যাক্স', subGroupEn: 'Financial & Tax' },
      { labelKey: 'menu.rep_tax', to: '/reports/tax-report', permission: 'report.view', subGroup: 'আর্থিক ও ট্যাক্স', subGroupEn: 'Financial & Tax' },
      { labelKey: 'menu.rep_customer_supplier', to: '/reports/customer-supplier', permission: 'report.view', subGroup: 'আর্থিক ও ট্যাক্স', subGroupEn: 'Financial & Tax' },
      { labelKey: 'menu.rep_customer_group', to: '/reports/customer-group', permission: 'report.view', subGroup: 'আর্থিক ও ট্যাক্স', subGroupEn: 'Financial & Tax' },
      { labelKey: 'menu.rep_stock', to: '/reports/stock-report', permission: 'report.view', subGroup: 'স্টক ও পণ্য', subGroupEn: 'Stock & Products' },
      { labelKey: 'menu.rep_stock_alert', to: '/reports/product-stock-alert', permission: 'report.view', subGroup: 'স্টক ও পণ্য', subGroupEn: 'Stock & Products' },
      { labelKey: 'menu.rep_stock_adj', to: '/reports/stock-adjustment-report', permission: 'report.view', subGroup: 'স্টক ও পণ্য', subGroupEn: 'Stock & Products' },
      { labelKey: 'menu.rep_lot', to: '/reports/lot-report', permission: 'report.view', subGroup: 'স্টক ও পণ্য', subGroupEn: 'Stock & Products' },
      { labelKey: 'menu.rep_trending', to: '/reports/trending-products', permission: 'report.view', subGroup: 'স্টক ও পণ্য', subGroupEn: 'Stock & Products' },
      { labelKey: 'menu.rep_entry_stock', to: '/reports/product-entry-stock-report', permission: 'report.view', subGroup: 'স্টক ও পণ্য', subGroupEn: 'Stock & Products' },
      { labelKey: 'menu.rep_items', to: '/reports/items-report', permission: 'report.view', subGroup: 'স্টক ও পণ্য', subGroupEn: 'Stock & Products' },
      { labelKey: 'menu.rep_product_purchase', to: '/reports/product-purchase-report', permission: 'report.view', subGroup: 'ক্রয় ও বিক্রয়', subGroupEn: 'Purchases & Sales' },
      { labelKey: 'menu.rep_product_sell', to: '/reports/product-sell-report', permission: 'report.view', subGroup: 'ক্রয় ও বিক্রয়', subGroupEn: 'Purchases & Sales' },
      { labelKey: 'menu.rep_purchase_payment', to: '/reports/purchase-payment-report', permission: 'report.view', subGroup: 'ক্রয় ও বিক্রয়', subGroupEn: 'Purchases & Sales' },
      { labelKey: 'menu.rep_sell_payment', to: '/reports/sell-payment-report', permission: 'report.view', subGroup: 'ক্রয় ও বিক্রয়', subGroupEn: 'Purchases & Sales' },
      { labelKey: 'menu.rep_expense', to: '/reports/expense-report', permission: 'report.view', subGroup: 'অপারেশনস ও অডিট', subGroupEn: 'Operations & Audit' },
      { labelKey: 'menu.rep_register', to: '/reports/register-report', permission: 'report.view', subGroup: 'অপারেশনস ও অডিট', subGroupEn: 'Operations & Audit' },
      { labelKey: 'menu.rep_sales_rep', to: '/reports/sales-representative-report', permission: 'report.view', subGroup: 'অপারেশনস ও অডিট', subGroupEn: 'Operations & Audit' },
      { labelKey: 'menu.rep_activity_log', to: '/reports/activity-log', permission: 'report.view', subGroup: 'অপারেশনস ও অডিট', subGroupEn: 'Operations & Audit' },
    ],
  },
  {
    id: 'settings',
    section: 'system',
    labelKey: 'menu.settings',
    icon: 'Settings',
    items: [
      { labelKey: 'menu.business_settings', to: '/business/settings', permission: 'settings.manage', subGroup: 'সিস্টেম কনফিগারেশন', subGroupEn: 'System Configuration' },
      { labelKey: 'menu.ai_settings', to: '/ai-settings', permission: 'settings.manage', subGroup: 'সিস্টেম কনফিগারেশন', subGroupEn: 'System Configuration' },
      { labelKey: 'menu.email_settings', to: '/email-settings', permission: 'settings.manage', subGroup: 'সিস্টেম কনফিগারেশন', subGroupEn: 'System Configuration' },
      { labelKey: 'menu.business_locations', to: '/business-location', permission: 'settings.manage', subGroup: 'সিস্টেম কনফিগারেশন', subGroupEn: 'System Configuration' },
      { labelKey: 'menu.invoice_settings', to: '/invoice-schemes', permission: 'settings.manage', subGroup: 'সিস্টেম কনফিগারেশন', subGroupEn: 'System Configuration' },
      { labelKey: 'menu.barcode_settings', to: '/barcodes', permission: 'settings.manage', subGroup: 'সিস্টেম কনফিগারেশন', subGroupEn: 'System Configuration' },
      { labelKey: 'menu.notification_templates', to: '/notification-templates', permission: 'settings.manage', subGroup: 'সিস্টেম কনফিগারেশন', subGroupEn: 'System Configuration' },
      { labelKey: 'menu.tax_rates', to: '/tax-rates', permission: 'tax_rate.manage', subGroup: 'সিস্টেম কনফিগারেশন', subGroupEn: 'System Configuration' },
      { labelKey: 'menu.users', to: '/users', permission: 'user.view', subGroup: 'ইউজার ও অ্যাক্সেস', subGroupEn: 'Users & Access' },
      { labelKey: 'menu.roles', to: '/roles', permission: 'role.view', subGroup: 'ইউজার ও অ্যাক্সেস', subGroupEn: 'Users & Access' },
      { labelKey: 'menu.commission_agents', to: '/sales-commission-agents', permission: 'user.view', subGroup: 'ইউজার ও অ্যাক্সেস', subGroupEn: 'Users & Access' },
    ],
  },
  {
    id: 'user_guides',
    section: 'system',
    labelKey: 'menu.user_guides',
    icon: 'BookOpen',
    to: '/user-guides',
  },
];

export const SETTINGS_TAB_SHORTCUTS: { tab: string; label: string; keywords: string }[] = [
  { tab: 'business', label: '১. ব্যবসা (Business Info & Currency)', keywords: 'business name logo currency date format edit days' },
  { tab: 'tax', label: '২. ট্যাক্স (Tax Rates)', keywords: 'tax vat gst' },
  { tab: 'product', label: '৩. পণ্য (Product Settings)', keywords: 'sku unit brand category expiry warranty image' },
  { tab: 'contact', label: '৪. কন্টাক্ট (Credit Limit)', keywords: 'contact customer credit limit' },
  { tab: 'sale', label: '৫. বিক্রয় (Sale & Overselling)', keywords: 'sale discount overselling commission stripe razorpay' },
  { tab: 'pos', label: '৬. POS Mode (POS Shortcuts & Toggles)', keywords: 'pos keyboard shortcut weighing scale draft suspend' },
  { tab: 'purchase', label: '৭. ক্রয় (Purchase Settings)', keywords: 'purchase lot status price' },
  { tab: 'payment', label: '৮. পেমেন্ট (Cash Denominations)', keywords: 'payment cash denomination' },
  { tab: 'dashboard', label: '৯. ড্যাশবোর্ড (Expiry Alert Days)', keywords: 'dashboard alert expiry' },
  { tab: 'system', label: '১০. সিস্টেম ও থিম (System & Theme Colors)', keywords: 'system theme color sidebar layout text palette dark light' },
  { tab: 'prefixes', label: '১১. Prefixes (Invoice & Ref Prefixes)', keywords: 'prefix po sp invoice draft' },
  { tab: 'reward_points', label: '১২. Reward Points', keywords: 'reward points loyalty redeem' },
  { tab: 'modules', label: '১৩. Modules (Enable/Disable PIN)', keywords: 'module enable disable pin lock' },
  { tab: 'custom_labels', label: '১৪. Custom Labels', keywords: 'custom label field payment contact product' },
];

export interface QuickLinkItem {
  labelBn: string;
  labelEn: string;
  to: string;
  icon: string;
  badgeClass: string;
  permission?: string | string[];
}

export const QUICK_LINKS: QuickLinkItem[] = [
  { labelBn: 'কন্টাক্ট', labelEn: 'Contacts', to: '/contacts?type=customer', icon: 'Users', badgeClass: 'bg-blue-500 text-white', permission: ['customer.view', 'supplier.view'] },
  { labelBn: 'বাকি টাকার রিপোর্ট', labelEn: 'Customer & Supplier Dues', to: '/reports/customer-supplier', icon: 'FileText', badgeClass: 'bg-rose-500 text-white', permission: 'report.view' },
  { labelBn: 'পণ্যের তালিকা', labelEn: 'Product List', to: '/products', icon: 'Package', badgeClass: 'bg-emerald-500 text-white', permission: 'product.view' },
  { labelBn: 'বারকোড / লেবেল প্রিন্ট', labelEn: 'Print Barcode Labels', to: '/labels/show', icon: 'Tag', badgeClass: 'bg-violet-500 text-white', permission: 'product.view' },
  { labelBn: 'ক্রয় Add', labelEn: 'Add Purchase', to: '/purchases/create', icon: 'ShoppingBag', badgeClass: 'bg-amber-500 text-white', permission: 'purchase.create' },
  { labelBn: 'বিক্রি করুন-POS Mode', labelEn: 'POS Mode', to: '/pos/create', icon: 'ShoppingCart', badgeClass: 'bg-teal-500 text-white', permission: 'pos.create' },
  { labelBn: 'ইনভয়েস লিস্ট', labelEn: 'Sales / Invoice List', to: '/sells', icon: 'Receipt', badgeClass: 'bg-indigo-500 text-white', permission: ['sell.view', 'pos.view'] },
  { labelBn: 'স্টক রিপোর্ট', labelEn: 'Stock Report', to: '/reports/stock-report', icon: 'Layers', badgeClass: 'bg-cyan-600 text-white', permission: 'report.view' },
  { labelBn: 'খরচ', labelEn: 'Expenses', to: '/expenses', icon: 'Wallet', badgeClass: 'bg-sky-500 text-white', permission: 'expense.manage' },
  { labelBn: 'প্রোডাক্ট Add', labelEn: 'Add Product', to: '/products/create', icon: 'PlusSquare', badgeClass: 'bg-lime-600 text-white', permission: 'product.create' },
  { labelBn: 'ড্যামেজ / স্টক অ্যাডজাস্ট', labelEn: 'Stock Adjustment', to: '/stock-adjustments/create', icon: 'SlidersHorizontal', badgeClass: 'bg-orange-500 text-white', permission: 'purchase.create' },
  { labelBn: 'পেমেন্ট রিপোর্ট', labelEn: 'Sell Payment Report', to: '/reports/sell-payment-report', icon: 'DollarSign', badgeClass: 'bg-pink-500 text-white', permission: 'report.view' },
  { labelBn: 'পণ্য ক্রয় রিপোর্ট', labelEn: 'Product Purchase Report', to: '/reports/product-purchase-report', icon: 'ClipboardList', badgeClass: 'bg-yellow-600 text-white', permission: 'report.view' },
  { labelBn: 'পণ্য বিক্রয় রিপোর্ট', labelEn: 'Product Sell Report', to: '/reports/product-sell-report', icon: 'BarChart3', badgeClass: 'bg-fuchsia-500 text-white', permission: 'report.view' },
  { labelBn: 'লাভ / লোকসান রিপোর্ট', labelEn: 'Profit & Loss Report', to: '/reports/profit-loss', icon: 'TrendingUp', badgeClass: 'bg-emerald-600 text-white', permission: 'report.view' },
  { labelBn: 'প্রোডাক্ট স্টক ট্রান্সফার', labelEn: 'Stock Transfer', to: '/stock-transfers/create', icon: 'ArrowLeftRight', badgeClass: 'bg-purple-600 text-white', permission: 'purchase.create' },
  { labelBn: 'কম স্টক', labelEn: 'Low Stock Alert', to: '/reports/product-stock-alert', icon: 'AlertTriangle', badgeClass: 'bg-red-500 text-white', permission: ['report.view', 'product.view', 'home.view'] },
];
