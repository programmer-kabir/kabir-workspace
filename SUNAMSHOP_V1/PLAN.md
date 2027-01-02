# Project Plan: **SunamShop ERP** (`admin/` + `user/` + `server/` with `server/database/sunamshop_db.sql`)

> **Project Name:** **SunamShop ERP**  
> **Frontend Stack:** **React + Vite + TypeScript + Tailwind CSS**  
> **Local Server Stack:** **XAMPP** (Apache + PHP 8.x + MySQL / phpMyAdmin)  
> **Active Scope (Phase 1):** **Sunam Shop Admin Panel (`admin/`)** + **Unified Server (`server/` → `server/api/V1/Admin/<module>/*.php`)** + **Single DB File (`server/database/sunamshop_db.sql`)**  
> **Reserved Future Scope (Phase 2):** **Sunam Shop User Panel (`user/`)** + `server/api/V1/User/<module>/*.php` inside the same `server/`  
> **100% Feature Parity Reference:** Derived microscopically from [README.md](./README.md) (`pro11.ssbd.site` / Sohoz Software V5.0)

---

## 1. Core Architecture & Design Goals

1. **One Unified `server/` Folder (Database + Admin APIs + Future User APIs Together):**
   - Alada backend ba alada root `database/` folder na baniye shob backend jinish ekta **`server/`** folder-er vitorei thakbe।
   - **`server/database/sunamshop_db.sql`** file-ta `server/` er vitorei thakbe, jate server + DB eksathe pawa jay ebong XAMPP phpMyAdmin diye 1 click-e import kora jay।
   - Endpoint PHP file-gulo clean module folder hishebe **`server/api/V1/Admin/<module>/`** (ebong future-er jonno **`server/api/V1/User/<module>/`**) e thakbe—jate ek nojorei bojha jay konta Admin-er kon module-er PHP ar konta User-er PHP:
     - `admin/` calls → `/api/V1/Admin/<module>/<action>.php` (`server/api/V1/Admin/<module>/*.php`, Phase 1 — active now)
     - `user/` calls → `/api/V1/User/<module>/<action>.php` (`server/api/V1/User/<module>/*.php`, Phase 2 — reserved, same Models & `sunamshop_db`)
2. **One Ready-to-Import Database File (`server/database/sunamshop_db.sql`):**
   - Puro MySQL schema (`InnoDB`, `utf8mb4_unicode_ci` — Bangla + English full support) + initial seed data (`সুনামশপ BL0001`, `S066`, `admin@sunamshop`, `Admin` & `Cashier` role permissions, `Walk-In Customer CO0001`, `Pieces` unit, `Default` invoice scheme/layout) ekta single **`server/database/sunamshop_db.sql`** file-e thakbe।
3. **Admin-First, Role-Extensible RBAC (29 Permission Groups):**
   - Phase 1 e shudhu **`Admin`** role-er jonno shob screen o `server/api/V1/Admin/` PHP API build hobe।
   - Prottek API endpoint `AuthMiddleware` + `PermissionMiddleware` diye protected thakbe—tai pore **`Cashier` (`ক্যাশিয়ার`)** ba onno role add korle kono notun panel banate hobe na; Admin Panel-er `/roles` theke permission tick korlei same `admin/` panel-e tara login kore nijer allowed screens (e.g., POS Mode & Cash Register) use korte parbe।
4. **Tailwind CSS + Clean React UI (Zero Legacy jQuery Bugs):**
   - Puro frontend **Tailwind CSS** + reusable UI components + **TanStack Table** diye build hobe, jate original site-er jQuery/DataTables crash (`/reports/stock-adjustment-report`) na hoy ebong consistent `bn`/`en` UI + `80mm`/`58mm`/A4 print support thake।

---

## 2. Upgraded Folder Structure (`sunamshop-erp`)

