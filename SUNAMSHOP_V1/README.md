# Sohoz Software V5.0 (`pro11.ssbd.site`) — Microscopic Full-Site Technical & Functional Review

Comprehensive page-by-page audit of **`https://pro11.ssbd.site`** (Business: **সুনামশপ / Sunamshop**), inspected in read-only mode as `admin@sunamshop`.

---

## Table of Contents

1. [System & Account Overview](#1-system--account-overview)
2. [Technical Architecture & Stack](#2-technical-architecture--stack)
3. [Global Layout & Complete Navigation Map](#3-global-layout--complete-navigation-map)
4. [Module 1: Dashboard, Profile, Support & Billing](#4-module-1-dashboard-profile-support--billing)
5. [Module 2: Contacts (`কন্টাক্ট`)](#5-module-2-contacts-কন্টাক্ট)
6. [Module 3: Products (`পণ্য`)](#6-module-3-products-পণ্য)
7. [Module 4: Purchases (`ক্রয়`)](#7-module-4-purchases-ক্রয়)
8. [Module 5: Sales & POS (`বিক্রয়`)](#8-module-5-sales--pos-বিক্রয়)
9. [Module 6: Stock Transfers & Stock Adjustments](#9-module-6-stock-transfers--stock-adjustments)
10. [Module 7: Expenses (`খরচ`)](#10-module-7-expenses-খরচ)
11. [Module 8: Reports (`রিপোর্ট` — 19 Pages)](#11-module-8-reports-রিপোর্ট--19-pages)
12. [Module 9: Settings (`সেটিংস` — 11 Sections & All 14 Business Settings Tabs)](#12-module-9-settings-সেটিংস--11-sections--all-14-business-settings-tabs)
13. [Observations, Bugs & Technical Findings](#13-observations-bugs--technical-findings)

---

## 1. System & Account Overview

| Attribute | Observed Value |
| :--- | :--- |
| **Base URL** | `https://pro11.ssbd.site` |
| **Application / Version** | Sohoz Software — V5.0 (`Copyright © 2026 All rights reserved.`) |
| **Business Name** | `সুনামশপ` (Sunamshop) |
| **Business Code** | `S066` (`BS CODE: S066`) |
| **Location ID & Address** | `BL0001` — `মঙ্গলকাটা বাজার, সুনামগঞ্জ সদর, সুনামগঞ্জ।`, Bangladesh |
| **Authenticated User** | `admin@sunamshop` (Display Name: `সুনামশপ`, Role: `Admin` / `অ্যাডমিন`) |
| **Currency & Timezone** | `Bangladesh - Taka(BDT)` (`৳`, symbol before amount), `Asia/Dhaka` |
| **UI Locale** | Mixed Bengali & English (`<html lang="bn" dir="ltr">`, topbar toggle `Switch to English`) |
| **Start Date** | `12/14/2026` |
| **Store Data State** | Freshly provisioned: `1` customer (`CO0001` — `Walk-In Customer`), `1` unit (`Pieces`), `1` user (`admin@sunamshop`), `2` roles (`অ্যাডমিন`, `ক্যাশিয়ার`), `1` closed cash register record (`12/15/2026 10:22`), `3` login entries in Activity Log; `0` products, suppliers, purchases, sales, or expenses (`৳ 0.00`). |

---

## 2. Technical Architecture & Stack

### 2.1 Server, Backend & Session
- **Web Server:** `LiteSpeed`
- **Backend Runtime:** `PHP/8.3.37` (`X-Powered-By: PHP/8.3.37`), **Laravel** (evidenced by `XSRF-TOKEN` & `sohoz_software_session` cookies and `<meta name="csrf-token">`).
- **SEO / Robots:** `robots="noindex, nofollow"`

### 2.2 Frontend UI, Layout & PWA
- **Layout Framework:** AdminLTE v2 (`<body data-sidebar="light" data-business-theme="blue" data-appearance="light" class="business-ui hold-transition skin-blue-light sidebar-mini">`), sidebar state persisted via `localStorage.getItem("upos_sidebar_collapse")`.
- **UI & JS Libraries:** Bootstrap, jQuery, DataTables (with CSV/Excel/Print/Column Visibility/PDF exports), Select2, daterangepicker, FontAwesome 5 Free Solid (`webfa-solid-900.woff2`), Bootstrap Glyphicons (`glyphicons-halflings-regular.woff2`), Google Font (`Raleway:300,400,600`), TinyMCE v5 (on invoice layouts), Pattern Lock CSS (`.patt-wrap`, `.patt-circ`).
- **PWA Manifest (`/manifest.json`):**
  - `id: "./"`, `name: "Shohoz Software"`, `short_name: "Shohoz"`
  - `start_url: "./home"`, `scope: "./"`, `display: "standalone"`
  - `background_color: "#f1f5f9"`, `theme_color: "#123b57"`
  - Icons: `app-icon-192.png` (`192x192`), `shohoz_software_logo.png` (`512x512`)
  - Meta tags: `theme-color="#333333"`, `mobile-web-app-capable="yes"`, `apple-mobile-web-app-capable="yes"`, `apple-touch-icon` (`/shohoz_software_logo.png`).

### 2.3 Loaded Stylesheets & Scripts (Observed on `/home` & Sub-pages)
- **CSS:**
  - `css/vendor.css?v=50`
  - `css/app.css?v=50`
  - `css/table-search.css?v=20260925-2`
  - `css/business-appearance.css?v=20260925-3`
  - `css/dashboard-compact.css?v=1792990534`
  - `css/app-topbar.css?v=20260927-readable`
- **JS:**
  - Core & Common: `js/vendor.js?v=50`, `js/lang/bn.js?v=50`, `js/functions.js?v=50`, `js/common.js?v=1791723843`
  - Enhancements: `js/table-search.js?v=20260925-2`, `js/image-upload-policy.js?v=20260925-1`, `js/business-table-columns.js?v=2`, `js/app.js?ledger=20260927&v=50&rev=1792991518`, `js/help-tour.js?v=50`, `js/documents_and_note.js?v=50`, `js/payment.js?v=20260927-accounts`, `js/serial-stock.js?v=1791723843`, `js/app-install.js?v=1`
  - Page-specific: `js/home.js?v=1792993483` (uses `IntersectionObserver` for lazy DataTables), `js/stock_adjustment.js?v=50`, `js/report.js?v=50`
- **External Media Observed:**
  - Promotional Banner: `https://ssbd.ssbd.site/uploads/banner/adbanner.jpg?v=...`
  - Business Logo: `uploads/business_logos/1790657692_b4131298a10f21dd598ae9b325fd7f26_image.webp`

### 2.4 Dashboard AJAX Endpoints (`js/home.js`)
- `GET /home/get-totals?start=YYYY-MM-DD&end=YYYY-MM-DD&location_id=` — returns 31 JSON keys:
  `total_purchase_inc_tax`, `total_purchase_exc_tax`, `purchase_due`, `total_shipping_charges`, `total_additional_expense`, `total_purchase`, `total_purchase_return`, `total_purchase_return_paid`, `total_sell_return_paid`, `total_sell`, `total_sell_return`, `invoice_due`, `total_expense`, `previous_day_net`, `purchase_paid`, `previous_purchase_paid`, `purchase_invoice_count`, `sale_invoice_count`, `today_invoice_paid`, `previous_invoice_paid`, `received_by_method`, `net`, `purchase_product_count`, `expense_paid`, `expense_due`, `total_products`, `product_count`, `contact_count` (`1`), `consignment_id`, `consignment_id_invoice_due_amount`, `consignment_id_invoice_item_count`.
- Lazy DataTable endpoints wired in `js/home.js`:
  - `/home/product-stock-alert` (`#stock_alert_table`)
  - `/home/purchase-payment-dues` (`#purchase_payment_dues_table`)
  - `/home/sales-payment-dues` (`#sales_payment_dues_table`)
  - `/reports/stock-expiry` (`#stock_expiry_alert_table`)
  - `/sells/draft-dt?is_quotation=1` (`#quotation_table`)

---

## 3. Global Layout & Complete Navigation Map

### 3.1 Top Navbar (`header.main-header.app-topbar`)
- Sidebar toggle (`☰ Toggle navigation`, `data-toggle="offcanvas"`) & mobile `কুইক অ্যাকশন` toggle
- Language switcher form (`POST /user/interface-language`, hidden `language=en`, button `Switch to English`)
- Quick Action Buttons:
  - `খরচ` (`#2196f3`) → `/expenses`
  - `ক্রয়` (`#ff9800`) → `/purchases`
  - `ইনভয়েস তৈরি` (`#4caf50`) → `/pos/create`
  - (`Close Register` button appears on `/pos`)
- Date badge: `15, December 2026`
- User Dropdown (`সুনামশপ`): `প্রোফাইল` (`/user/profile`), `সাইন আউট` (`/logout`)
- Dedicated Sign Out button (`title="log Out from Software ?"`) → `/logout`

### 3.2 Left Sidebar (All 12 Menu Groups)
Header displays `BS CODE: S066` and business logo linking to `/home`.

| # | Menu Group | Sub-Items & Exact Routes / URLs |
| :-: | :--- | :--- |
| 1 | **ড্যাশবোর্ড** | `/home` |
| 2 | **Shohoz Software** | `+ Tutorial Video` (`https://www.youtube.com/playlist?list=PLg51JbEKoMzV3A9HHWjAXf5MWlYpoM9fL`)<br>`+ Support Line (1)` (`https://wa.me/+8801619688570`)<br>`+ Support Line (2)` (`https://wa.me/+8801618397731`)<br>`+ Support Line (3)` (`https://wa.me/+8801624283327`)<br>`+ Screen Share (Ultra)` (`https://drive.google.com/file/d/1ovxmV2in2wnW7Une0Wv2jRPxp_tBLXeA/view?usp=sharing`)<br>`+ Printer Driver` (`https://drive.google.com/drive/folders/16mfvM3SLI6YZsxcUg64dyGz47fjeyIsb?usp=drive_link`)<br>`+ Software Bill বিকাশ পেমেন্ট` (`https://shop.bkash.com/shohoz-softwarerm60409/paymentlink/default-payment`)<br>`Download App` (`/download-app`) |
| 3 | **কন্টাক্ট** | `সাপ্লায়ার` (`/contacts?type=supplier`), `কাস্টমার` (`/contacts?type=customer`), `ক্রেতার গ্রুপসমূহ` (`/customer-group`), `Import Contacts` (`/contacts/import`) |
| 4 | **পণ্য** | `পণ্যের তালিকা` (`/products`), `প্রোডাক্ট Add` (`/products/create`), `লেবেল প্রিন্ট` (`/labels/show`), `ভ্যারিয়েশন` (`/variation-templates`), `পণ্য ইমপোর্ট` (`/import-products`), `Import Opening Stock` (`/import-opening-stock`), `বিক্রয় মূল্যের গ্রুপ` (`/selling-price-group`), `ইউনিট` (`/units`), `ক্যাটাগরি` (`/taxonomies?type=product`), `ব্র্যান্ড` (`/brands`), `Warranties` (`/warranties`) |
| 5 | **ক্রয়** | `ক্রয়ের তালিকা` (`/purchases`), `ক্রয় Add` (`/purchases/create`), `ক্রয় ফেরতের তালিকা` (`/purchase-return`) |
| 6 | **বিক্রয়** | `সকল বিক্রয়` (`/sells`), `বিক্রয় যোগ করুন` (`/sells/create`), `List POS` (`/pos`), `বিক্রি করুন-POS Mode` (`/pos/create`), `Order List (Draft)` (`/sells/drafts`), `Add Draft` (`/sells/create?status=draft`), `Add Quotation` (`/sells/create?status=quotation`), `কোটেশনের তালিকা` (`/sells/quotations`), `বিক্রয় ফেরতের তালিকা` (`/sell-return`), `Shipments` (`/shipments`), `Discounts` (`/discount`), `Import Sales` (`/import-sales`) |
| 7 | **স্টক ট্রান্সফার** | `স্টক ট্রান্সফারের তালিকা` (`/stock-transfers`), `স্টক ট্রান্সফার যোগ করুন` (`/stock-transfers/create`) |
| 8 | **স্টক অ্যাডজাস্টমেন্ট** | `List Stock Adjustments` (`/stock-adjustments`), `Add Stock Adjustment` (`/stock-adjustments/create`) |
| 9 | **খরচ** | `খরচের তালিকা` (`/expenses`), `খরচ Add` (`/expenses/create`), `খরচের ক্যাটাগরি` (`/expense-categories`) |
| 10 | **রিপোর্ট** | `/reports/profit-loss`, `/reports/purchase-sell`, `/reports/tax-report`, `/reports/customer-supplier`, `/reports/customer-group`, `/reports/stock-report`, `/reports/stock-adjustment-report`, `/reports/trending-products`, `/reports/product-entry-stock-report`, `/reports/items-report`, `/reports/product-purchase-report`, `/reports/product-sell-report`, `/reports/purchase-payment-report`, `/reports/sell-payment-report`, `/reports/expense-report`, `/reports/register-report`, `/reports/sales-representative-report`, `/reports/activity-log` |
| 11 | **Software bill History** | `/business/payment-history` |
| 12 | **সেটিংস** | `ব্যবসার সেটিংস` (`/business/settings`), `ব্যবসার শাখা` (`/business-location`), `চালানের সেটিংস` (`/invoice-schemes`), `Barcode Settings` (`/barcodes`), `নোটিফিকেশন টেমপ্লেট` (`/notification-templates`), `ব্যবহারকারী` (`/users`), `ভূমিকাসমূহ` (`/roles`), `সেলস কমিশন এজেন্ট` (`/sales-commission-agents`), `করের হারসমূহ` (`/tax-rates`), `Package Subscription` (`/subscription`), `Stock Repair` (`/products/stock-repair`) |

### 3.3 Footer
`Sohoz Software - V5.0 | Copyright © 2026 All rights reserved.` + 4 font-size adjustment buttons.

---

## 4. Module 1: Dashboard, Profile, Support & Billing

### 4.1 ড্যাশবোর্ড (`/home`)
- **Title / Heading:** `হোম - সুনামশপ` / `সুনামশপ (BL0001)`
- **Date Filter:** `Report Date` dropdown (`12` presets from `আজ` to `নিজের মতো তারিখ`).
- **4 KPI Summary Cards:**
  1. **Purchase Data** (`/purchases`): `মোট ক্রয়`, `Due`, `পরিশোধিত`, `আগের বাকির পেমেন্ট`, `ফেরত`, `পণ্যের পরিমাণ`
  2. **Sales Data** (`/sells`): `মোট বিক্রয়`, `Due`, `পরিশোধিত`, `আগের বাকির পেমেন্ট`, `ফেরত`, `ইনভয়েস`
  3. **Expenses** (`/expenses`): `খরচ`, `পরিশোধিত`, `বকেয়া`
  4. **Profit and loss** (`/reports/profit-loss`): `ব্যালেন্স`, `আগের দিন`, `মোট প্রোডাক্ট`
- **Chart & Promo Banner:** `সর্বশেষ ৩০ দিনের রিপোর্ট` (`মোট বিক্রয় (BDT)` for `সুনামশপ (BL0001)`, Nov 16 – Dec 15, 2026), plus promotional banner (`adbanner.jpg`).
- **Lazy Dashboard Tables (wired via `js/home.js` `IntersectionObserver`):** `#stock_alert_table` (`/home/product-stock-alert`), `#purchase_payment_dues_table` (`/home/purchase-payment-dues`), `#sales_payment_dues_table` (`/home/sales-payment-dues`), `#stock_expiry_alert_table` (`/reports/stock-expiry`), `#quotation_table` (`/sells/draft-dt?is_quotation=1`).
- **Quick Links (`কুইক লিংক`) — All 17 Tiles:**
  1. `কন্টাক্ট` → `/contacts?type=customer`
  2. `বাকি টাকার রিপোর্ট` → `/reports/customer-supplier`
  3. `পণ্যের তালিকা` → `/products`
  4. `বারকোড / লেবেল প্রিন্ট` → `/labels/show`
  5. `ক্রয় Add` → `/purchases/create`
  6. `বিক্রি করুন-POS Mode` → `/pos/create`
  7. `ইনভয়েস লিস্ট` → `/sells`
  8. `স্টক রিপোর্ট` → `/reports/stock-report`
  9. `খরচ` → `/expenses`
  10. `প্রোডাক্ট Add` → `/products/create`
  11. `ড্যামেজ / স্টক অ্যাডজাস্ট` → `/stock-adjustments/create`
  12. `পেমেন্ট রিপোর্ট` → `/reports/sell-payment-report`
  13. `পণ্য ক্রয় রিপোর্ট` → `/reports/product-purchase-report`
  14. `পণ্য বিক্রয় রিপোর্ট` → `/reports/product-sell-report`
  15. `লাভ / লোকসান রিপোর্ট` → `/reports/profit-loss`
  16. `প্রোডাক্ট স্টক ট্রান্সফার` → `/stock-transfers/create`
  17. `কম স্টক` → `/reports/product-stock-alert`

### 4.2 আমার প্রোফাইল (`/user/profile`)
- **Title / Heading:** `আমার প্রোফাইল - সুনামশপ` / `আমার প্রোফাইল`
- **Form 1 — `Change Password`:** `Current password:*`, `New password:*`, `Confirm new password:*`, `আপডেট` button.
- **Form 2 — `Edit Profile`:** `Prefix:`, `প্রথম নাম:*` (`সুনামশপ`), `শেষ নাম:`, `ইমেইল:`, `ভাষা:` (`English` selected in profile even while UI displays Bengali).
- **Profile Photo:** `Upload Image:` (`ফাইলের সর্বোচ্চ সাইজ: 20.97152MB`).
- **More Informations:** `Date of birth:`, `Gender:` (`বাছাই করুন`, `Male`, `Female`, `অন্যান্য`), `Marital Status:` (`Marital Status`, `Married`, `Unmarried`, `Divorced`), `Blood Group:`, `মোবাইল নম্বর:`, `অন্য ফোন নম্বর:`, `Family contact number:`, `Facebook Link:`, `Twitter Link:`, `Social Media 1:`, `Social Media 2:`, `Custom field 1:`–`4:`, `Guardian Name:`, `ID proof name:`, `ID proof number:`, `Permanent Address:`, `Current Address:`.
- **Bank Details:** `Account Holder's Name:`, `হিসাব নম্বর:`, `Bank Name:`, `Bank Identifier Code:`, `Branch:`, `Tax Payer ID:`, `আপডেট` button.

### 4.3 Download App (`/download-app`)
- **Title / Heading:** `Download App - সুনামশপ` / `Shohoz Software App`
- **UI:** PWA installation card (`Install on your phone or computer. Use your existing login.` + `Install App` button).

### 4.4 Payment History (`/business/payment-history`)
- **Title / Heading:** `Payment History - সুনামশপ` / `Payment History` (`Your Payment History`)
- **UI:** Subscription billing history view (currently `No payment history found.`).

---

## 5. Module 2: Contacts (`কন্টাক্ট`)

### 5.1 সাপ্লায়ার (`/contacts?type=supplier`) & কাস্টমার (`/contacts?type=customer`)
- **Common Controls:** Collapsible `ফিল্টার` (`#collapseFilter` with due/advance/status/assigned filters), `Add New`, `Send SMS` (`Send Promotional SMS` drawer), DataTable (`Show entries` 25–1000/সব, CSV/Excel/Print/Column visibility/PDF, `খুঁজুন` search, pagination).
- **Supplier Table Columns:** Checkbox, `অ্যাকশন`, `যোগাযোগ আইডি`, `ব্যবসার নাম`, `নাম`, `ইমেইল`, `ট্যাক্স নম্বর`, `পেমেন্টের সময়সীমা`, `ওপেনিং ব্যালেন্স`, `অ্যাডভান্স ব্যালেন্স`, `Added On`, `ঠিকানা`, `মোবাইল`, `ক্রয়ের মোট বাকি`, `Total Purchase Return Due`, `Custom Field 1`–`10` + summary footer (`৳ 0.00`).
- **Customer Table Columns:** Same base columns + `ওপেনিং ব্যালেন্স Due`, `Credit Limit`, `ক্রেতার গ্রুপ`, `বিক্রয়ের মোট বাকি`, `Total Sell Return Due`.
  - Default record: `CO0001` — `Walk-In Customer`. Clicking `অ্যাকশন` opens a 7-item menu (View, Ledger, Sales, Documents & Notes, etc.).
- **`Add New` Modal (`নতুন কন্টাক্ট Add`):**
  - Default fields: `নাম:`, `মোবাইল:*`, `Address line 2:`.
  - `More Informations` expands: `ওপেনিং ব্যালেন্স:` (`0`), `Credit Limit:`, `যোগাযোগ আইডি:`, `ক্রেতার গ্রুপ:` (`কোনোটিই নয়`), `Custom Field 1:`–`4:`, `সেভ` / `বন্ধ করুন`.

### 5.2 Customer View (`/contacts/55076`)
- Displays profile summary for `CO0001` (`Walk-In Customer`) with detail tabs starting at `খতিয়ান` (Ledger).

### 5.3 ক্রেতার গ্রুপসমূহ (`/customer-group`)
- **UI:** `যোগ করুন` button, DataTable (`কাস্টমার গ্রুপের নাম`, `হিসাবের হার (%)`, `বিক্রয় মূল্যের গ্রুপ`, `অ্যাকশন`).
- **`কাস্টমার গ্রুপ যোগ করুন` Modal:** Group name, Calculation percentage / Price calculation type / Selling price group options.

### 5.4 Import Contacts (`/contacts/import`)
- **UI:** File upload + `সাবমিট`, template (`/files/import_contacts_csv_template.xls`), `নির্দেশনা` table for 27 columns (`যোগাযোগের ধরন`, `Prefix`, `প্রথম নাম`, `Middle name`, `শেষ নাম`, `ব্যবসার নাম`, `যোগাযোগ আইডি`, `ট্যাক্স নম্বর`, `ওপেনিং ব্যালেন্স`, `পেমেন্টের সময়সীমা`, `Credit Limit`, `ইমেইল`, `মোবাইল`, address fields, DOB, Custom Fields 1–4).

---

## 6. Module 3: Products (`পণ্য`)

### 6.1 পণ্যের তালিকা (`/products`)
- **Controls:** Collapsible `ফিল্টার` (branch, category, brand, unit, etc.), `Add New Product` (`/products/create`), bulk actions (`Delete Selected`, `Add to location`, `Remove from location`, `Deactivate Selected`), DataTable exports.
- **2 Tabs:**
  1. `সকল পণ্য`: Checkbox, `Product Id`, Image/Blank, `অ্যাকশন`, `পণ্য`, `ব্যবসার শাখা`, `প্রতি ইউনিটের ক্রয়মূল্য`, `বিক্রয় মূল্য`, `বর্তমান স্টক`, `Lot / IMEI / Serial`, `পণ্যের ধরন`, `ক্যাটাগরি`, `ব্র্যান্ড`, `ট্যাক্স`, `SKU/সিরিয়াল কোড`, `Custom Field1`–`4`.
  2. `স্টক রিপোর্ট`: `অ্যাকশন`, `SKU`, `পণ্য`, `Variation`, `ক্যাটাগরি`, `শাখা`, `প্রতি ইউনিটের বিক্রয়মূল্য`, `বর্তমান স্টক`, `Current Stock Value (By purchase price)`, `Current Stock Value (By sale price)`, `Potential profit`, `মোট বিক্রি হওয়া ইউনিট`, `Total Unit Transfered`, `Total Unit Adjusted`, `Custom Field1`–`4`.

### 6.2 নতুন প্রোডাক্ট Add (`/products/create`)
- **Fields:** `পণ্যের নাম*`, `SKU/সিরিয়াল কোড`, `ইউনিট*`, `ব্র্যান্ড`, `ক্যাটাগরি`, `সাব-ক্যাটাগরি`, `ব্যবসার শাখা` (defaults to `সুনামশপ (BL0001)`), `স্টক হিসাব রাখবেন?` (checked), `সতর্কতার পরিমাণ`, `Not for selling`, `পণ্যের ধরন*` (`একক`), `প্রযোজ্য ট্যাক্স`, `বিক্রয়মূল্যে ট্যাক্সের ধরন*` (`আলাদা`), `ডিফল্ট ক্রয়মূল্য (ট্যাক্স ছাড়া)*`, `Margin(%)` (`25.00`), `ডিফল্ট বিক্রয়মূল্য (ট্যাক্স ছাড়া)*`.
- **Actions:** `সেভ ও ওপেনিং স্টক যোগ করুন`, `Save And Add Another`, `সেভ`.

### 6.3 লেবেল প্রিন্ট (`/labels/show`)
- **UI:** Product search (`লেবেল প্রিন্ট করতে পণ্যের নাম লিখুন`), table (`পণ্য`, `কতগুলো বারকোড প্রিন্ট করবেন?`, `বিক্রয় মূল্যের গ্রুপ`), checkboxes & font size spinbuttons (`8`–`40`) for `ব্যবসার নাম`, `পণ্যের নাম`, `Product Variation`, `Product Price`, `Barcode Number Size`, `Show Price` (`ট্যাক্সসহ`/`ট্যাক্স ছাড়া`), `Printer Setting` (20/30/32/40/50 per sheet or Continuous Rolls), `Print বারকোড প্রিন্ট করুন`.

### 6.4 ভ্যারিয়েশন (`/variation-templates`)
- **Table:** `ভ্যারিয়েশন`, `মান`, `অ্যাকশন`.
- **`ভ্যারিয়েশন যোগ করুন` Modal:** Variation name + dynamic value inputs (`Add variation values`).

### 6.5 পণ্য ইমপোর্ট (`/import-products`)
- **UI:** File upload + `সাবমিট`, template (`/files/import_products_csv_template.xls`), `নির্দেশনা` table documenting 37 columns.

### 6.6 Import Opening Stock (`/import-opening-stock`)
- **UI:** File upload + `সাবমিট`, template (`/files/import_opening_stock_csv_template.xls`), `নির্দেশনা` table for 6 columns (`SKU/সিরিয়াল কোড*`, `শাখা`, `পরিমাণ*`, `প্রতি ইউনিটের দাম (ট্যাক্স ছাড়া)*`, `লট নম্বর`, `মেয়াদ শেষের তারিখ`).

### 6.7 বিক্রয় মূল্যের গ্রুপ (`/selling-price-group`)
- **UI:** `Export Selling Price Group Prices` link, file upload + `সাবমিট`, 3-step instructions, `যোগ করুন` button, table (`নাম`, `বিবরণ`, `অ্যাকশন`).
- **`Add Selling Price Group` Modal:** Name, Description.

### 6.8 ইউনিট (`/units`)
- **Default Data:** `Pieces` / `Pc(s)` (`Allow decimal: না`).
- **Table:** `নাম`, `Short name`, `Allow decimal`, `অ্যাকশন` (`এডিট`, `ডিলিট`).
- **`Add Unit` Modal:** `নাম:*`, `Short name:*`, `Allow decimal:*` (`বাছাই করুন`, `হ্যাঁ`, `না`), checkbox `Add as multiple of other unit`, `সেভ` / `বন্ধ করুন`.

### 6.9 ক্যাটাগরি (`/taxonomies?type=product`)
- **Table:** `ক্যাটাগরি`, `Category Code`, `বিবরণ`, `অ্যাকশন`.
- **`যোগ করুন` Modal:** `Category name:*`, `Category Code:` ("Category code is same as HSN code"), `বিবরণ:` (textarea), `সেভ` / `বন্ধ করুন`.

### 6.10 ব্র্যান্ড (`/brands`)
- **Table:** `ব্র্যান্ড`, `নোট`, `অ্যাকশন`.
- **`Add brand Name` Modal:** `Brand name:*`, `Short description:`, checkbox `Use for repair?`, `সেভ` / `বন্ধ করুন`.

### 6.11 Warranties (`/warranties`)
- **Table:** `নাম`, `বিবরণ`, `Duration`, `অ্যাকশন`.
- **`Add Warranty` Modal:** `নাম:*`, `বিবরণ:` (textarea), `Duration:*` (number spinbutton + unit select: `বাছাই করুন`, `দিন`, `মাস`, `Years`), `সেভ` / `বন্ধ করুন`.

---

## 7. Module 4: Purchases (`ক্রয়`)

### 7.1 ক্রয়ের তালিকা (`/purchases`)
- **Controls:** `ফিল্টার` (branch, supplier, status, payment status, date range), `যোগ করুন` (`/purchases/create`), DataTable exports, summary footer (`Purchase Due`, `ক্রয় ফেরত`).
- **Columns:** `অ্যাকশন`, `তারিখ`, `রেফারেন্স নং`, `শাখা`, `সাপ্লায়ার`, `ক্রয়ের অবস্থা`, `পরিশোধের অবস্থা`, `সর্বমোট`, `বাকি পেমেন্ট`, `যোগ করেছেন`.

### 7.2 ক্রয় Add (`/purchases/create`)
- **Form Fields:** `ব্যবসার শাখা*`, `সাপ্লায়ার*` + `New Supplier`, `Suplier Info`, `ক্রয়ের অবস্থা*`, `Purchase Ref. No`, `Purchase Date*`, Barcode scan + `Enter Product name / SKU / Scan bar code` + `New Product`.
- **Line Items:** `#`, `পণ্যের নাম`, `ক্রয়ের পরিমাণ`, `ক্রয় মূল্য`, `ডিসকাউন্টের হার`, `সারির মোট`, `বিক্রয় মূল্য`.
- **Summary & Payment:** `Write Note here...`, `Dis. Type` + value, `(+) Additional Charges`, `Total Bill`; **পেমেন্ট Add** (`অ্যাডভান্স ব্যালেন্স`, `টাকার পরিমাণ*`, `Paid on*`, `পেমেন্টের মাধ্যম*` [Advance, নগদ, কার্ড, চেক, ব্যাংক ট্রান্সফার, অন্যান্য, Custom Payment 1–7], `পেমেন্ট নোট`, `বকেয়া`).
- **Submit Buttons:** `Save Purchase (Paid)`, `Save Purchase (Due)`.

### 7.3 ক্রয় ফেরতের তালিকা (`/purchase-return`)
- **Controls:** `ফিল্টার`, `যোগ করুন` (`/purchase-return/create`).
- **Columns:** `তারিখ`, `রেফারেন্স নং`, `Parent Purchase`, `শাখা`, `সাপ্লায়ার`, `পরিশোধের অবস্থা`, `সর্বমোট`, `বাকি পেমেন্ট`, `অ্যাকশন`.

### 7.4 Add Purchase Return (`/purchase-return/create`)
- **Form Fields:** `সাপ্লায়ার*`, `ব্যবসার শাখা*`, `রেফারেন্স নং`, `তারিখ*`, `ডকুমেন্ট যোগ করুন` (max 20 MB, jpg/png/webp/gif/bmp/avif), `Search Products` + table (`পণ্য`, `পরিমাণ`, `একক মূল্য`, `সাবটোটাল`), `ক্রয়ের ট্যাক্স`, `মোট টাকা`, `সাবমিট`.

---

## 8. Module 5: Sales & POS (`বিক্রয়`)

### 8.1 সকল বিক্রয় (`/sells`)
- **Controls:** `ফিল্টার`, bulk `Print Invoice(s)` & `Print Packing Slip(s)`, DataTable exports.
- **Columns:** Checkbox, `অ্যাকশন`, `তারিখ`, `চালান নং`, `Customer name`, `ফোন নম্বর`, `শাখা`, `পরিশোধের অবস্থা`, `পেমেন্টের মাধ্যম`, `মোট টাকা`, `মোট পরিশোধিত`, `Sell Due`, `Sell Return Due`, `ডেলিভারির অবস্থা`, `মোট আইটেম`, `যোগ করেছেন`, `বিক্রয়ের নোট`, `স্টাফ নোট`, `ডেলিভারির তথ্য`.

### 8.2 বিক্রয় যোগ করুন (`/sells/create`)
- **Form Fields:** Branch selector (`সুনামশপ (BL0001)`), `Status` (`ফাইনাল`, `ড্রাফট`, `কোটেশন`, `Proforma`), `চালান নং`, `Sale Date*`, `কাস্টমার*` (`Walk-In Customer`) + `New Customer`, barcode/product search + search config.
- **Line Items & Totals:** `Item Name`, `Selling Quantity(Qty.)`, `Unit Price(TK.)`, `ডিসকাউন্ট`, `সাবটোটাল`; `Write sale note here...`, `ছাড়ের ধরন*` (`নির্দিষ্ট`/`শতকরা`), `Shipping Charge` + shipping status (`অর্ডার করা হয়েছে`, `Packed`, `Shipped`, `Delivered`, `বাতিল`, `Returned`, `পেন্ডিং`, `Partial Delivered`), `Add Tax*`, `Total Bill`.
- **Payment & Buttons:** `অ্যাডভান্স ব্যালেন্স`, `টাকার পরিমাণ*`, `Paid on*`, `পেমেন্টের মাধ্যম*`, `পেমেন্ট নোট`, `ফেরত টাকা`, `ব্যালেন্স`; buttons `Save and print`, `DUE Sell`, `সেভ`.

### 8.3 List POS (`/pos`)
- **UI:** Shows `Close Register` in the top navbar, `ফিল্টার`, `যোগ করুন` (`/pos/create`), and same columns as `সকল বিক্রয়` (without row checkbox).

### 8.4 POS Mode → Cash Register Gate (`/pos/create` → `/cash-register/create`)
- **Behavior:** Accessing `/pos/create` when no cash register is open redirects automatically to `https://pro11.ssbd.site/cash-register/create` (`Open Cash Register - সুনামশপ`).
- **Form:** `Cash in hand:*` textbox + `Open Register` button.

### 8.5 Order List (Draft) (`/sells/drafts`)
- **Filter Fields:** `ব্যবসার শাখা:` (`সব`), `ব্যবহারকারী:` (`সব`), `কাস্টমার:` (`All customers`), `তারিখের সীমা:`, `Product:`.
- **Controls & Table:** `Create order (Draft)` (`/pos/create`); columns: Checkbox, `অ্যাকশন`, `তারিখ`, `রেফারেন্স নং`, `Customer name`, `ফোন নম্বর`, `মোট আইটেম`, `যোগ করেছেন`, `শাখা`.

### 8.6 Add Draft (`/sells/create?status=draft`) & Add Quotation (`/sells/create?status=quotation`)
- Pre-configured sale forms without the Status selector or immediate payment block (`Save and print`, `DUE Sell`, `সেভ`).

### 8.7 কোটেশনের তালিকা (`/sells/quotations`)
- **Filter Fields:** `ব্যবসার শাখা:`, `কাস্টমার:`, `তারিখের সীমা:`, `ব্যবহারকারী:`.
- **Table:** `তারিখ`, `রেফারেন্স নং`, `Customer name`, `ফোন নম্বর`, `শাখা`, `মোট আইটেম`, `যোগ করেছেন`, `অ্যাকশন`.

### 8.8 বিক্রয় ফেরতের তালিকা (`/sell-return`)
- **Filter Fields:** `ব্যবসার শাখা:`, `কাস্টমার:`, `তারিখের সীমা:`, `ব্যবহারকারী:`.
- **Table:** `তারিখ`, `চালান নং`, `Parent Sale`, `Customer name`, `শাখা`, `পরিশোধের অবস্থা`, `মোট টাকা`, `বাকি পেমেন্ট`, `অ্যাকশন`.

### 8.9 Shipments (`/shipments`)
- **Filter Fields:** `ব্যবসার শাখা:`, `কাস্টমার:`, `তারিখের সীমা:`, `ব্যবহারকারী:`, `পরিশোধের অবস্থা:`, `ডেলিভারির অবস্থা:`.
- **Table:** `অ্যাকশন`, `তারিখ`, `চালান নং`, `Customer name`, `ফোন নম্বর`, `শাখা`, `ডেলিভারির অবস্থা`, `পরিশোধের অবস্থা`.

### 8.10 ডিসকাউন্ট (`/discount`)
- **Controls & Table:** `যোগ করুন`, `Deactivate Selected`; columns: Checkbox, `নাম`, `Starts At`, `Ends At`, `ডিসকাউন্টের পরিমাণ`, `Priority`, `ব্র্যান্ড`, `ক্যাটাগরি`, `পণ্য`, `শাখা`, `অ্যাকশন`.
- **`Add Discount` Modal:** `নাম:*`, `পণ্য:` (multi-select), `ব্র্যান্ড:`, `ক্যাটাগরি:`, `শাখা:*`, `Priority:`, `ছাড়ের ধরন:*`, `ডিসকাউন্টের পরিমাণ:*`, `Starts At:`, `Ends At:`, `বিক্রয় মূল্যের গ্রুপ:` (`সব`, `ডিফল্ট বিক্রয়মূল্য`), checkboxes `Apply in customer groups` & `Is active` (checked), `সেভ` / `বন্ধ করুন`.

### 8.11 Import Sales (`/import-sales`)
- **UI:** Excel upload + `Upload and review`, template (`/files/import_sales_template.xlsx`), 13-field `নির্দেশনা`, `Imports` history table (`Import batch`, `Import time`, `তৈরি করেছেন`, `ইনভয়েস`, `অ্যাকশন`).

---

## 9. Module 6: Stock Transfers & Stock Adjustments

### 9.1 স্টক ট্রান্সফারের তালিকা (`/stock-transfers`)
- **Controls & Table:** `যোগ করুন` (`/stock-transfers/create`); columns: `তারিখ`, `রেফারেন্স নং`, `যে শাখা থেকে`, `যে শাখায়`, `স্ট্যাটাস`, `ডেলিভারি খরচ`, `মোট টাকা`, `অতিরিক্ত নোট`, `অ্যাকশন`.

### 9.2 স্টক ট্রান্সফার যোগ করুন (`/stock-transfers/create`)
- **Form:** `তারিখ*`, `রেফারেন্স নং`, `স্ট্যাটাস*`, `যে শাখা থেকে*`, `যে শাখায়*`, `Search Products` (disabled until source branch is chosen), items table (`পণ্য`, `পরিমাণ`, `একক মূল্য`, `সাবটোটাল`), `ডেলিভারি খরচ`, `অতিরিক্ত নোট`, `মোট টাকা`, `সেভ`.

### 9.3 List Stock Adjustments (`/stock-adjustments`)
- **Filter Fields:** `ব্যবসার শাখা:` (`সব শাখা`), `তারিখের সীমা:`.
- **Controls & Table:** `Add New >>>` (`/stock-adjustments/create`), `Total Quantity` footer; columns: `অ্যাকশন`, `তারিখ`, `রেফারেন্স নং`, `শাখা`, `Adjustment type`, `মোট টাকা`, `মোট ফেরত পাওয়া টাকা`, `Product Stock Adjustment Details`, `Reason`, `যোগ করেছেন`.

### 9.4 Add Stock Adjustment (`/stock-adjustments/create`)
- **Form:** `ব্যবসার শাখা*`, `Adjustment Reason*` (default `Damage Product` + `Write custom reason`), `রেফারেন্স নং`, `Adj. Type*` (`Product (+)` / `Product (-)`), `তারিখ*`, product search + items table, `মোট টাকা`, `মোট ফেরত পাওয়া টাকা`, `সেভ`.

---

## 10. Module 7: Expenses (`খরচ`)

### 10.1 খরচের তালিকা (`/expenses`)
- **Filter Fields:** `ব্যবসার শাখা:`, `Expense:`, `কন্টাক্ট:`, `খরচের বিষয়-সমূহ:`, `সাব-ক্যাটাগরি:`, `তারিখের সীমা:`, `পরিশোধের অবস্থা:`.
- **Controls & Table:** `যোগ করুন` (`/expenses/create`); columns: `অ্যাকশন`, `তারিখ`, `রেফারেন্স নং`, `Recurring details`, `খরচের বিষয়-সমূহ`, `সাব-ক্যাটাগরি`, `শাখা`, `পরিশোধের অবস্থা`, `ট্যাক্স`, `মোট টাকা`, `বাকি পেমেন্ট`, `Expense`, `কন্টাক্ট`, `খরচের বিস্তারিত লিখুন`, `যোগ করেছেন`.

### 10.2 খরচ Add (`/expenses/create`)
- **Form:** `Business Location*`, `Ref. No`, `Date`, `Expense for contact`, dynamic **Expense Details** rows (`EXPENSE CATEGORY`, `SUB CATEGORY`, `NOTE`, `AMOUNT`, remove ``, `Add Expense`, `Total Expense`, `Amount in words`), **Payment Info** (`টাকার পরিমাণ*`, `Paid on*`, `পেমেন্টের মাধ্যম*`, `পেমেন্ট নোট`, `বাকি পেমেন্ট`), `সেভ`.

### 10.3 খরচের ক্যাটাগরি (`/expense-categories`)
- **Table:** `খরচের বিষয়-সমূহের নাম`, `Category code`, `অ্যাকশন`.
- **`খরচের বিষয়-সমূহ Add করুন` Modal:** `খরচের বিষয়-সমূহের নাম:*`, `Category code:`, checkbox `Add as sub-category`, `সেভ` / `বন্ধ করুন`.

---

## 11. Module 8: Reports (`রিপোর্ট` — 19 Pages)

| # | Report Name & URL | Filters | Key Content, Sub-Tabs & Table Columns |
| :-: | :--- | :--- | :--- |
| 1 | **লাভ / লোকসান রিপোর্ট**<br>`/reports/profit-loss` | Branch (`সব শাখা`), `তারিখ দিয়ে ফিল্টার` | `Print`, full P&L summary (`ওপেনিং/ক্লোজিং স্টক`, `মোট ক্রয়`, `মোট স্টক অ্যাডজাস্টমেন্ট`, `মোট খরচ`, shipping/additional expenses, discounts, rewards, payroll, production cost, `মোট বিক্রয়`, returns, round off, **`মোট লাভ`**, **`নেট লাভ`**).<br>**8 Tabs:** `Profit by products` (`পণ্য`, `মোট লাভ`), `categories` (`ক্যাটাগরি`, `মোট লাভ`), `brands` (`ব্র্যান্ড`, `মোট লাভ`), `locations` (`শাখা`, `মোট লাভ`), `invoice` (`চালান নং`, `সর্বমোট বিল`, `Total Costing`, `মোট লাভ`), `date` (`তারিখ`, `মোট লাভ`), `customer` (`কাস্টমার`, `মোট লাভ`), `day` (`দিন` সোমবার–রবিবার, `মোট লাভ`). |
| 2 | **ক্রয় ও বিক্রয় রিপোর্ট**<br>`/reports/purchase-sell` | Branch, `তারিখ দিয়ে ফিল্টার` | `Print`, **ক্রয়** card, **বিক্রয়** card, **Overall** (`বিক্রয় - ক্রয়`, `বাকি টাকা`). |
| 3 | **করের রিপোর্ট**<br>`/reports/tax-report` | Branch, `কন্টাক্ট`, `তারিখের সীমা` | `Print`, `আউটপুট ট্যাক্স - ইনপুট ট্যাক্স - খরচের ট্যাক্স`.<br>**3 Tabs:** `ইনপুট ট্যাক্স` (`তারিখ`, `রেফারেন্স নং`, `সাপ্লায়ার`, `ট্যাক্স নম্বর`, `মোট টাকা`, `পেমেন্টের মাধ্যম`, `ডিসকাউন্ট`), `আউটপুট ট্যাক্স` (`তারিখ`, `চালান নং`, `কাস্টমার`, `ট্যাক্স নম্বর`, `মোট টাকা`, `পেমেন্টের মাধ্যম`, `ডিসকাউন্ট`), `Expense Tax` (`তারিখ`, `রেফারেন্স নং`, `ট্যাক্স নম্বর`, `মোট টাকা`, `পেমেন্টের মাধ্যম`). |
| 4 | **কাস্টমার ও সাপ্লায়ার রিপোর্ট**<br>`/reports/customer-supplier` | Customer Group, Type, Branch, Contact, Date Range | `কন্টাক্ট`, `মোট ক্রয়`, `Total Purchase Return`, `মোট বিক্রয়`, `Total Sell Return`, `Opening Balance Due`, `বকেয়া`. |
| 5 | **কাস্টমার গ্রুপ রিপোর্ট**<br>`/reports/customer-group` | Customer Group, Branch, Date Range | `ক্রেতার গ্রুপ`, `মোট বিক্রয়`. |
| 6 | **স্টক রিপোর্ট**<br>`/reports/stock-report` | Branch, Category, Sub-category, Brand, Unit | `অ্যাকশন`, `SKU`, `পণ্য`, `Variation`, `ক্যাটাগরি`, `শাখা`, `প্রতি ইউনিটের বিক্রয়মূল্য`, `বর্তমান স্টক`, `Stock Value (purchase/sale)`, `Potential profit`, `মোট বিক্রি হওয়া ইউনিট`, `Total Unit Transfered`, `Total Unit Adjusted`, `Custom Field1–4`. |
| 7 | **স্টক অ্যাডজাস্টমেন্ট রিপোর্ট**<br>`/reports/stock-adjustment-report` | Branch, `তারিখ দিয়ে ফিল্টার` | 4 summary cards (`মোট স্বাভাবিক`, `মোট অস্বাভাবিক`, `মোট স্টক অ্যাডজাস্টমেন্ট`, `মোট ফেরত পাওয়া টাকা`); table (`অ্যাকশন`, `তারিখ`, `রেফারেন্স নং`, `শাখা`, `Adjustment type`, `মোট টাকা`, `মোট ফেরত পাওয়া টাকা`, `Reason`, `যোগ করেছেন`). *(See §13 for JS console bug.)* |
| 8 | **জনপ্রিয় পণ্য**<br>`/reports/trending-products` | Branch, Category, Sub-cat, Brand, Unit, Date Range, `পণ্যের সংখ্যা` (`5`), Product Type + `ফিল্টার অ্যাপ্লাই করুন` | `Print`, bar chart (`Values` / `মোট বিক্রি হওয়া ইউনিট`). |
| 9 | **Product Entry Stock Report**<br>`/reports/product-entry-stock-report` | Search Product, Supplier, Branch, Date Range, Brand | `পণ্য`, `SKU/সিরিয়াল কোড`, `সাপ্লায়ার`, `রেফারেন্স নং`, `তারিখ`, `পরিমাণ`, `Total Unit Adjusted`, `প্রতি ইউনিটের ক্রয়মূল্য`, `সাবটোটাল`, `Lot / IMEI / Serial`. |
| 10 | **পণ্য রিপোর্ট (Items Report)**<br>`/reports/items-report` | Supplier, Purchase Date, Customer, Sell Date, Branch, `Only manufactured products` | `পণ্য`, `SKU/সিরিয়াল কোড`, `বিবরণ`, `Purchase Date`, `ক্রয়`, `লট নম্বর`, `সাপ্লায়ার`, `ক্রয় মূল্য`, `Sold Qty × Purchase Price`, `Sell Date`, `বিক্রয়`, `কাস্টমার`, `শাখা`, `Sell Quantity`, `বিক্রয় মূল্য`, `সাবটোটাল`. |
| 11 | **পণ্য ক্রয় রিপোর্ট**<br>`/reports/product-purchase-report` | Search Product, Supplier, Branch, Date Range, Brand | `পণ্য`, `SKU/সিরিয়াল কোড`, `সাপ্লায়ার`, `রেফারেন্স নং`, `তারিখ`, `পরিমাণ`, `Total Unit Adjusted`, `প্রতি ইউনিটের ক্রয়মূল্য`, `সাবটোটাল`, `Lot / IMEI / Serial`. |
| 12 | **পণ্য বিক্রয় রিপোর্ট**<br>`/reports/product-sell-report` | Search Product, Customer, Group, Branch, Category, Brand, Date Range, `Time range` (`12:00`–`11:59`) | **5 Tabs:** `Detailed` (`পণ্য`, `SKU`, `Customer name`, `যোগাযোগ আইডি`, `চালান নং`, `তারিখ`, `পরিমাণ`, `একক মূল্য`, `ডিসকাউন্ট`, `ট্যাক্স`, `Rate`, `মোট`, `Lot / IMEI / Serial`), `Detailed (With purchase)` (`পণ্য`, `SKU`, `Customer name`, `চালান নং`, `তারিখ`, `Purchase ref no.`, `Supplier Name`, `পরিমাণ`), `Grouped` (`পণ্য`, `SKU`, `তারিখ`, `বর্তমান স্টক`, `মোট বিক্রি হওয়া ইউনিট`, `মোট`), `By Category`, `By Brand`. |
| 13 | **Purchase Payment Report**<br>`/reports/purchase-payment-report` | Supplier, Branch, Date Range | `রেফারেন্স নং`, `Paid on`, `টাকার পরিমাণ`, `সাপ্লায়ার`, `পেমেন্টের মাধ্যম`, `ক্রয়`, `অ্যাকশন`. |
| 14 | **Sell Payment Report**<br>`/reports/sell-payment-report` | Customer, Branch, Payment Method, Group, Date Range | `রেফারেন্স নং`, `Paid on`, `টাকার পরিমাণ`, `কাস্টমার`, `ক্রেতার গ্রুপ`, `পেমেন্টের মাধ্যম`, `বিক্রয়`, `অ্যাকশন`. |
| 15 | **খরচের রিপোর্ট**<br>`/reports/expense-report` | Branch, Category, Date Range + `ফিল্টার অ্যাপ্লাই করুন` | Chart (`Values` / `মোট খরচ`) + table (`খরচের ক্যাটাগরি`, `মোট খরচ`). |
| 16 | **ক্যাশ রেজিস্টার রিপোর্ট**<br>`/reports/register-report` | User, Status, Date Range | Table (`খোলার সময়`, `বন্ধের সময়`, `শাখা`, `ব্যবহারকারী`, Card Slips, Cheques, Cash, Bank Transfer, Advance, Custom Payment 1–7, Other, `মোট`, `অ্যাকশন`).<br>**`দেখুন` Modal (`Register Details`):** Opening/Closing window, `Cash in hand: ৳ 500.00`, payment method table (`বিক্রয়` / `খরচ`), sales/refund summary lines, `বিক্রি হওয়া পণ্যের বিস্তারিত` (`#`, `SKU`, `পণ্য`, `পরিমাণ`, `মোট টাকা`), `Print` / `বাতিল`. |
| 17 | **বিক্রয় প্রতিনিধির রিপোর্ট**<br>`/reports/sales-representative-report` | User, Branch, Date Range | `সারসংক্ষেপ` (`মোট বিক্রয় - Total Sales Return`, `মোট খরচ`).<br>**3 Tabs:** `এন্ট্রি করা বিক্রয়` (`তারিখ`, `চালান নং`, `Customer name`, `শাখা`, `পরিশোধের অবস্থা`, `মোট টাকা`, `মোট পরিশোধিত`, `মোট বাকি`), `কমিশনসহ বিক্রয়` (adds `Total Profit`), `খরচ` (`তারিখ`, `রেফারেন্স নং`, `খরচের বিষয়-সমূহ`, `শাখা`, `পরিশোধের অবস্থা`, `মোট টাকা`, `Expense`, `খরচের বিস্তারিত লিখুন`). |
| 18 | **Activity Log**<br>`/reports/activity-log` | `By`, `Subject Type`, Date Range | `তারিখ`, `Subject Type`, `অ্যাকশন`, `By`, `নোট` (shows 3 `লগইন` rows by `সুনামশপ`). |
| 19 | **কম স্টক তালিকা** *(Quick Link)*<br>`/reports/product-stock-alert` | `শাখা সিলেক্ট করুন` | `পণ্য`, `শাখা`, `বর্তমান স্টক`. |

---

## 12. Module 9: Settings (`সেটিংস` — 11 Sections & All 14 Business Settings Tabs)

### 12.1 ব্যবসার সেটিংস (`/business/settings`) — All 14 Tabs
Includes top settings search combobox (`খুঁজুন`) and global `সেটিংস আপডেট` button:

1. **ব্যবসা:** `ব্যবসার নাম*` (`সুনামশপ`), `Start Date` (`12/14/2026`), `ডিফল্ট লাভের হার*` (`25.00`), `Currency` (`Bangladesh - Taka(BDT)`), `মুদ্রার চিহ্নের অবস্থান` (`টাকার আগে`), `টাইম জোন` (`Asia/Dhaka`), `লোগো আপলোড` (max 20 MB), `অর্থবছর শুরুর মাস` (`জানুয়ারি`), `স্টক হিসাবের পদ্ধতি*` (`FIFO`), `লেনদেন এডিট করার সময় (দিন)*` (`30`), `তারিখের ফরম্যাট*` (`mm/dd/yyyy`), `সময়ের ফরম্যাট*` (`২৪ ঘণ্টা`), `Currency precision*` (`2`), `Quantity precision*` (`2`).
2. **ট্যাক্স:** `Tax 1 Name:`, `Tax 1 No.:`, `Tax 2 Name:`, `Tax 2 No.:`, `ক্রয় ও বিক্রয়ের প্রতিটি পণ্যে ট্যাক্স চালু করুন` checkbox (unchecked).
3. **পণ্য:** `SKU প্রিফিক্স:`, `পণ্যের মেয়াদ চালু করুন:` checkbox + disabled expiry type select, `Enable SKU Sequence`, `ব্র্যান্ড চালু করুন` (checked), `ক্যাটাগরি চালু করুন` (checked), `সাব-ক্যাটাগরি চালু করুন` (checked), `দাম ও ট্যাক্সের তথ্য চালু করুন` (checked), `ডিফল্ট ইউনিট:`, `Logo Print In Barcode ?`, `র‍্যাক চালু করুন`, `সারি চালু করুন`, `Enable Image?`, `Enable Warranty`, `Is product image required?`.
4. **কন্টাক্ট:** `Default credit limit:`.
5. **বিক্রয়:** `ডিফল্ট বিক্রয় ডিসকাউন্ট:*` (`0.00`), `ডিফল্ট বিক্রয় ট্যাক্স:`, `বিক্রয়ে পণ্য যোগ করার পদ্ধতি:` (`পণ্য আগে থাকলে তার পরিমাণ বাড়ান`), `Amount rounding method:`, checkboxes (`Sales price is minimum selling price`, `Allow Overselling`, `Enable Sales Order`, `Is pay term required?`), `সেলস কমিশন এজেন্ট:` (`বন্ধ করুন`), `Commission Calculation Type:` (`Invoice value`), `Is commission agent required?`, `Enable payment link`, Razorpay (`Key ID`, `Key Secret`), Stripe (`Stripe public key`, `Stripe secret key`).
6. **বিক্রি করুন-POS Mode:** Keyboard shortcuts (`shift+e`, `shift+p`, `shift+d`, `shift+c`, `f2`, Weighing Scale, `shift+i`, `shift+t`, `shift+r`, `shift+f`, `f4`), 18 POS toggle checkboxes (all unchecked), Weighing Scale barcode (`Prefix`, `Product sku length: 5`, `Quantity integer part length: 4`, `Quantity fractional part length: 3`).
7. **ক্রয়:** `Enable editing product price from purchase screen` (checked), `ক্রয়ের স্ট্যাটাস চালু করুন` (checked), `লট নম্বর চালু করুন`, `Enable purchase order`, `Enable Purchase Requisition`.
8. **পেমেন্ট:** `Cash Denominations:`, `Enable cash denomination on:` (`POS screen`, `All screens` [selected]), `Enable cash denomination for payment methods:`, `Strict check`.
9. **ড্যাশবোর্ড:** `View Stock Expiry Alert For:*` (`30` `দিন`).
10. **সিস্টেম:** `Theme Color`, `Default datatable page entries` (`25`), `সাহায্যের লেখা দেখান` (checked).
11. **Prefixes:** `ক্রয়` (`PO`), `ক্রয় ফেরত`, `Purchase Requisition`, `Purchase Order`, `Stock Transfer` (`ST`), `স্টক অ্যাডজাস্টমেন্ট` (`SA`), `বিক্রয় ফেরত` (`CN`), `খরচ` (`EP`), `কন্টাক্ট` (`CO`), `Purchase Payment` (`PP`), `Sell Payment` (`SP`), `Expense Payment`, `ব্যবসার শাখা` (`BL`), `ইউজারনেম` (`admin@sunamshop`), `Subscription No.`, `ড্রাফট`, `Sales Order`.
12. **Reward Point Settings:** `Enable Reward Point`, `Reward Point Display Name`, Earning (`Amount spend for unit point: 1.00`, `Minimum order total: 1.00`, `Maximum points per order`), Redeem (`Redeem amount per unit point: 1.00`, `Minimum order total: 1.00`, `Minimum redeem point`, `Maximum redeem point per order`, `Reward Point expiry period` + `মাস`/`বছর`).
13. **Modules (`মডিউল চালু/বন্ধ করুন`):** Protected by a PIN/code gate (*"Verify the module access code to access module settings for 10 minutes."* → `module access code` + `Verify & Unlock Modules`).
14. **Custom Labels:** Custom Payments (`1`–`7`), Contact (`1`–`10`), Product (`1`–`4`), Location (`1`–`4`), User (`1`–`4`), Purchase (`1`–`4` + `Is required`), Purchase Shipping (`1`–`5` + `Is required`), Sell (`1`–`4` + `Is required`), Sale Shipping (`1`–`5` + `Is required` + `Is default for contact`), Types of Service (`1`–`6`).

### 12.2 ব্যবসার শাখা (`/business-location` & `/business-location/161/settings`)
- **Active Branch:** `সুনামশপ`, Location ID `BL0001`, `মঙ্গলকাটা বাজার, সুনামগঞ্জ সদর, সুনামগঞ্জ।`, Bangladesh, Default scheme/layouts.
- **`শাখা এডিট` Modal (`BL0001`):** `নাম:*` (`সুনামশপ`), `Location ID:` (`BL0001`), `এলাকার পরিচিত স্থান:`, `শহর:*` (`N`), `Zip Code:*` (`N`), `জেলা / বিভাগ:*` (`N`), `দেশ:*` (`Bangladesh`), `মোবাইল:` (`01941145876`), alternate phone/email/website, `Invoice scheme:*` (`Default`), `Invoice layout for POS:*` (`Default`), `Invoice layout for sale:*` (`Default`), `Default Selling Price Group:`, `Custom field 1–4`, `POS screen Featured Products`, `Payment Options` (all 12 checked: নগদ, কার্ড, চেক, ব্যাংক ট্রান্সফার, অন্যান্য, Custom Payment 1–7).
- **Location Receipt Settings (`/business-location/161/settings`):** `Receipt Settings` tab (`Auto print invoice after finalizing`: `Yes`, `Receipt Printer Type*`: `Browser Based Printing`, `Invoice layout*`: `Default`, `Invoice scheme*`: `Default`, `আপডেট`).

### 12.3 চালানের সেটিংস (`/invoice-schemes`, `/invoice-layouts/create`, `/invoice-layouts/173/edit`)
- **Tab 1 — `Invoice Schemes`:** Table (`নাম`, `Prefix`, `Start from`, `Invoice Count`, `Number of digits`, `অ্যাকশন` — 1 default `Default` / `ডিফল্ট`). `Add new invoice scheme` modal supports `FORMAT: XXXX` / `FORMAT: 2026-XXXX`, `Preview` (`#0000`), `Prefix`, `Start from` (`0`), `Number of digits` (`4`–`10`), `Set as default`.
- **Tab 2 — `Invoice Layouts`:** Lists `Default` (`/invoice-layouts/173/edit`).
- **`Default` Layout Settings (`/invoice-layouts/173/edit` & `/invoice-layouts/create`):**
  - Designs: `Classic (For normal printer)` (selected), `Elegant`, `Detailed`, `Columnize Taxes`, `Slim` (80mm), `Slim 2` (80/58mm).
  - Sections: `Show Product with Variations`, Watermark/Letterhead/Logo (max 1 MB), TinyMCE v5 Header & Footer editors, `Sub Heading Line 1–5`, Invoice/Quotation/Proforma/Sales Order headings, Date/Due Date format, `Show location name` (checked), `Show Customer information` (checked), Address fields (`এলাকার পরিচিত স্থান`, `শহর`, `জেলা / বিভাগ`, `দেশ`, `Zip Code` checked), Mobile & Tax 1 details (checked), Product table labels + `SKU দেখান` & `ক্যাটাগরি কোড বা HSN কোড দেখান` (checked), Totals/Payment info (`Show Payment information` checked, `Word Format`: `International`/`Indian`), QR Code (`Show QR Code`, `Show Labels`, `ZATCA (Fatoora) QR code`, 11 fields), `Restaurant module settings`, `Credit Note / Sell Return Details`, `আপডেট` / `সেভ`.

### 12.4 Barcode Settings (`/barcodes` & `/barcodes/create`)
- **Table:** `Sticker Sheet setting Name`, `Sticker Sheet setting Description`, `অ্যাকশন`.
- **`Add barcode sticker setting` (`/barcodes/create`):** `Sticker Sheet setting Name*`, Description, `Continous feed or rolls`, top/left margins, sticker & paper width/height, stickers per row, row/column spacing, stickers per sheet, `Set as default`, `সেভ`.

### 12.5 নোটিফিকেশন টেমপ্লেট (`/notification-templates`)
- **Customer Notifications (5 Tabs):** `New Sale`, `Payment Received`, `Payment Remider`, `New Booking`, `New Quotation` (available tags, `SMS Body`, `Auto SMS to customer`, `Auto SMS to authority numbers` + numbers list).
- **Supplier Notifications (5 Tabs):** `New Order`, `Payment Paid`, `Items Received`, `Items Pending`, `Purchase Order` (available tags, `SMS Body`, `সেভ`).

### 12.6 ব্যবহারকারী (`/users` & `/users/create`)
- **Users List:** 1 active user (`admin@sunamshop`, Name `সুনামশপ`, Role `Admin`). Columns: `ইউজারনেম`, `নাম`, `ভূমিকা`, `ইমেইল`, `অ্যাকশন` (`এডিট`, `দেখুন`, `ডিলিট`).
- **`Add user` (`/users/create`):** Basic info (`Prefix`, `প্রথম নাম*`, `শেষ নাম`, `ইমেইল*`, `Is active ?`), `Roles and Permissions` (`Allow login`, `ইউজারনেম`, `পাসওয়ার্ড*`, `ভূমিকা*`, `Access locations`), `বিক্রয়` (`সেলস কমিশনের হার (%)`, `Max sales discount percent`, `Allow Selected Contacts`), `More Informations` & `Bank Details`, `HRM Details` (`Department`, `Designation`), `Payroll` (`Basic salary`, `Pay Components`), `সেভ`.

### 12.7 ভূমিকাসমূহ (`/roles`, `/roles/331/edit`, `/roles/create`)
- **Roles List:** `অ্যাডমিন` (built-in, no edit/delete buttons) and `ক্যাশিয়ার` (`/roles/331/edit`).
- **`ক্যাশিয়ার` (`Cashier`) Active Permissions:** Only **2** groups enabled — `বিক্রি করুন-POS Mode` (`View/Add/Edit/Delete POS sell`) and `ক্যাশ রেজিস্টার` (`View/Close cash register`).
- **All 29 Permission Sections on Role Form:** `অন্যান্য`, `ব্যবহারকারী`, `ভূমিকাসমূহ`, `সাপ্লায়ার`, `কাস্টমার`, `পণ্য`, `Purchase & Stock Adjustment`, `বিক্রি করুন-POS Mode`, `বিক্রয়`, `ড্রাফট`, `কোটেশন`, `Shipments`, `ক্যাশ রেজিস্টার`, `ব্র্যান্ড`, `করের হার`, `ইউনিট`, `ক্যাটাগরি`, `রিপোর্ট`, `সেটিংস`, `খরচ`, `হোম`, `অ্যাকাউন্ট`, `Access selling price groups`, `Accounting`, `Essentials`, `Manufacturing`, `Repair`, `Superadmin`, `Woocommerce`.

### 12.8 সেলস কমিশন এজেন্ট (`/sales-commission-agents`)
- **Table:** `নাম`, `ইমেইল`, `ফোন নম্বর`, `ঠিকানা`, `সেলস কমিশনের হার (%)`, `অ্যাকশন`.
- **`সেলস কমিশন এজেন্ট যোগ করুন` Modal:** `Prefix:`, `প্রথম নাম:*`, `শেষ নাম:`, `ইমেইল:`, `ফোন নম্বর:`, `ঠিকানা:`, `সেলস কমিশনের হার (%):`, `সেভ` / `বন্ধ করুন`.

### 12.9 করের হারসমূহ (`/tax-rates`)
- **Section 1 (`All your tax rates`):** `নাম`, `Tax Rate %`, `অ্যাকশন`; **`Add Tax Rate` Modal:** `নাম:*`, `Tax Rate %:*`, `For tax group only`.
- **Section 2 (`Tax groups`):** `নাম`, `Tax Rate %`, `Sub taxes`, `অ্যাকশন`; **`Add tax group` Modal:** `নাম:*`, `Sub taxes:*` (multi-select).

### 12.10 Package Subscription (`/subscription`)
- **Observed State:** Renders the outer page shell (`Superadmin | Package Subscription - সুনামশপ` with header, sidebar, footer) with an **empty main content body** (no subscription cards/tables rendered).

### 12.11 Stock Repair (`/products/stock-repair`)
- **UI:** `Activate Stock Repair for this business` button + note (`শুধু এই page খুললে scan হবে; background-এ চলবে না।`).

---

## 13. Observations, Bugs & Technical Findings

1. **Client-Side JS Bug on `/reports/stock-adjustment-report`:**
   - The server & XHR (`GET /reports/stock-adjustment-report?start_date=2026-12-01&end_date=2026-12-31&location_id=`) return **HTTP 200**, and summary cards render `৳ 0.00`.
   - However, two uncaught JS `TypeError`s occur on load:
     - `Uncaught TypeError: Cannot read properties of undefined (reading 'style')` at `js/stock_adjustment.js?v=50:124:59`
     - `Uncaught TypeError: Cannot read properties of undefined (reading 'url')` at `updateStockAdjustmentReport` (`js/report.js?v=50:1569:10`, called from `report.js?v=50:256:9`)
   - **Impact:** The DataTable remains stuck on `"কাজ চলছে..."` ("Processing...") with no rows rendered.
2. **POS Mode Cash Register Gate:**
   - Navigating to `/pos/create` without an open register automatically redirects to `/cash-register/create` (`Open Cash Register`).
3. **Empty Subscription View:**
   - `/subscription` renders no body content for this tenant/account despite the `Superadmin` permission option existing in `/roles`.
4. **Module Settings PIN Gate:**
   - `/business/settings` → `Modules` tab is locked behind a `module access code` verification (`Verify & Unlock Modules`, 10-minute unlock window).
5. **Profile Language vs. Active Session UI:**
   - `/user/profile` shows `ভাষা: English` selected even while the active interface is in Bengali (`<html lang="bn">`).
6. **Non-Destructive Audit Scope:**
   - All forms, modals, and filters were inspected in read-only mode; no records were created, modified, or deleted, and the cash register was not opened.
