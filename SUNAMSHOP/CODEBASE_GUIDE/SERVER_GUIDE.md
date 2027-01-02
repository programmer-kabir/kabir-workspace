# `server/` — PHP 8.1+ API & MySQL Codebase Guide

> Complete file-by-file technical reference for the **SunamShop Unified PHP Server** (`https://api.sunam.shop`).

---

## 1. Request Lifecycle & Routing (`public/` → `core/` → `api/`)

```text
HTTP Request (https://api.sunam.shop/api/V1/...)
  │
  ▼
server/public/.htaccess
  ├── Forwards HTTP Authorization header -> E=HTTP_AUTHORIZATION
  └── Rewrites non-file / non-dir requests -> public/index.php [QSA,L]
  │
  ▼
server/public/index.php
  ├── 1. Config::load() reads server/.env (or defaults), sets timezone Asia/Dhaka
  ├── 2. CORS strict allowlist check against CORS_ALLOWED_ORIGINS (Vary: Origin)
  ├── 3. Fast-exit HTTP 204 for OPTIONS preflight
  ├── 4. require_once all core/Database, Response, Router, Models, Services, Middleware
  └── 5. Router::dispatch($_SERVER['REQUEST_URI']) inside try/catch Throwable
        │
        ├── /api/health                                  -> JSON health status
        ├── /api/V1/(Admin|User)/<mod>/<action>[.php]    -> server/api/V1/.../*.php
        ├── /api/csrf[.php]                              -> server/api/V1/User/investor/csrf.php
        └── /api/(public|investor|documents)/<ep>[.php]  -> server/api/V1/User/$1/$2.php
```

> **Windows XAMPP vs Hostinger Production:** `server/public/` is the Apache/LiteSpeed document root. `server/private_storage/` and `server/.env` live one level **above** `public/`, and `server/private_storage/.htaccess` explicitly has `Require all denied`.

---

## 2. Core Layer (`server/core/`) — File by File

### 2.1 Infrastructure & Security

| File | Class / Key Responsibility | Key Methods / Behavior |
| :--- | :--- | :--- |
| `server/core/Config.php` | `Config` — `.env` loader & defaults | `load()` parses `server/.env` (`DB_*`, `APP_ENV`, `APP_DEBUG`, `APP_TIMEZONE='Asia/Dhaka'`, `TOKEN_TTL_HOURS='24'`, `MAX_UPLOAD_BYTES='20971520'`, `CORS_ALLOWED_ORIGINS`, `PUSHER_*`) and sets PHP default timezone. `get($key, $default)` reads config values. |
| `server/core/Database.php` | `Database` — Singleton PDO MySQL connector | `connection()` opens `utf8mb4` PDO (`ERRMODE_EXCEPTION`, `FETCH_ASSOC`, `EMULATE_PREPARES=false`, `SET time_zone = '+06:00'`). `transaction(callable)` wraps work in `beginTransaction()` / `commit()` / automatic `rollBack()`. |
| `server/core/Response.php` | `Response` — Standard API envelope | `json($data, $status=200)` outputs `{"success":true,"data":...}` and `exit`. `error($message, $status=400, $errors=[])` outputs `{"success":false,"message":...,"errors":...}` and `exit`. `requestJson()` decodes raw JSON body falling back to `$_POST`. |
| `server/core/Router.php` | `Router` — URI-to-file dispatcher | `dispatch($requestUri)` strips query string & decodes path, matches `/api/V1/(Admin|User)/...`, `/api/csrf`, `/api/(public|investor|documents)/*`, and `/api/health`. |
| `server/core/Middleware/AuthMiddleware.php` | `AuthMiddleware` — Bearer token guard | `requireAuth($guardScope='admin')` extracts `Bearer <token>` (checks `HTTP_AUTHORIZATION`, `REDIRECT_HTTP_AUTHORIZATION`, `getallheaders()`, `apache_request_headers()`), looks up `sha256` hash + `guard_scope` in `personal_access_tokens`, verifies expiry + `is_active` + `allow_login`, updates `last_used_at`, attaches RBAC permissions, and returns `$user`. |
| `server/core/Middleware/PermissionMiddleware.php` | `PermissionMiddleware` — RBAC enforcer | `requirePermission($user, $perm)` and `requireAnyPermission($user, $perms[])` allow wildcard `'*'` (Admin role) or exact permission key match; returns `403` otherwise. |
| `server/core/Models/User.php` | `UserModel` — User, Role & Contact hydration | `findByLogin()` (username/email/phone + `staff_profiles`), `findById()`, `attachRoles()` (orders roles: `admin` → `cashier` → other staff → `investor` → `customer`), `permissionsForRole()`, `businessContext()`, `sanitize()` (strips `password`, decodes JSON cols), `ensureCustomerRole()`, `ensureCustomerContact()` (auto-links matching contact by mobile/email). |