```text
sunamshop-erp/                         # Can sit directly inside C:\xampp\htdocs\sunamshop-erp
├── README.md                          # Microscopic audit of pro11.ssbd.site (70+ pages, all modals/tabs/reports)
├── PLAN.md                            # Master plan, XAMPP setup, folder structure, step-by-step scope & phase goals
│
├── server/                            # [UNIFIED PHP BACKEND + DATABASE — XAMPP Apache + PHP 8.x + MySQL]
│   ├── database/                      # Database inside server/ so everything is in one place
│   │   ├── sunamshop_db.sql           # [SINGLE DB FILE] Full MySQL schema + seed data (phpMyAdmin ready)
│   │   └── schema-notes.md            # ERD & table/column reference
│   │
│   ├── api/
│   │   └── V1/
│   │       ├── Admin/                 # [PHASE 1 ACTIVE] Module-wise folders for all Admin Panel PHP files
│   │       │   ├── auth/              # login.php, logout.php, me.php, profile.php, change-password.php, language.php
│   │       │   ├── dashboard/         # totals.php, sales-chart.php, stock-alert.php, purchase-dues.php, sales-dues.php, stock-expiry.php, quotations.php
│   │       │   ├── contacts/          # list.php, show.php, create.php, update.php, delete.php, ledger.php, send-sms.php, import.php, groups.php
│   │       │   ├── products/          # list.php, stock-summary.php, show.php, create.php, update.php, delete.php, bulk-action.php, labels.php, import.php, opening-stock.php, units.php, categories.php, brands.php, variations.php, warranties.php, price-groups.php, price-group-io.php
│   │       │   ├── purchases/         # list.php, show.php, create.php, update.php, delete.php, returns.php, return-create.php
│   │       │   ├── sales/             # list.php, show.php, create.php, update.php, delete.php, drafts.php, quotations.php, returns.php, shipments.php, discounts.php, import.php, print-bulk.php
│   │       │   ├── pos/               # list.php, create.php, receipt.php, register-status.php, open-register.php, close-register.php
│   │       │   ├── stock/             # transfers.php, transfer-create.php, adjustments.php, adjustment-create.php, repair.php
│   │       │   ├── expenses/          # list.php, create.php, update.php, delete.php, categories.php
│   │       │   ├── reports/           # profit-loss.php, purchase-sell.php, tax.php, customer-supplier.php, customer-group.php, stock.php, stock-adjustment.php, trending-products.php, product-entry-stock.php, items.php, product-purchase.php, product-sell.php, purchase-payment.php, sell-payment.php, expense.php, register.php, sales-representative.php, activity-log.php, stock-alert.php
│   │       │   └── settings/          # business.php, unlock-modules.php, locations.php, location-settings.php, invoice-schemes.php, invoice-layouts.php, barcodes.php, notification-templates.php, users.php, roles.php, commission-agents.php, tax-rates.php, payment-history.php, support-links.php
│   │       │
│   │       └── User/                  # [PHASE 2 RESERVED] Module-wise folders for future Sunam Shop User Panel
│   │           └── .gitkeep
│   │
│   ├── core/                          # Shared PHP core (used by BOTH api/V1/Admin & api/V1/User)
│   │   ├── Config.php                 # DB (127.0.0.1:3306, sunamshop_db), CORS, App & Auth config
│   │   ├── Database.php               # PDO MySQL connection + transaction & row-lock helpers
│   │   ├── Router.php                 # Clean routing for /api/V1/Admin/* & /api/V1/User/*
│   │   ├── Response.php               # Consistent JSON success/error/pagination envelope
│   │   ├── Middleware/
│   │   │   ├── AuthMiddleware.php     # Token/Session verification (Admin & User guards)
│   │   │   └── PermissionMiddleware.php # Extensible 29-group RBAC check (Admin now; Cashier/others later)
│   │   ├── Models/                    # Shared Models (Business, Location, User, Role, Contact, Product, Transaction, Register, Expense)
│   │   └── Services/                  # Shared logic (FIFO StockService, LedgerService, InvoiceService, SmsService, ImportExportService, ReportService)
│   │
│   ├── public/
│   │   ├── index.php                  # Single entry point (dispatches /api/V1/Admin/* & /api/V1/User/*)
│   │   ├── .htaccess                  # Apache URL rewrite for XAMPP
│   │   └── uploads/                   # Business logos, user avatars, product images, invoice watermarks, purchase/return docs
│   ├── composer.json                  # Optional packages (e.g., PhpSpreadsheet / JWT)
│   └── .env.example                   # DB_HOST=127.0.0.1, DB_DATABASE=sunamshop_db, DB_USERNAME=root, DB_PASSWORD=
│
├── admin/                             # [PHASE 1 ACTIVE] Sunam Shop Admin Panel (React + Vite + TS + Tailwind CSS)
│   ├── public/
│   │   ├── manifest.json              # PWA manifest (SunamShop)
│   │   └── icons/                     # 192x192, 512x512 icons
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── index.css                  # Tailwind CSS + print @media rules (80mm / 58mm / A4) + font-size CSS vars
│   │   ├── routes/                    # Permission-aware React Router routes
│   │   ├── layouts/
│   │   │   ├── AdminLayout.tsx        # Topbar (Quick actions, Close Register on /pos, Lang switch, Profile) + Collapsible Sidebar (12 groups, BS CODE) + Footer (4 font-size buttons)
│   │   │   └── PrintLayout.tsx        # A4 & Thermal 80mm/58mm print wrapper
│   │   ├── locales/
│   │   │   ├── bn.json                # Bengali UI dictionary
│   │   │   └── en.json                # English UI dictionary
│   │   ├── lib/
│   │   │   ├── api.ts                 # Axios/Fetch client pointing to XAMPP server (/api/V1/Admin)
│   │   │   ├── permissions.ts         # <Can permission="..." /> RBAC guard
│   │   │   └── formatters.ts          # BDT ৳ formatting, Asia/Dhaka date/time, amount-in-words
│   │   ├── components/
│   │   │   ├── ui/                    # Tailwind primitives (Modal, Drawer, Select, MultiSelect, DateRangePicker, RichText, Badge)
│   │   │   ├── data-table/            # TanStack Table (Page size 25–1000/All, Search, Filter Drawer, Column Visibility, CSV/Excel/PDF/Print)
│   │   │   └── print/                 # Invoice layouts (Classic, Elegant, Detailed, Columnize Taxes, Slim 80mm, Slim 2 80/58mm, QR/ZATCA) & Barcode Sticker sheet
│   │   └── features/
│   │       ├── auth/                  # Login, My Profile (Password, Personal/More Info, Bank Details, Avatar), Download App (PWA)
│   │       ├── dashboard/             # 4 KPI Cards, 12 Date Presets, 30-Day Sales Chart, 17 Quick Links, 5 Lazy Alert/Due Tables
│   │       ├── contacts/              # Suppliers, Customers, View/Ledger, Send Promotional SMS, Customer Groups, Import Contacts
│   │       ├── products/              # Products (All + Stock Report tabs, Bulk Actions), Add/Edit Product, Print Labels, Variations, Units, Categories, Brands, Warranties, Price Groups, Import Products, Import Opening Stock
│   │       ├── purchases/             # Purchases, Add Purchase (Paid/Due + Inline New Supplier/Product), Purchase Returns (+ Document upload)
│   │       ├── sales/                 # All Sales (Bulk Invoice/Packing Slip Print), Add Sale (Final/Draft/Quotation/Proforma), Drafts, Quotations, Sell Returns, Shipments, Discounts, Import Sales
│   │       ├── pos/                   # List POS, POS Terminal (Shortcuts F2/F4/Shift+*, Weighing Scale, Multi-Payment) + Cash Register Open/Close Gate
│   │       ├── stock/                 # Stock Transfers, Stock Adjustments (+/- Damage/Recovery), Stock Repair
│   │       ├── expenses/              # Expenses (Multi-line + Recurring), Add Expense, Expense Categories/Sub-categories
│   │       ├── reports/               # All 19 Reports + Register Details Modal
│   │       └── settings/              # 14-Tab Business Settings, Business Locations & Receipt Settings, Invoice Schemes/Layouts, Barcodes, Notification Templates, Users, Roles (29 Groups), Commission Agents, Tax Rates, Support Links, Payment History
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.ts
│   └── vite.config.ts                 # Dev proxy -> XAMPP Apache URL (CORS-free local dev)
│
└── user/                              # [PHASE 2 RESERVED] Sunam Shop User Panel (React + Vite + TS + Tailwind CSS)
    └── .gitkeep                       # Connects to the SAME server/ (/api/V1/User/*) & sunamshop_db
```

