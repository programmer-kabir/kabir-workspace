# Product Requirements Document (PRD): Unified User Portal (`user/`)

**Project:** SunamShop ERP — Unified Multi-Role User Portal  
**Status:** Draft / Ready for Review  
**Date:** 2026-12-19  
**Target Directory:** `user/` (Frontend) & `server/api/V1/User/` (Backend)

---

## 1. Executive Summary & Vision

Currently, `admin/` serves staff/admin operations, `investor/` serves investor-specific workflows, and `user/` is an empty directory (`.gitkeep`). With the database now upgraded to a **Single Identity + Multi-Role** architecture (`users` + `user_roles` + `roles` + `investors` + `investor_kyc` + `staff_profiles`), a single person can hold multiple roles simultaneously (e.g., **Customer + Investor**, or **Customer + Investor + Cashier**) using **one login account** without duplicating profile data.

The **Unified User Portal (`user/`)** will serve as the central self-service portal where any registered user logs in once and accesses role-based tabs tailored to their active roles:
- **Overview / Summary** (All users)
- **My Purchases & Items** (`customer` role / linked `contacts` record)
- **Due, Ledger & Payments** (`customer` role / linked `contacts` record)
- **Investor Dashboard & KYC** (`investor` role / linked `investors` record)
- **Staff / Commission Summary** (Optional, if user also has `cashier` / staff role)
- **Profile & Security** (All users — photo, contact info, password, language)

---

## 2. Goals & Non-Goals

### Goals
1. **Single Sign-In Experience:** One login screen (`phone`, `username`, or `email` + `password`) using the unified `users` table.
2. **Dynamic Role-Based Tabs:** Automatically detect the user's roles from `user_roles` and render only the tabs relevant to them.
3. **Complete Customer Financial Transparency:** Show everything a customer bought (product-level details), total billed, total paid, advance balance, opening balance, and remaining **Due** per invoice and in aggregate.
4. **Seamless Investor Access:** Integrate investor slot status, payment history, KYC documents, and certificate/card view into the **Investor** tab without requiring a separate account.
5. **Lazy-Loaded Performance:** Load each tab's API data on demand when the user opens that tab.

### Non-Goals (Phase 1)
- Replacing the Admin POS/back-office panel (`admin/`).
- Online payment gateway checkout (bkash/SSLCommerz automatic webhook); Phase 1 focuses on viewing balances, invoices, payment history, and submitting manual payment slips (for investors).

---

## 3. User Personas & Role Matrix

| Role (`roles.name`) | How Assigned | Tabs Unlocked in `user/` Portal |
|---|---|---|
| `customer` *(to be seeded in `roles`)* | Auto-assigned on customer signup or linked by Admin via `contacts.user_id` | Overview, My Purchases, Due & Ledger, Profile |
| `investor` | Assigned via public lead/slot booking or Admin Investor approval | Overview, Investor Dashboard (Slot, Payments, KYC), Profile |
| `customer` + `investor` | Both roles in `user_roles` | Overview + My Purchases + Due & Ledger + Investor Dashboard + Profile |
| `cashier` / `admin` | Assigned in Admin Settings | Can also view their customer/investor tabs here, plus quick link to `admin/` |

---

## 4. Database Schema Additions Needed

Most of the Single-Identity schema is already live (`users`, `user_roles`, `roles`, `investors`, `investor_kyc`, `staff_profiles`). Only **two small additions** are needed to connect Customer billing/purchases to `users`:

1. **Seed `customer` role in `roles`:**
   - Insert `name = 'customer'`, `display_name = 'কাস্টমার (Customer)'` for `business_id = 1`.
2. **Link `contacts` to `users`:**
   - Add `user_id BIGINT UNSIGNED NULL` (with index `idx_contacts_user_id`) to `contacts`.
   - When an Admin creates/edits a contact or when a user registers with a matching `mobile`/`phone`, link `contacts.user_id = users.id` and ensure the `customer` role is added in `user_roles`.
3. **Authentication Tokens (`personal_access_tokens`):**
   - Use `guard_scope = 'user'` (alongside existing `'admin'`) so User Portal sessions are cleanly isolated and revocable.

---

## 5. Architecture & Data Flow