### 2.2 Domain Services (`server/core/Services/`)

| Service File | Domain Ownership | Key Public Methods |
| :--- | :--- | :--- |
| **`AccountService.php`** | Payment account resolution & ledger posting | `isIgnoredMethod()`, `validateAccountId()`, `resolveAccountId()` (auto-matches Cash/bKash/Nagad/Bank), `recordPaymentEntry()`, `recordOpeningBalance()`, `deleteEntriesForTransaction()`, `deleteEntriesForPayment()`, `getAccountBalance()`, `directionForTransactionType()`, `linkExistingPaymentToAccount()`. |
| **`BusinessRules.php`** | Global ERP guardrails & access filters | `loadRules()` (`business_settings`), `allowedLocationIds()` + `locationFilterSql()` + `enforceLocationAccess()` (branch scoping), `enforceTransactionEditDays()`, `enforceMaxSalesDiscount()`, `consumeContactAdvance()`, `tryNormalizeDateTime()`, `normalizeDateTime()`. |
| **`CashLedgerService.php`** | Master Cashbook, Maker–Checker, Closings & Hash Integrity | `tablesReady()`, `reversalColumnsReady()`, `opsColumnsReady()`, `recurringTableReady()`, `getApprovalSettings()`, `saveApprovalSettings()`, `countActiveApprovers()`, `requiresApproval()`, `generateUuidV4()`, `receiptsPath()` (`server/storage/cash_receipts`), `saveReceiptUpload()`, `getLockedThroughDate()`, `getAllLockedDates()`, `assertDateUnlocked()` (**Closed Date Lock**), `syncFromAccountTx()`, `recordEntry()`, `recordTransfer()` (optional `fee_amount`/`fee_mode`, posts `mfs_charge` P&L expense on approval via `postTransferFeeExpense()`), `approveEntry()`, `rejectEntry()`, `cancelEntry()`, `reverseEntry()`, `getIntegrityReport()`, `deleteByTransaction()`, `deleteByPayment()`, `getHawlatSummary()`, `getFundSnapshot()`. |
| **`CatalogCrud.php`** | Reusable CRUD helper for catalog tables | `handleSimpleCrud()` (GET/POST/PUT/DELETE for brands, units, warranties, etc.), `parseJsonOrMultipartWithImage()`. |
| **`CsvHelper.php`** | CSV import/export utilities | `sendCsvDownload()` (UTF-8 CSV response), `parseUploadedRows()` (multipart upload parser). |
| **`ImageService.php`** | Product/Contact images & purchase docs | `processProductImage()`, `downloadFromUrl()`, `deleteRelativeFile()`, `deleteProductFolder()`, `processContactImage()`, `processPurchaseDocuments()` (writes under `server/public/uploads/...`). |
| **`InvestorService.php`** | Share slots, KYC, QR, Cards, PDFs, Audit | `initInvestorSession()`, `getCsrfToken()`, `verifyCsrfToken()`, `requireInvestorAuth()`, `enforceRateLimit()`, `normalizeBdDigits()` / `normalizeBdPhone()` / `normalizeNidNumber()`, `ensureInvestorUser()`, `findDuplicateIdentityMessage()`, `sanitizeAndStoreImage()`, `sanitizeAndStoreSignaturePng()`, `writeAuditLog()`, `expireOverduePendingSlots()`, `lockAndSyncSlotState()`, `allocateNextSlotNumber()`, `formatSlotCode()`, `getPublicSlotSummary()`, `insertInvestorNote()`, `completePendingCallbacksOnResolution()`, `buildVerifyUrl()` (`INVESTOR_APP_URL` default `http://127.0.0.1:8081` + `/verify?code=...&hash=...`), `generateQrPngBinary()` / `generateQrSvgBinary()` / `generateQrDataUri()`, `resolveBengaliFontFiles()` (`SolaimanLipi.ttf` → `Nikosh.ttf` → `HindSiliguri`), `createMpdfInstance()`, `fetchApprovedInvestorForDocument($pdo, $id, $requireCompleteKyc=false)`, `renderMembershipCardPng()` / `renderMembershipCardSvg()` (with `gdReorderBengaliText()`), `verifyMembershipToken()`, `streamGeneratedPdf()`, `loadSiteContent()`. |
| **`MailService.php`** | Zero-dependency SSL/TLS SMTP mailer & logging | `getSettings()` (`email_settings`), `maskSecret()`, `sendHtml()` (writes `sent`/`failed`/`skipped` to `email_logs`; no PHPMailer dependency), `sendInvestorWaitlistWelcome()`, `sendInvestorConfirmed()`, `sendInvestorReverted()`, `sendCustomerWelcome()`, `sendSaleReceipt()`. |
| **`NotificationService.php`** | Notification templates & Pusher dispatch | `send()` creates DB `notifications` and broadcasts real-time Pusher events to Admin and User private channels. |
| **`OfferService.php`** | Coupons, BXGY auto-gifts & Free Delivery | `isFreeGiftNote()`, `buildFreeGiftNote()`, `normalizeCouponCode()`, `isWithinWindow()`, `getDeliveryOfferSettings()` / `saveDeliveryOfferSettings()`, `listActiveBxgy()`, `matchBxgyBadge()`, `loadVariationSnapshot()`, `evaluateOrderOffers()`, `reserveCouponRedemption()`, `redeemCouponOnApprove()`, `releaseCouponOnCancel()`, `hasRedemptions()`. |
| **`ReportService.php`** | Financial date slicing & stock valuation | `resolveDateRange()`, `appendDateFilter()`, `stockValuationSummary()`, `openingStockEstimate()`. |
| **`RewardCreditService.php`** | Store Reward Credits (`earn`, `redeem`, `reverse`, `refund`) | `getSettings()` / `saveSettings()`, `calculateEarnCredits()`, `computeRedemption()`, `getEligibility()` (excludes `Walk-In` & approved investors), `expireStaleCredits()`, `applyLedgerEntry()`, `maybeAwardOrderCredits()`, `reverseTransactionCredits()`, `reverseEarnedForReturn()`, `refundRedeemedForReturn()`. |
| **`SalesService.php`** | Sales, POS terminal, Cash Register & Stock consumption | `INVESTOR_DISCOUNT_PERCENT = 0.0` (disabled placeholder), `isApprovedInvestorUser()`, `isApprovedInvestorContact()`, `nextInvoiceNo()`, `restoreLineStock()`, `consumeLineStock()` (single, variable, combo items), `getOpenRegister()`, `hydrateRegisterSummary()`, `recordRegisterMovement()`, `createOrUpdateSale()` (preserves existing `invoice_no` unless overridden), `fetchSalesList()`, `fetchSaleDetail()`. |
| **`StockService.php`** | Low-level inventory & FIFO ledger engine | `adjustLocationStock()`, `consumeFifoLines()`, `releaseFifoLines()`, `nextReference()`, `recalculateStockForBusiness()` (full repair engine). |