---

## 3. XAMPP Local Server & Connection Flow

| Component | Local Dev URL (XAMPP) | Production Deployment |
| :--- | :--- | :--- |
| **MySQL Database** | `127.0.0.1:3306` (`sunamshop_db` imported from `server/database/sunamshop_db.sql`) | Managed MySQL / MariaDB |
| **PHP Backend (`server/`)** | `http://localhost/sunamshop-erp/server/public` *(or XAMPP VirtualHost `http://api.sunamshop.local`)* | Same `server/public` behind Apache/LiteSpeed/Nginx |
| **Admin Panel (`admin/`)** | `http://localhost:5173` (Vite dev server with `/api` proxy to XAMPP `server/`) | Static `admin/dist/` served at `admin.yourdomain.com` |
| **User Panel (`user/`, Phase 2)** | `http://localhost:5174` (Vite dev server with `/api` proxy to XAMPP `server/`) | Static `user/dist/` served at `yourdomain.com` |

> **XAMPP Advantage:** Vite-er `vite.config.ts` e proxy (`/api` → `http://localhost/sunamshop-erp/server/public/api`) set kore dile local development-e **CORS kono problem korbe na**, ar production-e `npm run build` kore `admin/dist/` pure static HTML/JS hishebe XAMPP/cPanel/LiteSpeed-ei host kora jabe।