```mermaid
flowchart LR
    U["User Login (Phone / Email / Username)"] --> AUTH["POST /api/V1/User/auth/login.php"]
    AUTH --> DB["users + user_roles + roles"]
    DB --> TOKEN["Bearer Token (guard_scope: user) + roles[]"]
    TOKEN --> PORTAL["Unified User Portal (user/)"]
    PORTAL --> T1["Overview Tab"]
    PORTAL --> T2["Purchases Tab -> transactions + transaction_sell_lines"]
    PORTAL --> T3["Due & Payments Tab -> contacts + transaction_payments"]
    PORTAL --> T4["Investor Tab -> investors + investor_kyc + investor_payments"]
    PORTAL --> T5["Profile Tab -> users"]
```

---

## 6. Functional Requirements (Tab by Tab)

### 6.1 Authentication & Onboarding
- **Login (`POST /api/V1/User/auth/login.php`):**
  - Accepts `login` (phone, username, or email) and `password`.
  - Respects `is_active`, `allow_login`, `failed_login_attempts`, and `locked_until` (15-min lockout after 5 failed attempts).
  - Returns bearer token + user profile + `roles[]` + linked `contact_id` (if any) + linked `investor_id` (if any).
- **Self-Registration / Phone Auto-Link (Optional Phase 1.5):**
  - If a customer registers with their phone number and that phone already exists in `contacts`, automatically link `contacts.user_id` and assign `customer` role.
- **Session & Logout:**
  - `GET /api/V1/User/auth/me.php` returns current user, active roles, and quick badge counts (e.g., total due, pending investor status).
  - `POST /api/V1/User/auth/logout.php` revokes current token.

### 6.2 Tab 1: Overview (Home)
- Welcome header with user name, profile photo, and role badges (e.g., `Customer`, `Investor`).
- **Summary Cards (Role-Aware):**
  - *If Customer:* Total Purchases Count, Total Spent (`৳`), Total Paid (`৳`), **Current Due (`৳`)** (highlighted if > 0).
  - *If Investor:* Slot Code (`SL-xxx`), Slot Status (`Approved` / `Pending` / `Lead`), Total Invested (`৳`).
- **Recent Activity Timeline:** Last 5 invoices/payments/investor updates in chronological order.

### 6.3 Tab 2: My Purchases & Items (`customer` role)
- **Invoice List (`GET /api/V1/User/portal/purchases.php`):**
  - Queries `transactions` where `contact_id IN (SELECT id FROM contacts WHERE user_id = :uid)` and `type = 'sell'` and `status = 'final'`.
  - Filterable by date range, payment status (`All`, `Paid`, `Partial`, `Due`), and invoice number search.
  - Columns: Invoice No, Date, Item Count, Subtotal, Discount, Tax, Final Total, Paid, Due, Payment Status badge.
- **Invoice Detail Drawer / Modal (`GET /api/V1/User/portal/purchase-detail.php?id=...`):**
  - Queries `transaction_sell_lines` joined with `products` & `variations`.
  - Shows exact **items bought** (Product Name, SKU, Quantity, Unit Price, Line Discount, Line Total), plus **what was returned** (`sell_return` if any), and payment breakdown (`cash`, `bkash`, `bank`, etc.).
  - Printable/downloadable receipt view.

### 6.4 Tab 3: Due, Ledger & Payments (`customer` role)
- **Financial Summary Card (`GET /api/V1/User/portal/dues.php`):**
  - Opening Balance (`contacts.opening_balance`)
  - Total Purchases (`SUM(final_total)`)
  - Total Returns (`type = 'sell_return'`)
  - Total Paid (`SUM(transaction_payments.amount)`)
  - Advance Balance (`contacts.advance_balance`)
  - **Net Payable Due** (`Opening + Purchases - Returns - Paid - Advance`)
- **Due Invoices List:** Quick list of only unpaid/partial invoices sorted oldest-first.
- **Payment History Table:** Every payment recorded in `transaction_payments` with Payment Ref No, Date, Method (`cash`, `bkash`, `nagad`, `bank`), Amount, and linked Invoice No.

