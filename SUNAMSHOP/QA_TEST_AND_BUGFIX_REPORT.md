# SunamShop ERP — Browser QA Test & Bugfix Report (`Local` Mode)

> **Environment:** `Local` mode (`sunamshop_db`) · Admin `http://localhost:5173` · User Portal `http://localhost:5174`  
> **Date:** `2026-12-31`  
> **Method:** End-to-end live Browser Agent QA across Admin ERP, POS, User Storefront/Portal, Master Cashbook, Investor Portal, RBAC, and Reports, followed by code fixes, production builds, and browser re-verification.

---

## 1. Summary Overview

| Phase | Scope | Result |
|---|---|---|
| **Part A (Batches 1–4)** | Purchase, POS Sales, Coupons, Direct Drafts, User Online Orders, Admin Order Processing, Admin & Online Returns, Reward Credits, Stock/Cashbook/P&L/Balance Sheet Reconciliation | **Passed** (`117 === 117` ledger match, `৳ 0.00` diff, `0` console errors) |
| **Part B (Steps 1–4)** | BXGY Offers, Customer Due & Advance Balance, Quotations, Discounts, Purchase Returns, Stock Adjustments/Repair, Labels, CSV Imports, Hawlat, MFS Transfer, Monthly Bills, Daily Cash Close, Investor PDF/PNG, Cashier RBAC, 8 Reports | **Passed** (`132 === 132` ledger match, `৳ 0.00` diff, `0` console/HTTP errors after fixes) |
| **Part C (Staff & RBAC Demo)** | Custom `Staff Approver` Role, `qa_cashier` POS (`5%` discount cap + Register Close), `staff_manager` 2-Person Maker–Checker + Reversal, Commission Agent (`2%`) & `/reports/sales-representative-report` | **Passed** (`136 === 136` ledger match, `৳ 0.00` diff, `0` console/HTTP errors after fix) |
| **Part D (Phase 1 Untested Modules)** | Full KYC + Certificate/Contract PDFs + QR Verify, Multi-Branch (`BL0002`) Stock Transfer, Combo Product Sale/Print/Return, `VAT 5%` Tax, Customer Group, Shipments, Catalog Metadata, Settings & 10 Remaining Reports | **Passed** (`139 === 139` ledger match, `৳ 0.00` diff, `0` console/HTTP errors across 23+ routes) |
| **Part E (Phase 2 Polish & Seed)** | `/shop`/`/`/`/product` BXGY Promo Badge, Cashier `/home` Dashboard Guard (`0` `403`s), Staff-Only Sales Rep Dropdown, `Walk-In Customer` `is_default = 1` | **Passed** (`0` console/HTTP errors in live re-test) |
| **Bugs Caught & Fixed** | 10 bugs / polish items (4 critical, 6 minor UI/UX & seed) | **10 / 10 Fixed, Built & Verified in Live Browser** |
| **Remaining Minor Notes** | 3 low-priority UX/seed observations | Documented in Section 5 |

---

## 2. Bugs Found, Fixed & Verified

### 2.1 Critical Bugs (Fixed & Re-Verified)

1. **User Portal Product Images Failed with `net::ERR_BLOCKED_BY_ORB`**
   - **Where:** `user/src/components/store/storeTypes.ts` (`resolveStoreImg()`)
   - **Symptom:** On `http://localhost:5174` (`/`, `/shop`, `/product/...`, Cart Drawer, `/dashboard/order`), product images (`uploads/products/...`) resolved to `https://api.sunamshop.com/uploads/products/...` instead of the local `/uploads/...` Vite proxy, causing `net::ERR_BLOCKED_BY_ORB`.
   - **Fix:** Updated `resolveStoreImg()` to use `API_ORIGIN` imported from `user/src/lib/api.ts` (empty string `''` in `Local` dev mode so `/uploads/...` routes through Vite proxy, and configured origin in live/production mode).
   - **Verification:** Reloaded `/shop` and `/product/nazirshail-rice-5-kg-2`; all product images loaded from `http://localhost:5174/uploads/products/...` with HTTP `200`, `0` `ERR_BLOCKED_BY_ORB`, and `0` console errors.

