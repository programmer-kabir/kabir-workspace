# SunamShop ERP — Full Parity 6-Phase Implementation Plan

> **উদ্দেশ্য:** পুরোনো সিস্টেম (`pro11.ssbd.site`) এবং নতুন `SunamShop Admin`-এর মধ্যে যেসব **বাগ ও মিসিং ফিচার** লাইভ ও সোর্স-কোড যাচাইয়ে নিশ্চিত হয়েছে, সেগুলোকে **৬টি ধাপে (Phase 1–6)** সাজানো হলো।
> প্রতিটি আইটেমের পাশে লেয়ার ট্যাগ দেওয়া আছে: **`[UI]`** (ব্যাকএন্ড রেডি), **`[BE+UI]`** (নতুন টেবিল লাগবে না), **`[DB+BE+UI]`** (নতুন স্কিমা/মাইগ্রেশন লাগবে)।

---

## Phase 1: Critical Bugs & Instant Fixes (সবার আগে) ✅ DONE
*কোনো নতুন DB টেবিল লাগবে না — দৈনন্দিন এন্ট্রির বড় বাগগুলো আগে বন্ধ হবে।*

- [x] **`[UI]` Add Product Save ব্লক ফিক্স:** অপশনাল `categoryId` ও `subCategoryId` ছাড়াও Save চালু করা; `variable` প্রোডাক্টে সিঙ্গেল প্রাইস/ওপেনিং স্টক বাধ্যবাধকতা সরানো (`admin/src/features/products/form/useProductForm.ts:201-203`, `productImportsTypes.ts`, `ImportProductsPage.tsx`)।
- [x] **`[BE+UI]` Add Sale ও POS ডিফল্ট কাস্টমার ফিক্স:** `contacts/list.php:85`-এ `ORDER BY c.is_default DESC, c.id ASC` করে `Walk-In Customer`-কে ডিফল্ট করা (`useSaleForm.ts`, `usePosTerminalData.ts`)।
- [x] **`[UI]` POS `saleNote` ইনপুট বক্স যোগ:** ডেড স্টেটকে `PosTotalsBar`-এ রেন্ডার করা (`PosTerminalPage.tsx`, `PosTotalsBar.tsx`)।
- [x] **`[BE+UI]` Contact Validation ঠিক করা:** নতুন কন্টাক্ট তৈরিতে `Mobile:*` বাধ্যতামূলক এবং `Name` অপশনাল করা (`ContactFormModal.tsx`, `SaleQuickCustomerModal.tsx`, `PosAuxModals.tsx`, `PurchaseQuickModals.tsx`, `contacts/create.php`)।
- [x] **`[UI]` Purchase Return ডিফল্ট সাপ্লায়ার ফিক্স:** প্রথম সাপ্লায়ার অটো-সিলেক্ট না করে `"সাপ্লায়ার বাছাই করুন"` রাখা (`AddPurchaseReturnPage.tsx`)।
- [x] **`[UI]` Roles সাবটাইটেল কপি ফিক্স:** হার্ডকোড `"29 granular permission groups"` বদলে ডাইনামিক `groupCount` দেখানো (`RolesListPage.tsx`)।
- [x] **`[BE+UI]` ইনভেস্টর `2%` ফ্ল্যাট ডিসকাউন্ট বন্ধ (`0%`):** নতুন ১৫-ধারার চুক্তির **ধারা ৯** অনুযায়ী `INVESTOR_DISCOUNT_PERCENT = 0.0` ও UI-তে বন্ধ (`SalesService.php`, `SaleForm`, `POS`, `OrderTab.tsx`)।

---

## Phase 2: Products, Labels, Units & Imports Parity ✅ DONE
*পণ্য ব্যবস্থাপনা ও বারকোড/ইউনিট/ইমপোর্ট ১০০% সমান করা।*

- [x] **`[UI]` Add Product — ব্যাকএন্ড-রেডি ফিল্ডগুলো যোগ:**
  - `Barcode Type` সিলেক্ট (`C128`, `C39`, `EAN-13`, `EAN-8`, `UPC-A`, `UPC-E`) + `update.php`
  - `Custom Field 1–4` ইনপুট বক্স (`products/create.php`, `update.php` preserve-on-omit ফিক্স সহ)
  - **`Inc. tax`** ক্রয়মূল্য ও বিক্রয়মূল্য ইনপুট (Excl./Inc. দুই-মুখী অটো হিসাব)