### 6.5 Tab 4: Investor Dashboard (`investor` role)
- Reuses existing `investors`, `investor_kyc`, and `investor_payments` tables via `investors.user_id = :uid`.
- Displays:
  - Slot assignment (`slot_number`, `slot_code`), booking countdown (if `pending`), approval status.
  - **KYC Summary:** NID number, Nominee details, Document verification status.
  - **Investor Payments:** Verified/pending deposits, slip upload for pending payments, and digital member card / verification QR.

### 6.6 Tab 5: Profile & Settings (All Users)
- View & edit `first_name`, `last_name`, `email`, `phone`, `language` (`bn` / `en`), and `profile_photo` (`POST /api/V1/User/portal/profile.php`).
- Change password (`POST /api/V1/User/portal/change-password.php`) requiring current password verification.

---

## 7. Backend API Specification (`server/api/V1/User/`)

| Endpoint | Method | Auth | Purpose |
|---|---|---|---|
| `/api/V1/User/auth/login.php` | `POST` | Public | Unified user login (`users` + `user_roles`) |
| `/api/V1/User/auth/me.php` | `GET` | Bearer (`user`) | Current user info, `roles[]`, `contact_id`, `investor_id`, summary KPIs |
| `/api/V1/User/auth/logout.php` | `POST` | Bearer (`user`) | Revoke active bearer token |
| `/api/V1/User/portal/overview.php` | `GET` | Bearer (`user`) | Role-aware dashboard KPIs + recent activity |
| `/api/V1/User/portal/purchases.php` | `GET` | Bearer (`user`) | Paginated customer invoices (`transactions`) |
| `/api/V1/User/portal/purchase-detail.php` | `GET` | Bearer (`user`) | Line items (`transaction_sell_lines`) + payments for one invoice |
| `/api/V1/User/portal/dues.php` | `GET` | Bearer (`user`) | Customer ledger, due invoices, and full payment history |
| `/api/V1/User/portal/investor.php` | `GET` | Bearer (`user`) | Investor slot, `investor_kyc`, and `investor_payments` |
| `/api/V1/User/portal/profile.php` | `POST` | Bearer (`user`) | Update user profile & photo |
| `/api/V1/User/portal/change-password.php` | `POST` | Bearer (`user`) | Update password securely |

> **Security Rule:** Every `/portal/*` endpoint MUST filter strictly by the authenticated `$authUser['id']` (derived from `contacts.user_id = :uid` and `investors.user_id = :uid`) so a user can **never** view another user's invoices, dues, or KYC data by changing an ID in the URL.

---

## 8. Frontend Tech Stack & Structure (`user/`)

Mirror the clean, fast setup used in `admin/`:
- **Framework:** React + TypeScript + Vite + Tailwind CSS
- **Routing & State:** React Router + React Query (lazy-load each tab so initial load stays fast)
- **Language:** Bilingual (`bn` / `en`) matching `users.language`
- **Proposed Folder Layout:**
  - `user/src/lib/` — `api.ts`, `auth-context.tsx`, `formatters.ts`
  - `user/src/layouts/` — `UserPortalLayout.tsx` (Topbar + Role-based Tab Bar + Mobile bottom/drawer nav)
  - `user/src/pages/` — `LoginPage.tsx`, `OverviewTab.tsx`, `PurchasesTab.tsx`, `DuesTab.tsx`, `InvestorTab.tsx`, `ProfileTab.tsx`

---

## 9. Phased Implementation Plan

1. **Phase 1 — DB & Auth Foundation:**
   - Seed `customer` role in `roles`, add `contacts.user_id` column + index, and add auto-link helper in Admin Contacts API.
   - Build `/api/V1/User/auth/login.php`, `me.php`, `logout.php`.
2. **Phase 2 — Customer Portal APIs:**
   - Build `overview.php`, `purchases.php`, `purchase-detail.php`, `dues.php`, `profile.php`, `change-password.php`.
3. **Phase 3 — Unified Frontend (`user/`):**
   - Scaffold Vite + React + TypeScript + Tailwind in `user/`, configure Vite proxy to `http://localhost/sunamshop-erp/server/public`, and build Login + all Tabs.
4. **Phase 4 — Multi-Role & Edge-Case Testing:**
   - Test with: (a) Customer-only user, (b) Investor-only user, (c) Dual-role (`customer` + `investor`) user, (d) User with `opening_balance`, partial payments, and sell returns, (e) Cross-user IDOR security checks.