---

## 4. Phase 1: Step-by-Step Build Plan (Full Feature Coverage + Step Goals)

### Step 1: XAMPP Setup, `server/database/sunamshop_db.sql` & Core Shell
- **What WILL be done:**
  - Create **`server/database/sunamshop_db.sql`** with the full MySQL (`InnoDB`, `utf8mb4_unicode_ci`) schema + default seed data (`সুনামশপ BL0001`, `S066`, `admin@sunamshop`, `Admin` & `Cashier` roles, `Walk-In Customer CO0001`, `Pieces` unit, `Default` invoice scheme/layout) ready for phpMyAdmin import.
  - Initialize **`server/`** on XAMPP Apache (`public/index.php`, `.htaccess`, `core/Database.php`, `core/Router.php`, `AuthMiddleware`, `PermissionMiddleware`, `server/api/V1/Admin/auth/`).
  - Initialize **`admin/`** (React + Vite + TypeScript + **Tailwind CSS** + TanStack Query + TanStack Table + `i18next` `bn`/`en` + PWA `manifest.json`).
  - Build global **`AdminLayout`**:
    - Topbar: Sidebar collapse toggle (persisted), Language switcher (`bn`/`en`), Quick buttons (`খরচ`, `ক্রয়`, `ইনভয়েস তৈরি`, dynamic `Close Register` on `/pos`), Date badge, Profile dropdown (`প্রোফাইল`, `সাইন আউট`) + dedicated Logout button.
    - Left Sidebar: `BS CODE: S066`, Business Logo, all **12 menu groups** (including `Shohoz Software` support/tutorial/WhatsApp/driver/bKash links, `/download-app` PWA install page, and `/business/payment-history`).
    - Footer: Version copyright + **4 font-size adjustment controls**.
  - Build **`/login`** and **`/user/profile`** (Change Password, Edit Profile, 20 MB Photo Upload, More Informations including Custom Fields 1–4 & Bank Details).