---

## 3. REST Endpoints (`server/api/V1/`) — Complete Inventory

### 3.1 Admin Endpoints (`/api/V1/Admin/...`)

All Admin endpoints (except `auth/login.php`) require `AuthMiddleware::requireAuth('admin')` and check `PermissionMiddleware`.

| Module | Endpoint Files (`server/api/V1/Admin/<mod>/...`) | Responsibility |
| :--- | :--- | :--- |
| **`auth`** | `login.php`, `logout.php`, `me.php`, `profile.php`, `change-password.php`, `language.php` | Staff sign-in/out (`guard_scope='admin'`), blocks customer/investor-only accounts, updates profile/password/UI language (`bn`/`en`). |
| **`dashboard`** | `totals.php`, `sales-chart.php`, `stock-alert.php`, `purchase-dues.php`, `sales-dues.php`, `stock-expiry.php`, `quotations.php` | KPI totals, 30-day sales curve, and lazy alert feeds for `/home`. |
| **`pos`** | `open-register.php`, `register-status.php`, `close-register.php`, `create.php`, `list.php`, `receipt.php` | Cash register lifecycle, quick POS checkout, POS sale list, and printable receipt data. |
| **`sales`** | `list.php`, `show.php`, `create.php`, `update.php`, `delete.php`, `drafts.php`, `quotations.php`, `online-orders.php`, `returns.php`, `shipments.php`, `discounts.php`, `import.php`, `print-bulk.php` | All Sales CRUD (`update.php` handles `convert_to_final: true` & `add_payment: true` which awards reward credits when `paid`), online order Approve/Collect/Reject/Deliver/Update Shipping transitions, sell returns (locks free gifts at ৳ 0 & restores redeemed reward credits), shipments, discounts, bulk invoice/packing print, CSV sales import. |
| **`offers`** | `coupons.php`, `bxgy.php`, `delivery.php`, `rewards.php`, `preview.php` | CRUD for Coupons, Buy-X-Get-Y rules, Free Delivery settings, Reward Credit config/ledger, and live POS/Sale offer preview calculator. |
| **`purchases`** | `list.php`, `show.php`, `create.php`, `update.php`, `delete.php`, `status.php`, `add-payment.php`, `returns.php`, `return-create.php` | Supplier purchases, lot creation, receiving status updates (`Pending` → `Received` increases stock), due payments, and purchase returns (with optional memo upload). |
| **`products`** | `list.php`, `show.php`, `create.php`, `update.php`, `delete.php`, `delete-all.php`, `bulk-action.php`, `search.php`, `labels.php`, `import.php`, `opening-stock.php`, `categories.php`, `brands.php`, `units.php`, `variations.php`, `warranties.php`, `price-groups.php`, `price-group-io.php` | Catalog & Combo products, bilingual `bn (en)` categories, labels, CSV product/stock imports, price group CSV I/O, bulk activate/location/delete actions. |
| **`stock`** | `transfers.php`, `transfer-create.php`, `transfer-status.php`, `adjustments.php`, `adjustment-create.php`, `repair.php` | Inter-branch transfers, damage/expired adjustments, and full stock ledger repair (`StockService::recalculateStockForBusiness`). |
| **`contacts`** | `list.php`, `show.php`, `create.php`, `update.php`, `delete.php`, `status.php`, `pay.php`, `documents.php`, `send-sms.php`, `groups.php`, `import.php` | Customers & suppliers CRUD, opening/due payment settlement, auto-provisioning portal accounts for customers with mobile/email, ledger documents, customer groups, CSV import. |
| **`expenses`** | `list.php`, `create.php`, `update.php`, `delete.php`, `categories.php` | Multi-line & recurring expenses, due payments, and hierarchical expense categories. |
| **`investors`** | `index.php`, `confirm.php`, `update.php`, `doc.php`, `notes.php`, `settings.php`, `profit-distribution.php`, `agreement.php`, `ai-scan.php`, `ai-passport.php` | 100-slot management, waitlist leads, confirm/approve/revert/reject, KYC docs serving from `private_storage`, follow-up notes, Clause 6.2 profit distribution (`Phase 1`: 50% fixed + 30% shopper + 20% company = `80:20` when shopping > 0; `Phase 2`: 50% + 10% + 40% = `60:40`; supports split periods crossing `target_amount`), PDF agreement upload, Gemini AI NID OCR & passport photo generation. |
| **`account`** | `accounts.php`, `types.php`, `cash-flow.php`, `balance-sheet.php`, `payment-account-report.php`, `cash-ledger.php`, `cash-approvals.php`, `cash-close.php`, `cash-recurring.php`, `cash-settings.php` | Payment Accounts (`Cash Drawer`, `bKash`, `Nagad`, Bank) + **Master Cashbook** (In/Out, Hawlat, Transfers + MFS fee, Maker–Checker approvals, Daily Cash Close & Lock, Recurring Bills synced to `expenses`, Integrity verify). |
| **`reports`** | `profit-loss.php`, `purchase-sell.php`, `tax.php`, `customer-supplier.php`, `customer-group.php`, `stock.php`, `stock-alert.php`, `stock-adjustment.php`, `lot-report.php`, `trending-products.php`, `product-entry-stock.php`, `items.php`, `product-purchase.php`, `product-sell.php`, `purchase-payment.php`, `sell-payment.php`, `expense.php`, `register.php`, `sales-representative.php`, `activity-log.php` | All 20 analytical reports matching the sidebar Analytics → Reports section. |
| **`settings`** | `business.php`, `ai.php`, `email.php`, `locations.php`, `location-settings.php`, `invoice-schemes.php`, `invoice-layouts.php`, `barcodes.php`, `notification-templates.php`, `tax-rates.php`, `users.php`, `roles.php`, `commission-agents.php`, `unlock-modules.php`, `demo-reset.php` | Business config tabs, Gemini AI keys, SMTP email + test mail, branches, receipt designs, barcode dimensions, notification templates, tax rates/groups, staff users, RBAC matrix, commission agents. |
| **`user` & root** | `user/shortcuts.php`, `notifications.php`, `pusher-auth.php` | Per-user keyboard shortcuts, Admin notifications feed, and Pusher private channel auth. |

