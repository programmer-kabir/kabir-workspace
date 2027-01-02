# SUNAMSHOP ERP & Storefront — Developer & AI Agent Codebase Guide

Welcome to the **SUNAMSHOP** monorepo developer guide. This folder explains the project structure, architecture, file responsibilities, API contracts, database schema, and key invariants across all three applications so any developer or AI coding agent can navigate, debug, and extend the codebase safely.

---

## Inside This Guide Folder

| File | Scope | What You Will Learn |
| :--- | :--- | :--- |
| **`CODEBASE_GUIDE/README.md`** | **Monorepo Overview** *(you are here)* | High-level architecture, domain topology, tech stack, top-level directory map, auth & CORS flow, core invariants, and local/production setup. |
| **`CODEBASE_GUIDE/SERVER_GUIDE.md`** | **`server/` (PHP 8.1+ API)** | Entry point, router, middleware, every `core/Services/*` class, all `api/V1/Admin/*` & `api/V1/User/*` endpoints, PDF templates, and private storage. |
| **`CODEBASE_GUIDE/SQL_GUIDE.md`** | **`server/database/` (MySQL Schema)** | Complete schema for all **68 tables** (PK/UQ/FK/ENUM/generated columns), ER diagram, 16 bootstrap seed tables, migrations, gotchas, and diagnostic SQL queries. |
| **`CODEBASE_GUIDE/ADMIN_GUIDE.md`** | **`admin/` (React 19 + TS + Vite)** | Sidebar menu ↔ router mapping, route guards, RBAC, contexts, print engine, and every file in `admin/src/features/*`, `layouts/`, `components/`, and `lib/`. |
| **`CODEBASE_GUIDE/USER_GUIDE.md`** | **`user/` (React 19 + TS + Vite)** | Public Storefront (`/`, `/shop`, `/product/:id`) vs authenticated PortalShell tabs, guest-to-user cart & wishlist sync, Investor PDF/PNG/QR verify flow, and every file in `user/src/*`. |

---

## 1. High-Level System Architecture

SUNAMSHOP runs as **three decoupled SPAs/services** communicating over JSON REST + Bearer Token authentication (plus Pusher WebSockets for live notifications):

```mermaid
flowchart LR
  U["user/ — Public Storefront & Customer/Investor Portal<br/>(https://sunam.shop · dev :5174)"]
  A["admin/ — ERP, POS & Operations Panel<br/>(https://admin.sunam.shop · dev :5173)"]
  S["server/ — Unified PHP 8.1+ API & PDF Engine<br/>(https://api.sunam.shop · dev XAMPP Apache)"]
  DB[("MySQL 8.0+ / MariaDB<br/>sunamshop_db (68 tables)")]
  P["Pusher Real-Time + SMTP + Gemini AI"]

  U -->|"Bearer (guard_scope='user') / Guest Token"| S
  A -->|"Bearer (guard_scope='admin') + RBAC"| S
  S -->|"PDO (utf8mb4, +06:00)"| DB
  S --> P
```

### Domain & Port Map

| App | Production URL | Local Dev URL | Token Key (`localStorage`) | API Guard Scope |
| :--- | :--- | :--- | :--- | :--- |
| **`user/`** | `https://sunam.shop` | `http://localhost:5174` | `sunamshop_user_token` | `guard_scope = 'user'` (plus `sunamshop_guest_cart_token`) |
| **`admin/`** | `https://admin.sunam.shop` | `http://localhost:5173` | `sunamshop_admin_token` | `guard_scope = 'admin'` |
| **`server/`** | `https://api.sunam.shop` | `http://localhost/sunamshop-erp/server/public` | `personal_access_tokens` table (SHA-256 hash) | PHP Router dispatches to `server/api/V1/...` |

> **Dev Proxy & Live Switch:** Both `admin/vite.config.ts` and `user/vite.config.ts` proxy `/api` and `/uploads` to `VITE_API_PROXY_TARGET` (default `http://localhost/sunamshop-erp/server/public`). In dev mode (`import.meta.env.DEV`), `lib/api.ts` also supports toggling between local XAMPP and `https://api.sunam.shop` via `sunamshop_dev_api_target` (`admin`) and `sunamshop_user_dev_api_target` (`user`).