- **What will NOT be done in Step 1:**
  - No `user/` frontend UI or `server/api/V1/User/` endpoints (`user/` stays reserved).
- **🎯 Step 1 Phase Goal:**
  - `server/database/sunamshop_db.sql` XAMPP phpMyAdmin-e cleanly import hobe; `admin/` Vite + Tailwind app run kore `admin@sunamshop` login, language switch (`bn` ↔ `en`), profile update, ebong sidebar navigation 100% kaj korbe।

---

### Step 2: Extensible RBAC (`Users` & `Roles`) + Business Locations Foundation
- **What WILL be done:**
  - Implement Backend APIs (`server/api/V1/Admin/settings/` — `users.php`, `roles.php`, `locations.php`, `location-settings.php`) & Tailwind Pages:
    - **Users (`/users`, `/users/create`):** Username, Name, Email, Active toggle, Allow login, Role, Access locations, Sales commission %, Max sales discount %, Allow Selected Contacts, More Info & Bank Details, HRM Details (Department, Designation), Payroll (Basic salary, Pay Components).
    - **Roles & Permissions (`/roles`, `/roles/create`, `/roles/:id/edit`):** All **29 permission modules** (`অন্যান্য`, `ব্যবহারকারী`, `ভূমিকাসমূহ`, `সাপ্লায়ার`, `কাস্টমার`, `পণ্য`, `Purchase & Stock Adjustment`, `POS`, `বিক্রয়`, `ড্রাফট`, `কোটেশন`, `Shipments`, `ক্যাশ রেজিস্টার`, `ব্র্যান্ড`, `করের হার`, `ইউনিট`, `ক্যাটাগরি`, `রিপোর্ট`, `সেটিংস`, `খরচ`, `হোম`, `অ্যাকাউন্ট`, `Selling price groups`, `Accounting`, `Essentials`, `Manufacturing`, `Repair`, `Superadmin`, `Woocommerce`), with built-in `অ্যাডমিন` (non-deletable) and `ক্যাশিয়ার` (`Cashier`) presets.
    - **Business Locations (`/business-location` & `/business-location/:id/settings`):** Branch CRUD (`BL0001`), Featured Products, 12 Payment Method toggles (`নগদ`, `কার্ড`, `চেক`, `ব্যাংক ট্রান্সফার`, `অন্যান্য`, `Custom Payment 1–7`), and Location Receipt Settings (`Auto print`, `Browser Based Printing`, Invoice layout/scheme).
- **What will NOT be done in Step 2:**
  - No Superadmin multi-tenant SaaS subscription billing engine (`/subscription` stays optional/hidden unless needed later).
- **🎯 Step 2 Phase Goal:**
  - Admin notun staff user o custom role (`Cashier` ba notun role) create korte parbe; backend `PermissionMiddleware` o frontend `<Can />` guard exact permission onujayi route/API enforce korbe।

---

### Step 3: Contacts & Full Product Catalog (Master Data + Bulk Imports + Labels)
- **What WILL be done:**
  - **Backend (`server/api/V1/Admin/`):** `contacts/` (`list.php`, `show.php`, `create.php`, `update.php`, `delete.php`, `ledger.php`, `send-sms.php`, `import.php`, `groups.php`), `products/` (`list.php`, `stock-summary.php`, `create.php`, `update.php`, `delete.php`, `bulk-action.php`, `labels.php`, `import.php`, `opening-stock.php`, `units.php`, `categories.php`, `brands.php`, `variations.php`, `warranties.php`, `price-groups.php`, `price-group-io.php`), and `settings/tax-rates.php`.
  - **Admin Tailwind Pages:**
    - **Contacts:** Suppliers (`/contacts?type=supplier`), Customers (`/contacts?type=customer`), quick `Add New` modal (`More Informations` toggle), `Send SMS` (`Send Promotional SMS`) drawer, 7-item `অ্যাকশন` menu + Customer Profile/Ledger view (`/contacts/:id` with `খতিয়ান` tab), Custom Fields 1–10, **Customer Groups** (`/customer-group`), **Import Contacts** (27-column CSV/Excel + downloadable template).
    - **Products:** Products List (`/products` with `সকল পণ্য` & `স্টক রিপোর্ট` tabs + bulk actions: `Delete Selected`, `Add/Remove location`, `Deactivate Selected`), **Add Product** (`/products/create` — `SKU`, `Lot/IMEI/Serial`, `Alert qty`, `Not for selling`, `Tax inclusive/exclusive`, `Margin %` auto-calc, 3 save modes: `Save & Opening Stock` / `Save & Add Another` / `Save`), **Print Labels** (`/labels/show` — font size 8–40 spinbuttons, tax toggle, 20/30/32/40/50 per sheet & Continuous Rolls), **Variations**, **Units** (`Allow decimal`, `Multiple of other unit`), **Categories** (`HSN/Category Code`, Sub-categories), **Brands** (`Use for repair?`), **Warranties**, **Selling Price Groups** (+ Export/Import Group Prices), **Tax Rates & Tax Groups**, **Import Products** (37-column template), **Import Opening Stock** (6-column template).
