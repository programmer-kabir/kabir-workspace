# `user/` — Storefront & Customer/Investor Portal Codebase Guide

> Complete file-by-file technical reference for the **SunamShop Public Storefront & User Portal** (`https://sunam.shop`, dev `http://localhost:5174`).

---

## 1. App Architecture & Hybrid Routing (`user/src/App.tsx`)

Unlike `admin/` (which uses `react-router-dom`), `user/` uses lightweight **History API pushState routing** inside `RootRouter` (`user/src/App.tsx`) so the public storefront stays fast with minimal bundle overhead:

```text
Browser URL
  ├── "/"                          -> <PublicLandingPage />   (NO login required)
  ├── "/shop"                      -> <ShopPage />            (NO login required)
  ├── "/product/:slug-:id" | "/product/:id" -> <ProductDetailsPage /> (NO login required)
  ├── "/login" | "/register"       -> <LoginPage />           (redirects logged-in user -> /dashboard)
  └── Everything else (/dashboard, /dashboard/*, /order, /purchases, /dues, /investor, /profile)
        └── <PortalShell />
              ├── Require user session (renders <LoginPage /> if unauthenticated)
              ├── Pusher WebSocket subscription (`private-sunamshop-user-${user.id}`)
              ├── Notification bell + Broadcast read tracking + Mobile Bottom Dock (5 tabs)
              └── Active Tab View:
                    ├── overview   -> <OverviewTab />
                    ├── order      -> <OrderTab />
                    ├── purchases  -> <PurchasesTab />
                    ├── dues       -> <DuesTab />
                    ├── investor   -> <InvestorTab />
                    └── profile    -> <ProfileTab />
```

---

## 2. Core Libraries & Contexts (`user/src/lib/` & Root Files)

| File | Key Exports & Responsibility |
| :--- | :--- |
| `user/package.json` | Dependencies: `react` 19, `react-dom` 19, `@tanstack/react-query` v5, `lucide-react`, `pusher-js` `8.6`, Tailwind CSS v4. |
| `user/vite.config.ts` | Vite dev server on port `5174`, proxies `/api` and `/uploads` to `VITE_API_PROXY_TARGET` (default `http://localhost/sunamshop-erp/server/public`). |
| `user/public/.htaccess` | Apache/LiteSpeed rewrite fallback so deep links (`/shop`, `/product/...`, `/register`, `/dashboard/...`) always serve `/index.html`. |
| `user/src/main.tsx` | Mounts React root and imports `user/src/index.css` (Tailwind v4 + custom theme styles). |
| `user/src/App.tsx` | `App` (providers: `QueryClientProvider` → `LangProvider` → `ToastProvider` → `AuthProvider` → `RootRouter`), `RootRouter`, `PortalShell` (desktop sidebar + mobile bottom dock + Pusher notifications + Role badges `Customer` / `Investor` / `SSM-xxx`). |
| `user/src/lib/api.ts` | `userApi<T>()`, `API_ORIGIN`, `API_BASE` (`/api/V1/User`), `getUserToken()`/`setUserToken()` (`sunamshop_user_token`), `getDevApiTarget()`/`setDevApiTarget()` (`sunamshop_user_dev_api_target`), `formatMoney()`, `formatDate()`. Strips trailing `?`, forwards Bearer token, auto-retries GET `401` once if proxy dropped Authorization header, emits `sunamshop:unauthorized` on real `401`. |
| `user/src/lib/auth.tsx` | `AuthProvider`, `useAuth()`, `PortalUser` — manages session via `/auth/me.php`, `login()` (`/auth/login.php`), `register()` (`/auth/register.php`), `logout()` (`/auth/logout.php`); tracks `roles`, `contactId`, `investorId`, `isApprovedInvestor`, `investorDiscountPercent`, and `businessName`; syncs cross-tab logout via `storage` event. |
| `user/src/lib/i18n.tsx` | `LangProvider`, `useLang()`, `Lang` (`'bn' | 'en'`), `DictKey`, **`formatBilingualName(raw, lang)`** (parses `বাংলা (English)` category/label format), **`formatPayMethod(method, lang)`**. |
| `user/src/lib/toast.tsx` | `ToastProvider`, `useToast()` (`success`, `error`, `info` toast queue). |

---

## 3. Shared & Storefront Components (`user/src/components/`)