- [x] **`[DB+BE+UI]` Add Product — অতিরিক্ত কলাম ও Combo Picker:** (`server/database/migrations/phase2_products.sql`)
  - `Related Sub Units` (মাল্টি-সিলেক্ট)
  - `IMEI / Serial tracking` চালু করার টগল
  - `Product brochure` ফাইল আপলোড (PDF/Image, max 10 MB)
  - `Weight` (ওজন), `Rack / Row / Position`, `Expiry` (মেয়াদ)
  - **`Combo` প্রোডাক্ট আইটেম সিলেক্টর UI** + `combo_product_items` টেবিল
- [x] **`[UI]` Units Modal:** `Add as multiple of other unit` (`base_unit_id` + `base_unit_multiplier` — `UnitsPage.tsx`)।
- [x] **`[UI]` Variations Modal:** কমা-সেপারেটেড টেক্সটের বদলে `+` / `×` বাটন দিয়ে আলাদা ভ্যালু রো (`VariationsPage.tsx`)।
- [x] **`[BE+UI]` Print Labels (`/labels/show`):** `Print lot number` চেকবক্স + ফন্ট সাইজ, এবং `Barcode Number Size` enable/disable চেকবক্স (`labels.php`, `LabelSettingsCard.tsx`, `LabelPreviewGrid.tsx`)।
- [x] **`[BE+UI]` Products List (`/products`):** `Tax`, `Active State` (`is_inactive`), এবং `Not for selling` ফিল্টার যোগ (`products/list.php`, `ProductsListPage.tsx`, `ProductsListFilterAndKpis.tsx`)।
- [x] **`[UI]` Import Products & Selling Price Groups:** `?template=1` CSV ডাউনলোড বাটন (`ImportProductsPage.tsx`), এবং SPG-তে ৩-ধাপের ইমপোর্ট নির্দেশিকা + `res.ok` চেক (`SellingPriceGroupsPage.tsx`)।

---

## Phase 3: Contacts & CRM Parity ✅ DONE
*কাস্টমার/সাপ্লায়ার এন্ট্রি, ফিল্টার, অ্যাকশন ও ইমপোর্ট সম্পূর্ণ করা।*

- [x] **`[UI]` Add Contact Modal — ব্যাকএন্ড-রেডি ফিল্ড:**
  - `Contact type` (`Customer` / `Supplier` / `Both`) সিলেক্টর
  - আলাদা `Prefix`, `Middle name`, `Last Name` (`contacts/create.php`-এ রেডি)
- [x] **`[DB+BE+UI]` Add Contact Modal — অতিরিক্ত কলাম:** (`server/database/migrations/phase3_contacts.sql`)
  - `Individual` vs `Business` রেডিও টগল
  - `Alternate phone`, `Landline`, `Date of birth`
  - `CRM Source`, `Life Stage`, `Assigned to` (মাল্টি-সিলেক্ট)
  - `Shipping address`
  - `Custom Field 5–10`
- [x] **`[BE+UI]` Import Contacts (27/27 কলাম):** `contacts/import.php`-এ `alternate_number`, `landline`, `dob` INSERT লজিক চালু করা এবং `ImportContactsPage.tsx` নির্দেশিকা টেবিলে সব ২৭টি কলাম দেখানো।
- [x] **`[BE+UI]` Customers / Suppliers List অ্যাকশন ও ফিল্টার:**
  - রো অ্যাকশন: `Pay` (দ্রুত পেমেন্ট — `contacts/pay.php`), `View` (প্রোফাইল ভিউ), `Deactivate` (সক্রিয়/নিষ্ক্রিয় — `contacts/status.php`), `Sales`/`Purchases` শর্টকাট, `Documents & Note` ট্যাব (`contacts/documents.php`)
  - ফিল্টার: `Sell Due` (`has_due`/`no_due`), `Sell Return` (`return_due`), `Advance Balance` (`advance`), `Opening Balance` (`opening`), `Assigned to`, `Status` *(নোট: আলাদা `Sales Order` ফিচার না থাকায় সেটি বাদ রাখা হয়েছে)*
  - আলাদা/অপশনাল কলাম: `Tax No`, `Pay Term`, `Added On`, `Return Due`, `CF1–CF10`

---

## Phase 4: Purchases, Sales, POS, Stock & Expenses Parity ✅ DONE
*দৈনন্দিন ক্রয়-বিক্রয়, POS এবং অপারেশনাল লিস্টের সব গ্যাপ পূরণ।*