- **What will NOT be done in Step 3:**
  - No WooCommerce API sync or Manufacturing recipe screens.
- **🎯 Step 3 Phase Goal:**
  - Shob master data (Contacts, Ledger, Products, Variations, Price Groups, Tax Groups, Bulk Excel Import/Export, Barcode Label Print) XAMPP MySQL-er sathe 100% CRUD + export-ready hobe।

---

### Step 4: Purchases, Stock Transfers & Stock Adjustments (FIFO Inventory Engine)
- **What WILL be done:**
  - **Backend `StockService`:** Atomic MySQL `BEGIN/COMMIT` transactions + `SELECT ... FOR UPDATE` row locking + FIFO stock costing (`purchase_lines` tracking) + `activity_logs`.
  - **Backend APIs & Tailwind Pages:**
    - **Purchases (`/purchases`, `/purchases/create`):** Filter panel, inline `New Supplier` & `New Product` quick modals, barcode/SKU search, line-item discount, `Additional Charges`, Multi-payment (`Advance`, `নগদ`, `কার্ড`, `চেক`, `ব্যাংক ট্রান্সফার`, `অন্যান্য`, `Custom Payment 1–7`), `Save Purchase (Paid)` & `Save Purchase (Due)`.
    - **Purchase Returns (`/purchase-return`, `/purchase-return/create`):** Supplier/branch return with image attachment upload (`server/public/uploads/`, max 20 MB).
    - **Stock Transfers (`/stock-transfers`, `/stock-transfers/create`):** Source branch → destination branch stock movement, status, shipping charge.
    - **Stock Adjustments & Repair (`/stock-adjustments`, `/stock-adjustments/create`, `/products/stock-repair`):** `Product (+)` / `Product (-)` adjustments, `Damage Product` + custom reason, `Total Amount Recovered`, and on-demand `Stock Repair` integrity recalculation.
- **What will NOT be done in Step 4:**
  - No Purchase Requisition / Purchase Order approval workflow.
- **🎯 Step 4 Phase Goal:**
  - Konoo purchase, return, transfer, ba adjustment save korle concurrent requests-e-o branch-wise stock & FIFO cost layer 100% accurate thakbe (zero negative/corrupt stock)।

---