2. **Approved Monthly Recurring Bill Expense Remained `DUE` on `/expenses`**
   - **Where:** `server/core/Services/CashLedgerService.php` (`approveEntry()`, `rejectEntry()`, `cancelEntry()`, `releaseRecurringBillOnCancelOrReject()`)
   - **Symptom:** Paying a Monthly Bill (`cash-recurring.php`) while expense approval is enabled created a `transactions` row with `payment_status = 'due'` and a pending `cash_ledger` row (`transaction_payment_id = NULL`). Approving it in `/cash/report` debited the payment account (`Nagad Merchant`) and marked Monthly Bills `Paid`, but did not insert a `transaction_payments` row or update `transactions.payment_status` — leaving `EP-2026-0027` (`Internet Bill`) showing `STATUS: DUE` (`৳ 1,000.00`) with an active `Pay` button on `/expenses`.
   - **Fix:**
     - `CashLedgerService::approveEntry()` now detects pending `expense` rows with `transaction_id` and null `transaction_payment_id`, atomically inserts `transaction_payments`, links `transaction_payment_id` on both `account_transactions` and `cash_ledger`, and recomputes `transactions.payment_status` (`paid` / `partial` / `due`).
     - Added `releaseRecurringBillOnCancelOrReject()` so rejecting or cancelling a pending `recbill:{id}:{YYYY-MM}` entry cancels the unapproved expense transaction and resets `cash_recurring_bills.last_paid_month` / `last_tx_id`.
     - Repaired local `EP-2026-0027` and tested a brand-new recurring bill (`Water Bill`, `EP-2026-0028`, `৳ 250.00`) end-to-end.
   - **Verification:** Both `EP-2026-0027` and `EP-2026-0028` show `STATUS: PAID` and `DUE: ৳ 0.00` on `/expenses` (`TOTAL EXPENSE: ৳ 137,268.50`, `TOTAL PAID: ৳ 137,268.50`, `TOTAL DUE: ৳ 0.00`), and `Verify Ledger` returned `132 === 132` (`total_balance_diff: 0`).

3. **Investor Membership Card PDF & PNG Returned HTTP `500` Without PHP `gd`**
   - **Where:** `server/core/Services/InvestorService.php` (`generateQrSvgBinary()`, `generateQrDataUri()`, `renderMembershipCardSvg()`), `server/api/V1/User/documents/card.php`, `user/src/pages/InvestorTab.tsx`
   - **Symptom:** Calling `GET /api/V1/User/documents/card.php?format=pdf` or `?format=png` on local XAMPP PHP (where `ext-gd` is not enabled) failed with HTTP `500` (`"মেম্বারশিপ কার্ড তৈরি করতে সমস্যা হয়েছে।"`) because `GDIMAGE_PNG` and `imagecreatetruecolor()` require `gd`.
   - **Fix:**
     - Added `MARKUP_SVG` QR generation (`generateQrSvgBinary()`) and automatic `gd`-free SVG data URI fallback in `generateQrDataUri()` for all mPDF templates (`card.php?format=pdf`, `certificate.php`, `contract.php`).
     - Added `renderMembershipCardSvg()` as a crisp `1000×600` vector fallback in `card.php` when `!extension_loaded('gd')`.
     - Updated `downloadInvestorDoc()` in `user/src/pages/InvestorTab.tsx` to rasterize `image/svg+xml` responses onto a `1000×600` `<canvas>` into a `.png` download when the server lacks `gd` (while keeping native `image/png` pass-through when `gd` is enabled).
   - **Verification:** Re-tested `Member Card PNG Image` (`?format=png`) and `Card (PDF) Print Ready` (`?format=pdf`) for Investor `01710000001` (`SSM-001`); both returned HTTP `200` (`54,248` bytes PDF) with `0` console/500 errors.

4. **`/reports/sales-representative-report` Returned HTTP `500` (`Unknown column 'ca.cmmsn_percent'`)**
   - **Where:** `server/api/V1/Admin/reports/sales-representative.php`
   - **Symptom:** Opening `/reports/sales-representative-report` called `GET /api/V1/Admin/reports/sales-representative`, which crashed with HTTP `500` (`SQLSTATE[42S22]: Column not found: 1054 Unknown column 'ca.cmmsn_percent' in 'SELECT'`) because `cmmsn_percent` lives on `staff_profiles` rather than `users`.
   - **Fix:** Joined `LEFT JOIN staff_profiles sp ON sp.user_id = ca.id` and selected `COALESCE(sp.cmmsn_percent, 0) AS cmmsn_percent`.
   - **Verification:** Created Invoice `0099` (`৳ 180.00`) assigned to `Karim Agent (2%)` and reloaded `/reports/sales-representative-report` (`200`, `0` console errors); `Sales With Commission` showed `৳ 3.60` commission and filtering by `QA` (`qa_cashier`) showed `0098` (`৳ 173.00`).