- [x] **`[UI]` Add Purchase (`/purchases/create`):**
  - **`Lot / Box / Code`** কলাম (`purchases/create.php` ও `update.php`-এ রেডি)
  - `Supplier Info` ডিসপ্লে বক্স (`purchases/list.php`-এর `supStmt`-এ address/tax/`purchase_due` + `c.is_active` ফিক্স)
  - `Scan Barcode` বাটন (`ProductSearchBox.tsx`-এ `Enter` exact scan + Scan বাটন)
  - `Custom Payment 4–7` (`purchaseFormTypes.ts`-এ `sales-constants.ts` থেকে শেয়ার করা)
  - `Purchase Date` ও `Paid On`-এ সময় (`datetime-local`) ইনপুট (`BusinessRules::normalizeDateTime` সহ)
- [x] **`[BE+UI]` Add Purchase Return (`/purchase-return/create`):** `Lot Number` কলাম, `Purchase Tax`-এ Tax Rate ড্রপডাউন (`tax_id`), single-item `current_stock` গার্ড, PDF ডকুমেন্ট সাপোর্ট, ও `returns.php` `DELETE` FIFO রিলিজ + RBAC।
- [x] **`[UI]` Add Sale (`/sells/create`):** `Advance Balance` ডিসপ্লে, **`Change Return` (ফেরত টাকা)** হিসাব, `Scan Barcode`, `datetime-local`, এবং Quick `New Customer` মডালে ঠিকানা + `More Info`।
- [x] **`[UI]` POS Mode (`/pos/create`):**
  - `Advance Balance` ও **`Cash Back(-)`** রিডআউট
  - **`by_bKash`** ও **`by_Nagad`** (+ `Card`) ১-ক্লিক কুইক চেকআউট বাটন (পরিষ্কার ২-সারি অ্যাকশন বার)
  - `Shipping Status` ড্রপডাউন
  - ইউটিলিটি বাটন: `Sell Return`, `Sales List`, `Refresh`, `History` (`GET /pos/list`), `Scan Barcode`, `+ New Product` (RBAC-গেটেড) ও safe Suspended Resume
- [x] **`[BE+UI]` Import Sales (`/import-sales`):** `customer_address` ও `product_unit` কলাম (১৩ → ১৫), ক্লায়েন্ট-সাইড `Upload and review` ম্যাপিং ধাপ, এবং History টেবিলে `Action` (Rollback batch — `DELETE /sales/import?batch=...`) কলাম।
- [x] **`[BE+UI]` লিস্ট ফিল্টার সমতা:**
  - `Drafts / Quotations`: `User`, `Customer`, `Product` (`quotations.php`-তে `product_id` যোগ)
  - `Sell Returns`: `Customer`, `User`
  - `Shipments`: `Customer`, `Date Range`, `User` (`shipments.php` `PUT`-এ `enforceLocationAccess`)
  - `Expenses`: `Expense For` (ইউজার), `Contact`, `Sub-category` (`sub_category_id`) + `ExpenseFormPage`-এ `expense_for` সিলেক্টর
- [x] **`[UI]` Stock & Expenses minor parity:** `Add Stock Adjustment`-এ আলাদা মাল্টিলাইন `Additional Notes`, `adjustments.php` `DELETE` FIFO রিলিজ + RBAC, এবং Stock/Expense ফর্মে `datetime-local`।

---

## Phase 5: Payment Accounts & Lot Report (Full Accounting Parity) ✅ DONE
*নতুন অ্যাকাউন্টিং টেবিল, API ও ৪টি নতুন পেজ + সব ফর্মে Account লিংক।*

- [x] **`[DB+BE+UI]` Database Migration (SQL):** (`server/database/migrations/phase5_accounts.sql`)
  - `account_types` (প্রধান/সাব টাইপ)
  - `payment_accounts` (নাম, নম্বর, টাইপ, ওপেনিং ব্যালেন্স, details JSON, নোট, active)
  - `account_transactions` (account_id, transaction_id, payment_id, type `debit`/`credit`, amount, operation_date, note)
  - `transaction_payments.account_id` ও `business_locations.default_account_map` কলাম