### Step 5: Sales, POS Mode, Cash Register Gate & Expenses
- **What WILL be done:**
  - **Backend APIs (`sales/`, `pos/`, `expenses/`, `settings/commission-agents.php`) & Tailwind Pages:**
    - **Cash Register Gate (`/cash-register/create`):** `/pos/create` check korbe active register open ache kina; na thakle `Cash in hand:*` + `Open Register` screen-e niye jabe। Register open thakle header-e `Close Register` button dekhabe।
    - **POS Mode (`/pos/create`, `/pos`):** High-speed Tailwind POS terminal with barcode scan, Weighing Scale barcode parsing, keyboard shortcuts (`F2`, `F4`, `Shift+*`), live cart, inline/invoice discount, multi-payment + change return, `Save & Print` (`80mm`/`58mm` thermal & `Classic` A4).
    - **Full Sales Lifecycle (`/sells`, `/sells/create`):** Statuses (`ফাইনাল`, `ড্রাফট`, `কোটেশন`, `Proforma`), `New Customer` quick modal, bulk `Print Invoice(s)` & `Print Packing Slip(s)`, Shipping Charge + 8 delivery statuses (`অর্ডার করা হয়েছে`, `Packed`, `Shipped`, `Delivered`, `বাতিল`, `Returned`, `পেন্ডিং`, `Partial Delivered`), `DUE Sell`, **Order List (Draft)** (`/sells/drafts`), **Quotations** (`/sells/quotations`), **Sell Returns** (`/sell-return`), **Shipments** (`/shipments`), **Discounts** (`/discount` with `Deactivate Selected` bulk action), **Import Sales** (`/import-sales` + batch history table), **Sales Commission Agents** (`/sales-commission-agents`).
    - **Expenses (`/expenses`, `/expenses/create`, `/expense-categories`):** Recurring details, dynamic multi-line Expense Details (`Category`, `Sub-category`, `Note`, `Amount`, `Amount in words`), Payment Info, Sub-category support.
- **What will NOT be done in Step 5:**
  - No online Razorpay/Stripe payment link gateway integration (manual/local payment methods covered).
- **🎯 Step 5 Phase Goal:**
  - Cash Register open theke shuru kore POS sale, thermal `80mm`/`58mm` & A4 invoice print, Draft/Quotation/Shipment/Return, Discount rules, ebong multi-line Expense entry end-to-end kaj korbe।

---

### Step 6: Dashboard & Complete Reports Engine (All 19 Reports)
- **What WILL be done:**
  - **Dashboard (`/home`):** Real-time SQL totals (`Purchase Data`, `Sales Data`, `Expenses`, `Profit & Loss`), 12 date-range presets, 30-day sales trend chart, all **17 Quick Links**, and 5 lazy alert/due tables (`Low Stock`, `Purchase Dues`, `Sales Dues`, `Stock Expiry`, `Quotations`).
  - **All 19 Reports (`server/api/V1/Admin/reports/` + `admin/src/features/reports/` with TanStack Table + CSV/Excel/PDF/Print):**
    1. Profit / Loss Report (with all **8 tabs**: product, category, brand, location, invoice, date, customer, day)
    2. Purchase & Sale Report (Overall `বিক্রয় - ক্রয়` & `বাকি টাকা`)
    3. Tax Report (`ইনপুট ট্যাক্স`, `আউটপুট ট্যাক্স`, `Expense Tax`)
    4. Customer & Supplier Report (`বাকি টাকার রিপোর্ট`)
    5. Customer Group Report
    6. Stock Report (Purchase/Sale valuation + potential profit + units sold/transferred/adjusted)
    7. Stock Adjustment Report *(clean React implementation — zero legacy JS console errors)*
    8. Trending Products (Bar chart + product count/type filter)
    9. Product Entry Stock Report (Lot/IMEI/Serial)
    10. Items Report (Purchase-to-Sale lifecycle)
    11. Product Purchase Report
    12. Product Sell Report (**5 tabs**: `Detailed`, `Detailed w/ purchase`, `Grouped`, `By Category`, `By Brand` + Time range filter)
    13. Purchase Payment Report
    14. Sell Payment Report
    15. Expense Report (Chart + category table)
    16. Cash Register Report + **`Register Details` modal** (`Cash in hand`, payment breakdown, sold items table, `Print`)
    17. Sales Representative Report (**3 tabs**: `এন্ট্রি করা বিক্রয়`, `কমিশনসহ বিক্রয়`, `খরচ`)
    18. Activity Log (audit trail of logins & transactions)
    19. Product Stock Alert (`/reports/product-stock-alert`)