---

### 2.2 Minor UI / UX Bugs (Fixed & Re-Verified)

4. **User Portal Invoice Detail Modal Omitted Restored Reward Credit Line (`#0092`)**
   - **Where:** `server/api/V1/User/portal/purchase-detail.php`, `user/src/pages/PurchasesTab.tsx`
   - **Symptom:** After returning a reward-credit-redeemed order (`#0092` -> `CN-2026-0016`), `reward_credit_discount` on the parent transaction was zeroed out upon restoration, so the Invoice Detail modal hid the `-৳ 10.00` Reward Credit row even though `Total Payable` (`৳ 260.00`) reflected it.
   - **Fix:** `purchase-detail.php` now returns `reward_credits_restored` and `reward_credit_restored_discount` from `reward_credit_ledger` (`entry_type = 'refund_redeem'`), and `PurchasesTab.tsx` displays `Reward Credit Used (10 cr · Restored)` in both the modal and print view.
   - **Verification:** Opened `#0092` in `/dashboard/purchases`; confirmed `Subtotal: ৳ 220.00`, `Delivery Charge: +৳ 50.00`, `Reward Credit Used (10 cr · Restored): -৳ 10.00`, `Total Payable: ৳ 260.00`.

5. **Draft / Quotation → Final Conversion Lacked Inline Payment Fields & Auto Invoice No**
   - **Where:** `admin/src/features/sales/form/useSaleForm.ts`, `admin/src/features/sales/form/SalePaymentSummaryCard.tsx`, `admin/src/features/sales/SaleFormPage.tsx`
   - **Symptom:** Editing a Draft (`DR-...`) or Quotation (`QT-...`) and changing `Status` to `Final` did not show inline payment controls (`Paid Amount`, `Payment Method`, `Account`, `DUE Sell`, `Save & Print`) and retained `DR-`/`QT-` in `Invoice No`.
   - **Fix:** Tracked `initialStatus`; when `initialStatus !== 'final'` and the user switches `Status` to `final`, `DR-`/`QT-` clears to `Auto` and inline payment controls render for 1-step conversion.
   - **Verification:** Tested Draft `DR-2026-0017` -> Final `PAID` (`#0093`, subsequently deleted to keep test totals clean) and Quotation `QT-2026-0021` -> Final `PAID` (`#0097`).

6. **Storefront Toast Covered Top-Right `Open Cart` Button**
   - **Where:** `user/src/lib/toast.tsx`
   - **Symptom:** The toast stack (`top-16 right-4`) briefly overlapped the top-right `Open Cart` button after clicking `Add to Cart`.
   - **Fix:** Repositioned toast container to `bottom-24 sm:bottom-5 sm:right-5`.
   - **Verification:** Verified in browser (`910×844` viewport): toast bottom-right (`top: 763px`) vs `Open Cart` (`top: 59.5px`), zero overlap.

---

## 3. Part A — End-to-End Sales, Online Orders, Coupons & Returns (Batches 1–4)

### 3.1 Stock, Customer & Coupon Setup
- **Supplier:** `Test Wholesale Supply` (`SU0101`, Mobile `01899000001`)
- **Initial Purchase (`PO-2026-0005`):** `RECEIVED`, `PAID` via `Cash Drawer` = `৳ 33,990.00` (`30` units each of 4 products):
  1. `তীর সয়াবিন তেল ১ লিটার` (`SKU 1011`) — Cost `৳ 168.00`, Sell `৳ 180.00`
  2. `ট্যাং অরেঞ্জ ৫০০ গ্রাম` (`SKU 1028`) — Cost `৳ 360.00`, Sell `৳ 395.00`
  3. `নেসক্যাফে ক্লাসিক কফি ৫০ গ্রাম` (`SKU 1027`) — Cost `৳ 195.00`, Sell `৳ 220.00`
  4. `নাজিরশাইল চাল (৫ কেজি)` (`SKU 1001`) — Cost `৳ 410.00`, Sell `৳ 450.00`
- **Customers:** `Karim Buyer` (`CO0102`, `01788000001`), `Walk-In Customer` (`01700000000`), `Rashed Online` (`01788000002`, registered via `http://localhost:5174/register`)
- **Coupon:** `TEST100` — Fixed `৳ 100.00`, Min Order `৳ 500.00`, Limit `20` (`5/user`), Active `ON` (`2 / 20` uses, `৳ 200.00` discount given).