| File | Exports & Purpose |
| :--- | :--- |
| `user/src/components/UserAvatar.tsx` | `computeInitials()`, `UserAvatar()` — displays user photo (including authenticated investor avatar via `/portal/investor-doc.php`) or fallback initials badge. |
| `user/src/components/ProductVisual.tsx` | `getProductVisualStyle()`, `ProductPlaceholderIcon()`, `CategoryIcon()` — styled gradient + icon fallbacks when products/categories lack uploaded images. |
| `user/src/components/store/storeTypes.ts` | Storefront helpers & interfaces: `resolveStoreImg()`, `fmtBDT()`, `getOrCreateGuestToken()` (`sunamshop_guest_cart_token` in `localStorage`), `buildProductPath()` / `extractProductIdFromPath()` (`/product/:slug-:id`), `getLocalWishlist()` / `toggleLocalWishlist()`, and TypeScript models (`StoreCat`, `StoreBxgyBadge`, `StoreProd`, `StoreCoupon`, `StoreDeliveryOffer`, `StoreRewardCredit`, `StoreData`, `StoreCartItem`, `StoreCartState`, `StoreSlotSummary`). |
| `user/src/components/store/StoreHeader.tsx` | Top navigation bar for public storefront pages (logo, search trigger, wishlist & cart badge buttons, language toggle, Login/Dashboard CTA). |
| `user/src/components/store/StoreHero.tsx` | Storefront landing hero showcase banner with dynamic promos & quick actions. |
| `user/src/components/store/StoreHighlights.tsx` | Featured / trending product rails displaying price, stock badge, quick Add-to-Cart, wishlist heart, and **`StoreBxgyBadge`** (`Buy X Get Y FREE`). |
| `user/src/components/store/StoreSections.tsx` | Landing page modular blocks: `StoreTrustStrip`, `StoreCategoryBanners`, `StoreOffersBanner`, `StoreHowToOrder`, `StoreCommunityBand`, `StoreFaqAndFooter`. |
| `user/src/components/store/StoreCartDrawer.tsx` | Slide-over shopping cart drawer with +/- quantities, BXGY free-gift rows (`৳ 0`), Free Delivery progress bar, and Checkout / Login gate. |
| `user/src/components/store/StoreWishlistDrawer.tsx` | Slide-over Wishlist drawer syncing guest (`localStorage`) + authenticated DB wishlist (`/public/wishlist.php`) with 1-click Move to Cart. |

---

## 4. Pages (`user/src/pages/`) — File by File

### 4.1 Public Storefront & Auth Pages

| File | Route | API Endpoints Used | What It Does |
| :--- | :--- | :--- | :--- |
| `user/src/pages/PublicLandingPage.tsx` | `/` | `/public/storefront.php`, `/public/summary.php`, `/public/cart.php`, `/public/wishlist.php` | Full marketing + commerce landing page: Hero, category banners, trending/promo products, BXGY offer highlight, 100-slot community investor summary, FAQ, Wishlist & Cart drawers. |
| `user/src/pages/ShopPage.tsx` | `/shop` | `/public/storefront.php`, `/public/cart.php`, `/public/wishlist.php` | Dedicated full-width browsable catalog with live search, category filter, min–max price filter, In-Stock toggle, BXGY promo badges, Wishlist & Cart drawers. |
| `user/src/pages/ProductDetailsPage.tsx` | `/product/:slug-:id` or `/product/:id` | `/public/storefront.php`, `/public/cart.php`, `/public/wishlist.php` | Individual product detail view with stock status, active BXGY offer banner, description, reviews, related products, Add to Cart & Wishlist. |
| `user/src/pages/LoginPage.tsx` | `/login`, `/register` | *(uses `useAuth().login` & `useAuth().register`)* | Sign-in form + self-registration tab (currently sends `{ name, phone, password, address }` — does **not** send `email` or `guest_token`). Also exposes dev local/live API toggle in dev mode. |

### 4.2 Authenticated Portal Tabs (`PortalShell`)