### 3.2 User Portal, Public Storefront & Document Endpoints (`/api/V1/User/...`)

| Group | Endpoint Files (`server/api/V1/User/<mod>/...`) | Auth Guard | Purpose |
| :--- | :--- | :--- | :--- |
| **`auth`** | `login.php`, `register.php`, `me.php`, `logout.php` | Public / `user` | Login (rate-limited: `20/10m` + 5-fail `15m` lock, blocks unapproved lead-only inquiries; does **not** merge `guest_token`). `register.php` validates BD mobile `01[3-9]XXXXXXXX`, creates a new `users` row + new `contacts` row (`CO-XXXX`), optionally merges `guest_token` from `user_carts` if provided, and **quirk:** does **not** currently call `ensureCustomerRole()` or link existing contacts by phone/email (returns `'roles' => []`; UI still enables customer tabs via `contactId !== null`). |
| **`public`** | `storefront.php`, `cart.php`, `wishlist.php`, `summary.php`, `lead.php`, `book-slot.php`, `verify.php` | None (Guest Token / Public) | Storefront catalog + categories + coupons + BXGY badges + reviews (`storefront.php`), DB-backed guest/user cart (`user_carts`; supports `action='merge'`) & wishlist (`user_wishlists`), slot availability (`summary.php`), waitlist inquiry (`lead.php`), slot booking (`book-slot.php`), QR verification API (`verify.php` — rate limited `30/60s`; note `user/src/App.tsx` has no `/verify` UI route yet). |
| **`portal`** | `overview.php`, `catalog.php`, `apply-offer.php`, `place-order.php`, `purchases.php`, `purchase-detail.php`, `dues.php`, `investor.php`, `investor-doc.php`, `reviews.php`, `profile.php`, `change-password.php`, `notifications.php`, `pusher-auth.php` | `user` | Authenticated dashboard totals + Reward Credit Wallet, authenticated order checkout & live coupon/BXGY/credit preview, invoice list & detail (showing restored reward credits & shipment tracker), due/payment ledger, investor KYC & payment view, product reviews, profile & password updates, Pusher channel auth. |
| **`documents`** | `card.php`, `certificate.php`, `contract.php` | Investor Session Auth | `card.php` streams Membership Card (`png`/`svg`/`pdf`/`qr`) for any `approved` investor (`requireCompleteKyc=false`); `certificate.php` (A4 PDF) & `contract.php` (BN/EN PDF) enforce **`requireCompleteKyc=true`**. Rendered via `mPDF` + `templates/` + Bengali fonts. |
| **`investor`** | `csrf.php`, `login.php`, `me.php`, `logout.php`, `resubmit.php` | Cookie Session + CSRF | Dedicated investor portal CSRF, cookie session endpoints, and KYC resubmission. |