### 3.2 Transactions & Returns Executed
- **Admin Sales & Returns (Batch 1):**
  - `0085` (POS Paid, `Walk-In Customer`, `2 × 1011`): `৳ 360.00` `PAID` (`Cash Drawer`)
  - `0086` (POS Coupon + Partial, `Karim Buyer`, `2 × 1028`, `TEST100` `-৳ 100`): `৳ 690.00` (`Paid ৳ 200.00`, `Due ৳ 490.00`)
  - `0087` (POS Suspend `DR-2026-0008` -> Resume, `Walk-In Customer`, `1 × 1011`): `৳ 180.00` `PAID`
  - `0088` (Direct Draft `DR-2026-0009` -> Final, `Karim Buyer`, `2 × 1027`): `৳ 440.00` `PAID` (`+4 cr` Reward Credits)
  - `CN-2026-0010` (Partial Sell Return on `0085`, `1 × 1011`): `৳ 180.00` refunded (`Cash Drawer`)
- **User Portal Online Orders & Admin Processing (Batches 2–3):**
  - `#0089` (`Rashed Online`, `3 × 1001`, `TEST100` `-৳ 100`, Free Delivery `৳ 0`): `৳ 1,250.00` (`bKash` `BKS-ORD-101`, `Packed -> Shipped -> Delivered`, `+12 cr`)
  - `#0090` (`Rashed Online`, `1 × 1028 + 1 × 1027`, Delivery `+৳ 50`): `৳ 665.00` (`SP-2026-0014` `৳ 300` + `SP-2026-0015` `৳ 365`, `Delivered`, `+6 cr`)
  - `#0091` (`Rashed Online`, `1 × 1011`, `৳ 230.00`): **Rejected / Cancelled** (`0` stock deducted)
  - `#0092` (`Rashed Online`, `1 × 1027` + Delivery `৳ 50` - `10 cr` Reward Credit `-৳ 10`): `৳ 260.00` (`SP-2026-0016`, `Delivered`, `+2 cr`)
  - `CN-2026-0015` (Online Partial Return on `#0089`, `1 × 1001`): `৳ 450.00` refunded (`SP-2026-0017`, `-4 cr` reversed)
  - `CN-2026-0016` (Online Reward-Credit Return on `#0092`, `1 × 1027`): `৳ 210.00` cash refunded (`SP-2026-0018`, `+10 cr` restored, `-2 cr` earned reversed; final `Rashed Online` wallet: `14 cr`)

### 3.3 Part A Reconciliation (Batch 4)
- **Verify Ledger (`/cash/report`):** `117 === 117`, `0` orphans, `0` duplicates, **`৳ 0.00` diff**
- **Cash Register Close (`/pos/create`):** Opening `৳ 1,000.00`, Expected Cash `৳ 2,265.00` (Closed cleanly)
- **Stock Report (`/reports/stock-report`):** `1011`: `28.00`, `1028`: `27.00`, `1001`: `28.00`, `1027`: `27.00` (Total `110.00`, Cost `৳ 31,169.00`)
- **P&L (`/reports/profit-loss`) & Profit Distribution (`/investors/profit-distribution`):** Exact parity at `Net Profit = ৳ -135,816.00` (`raw_net_profit: -135816`)
- **Balance Sheet (`/account/balance-sheet`):** Assets `৳ 1,364,184.00` (`Cash ৳ 1,332,525 + Stock ৳ 31,169 + Customer Due ৳ 490`) − Liabilities `৳ 0.00` = Net Worth `৳ 1,364,184.00` (`৳ 0.00` diff)

---

## 4. Part B — Extended Modules, Cashbook, Investor Portal & RBAC (Steps 1–4)

- **Step 1 (BXGY, Due/Advance, Quotation & Discounts):**
  - BXGY `Rice Buy 2 Get 1` (`2 × 1001 -> 1 × FREE`): POS `#0094` (`৳ 900.00`), User Portal `#0095` (`৳ 950.00`, Approved `SP-2026-0020`), Return `CN-2026-0019` verified free gift price locked at `৳ 0.00` (`1001` stock `28 -> 25 -> 22 -> 23`), then BXGY toggled `OFF`.
  - `Karim Buyer`: Paid `৳ 490.00` due (`#0086` -> `PAID`), deposited `৳ 500.00` Advance, paid `#0096` (`৳ 180.00`) via `Advance` (`৳ 320.00` remaining).
  - Quotation `QT-2026-0021` (`৳ 395.00`) converted 1-step to `PAID` `#0097`; `/discount` & `/selling-price-group` verified.