| File | Tab ID & Path | API Endpoints Used | What It Does |
| :--- | :--- | :--- | :--- |
| `user/src/pages/OverviewTab.tsx` | `overview` (`/dashboard`, `/overview`) | `/portal/overview.php`, `/portal/purchases.php` | Summary KPIs: **Reward Credit Wallet** (hidden/excluded for approved investors), Shop Account balance & net due card, Investor Slot summary card, spending chart, and recent invoices (clicking opens `PurchasesTab` directly on that invoice). |
| `user/src/pages/OrderTab.tsx` | `order` (`/dashboard/order`, `/order`) | `/portal/catalog.php`, `/portal/apply-offer.php`, `/portal/place-order.php`, `/public/cart.php`, `/public/wishlist.php`, `/portal/reviews.php` | Logged-in ordering hub: catalog search + cart drawer + live offer evaluation (**Coupon** code apply, **BXGY** auto free gift, **Free Delivery** threshold, **Reward Credit** redemption) + payment preference (`COD`, `bKash`, `Nagad`, `Bank`) + `TrxID` + submits online order to Admin `Online Orders` & reviews modal. |
| `user/src/pages/PurchasesTab.tsx` | `purchases` (`/dashboard/purchases`, `/purchases`) | `/portal/purchases.php`, `/portal/purchase-detail.php` | Invoice list + `Invoice Detail Modal`: itemized bill, coupon/investor/reward credit breakdown (shows **`Restored`** credits when returned), live delivery step tracker (`Ordered → Packed → Shipped → Delivered`), Print/PDF, and 1-click **`Reorder`**. |
| `user/src/pages/DuesTab.tsx` | `dues` (`/dashboard/dues`, `/dues`) | `/portal/dues.php` | Net Due hero card (green settled / red pending), purchase vs return vs advance KPI cards, Due Invoices table, and Payment History (filterable by `All` / `Shop` / `Share` for dual Customer+Investor users). |
| `user/src/pages/InvestorTab.tsx` | `investor` (`/dashboard/investor`, `/investor`) | `/portal/investor.php`, `/portal/investor-doc.php`, `/documents/card.php`, `/documents/certificate.php`, `/documents/contract.php` | Visible only when user has an investor record/role. Displays incomplete-KYC warning, digital member card, slot details, KYC & nominee status, slip preview modal (`/portal/investor-doc.php`), and authenticated downloads for **Member Card (PNG/PDF)** (available when `approved`), **Certificate (A4 PDF)**, and **Agreement (BN/EN PDF)** (require complete KYC). Note: QR verification URL uses `INVESTOR_APP_URL` + backend `/api/public/verify` — `user/src/App.tsx` does **not** define a `/verify` UI route yet. |
| `user/src/pages/ProfileTab.tsx` | `profile` (`/dashboard/profile`, `/profile`) | `/portal/profile.php`, `/portal/change-password.php` | Edit First/Last Name, phone, email, preferred language (`bn`/`en`), view role badges, and change password (`>= 6` chars). |

---

## 5. Key Cross-App Data Flows (Quick Cheat Sheet)

1. **Guest Cart vs Logged-in Cart (Current Behavior & Gap):**
   - Unauthenticated visitors on `/`, `/shop`, or `/product/:id` persist their cart in MySQL (`user_carts`) keyed by `getOrCreateGuestToken()` (`sunamshop_guest_cart_token`).
   - **Important note for devs/agents:** Server endpoints `/api/V1/User/public/cart.php` (`action='merge'`) and `/api/V1/User/auth/register.php` (if `guest_token` is supplied) support merging guest carts, **but** `user/src/` currently does **not** pass `guest_token` from `LoginPage.tsx` or invoke `action='merge'` on login/register. Also `register.php` creates a new `contacts` row without adding `customer` to `user_roles` (returning `'roles' => []`, though `PortalShell` still unlocks customer tabs via `contactId !== null`).
2. **Online Order Lifecycle:**
   - User submits via `/portal/place-order.php` → creates `pending` online order in `transactions` + emits Pusher notification to Admin.
   - Admin approves in `Online Orders` → deducts stock (including BXGY free gifts) + posts payment to `payment_accounts` / `cash_ledger` + emits Pusher notification to `private-sunamshop-user-${user.id}`.
3. **Reward Credits & Returns:**
   - Approved investors are excluded at both UI and API level (`SalesService::isApprovedInvestorContact`).
   - When an order using reward credits is returned in Admin (`Sell Return`), `RewardCreditService::refundRedeemedForReturn()` restores the redeemed credits, reflected in `PurchasesTab`'s Invoice Detail Modal (`Restored`).