- **What will NOT be done in Step 6:**
  - No standalone double-entry Accounting module (Chart of Accounts / Trial Balance / Balance Sheet).
- **🎯 Step 6 Phase Goal:**
  - Dashboard KPIs ebong shob **19ti Report** real MySQL transaction data theke accurate numbers calculate kore CSV/Excel/PDF/Print exports-soho bug-free render hobe।

---

### Step 7: Settings, Print Templates, SMS Templates & QA Polish
- **What WILL be done:**
  - **14-Tab Business Settings (`/business/settings`):** Settings search combobox + all 14 tabs (`ব্যবসা`, `ট্যাক্স`, `পণ্য`, `কন্টাক্ট`, `বিক্রয়`, `POS Mode` [18 toggles + shortcuts + weighing scale], `ক্রয়`, `পেমেন্ট` [Cash denominations], `ড্যাশবোর্ড`, `সিস্টেম`, `Prefixes` [17 prefixes], `Reward Point Settings`, PIN-locked `Modules`, `Custom Labels`).
  - **Invoice Schemes & Layouts (`/invoice-schemes`, `/invoice-layouts`):** `FORMAT: XXXX` / `2026-XXXX` (`4`–`10` digits + live preview), all 6 designs (`Classic`, `Elegant`, `Detailed`, `Columnize Taxes`, `Slim 80mm`, `Slim 2 80/58mm`), Watermark/Letterhead/Logo, Rich-text Header/Footer, Sub-headings 1–5, QR Code (`ZATCA`), Word Format (`International`/`Indian`), Restaurant & Credit Note settings.
  - **Barcode Sticker Sheet Settings (`/barcodes`):** Margins, sticker/paper width & height, stickers per row/sheet, continuous roll option.
  - **Notification Templates (`/notification-templates`):** 5 Customer SMS tabs + 5 Supplier SMS tabs + `Auto SMS to customer` + `Auto SMS to authority numbers` (with pluggable BD SMS API driver interface).
  - **QA, Export & Final DB Snapshot:** TypeScript build check (`npm run build`), end-to-end API/XAMPP verification across all modules, and regenerated clean `server/database/sunamshop_db.sql`.
- **What will NOT be done in Step 7:**
  - No `user/` customer portal build (begins cleanly in Phase 2).
- **🎯 Step 7 Phase Goal:**
  - Puro **Phase 1 (Sunam Shop Admin Panel)** production-ready hobe—zero console/TypeScript errors, verified thermal/A4 print & barcode stickers, ebong fresh `server/database/sunamshop_db.sql` snapshot ready।

---

## 5. Phase 2 Roadmap (Future — Sunam Shop User Panel)

- **Scope (`user/` + `server/api/V1/User/`):**
  - Customer registration/login, product catalog browsing, customer order placement (feeding into `sales` / `Drafts` / `Quotations`), live order/shipment status tracking, customer ledger (`খতিয়ান`) & due payment history, sharing the **same `server/` models and `sunamshop_db`**.
- **🎯 Phase 2 Goal:**
  - Sunam Shop-er customers nijer panel (`user/`) theke order o ledger dekhte parbe ebong Admin Panel (`admin/`) e real-time reflect hobe।

---

## 6. Overall Phase 1 Definition of Done

1. XAMPP e `server/database/sunamshop_db.sql` import korlei পুরো database + `admin@sunamshop` ready hoye jabe।
2. Ek-i **`server/`** folder Apache/PHP diye run kore module-wise `server/api/V1/Admin/<module>/*.php` diye `admin/`-ke serve korbe ebong future `user/` panel-er jonno `server/api/V1/User/` ready thakbe।
3. `admin/` (React + TypeScript + **Tailwind CSS**) diye Admin full business (Contacts, Products, Purchases, POS/Sales, Stock Transfers/Adjustments, Expenses, 19 Reports, Settings, Thermal/A4 Print) seamlessly chalate parbe, ebong pore `Cashier` ba notun role add korleo kono architecture change lagbe na।