---

## 2. Top-Level Monorepo Directory Map

```text
SUNAMSHOP/
├── admin/                  # Admin ERP React + TypeScript + Tailwind v4 SPA
│   ├── public/.htaccess    # Apache/LiteSpeed SPA fallback to /index.html
│   ├── src/                # Components, features, layouts, lib, locales, routes
│   ├── package.json        # react 19, react-router-dom 7, tanstack query/table, i18next, pusher-js, jsbarcode, qrcode
│   └── vite.config.ts      # Dev server :5173 + /api & /uploads proxy
├── user/                   # Public Storefront & Customer/Investor Portal SPA
│   ├── public/.htaccess    # Apache/LiteSpeed SPA fallback to /index.html
│   ├── src/                # Storefront, portal tabs, auth, i18n, toast
│   ├── package.json        # react 19, tanstack query, lucide-react, pusher-js
│   └── vite.config.ts      # Dev server :5174 + /api & /uploads proxy
├── server/                 # Unified PHP 8.1+ backend API
│   ├── .env.example        # Sample DB, timezone, token TTL, CORS, Pusher env vars
│   ├── composer.json       # mpdf/mpdf (^8.2), chillerlan/php-qrcode (^5.0)
│   ├── public/             # Web document root (index.php, .htaccess, uploads/)
│   ├── core/               # Config, Database, Router, Response, Models, Middleware, Services
│   ├── api/V1/             # File-mapped REST endpoints: Admin/* and User/*
│   ├── database/           # Main clean SQL (sunamshop_db.sql), migrations/, seed scripts
│   ├── templates/          # PHP HTML templates rendered to PDF via mPDF (cards, certificates, contracts)
│   ├── resources/fonts/    # HindSiliguri-Regular.ttf, HindSiliguri-Bold.ttf (Bengali PDF rendering)
│   ├── storage/            # Created lazily on first upload: cash_receipts/ (CashLedgerService)
│   └── private_storage/    # Denied direct HTTP access (.htaccess); holds kyc_docs/ & mpdf_tmp/
├── Products/               # Sample product image folders & ready-to-import CSV datasets
├── CODEBASE_GUIDE/         # THIS developer & agent guide folder
├── DEPLOY.md               # Deployment notes
├── QA_TEST_AND_BUGFIX_REPORT.md # QA verification and bugfix log
└── README.md               # Historical pre-rebuild reference review
```

---

## 3. Tech Stack Summary

- **Frontend (`admin/` & `user/`):** React `19.0`, TypeScript `5.7`, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), `@tanstack/react-query` v5, `lucide-react`, `pusher-js` `8.6`.
  - `admin/` additionally uses `react-router-dom` `7.2`, `@tanstack/react-table` v8, `i18next` + `react-i18next`, `jsbarcode`, and `qrcode`.
  - `user/` uses custom `window.history.pushState` routing inside `user/src/App.tsx` and custom lightweight bilingual dictionary context (`user/src/lib/i18n.tsx`).
- **Backend (`server/`):** Vanilla modular PHP `>= 8.1` (no Laravel framework runtime—explicit front controller + file-mapped router for lightweight shared-hosting/XAMPP deployment), PDO MySQL (`utf8mb4_unicode_ci`, timezone hardcoded to `+06:00` / `Asia/Dhaka`), Composer packages `mpdf/mpdf` (`^8.2`) and `chillerlan/php-qrcode` (`^5.0`).
- **Database:** MySQL `8.0+` / MariaDB (`InnoDB`, 68 tables in `server/database/sunamshop_db.sql`).

---

## 4. Key Architectural Invariants (Read Before Editing Code)

1. **Identity & Multi-Role Model (`users` + `user_roles`):**
   - Staff, customers, and investors share the `users` table and can hold multiple roles via `user_roles` (`admin`, `cashier`, custom staff roles, `investor`, `customer`).
   - **Guard Isolation:** `server/api/V1/Admin/auth/login.php` rejects customer/investor-only accounts (`403`, no lockout counter). `server/api/V1/User/auth/login.php` enforces rate limiting (`20/10m`) + 5-fail `15m` account lock and blocks lead-only inquiries. `AuthMiddleware::requireAuth('admin')` vs `AuthMiddleware::requireAuth('user')` enforces matching `guard_scope` on `personal_access_tokens`.