---

## 4. Database Schema Map (`server/database/sunamshop_db.sql`) — All 68 Tables

> For every column, data type, `ENUM`, `UNIQUE`/FK constraint, generated column, ER diagram, bootstrap seed rows, and diagnostic SQL queries, see **[`CODEBASE_GUIDE/SQL_GUIDE.md`](./SQL_GUIDE.md)**.

The clean canonical schema sits at **`server/database/sunamshop_db.sql`** (`CREATE TABLE`, zero data locks, clean `AUTO_INCREMENT=1`), evolved across migrations in `server/database/migrations/` (`phase2_products.sql` through `phase15_cart_wishlist.sql` + `product_reviews.sql`).

| Functional Group | Tables (`68` Total) |
| :--- | :--- |
| **Tenancy, Auth & Audit (12)** | `businesses`, `business_locations`, `roles`, `permissions`, `role_has_permissions`, `users`, `user_roles`, `staff_profiles`, `personal_access_tokens`, `user_keyboard_shortcuts`, `activity_logs`, `notifications` |
| **Settings & Templates (9)** | `business_settings`, `ai_settings`, `email_settings`, `email_logs`, `invoice_schemes`, `invoice_layouts`, `barcode_settings`, `notification_templates`, `tax_rates` |
| **Catalog & Pricing (13)** | `categories`, `brands`, `units`, `warranties`, `selling_price_groups`, `variation_templates`, `variation_template_values`, `products`, `variations`, `variation_location_details`, `variation_group_prices`, `combo_product_items`, `product_reviews` |
| **Contacts (3)** | `customer_groups`, `contacts`, `contact_documents` |
| **Purchases, Sales & Stock (9)** | `transactions`, `purchase_lines`, `transaction_sell_lines`, `stock_adjustment_lines`, `transaction_payments`, `cash_registers`, `cash_register_transactions`, `expense_categories`, `expense_lines` |
| **Offers, Credits & Cart (7)** | `discounts`, `coupons`, `coupon_redemptions`, `bxgy_offers`, `reward_credit_ledger`, `user_carts`, `user_wishlists` |
| **Accounting & Master Cashbook (6)** | `account_types`, `payment_accounts`, `account_transactions`, `cash_ledger`, `cash_closings`, `cash_recurring_bills` |
| **Investors (9)** | `investors`, `investor_kyc`, `investor_payments`, `investor_notes`, `investor_settings`, `investor_audit_logs`, `investor_profit_distributions`, `investor_profit_payouts`, `investor_rate_limits` |