- [x] **`[BE+UI]` ৪টি নতুন পেজ + Sidebar গ্রুপ (`Payment Accounts`):**
  1. `List Accounts` (`/account/account` — `Accounts` ও `Account Types` ট্যাব + `Add Account` মডাল: নাম, নম্বর, টাইপ, ওপেনিং ব্যালেন্স, ৬টি `Label/Value` রো, নোট, Deposit ও Fund Transfer)
  2. `Balance Sheet` (`/account/balance-sheet` — `Liability` vs `Assets`: Supplier Due, Customer Due, Customer/Supplier Advance, Closing Stock, Account Balances)
  3. `Cash Flow` (`/account/cash-flow` — Account/Location/Date/Type ফিল্টার, True Opening Balance, Running Balance + CSV এক্সপোর্ট)
  4. `Payment Account Report` (`/account/payment-account-report` — লেনদেন-ভিত্তিক রিপোর্ট + পুরোনো পেমেন্টে অ্যাকাউন্ট লিংক)
- [x] **`[BE+UI]` Cross-Cutting ইন্টিগ্রেশন:**
  - ড্যাশবোর্ডে **`Account Report` KPI কার্ড** (`+ IN`, `- OUT`, ব্যালেন্স) এবং হেডারে **`Cash Flow`** বাটন
  - **Add Purchase, Add Sale, POS, Add Expense, Contact Pay** ফর্মে **`Payment Account`** ড্রপডাউন (`AccountService` সব INSERT/DELETE ফ্লোতে যুক্ত)
  - **Business Location Edit**-এ প্রতি পেমেন্ট মেথডের জন্য **`Default Account`** ম্যাপিং (`default_account_map`)
- [x] **`[BE+UI]` `Lot Report` (`/reports/lot-report`):** `purchase_lines.lot_number` থেকে `SKU`, `Product`, `Lot Number`, `EXP Date`, `Current Stock`, `Total Sold`, `Total Adjusted`, `Lot Value` রিপোর্ট পেজ ও API।

---

## Phase 6: Settings, Users, Invoice Layouts, Roles & Final QA ✅ DONE
*অ্যাডমিন কনফিগারেশন, প্রিন্ট লেআউট ও ফাইনাল রিলিজ যাচাই। (কোনো নতুন SQL Migration লাগেনি।)*

- [x] **`[UI+BE]` Add / Edit User (`/users/create`):** `Confirm Password`, `All Locations` চেকবক্স, সম্পূর্ণ `More Informations` (`DOB`, `Gender`, `Marital Status`, `Blood Group`, ফোন, সোশ্যাল লিংক, CF1–4, গার্ডিয়ান, ID proof, ঠিকানা), Bank Details (`BIC`, `Branch`, `Tax Payer ID`), Payroll frequency ড্রপডাউন, `role_id`/`location_ids` টেন্যান্ট যাচাই, সিস্টেম `Admin` রোল গার্ড ও partial `PUT` সুরক্ষা।
- [x] **`[UI+BE]` Business Location Edit:** `POS Featured Products` মাল্টি-সিলেক্ট (`receipt_settings_json`) এবং **`bKash`/`Nagad`** পেমেন্ট অপশন যোগ।
- [x] **`[BE+UI]` Invoice Layout Form (`/invoice-layouts`):** `ImageService::publicRoot()` + `finfo` MIME চেক, আলাদা `Letterhead` / `Watermark` আপলোড ও রিমুভ, `Invoice` / `Proforma` / `Sales Order` হেডিং, তারিখ ফরম্যাট, আলাদা ঠিকানা ফিল্ড টগল, কাস্টম টেবিল লেবেল, QR ফিল্ড চেকবক্স, এবং `ReceiptDocumentCard.tsx`-এ নিরাপদ (XSS-মুক্ত) প্রিন্ট ওয়্যারিং।
- [x] **`[DB+BE+UI]` Roles Granularity (নিরাপদ রাখা হয়েছে):** পুরোনো অ্যাসাইন করা রোল অক্ষুণ্ণ রাখতে বর্তমান ম্যাট্রিক্স অপরিবর্তিত রাখা হয়েছে।
- [x] **Final Verification Checklist:**
  - সব PHP ফাইলে `php -l` পাস (০ syntax error)
  - `admin/` ও `user/`-এ `tsc --noEmit` এবং `npm run build` পাস
  - `PHP_DEPLOY_README.md` ডিপ্লয় গাইড আপডেট (`৩টি SQL Migration` + `৭৩টি PHP ফাইল`)
  - GitHub push সম্পন্ন (`origin/main`) — Live Hostinger ডিপ্লয়ের জন্য প্রস্তুত!