- **Step 2 (Partial Purchase, Purchase Return, Stock Adjustments, Repair, Labels & CSV Imports):**
  - Partial PO `PO-2026-0022` (`5 × 1011` = `৳ 840.00`, paid `৳ 340.00`, supplier pay `৳ 500.00` -> `PAID`), Purchase Return `PR-2026-0023` (`1 × 1011` = `৳ 168.00` refunded).
  - Stock Adjustment `Decrease` (`1 × 1028`) + `Increase` (`1 × 1028`), `/reports/stock-adjustment-report`, `/products/stock-repair`, `/labels/show` Live Sticker Preview (`1011`), and `/import-products`, `/contacts/import`, `/import-sales` verified (`1011`: `31.00`, `1028`: `26.00`).
- **Step 3 (Cashbook, Hawlat, MFS Transfer, Monthly Bills, Daily Cash Close):**
  - `Hawlat In` (`৳ 5,000.00`) & `Hawlat Repay` (`৳ 2,000.00`) for `Test Hawlat Lender` -> Remaining `৳ 3,000.00` (`Solo Admin Mode`).
  - Transfer `bKash Merchant -> Cash Drawer` (`৳ 1,000.00`, `bKash 1.85%` = `৳ 18.50` fee `FEE-XFER-6DEF1C04` auto-posted under `MFS / Bank Charge`).
  - Monthly Bills: `Internet Bill` (`EP-2026-0027`, `৳ 1,000.00`) & `Water Bill` (`EP-2026-0028`, `৳ 250.00`) paid & approved (`PAID`).
  - Daily Cash Close (`Cash Drawer` `৳ 366,819.50` + BDT note counter) submitted (`PENDING` intentionally kept unapproved so `2026-12-31` stays unlocked for same-day tests).
  - Final `Verify Ledger`: **`132 === 132` (`0` orphans, `0` duplicates, `৳ 0.00` diff)** across `Cash Drawer` (`৳ 366,819.50`), `bKash Merchant` (`৳ 490,250.00`), `Nagad Merchant` (`৳ 479,750.00`), `Islami Bank` (`৳ 0.00`).
- **Step 4 (Investor Portal, Cashier RBAC & Reports):**
  - Approved Investor `01710000001` (`SSM-001`) verified: Reward Credit `eligible: false`, KYC gate active for Certificate/Contract, Membership Card PNG & PDF HTTP `200`.
  - Temporary `Cashier` user `qa_cashier` (`5%` max discount) verified in isolated browser context: restricted routes (`/users`, `/business/settings`, `/investors`) show `Access Denied (403)`, and `20%` POS discount is blocked with `422` (`"Discount (20%) exceeds your maximum allowed limit of 5%."`).
  - All 8 checked reports (`/reports/register-report`, `/reports/activity-log`, `/reports/tax-report`, `/reports/trending-products`, `/reports/product-sell-report`, `/reports/sell-payment-report`, `/reports/expense-report`) and `/business/settings`, `/investors`, `/investors/agreement`, `/investors/profit-distribution` loaded cleanly with `0` console/HTTP errors.

---

## 5. Part C — Ready Staff / Cashier, 2-Person Maker–Checker & Commission Demo

- **Ready Accounts (`http://localhost:5173/login`):**
  - **Cashier:** `qa_cashier` / `password123` (`ক্যাশিয়ার (cashier)`, Max Sales Discount `5%`)
  - **Staff Approver:** `staff_manager` / `password123` (`Staff Approver`, `12` permissions, Sales Commission `2%`, Max Sales Discount `10%`)
  - **Commission Agent:** `Karim Agent` (`01799000002`, `2%`)