---

## 5. Templates, Fonts & Storage

- **PDF Templates (`server/templates/`):**
  - `card_pdf.php` — Wallet-sized (`145x87mm`) Investor Membership Card PDF.
  - `certificate.php` — Official A4 Investor Certificate with QR code.
  - `contract_bn.php` & `contract_en.php` — Bilingual Investor Agreement PDFs.
- **Bengali Fonts (`server/resources/fonts/`):** Currently bundles `HindSiliguri-Regular.ttf` and `HindSiliguri-Bold.ttf` (`InvestorService::resolveBengaliFontFiles()` checks `SolaimanLipi.ttf` → `Nikosh.ttf` → `HindSiliguri`).
- **Storage Split:**
  - **Public (`server/public/uploads/`):** Product photos (`products/`), category photos (`categories/`), contact docs, business logos.
  - **App Storage (`server/storage/cash_receipts/`):** Created lazily on first cashbook receipt upload by `CashLedgerService::receiptsPath()`.
  - **Private (`server/private_storage/`):** `kyc_docs/`, `signatures/` (lazy), and `mpdf_tmp/`. Access is blocked directly via `.htaccess` (`Require all denied`) and served strictly through authenticated PHP endpoints (`admin/investors/doc.php`, `user/portal/investor-doc.php`).

---

## 6. Seed & Maintenance Scripts (`server/database/`)

- `server/database/sunamshop_db.sql` — Clean schema for fresh production import.
- `server/database/migrations/` — Incremental SQL scripts (`phase2_products.sql`, `phase3_contacts.sql`, `phase5_accounts.sql`, `phase7_offers.sql`, `phase8_reward_credits.sql`, `phase9_cash_ledger.sql`, `phase10_cash_safety.sql`, `phase11_cash_ops.sql`, `phase12_cash_recurring.sql`, `phase13_expense_categories_seed.sql`, `phase14_category_images.sql`, `phase15_cart_wishlist.sql`, `product_reviews.sql`).
- CLI Seeders (`november_2026/seed_november_2026.php`, `seed_dec_16_18_2026.php`, `seed_demo_15days.php`, `seed_drafts_quotations.php`, `seed_low_stock_demo.php`) — for local staging/demo testing only; never deploy or run in production.