2. **Stock Integrity & FIFO (`StockService` & `SalesService`):**
   - Inventory quantities live per variation per location in `variation_location_details.qty_available` and batch/lot quantities in `purchase_lines` (`quantity_sold`, `quantity_adjusted`, `quantity_returned`).
   - Drafts (`status='draft'`, `status='quotation'`) and unapproved online orders do **not** deduct stock until finalized/approved (`SalesService::consumeLineStock()`). Combo products (`type='combo'`) resolve their ingredient variations from `combo_product_items`.
   - Always inspect `SalesService` and `StockService` before touching any stock-changing endpoint, and remember `/products/stock-repair` (`StockService::recalculateStockForBusiness()`).
3. **Accounting Dual-Layer (`payment_accounts` + `cash_ledger`):**
   - Operational payments match or select an account (`AccountService::recordPaymentEntry()`) writing to `account_transactions`, which simultaneously syncs into `cash_ledger` (`CashLedgerService::syncFromAccountTx()`) for audit-locked cashbook tracking (`Closed Date Lock`, `Reversal`, 2-person Maker–Checker approvals, and optional MFS/bank fee presets posted as `mfs_charge` expenses on approval).
4. **Offers, Coupons & Reward Credits Separation:**
   - Free BXGY gifts are marked on `transaction_sell_lines` (via `OfferService::buildFreeGiftNote()`) so sell returns lock free-gift refund prices at `৳ 0.00`.
   - Coupons are shielded from staff `max_sales_discount_percent` caps.
   - Reward credits (`RewardCreditService`) strictly exclude `Walk-In Customer` and **approved investors** (`SalesService::isApprovedInvestorContact()`).
5. **Authorization Header Forwarding on Shared Hosting (Hostinger/Apache/LiteSpeed):**
   - `server/public/.htaccess` forwards `Authorization` into `HTTP_AUTHORIZATION`. Both `admin/src/lib/api.ts` and `user/src/lib/api.ts` strip trailing `?` and auto-retry once on spurious proxy-dropped `401 Missing bearer token` GET responses without clearing local session storage prematurely.
6. **Bilingual Formatting Convention:**
   - Categories and catalog labels stored as `বাংলা (English)` are dynamically split by `user/src/lib/i18n.tsx` (`formatBilingualName()`) and `admin/` helpers according to active UI language (`bn` vs `en`).
   - Dates in MySQL (`YYYY-MM-DD HH:MM:SS`) are always interpreted in `Asia/Dhaka` (`+06:00`).

---

## 5. Quick Start Commands (Local Windows XAMPP + Vite)

- **Backend DB Import:** Import `server/database/sunamshop_db.sql` into `sunamshop_db` via phpMyAdmin/MySQL (clean schema with `AUTO_INCREMENT=1`, no data locks). Copy `server/.env.example` to `server/.env` if overriding DB/Pusher credentials.
- **Admin Panel:**
  ```powershell
  cd admin
  npm.cmd install
  npm.cmd run dev      # http://localhost:5173
  npm.cmd run build    # outputs admin/dist/ (includes .htaccess)
  ```
- **User Storefront & Portal:**
  ```powershell
  cd user
  npm.cmd install
  npm.cmd run dev      # http://localhost:5174
  npm.cmd run build    # outputs user/dist/ (includes .htaccess)
  ```
- **PHP Syntax Check:** Use `C:\xampp\php\php.exe -l <file.php>` on Windows XAMPP.

> Next: Read [`SERVER_GUIDE.md`](./SERVER_GUIDE.md), [`SQL_GUIDE.md`](./SQL_GUIDE.md), [`ADMIN_GUIDE.md`](./ADMIN_GUIDE.md), or [`USER_GUIDE.md`](./USER_GUIDE.md) depending on which layer you are modifying.