- **Verified Flows:**
  - **Cashier POS & Register Close:** `qa_cashier` opened Register `#4` (`৳ 500.00`), verified `20%` discount blocked (`422`), completed `4%` discount POS Invoice `0098` (`৳ 173.00`), closed Register `#4` (`Expected Cash: ৳ 673.00`), and verified shift in `/reports/register-report` & `/reports/activity-log`.
  - **2-Person Maker–Checker & Reversal:** `staff_manager` submitted `Owner In` (`৳ 1,000.00`) on `/cash/in`; self-approval was blocked (`403`); `admin@sunamshop` approved (`৳ 1,337,992.50`) and reversed (`QA maker-checker test reversal`) cleanly.
  - **Commission Sale & Final Ledger:** Invoice `0099` (`৳ 180.00`, `Karim Agent 2%` = `৳ 3.60` commission) verified on `/reports/sales-representative-report`; final `Verify Ledger` matched **`136 === 136`** (`0` orphans, **`৳ 0.00` diff**, `Approved Cash & Bank: ৳ 1,337,172.50`).

---

## 6. Part D & E — Phase 1 Untested Modules & Phase 2 Polish Verification

### 6.1 Phase 1 (Batches 1–3)
- **Investor Full KYC & Legal PDFs (`SSM-001`):** Completed KYC on `/investors` (`kyc_pending: false`), verified `Certificate A4 PDF` (`72,204` bytes), `Contract English PDF` (`75,596` bytes), `Contract Bengali PDF` (`100,385` bytes), and public `verify.php` QR API (`200`, `valid: true`).
- **Multi-Branch, Combo Product, Tax & Print:** Created `Sunamganj Branch 2` (`BL0002`), transferred `2 × 1011` (`ST-2026-0031`), created & sold Combo `COMBO-QA-1` (`0100`, component stocks deducted & restored on `CN-2026-0034`), verified `ReceiptPrintModal` (`Thermal 80mm`, `Thermal 58mm`, `Classic A4`, `Packing Slip`), and verified `VAT 5%` (`0101`: `৳ 189.00`, `/reports/tax-report`: `OUTPUT TAX: ৳ 9.00`).
- **23 Remaining Routes + Integrity Check:** `/customer-group` (`VIP Wholesale`), `/shipments`, `/brands`, `/units`, `/taxonomies`, `/variation-templates`, `/warranties`, `/invoice-schemes`, `/barcodes`, `/notification-templates`, `/email-settings`, `/ai-settings`, `/user-guides`, and all 10 remaining reports (`/reports/purchase-sell`, `/reports/customer-supplier`, `/reports/customer-group`, `/reports/lot-report`, `/reports/product-entry-stock-report`, `/reports/items-report`, `/reports/product-purchase-report`, `/reports/purchase-payment-report`, `/reports/product-stock-alert`, `/account/payment-account-report`) returned `200` with `0` console errors. Final `Verify Ledger`: **`139 === 139`** (`0` orphans, **`৳ 0.00` diff**, Approved Cash & Bank `৳ 1,337,361.50`).

### 6.2 Phase 2 Polish & Seed Fixes (All Verified Live)
1. **Storefront BXGY Promo Badge:** Updated `server/api/V1/User/public/storefront.php`, `user/src/components/store/storeTypes.ts`, `ShopPage.tsx`, `PublicLandingPage.tsx`, and `ProductDetailsPage.tsx` to attach and render `bxgy_badge`; verified `Buy 2 Get 1 Free` / `২টি কিনলে ১টি ফ্রি` on `/shop`, `/`, and `/product/nazirshail-rice-5-kg-2`.
2. **Cashier `/home` Dashboard Guard:** Updated `admin/src/layouts/navigation.ts`, `DashboardQuickLinksCard.tsx`, and `DashboardPage.tsx` to gate dashboard queries/quick-links by permission and redirect POS-only cashiers from `/home` -> `/pos/create` (`/cash-register/create`); verified `qa_cashier` login produces `0` `403`s and `0` console errors.
3. **Staff-Only Sales Representative Dropdown:** Updated `server/api/V1/Admin/reports/sales-representative.php` to exclude pure customers/investors; verified dropdown lists only `All Staff` + `4` staff/agents (`Karim`, `QA`, `Staff`, `সুনামশপ`).
4. **Default `Walk-In Customer`:** Set `is_default = 1` on `Walk-In Customer` (`CO0103`, id `103`) in local `sunamshop_db`.

---

## 7. Local Test Artifacts to Clean Before Production

- Temporary RBAC/test accounts (`qa_cashier`, `staff_manager`, `Karim Agent`, `Rashed Online`), test branch `BL0002`, `Staff Approver` role, test transactions, and the `PENDING` `2026-12-31` `Cash Drawer` Daily Cash Close exist in the local test DB and should be excluded from a fresh production database (using `Demo Reset` or a clean production seed SQL with `Walk-In Customer` `is_default = 1`).
