# My Cash — Mobile-First React UI/UX, প্রজেক্ট স্ট্রাকচার ও ডেভেলপমেন্ট রোডম্যাপ

> **মূল কৌশল:** প্রথমে **Mobile-First Web App (React + PHP + MySQL)** এমনভাবে তৈরি করা হবে যাতে মোবাইলের ব্রাউজারে এটি হুবহু একটি নেটিভ মোবাইল অ্যাপের মতো লাগে, এবং ডেস্কটপে খুললে এটি পূর্ণাঙ্গ **Enterprise Monitoring Board** হিসেবে দেখা যায়। এরপর দ্বিতীয় ধাপে **PWA / Capacitor** ব্যবহার করে সরাসরি Android/iOS অ্যাপে রূপান্তর করা হবে।

---

## ১. Mobile-First UI/UX ডিজাইন নির্দেশিকা

1. **মোবাইল ভিউপোর্ট (360px–430px) প্রথম:**
   - সব বাটন আঙুলে সহজে চাপ দেওয়ার মতো হবে (`min-height: 44px–48px`)।
   - গুরুত্বপূর্ণ অ্যাকশন (`+ এন্ট্রি`) স্ক্রিনের নিচে **Thumb Zone**-এ থাকবে।
   - নিচে স্থায়ী **Bottom Navigation Bar** (মোবাইলে) এবং ডেস্কটপে (`>= 1024px`) বাম পাশে **Sidebar Navigation** + প্রশস্ত **Monitoring Grid**।
2. **বাংলা ফন্ট ও সংখ্যা ফরম্যাটিং:**
   - ফন্ট: `Hind Siliguri` বা `Noto Sans Bengali` + `Inter` (ইংরেজি/সংখ্যার জন্য)।
   - টাকার সংখ্যা সবসময় কমা ও ২ দশমিক বা পূর্ণ সংখ্যায় স্পষ্ট দেখাবে (যেমন: `৳ ১২,৫০০` বা `৳ 12,500.00`) — সাথে **Privacy Eye Toggle (`👁️`)** থাকবে যাতে পাবলিক জায়গায় ব্যালেন্স হাইড করা যায়!
3. **ভিজ্যুয়াল কালার কোডিং (চোখে পড়ার মতো সহজ):**
   - **সবুজ (`Emerald`):** আয়, পাওনা (আমি পামু), সঞ্চয়, ক্লিয়ার্ড স্ট্যাটাস।
   - **লাল (`Rose`):** খরচ, দেনা (আমার দিতে হবে), দোকানের বাকি, Overdue অ্যালার্ট।
   - **নীল/ইন্ডিগো (`Indigo`):** ওয়ালেট ট্রান্সফার, নেট সম্পদ (Net Worth), সাধারণ অ্যাকশন।
   - **অ্যাম্বার (`Amber`):** সতর্কতা (বাজেট ৮০%+, আসন্ন বিল/EMI)।

---

## ২. অ্যাপের স্ক্রিন আর্কিটেকচার (Mobile + Desktop)

### ক) বটম নেভিগেশন (Mobile — ৫টি মূল ট্যাব)
1. **মনিটর (Home / Monitoring Board)**
2. **খাতা (Transactions / Cashbook)**
3. **`+` কুইক এন্ট্রি (Bottom Sheet Modal)**
4. **লোন ও বাকি (Loans & Shop Baki)**
5. **আরও (Vaults: Bills, EMI, Savings, Assets, Reports, Settings)**

---

### খ) প্রতিটি স্ক্রিনের বিস্তারিত লেআউট

#### ১. মনিটর স্ক্রিন (Home Monitoring Board)
- **টপ বার:** ইউজারের নাম + `👁️ Privacy Toggle` + `🔔 অ্যালার্ট ব্যাজ` + `⚖️ Reconcile`।
- **হিরো নেট-ওয়ার্থ কার্ড:**
  - মোট নিট সম্পদ (`Net Worth`)
  - ৪টি মিনি বক্স: `হাতের/ব্যাংক ক্যাশ` | `মোট পাওনা` | `মোট দেনা ও বাকি` | `সঞ্চয় ও সম্পদ`।
- **ওয়ালেট হরাইজন্টাল স্ক্রল কার্ড:** Cash, bKash, Nagad, Bank, Credit Card — প্রতিটির লাইভ ব্যালেন্স ও `+ ট্রান্সফার` বাটন।
- **মাসিক হেলথ ও অ্যালার্ট প্যানেল:**
  - এই মাসের আয় বনাম খরচ + সেভিংস রেট (%) + দৈনিক গড় খরচ (`Burn Rate`)।
  - লাইভ অ্যালার্ট: Overdue লোন, আসন্ন মাসিক বিল, EMI তারিখ, বাজেট অ্যালার্ট।
- **চার্ট সেকশন (ডেস্কটপে পাশাপাশি ২ কলাম, মোবাইলে নিচে নিচে):**
  - গত ৬ মাসের আয় বনাম খরচ চার্ট।
  - খরচের শীর্ষ ক্যাটাগরি Donut Chart।
- **সাম্প্রতিক লেনদেন (শেষ ৫–১০টি)** -> `সব দেখুন` লিংক।

#### ২. `+` কুইক এন্ট্রি (Bottom Sheet Modal — ১ ট্যাপে সব এন্ট্রি)
মোবাইলের নিচ থেকে উঠে আসা পপ-আপ শিট, যেখানে ৬টি স্পষ্ট বাটন:
- `খরচ (Expense)` — নগদ/কার্ড খরচ ও স্প্লিট বিল
- `আয় (Income)` — বেতন, ব্যবসা, অন্যান্য
- `লোন (Loan)` — দিলাম / আনলাম / পরিশোধ
- `দোকান বাকি (Shop Baki)` — বাকি যোগ / বাকি শোধ
- `ট্রান্সফার (Transfer)` — এক ওয়ালেট থেকে অন্য ওয়ালেট
- `বিল / EMI / সেভিংস` — দ্রুত কিস্তি বা বিল পেমেন্ট

#### ৩. খাতা স্ক্রিন (Transactions & Search)
- তারিখ, ধরন (`আয়/খরচ/লোন/বাকি`), ওয়ালেট, ক্যাটাগরি ফিল্টার ও ইনস্ট্যান্ট সার্চ।
- প্রতিটি লেনদেনে ট্যাপ করলে ডিটেইলস, রসিদের ছবি, এডিট ও সফট-ডিলিট অপশন।

#### ৪. লোন ও বাকি স্ক্রিন (Segmented Tab: `ব্যক্তি লোন` | `দোকান বাকি` | `EMI কিস্তি`)
- **ব্যক্তি লোন ট্যাব:**
  - উপরে সামারি বার: `মোট পামু` | `মোট দেনা` | `নেট`।
  - ফিল্টার পিল: `চলমান` | `পামু` | `দেনা` | `Overdue` | `ক্লিয়ার্ড`।
  - প্রতিটি ব্যক্তির কার্ডে ক্লিক করলে **Person Ledger Page**:
    - তারিখ অনুযায়ী সব দেওয়া, নেওয়া, পরিশোধ ও পুনরায় লোন হিস্ট্রি।
    - নিচে ২টি ফিক্সড অ্যাকশন বাটন: `+ নতুন লোন (দাও/নাও)` এবং `✓ পরিশোধ / ক্লিয়ার`।
    - WhatsApp/Text সামারি কপি বাটন।
- **দোকান বাকি ট্যাব:**
  - উপরে মোট বাকি & অগ্রিম সামারি।
  - প্রতিটি দোকানের কার্ড (যেমন: *করিম স্টোর — বাকি ১,৪৫০ ৳*)।
  - দোকানে ক্লিক করলে **Shop Ledger Page**:
    - প্রতিটি বাকি খাওয়ার তারিখ, আইটেম তালিকা ও অ্যামাউন্ট।
    - ফিক্সড বাটন: `+ বাকি যোগ` এবং `৳ বাকি শোধ / ডিসকাউন্ট`।

#### ৫. আরও (Vaults, Reports & Settings)
- **বিল ও সাবস্ক্রিপশন:** মাসিক বাসা ভাড়া, বিদ্যুৎ, WiFi Paid/Unpaid চেকলিস্ট।
- **সঞ্চয় ও DPS/FDR:** প্রগ্রেস বারসহ সেভিংস গোল ও কিস্তি জমা।
- **জামানত ও সম্পদ:** বাসা ভাড়ার অ্যাডভান্স, গোল্ড, জমি, বিনিয়োগ তালিকা।
- **রিপোর্ট ও এক্সপোর্ট:** PDF প্রিন্ট / CSV ডাউনলোড / JSON ব্যাকআপ।
- **সিকিউরিটি ও সেটিংস:** বাংলা/ইংরেজি ভাষা, ডার্ক/লাইট মোড, পিন লক, কাস্টম ক্যাটাগরি ও ওয়ালেট ম্যানেজার, অডিট লগ।

---

## ৩. প্রজেক্ট ফোল্ডার স্ট্রাকচার (Clean Modular Architecture)

```text
Cash_App/
├── doc/                          # সব ডকুমেন্টেশন (PRD, DB, UI)
│   ├── PRD.md
│   ├── DATABASE_AND_API.md
│   └── UI_UX_AND_ROADMAP.md
│
├── backend/                      # PHP 8+ Modular REST API + MySQL
│   ├── public/
│   │   ├── .htaccess             # Rewrite all /api/v1/* requests to index.php
│   │   └── index.php             # Single API Entry Router (/api/v1/...)
│   ├── config/
│   │   ├── database.php          # PDO MySQL Connection (ATTR_EMULATE_PREPARES => false)
│   │   └── env.php               # JWT Secret, CORS Origins, Upload Limits
│   ├── middleware/
│   │   ├── AuthMiddleware.php    # JWT Verify -> user_id + token_version check
│   │   └── CorsMiddleware.php
│   ├── controllers/
│   │   ├── AuthController.php
│   │   ├── DashboardController.php
│   │   ├── WalletController.php
│   │   ├── CategoryController.php
│   │   ├── BudgetController.php
│   │   ├── TransactionController.php
│   │   ├── PartyLedgerController.php  # Loan, Shop Baki & Customer Baki
│   │   ├── EmiController.php
│   │   ├── BillController.php
│   │   ├── SavingsAssetController.php
│   │   ├── ReceiptController.php      # Auth-protected receipt image download
│   │   └── ReportController.php       # Export, Backup & Audit Logs
│   ├── services/                 # Business Logic & Atomic DB Transactions
│   │   ├── LedgerService.php     # Loan, Shop Baki, Advance auto-consume
│   │   ├── AccountingService.php # Wallet + Credit Card sign rules + Rollback
│   │   └── AuditService.php      # Immutable audit_logs + Idempotency check
│   ├── database/
│   │   ├── schema.sql            # Full MySQL DDL
│   │   └── seed.sql              # Default Bangla/English Categories
│   └── storage/uploads/receipts/ # Outside public webroot (Protected!)
│
└── frontend/                     # React + Vite + Tailwind (Mobile-First PWA)
    ├── public/
    │   ├── manifest.json         # PWA App Install config
    │   └── sw.js                 # Offline caching
    ├── src/
    │   ├── api/                  # Fetch/Axios client + Auto JWT + idempotency_key + Offline Queue
    │   ├── context/              # AuthContext, ThemeContext, LanguageContext, PrivacyContext
    │   ├── components/
    │   │   ├── layout/           # MobileBottomNav, DesktopSidebar, TopBar
    │   │   ├── dashboard/        # KpiCards, HealthMeter, AlertCenter, Charts
    │   │   ├── modals/           # QuickEntrySheet, ReconcileModal, PinLockModal
    │   │   └── common/           # AmountFormat, OfflineBanner, SkeletonLoader, EmptyState
    │   ├── pages/
    │   │   ├── LoginRegisterPage.jsx
    │   │   ├── MonitorBoardPage.jsx
    │   │   ├── TransactionsPage.jsx
    │   │   ├── LoansAndBakiPage.jsx
    │   │   ├── PartyDetailPage.jsx
    │   │   ├── VaultsPage.jsx    # Bills, EMI, Savings, Deposits/Assets
    │   │   ├── ReportsPage.jsx   # Charts, Export, Audit Log Viewer
    │   │   └── SettingsPage.jsx
    │   └── App.jsx
```

---

## ৪. ধাপে ধাপে ডেভেলপমেন্ট রোডম্যাপ (Step-by-Step Execution Plan)

### ফেজ ১: ব্যাকএন্ড ফাউন্ডেশন ও ডাটাবেজ (PHP + MySQL)
- [ ] `backend/database/schema.sql` ও `seed.sql` (ডিফল্ট বাংলা/ইংরেজি ক্যাটাগরি) তৈরি ও MySQL-এ ইমপোর্ট।
- [ ] PHP PDO কানেকশন (`DECIMAL` string safe handling), `.htaccess` রাউটিং, CORS, `AuditService` (`idempotency_key`) এবং `AuthMiddleware` (`token_version` সহ JWT) তৈরি।
- [ ] `register`, `login`, `logout-all`, `pin-verify` (৫ ভুল চেষ্টায় লক), `profile`, `categories` এবং `wallets` (Cash/MFS/Bank/Credit Card) API তৈরি।

### ফেজ ২: React Mobile-First শেল ও কোর ক্যাশবুক
- [ ] React + Vite + Tailwind CSS সেটআপ, বাংলা ফন্ট, `OfflineBanner`, `PrivacyContext` (`👁️`), এবং Mobile Bottom Nav / Desktop Sidebar লেআউট।
- [ ] Login / Register এবং প্রথমবার ওয়ালেট সেটআপ (Onboarding)।
- [ ] **আয়, ব্যয়, ক্রেডিট কার্ড খরচ, ওয়ালেট ট্রান্সফার (ফি-সহ) ও স্প্লিট বিল** API + ফর্ম, প্রোটেক্টেড রসিদ আপলোড/ভিউ এবং Soft-Delete রোলব্যাক।

### ফেজ ৩: লোন, দোকানের বাকি ও কিস্তি (Core Khata Engine)
- [ ] PHP `LedgerService`: অ্যাটমিক ট্রানজেকশনসহ লোন দেওয়া, আনা, আংশিক/পূর্ণ ক্লিয়ার, আবার লোন, মিউচুয়াল নেটিং এবং Bad Debt Write-off।
- [ ] **দোকানের বাকি খাতা:** আইটেম লিস্টসহ বাকি যোগ, অগ্রিম জমা ও স্বয়ংক্রিয় অগ্রিম কর্তন, আংশিক/পূর্ণ পরিশোধ এবং ডিসকাউন্ট হ্যান্ডলিং।
- [ ] **EMI / কিস্তি লোন ও ফিক্সড বিল ট্র্যাকার** (১-ক্লিক পেমেন্ট ও `paid_amount` ট্র্যাকিংসহ)।
- [ ] React-এ `Loans & Shop Baki` পেজ ও ব্যক্তি/দোকান ডিটেইল টাইমলাইন পেজ।

### ফেজ ৪: সঞ্চয়, সম্পদ, Full Monitoring Board ও QA টেস্টিং
- [ ] **Savings Goals / DPS / FDR** (জমা + উত্তোলন) এবং **Security Deposits & Assets** (পূর্ণ/আংশিক রিফান্ড + কর্তন খরচ) API ও UI।
- [ ] **Balance Reconciliation Tool**, **Budgets Guardrails**, এবং **Audit Logs** ভিউয়ার।
- [ ] **Full Monitoring Board API (`/dashboard/monitor`)** এবং React ড্যাশবোর্ডে KPI, Operating Expense vs Debt Outflow, Burn Rate, Runway, Live Alerts ও Recharts গ্রাফ।
- [ ] PDF / CSV এক্সপোর্ট, JSON ব্যাকআপ, WhatsApp/SMS শেয়ার কার্ড, এবং **Automated Accounting Verification Tests** (সব ১৯টি লেনদেনের ধরনের ওপর ডাবল-কাউন্টিং, ওয়ালেট, নেট-ওয়ার্থ ও Soft-Delete রোলব্যাক টেস্ট)।

### ফেজ ৫: Web থেকে Mobile App-এ রূপান্তর (Mobile Deployment)
- [ ] **PWA Enable:** `manifest.json` + Service Worker দিয়ে সাথে সাথে ফোনে "Install App" ও Offline Sync Queue সাপোর্ট।
- [ ] **Capacitor Wrap (Android APK / iOS):** React বিল্ডকে `Capacitor` দিয়ে প্যাকেজ করে আসল `.apk` তৈরি (`Camera` দিয়ে রসিদ তোলা, `Biometric` ফিঙ্গারপ্রিন্ট লক ও লোকাল নোটিফিকেশনসহ — অথচ পুরো PHP + MySQL ব্যাকএন্ড একই থাকবে!)।

---

## ৫. কাজ শুরুর চেকলিস্ট (Ready to Build)
আপনার লোকাল পিসিতে (যেমন XAMPP / Laragon / WAMP + Node.js) আমরা এখন সরাসরি **ফেজ ১** থেকে কাজ শুরু করতে পারব:
1. আপনার পিসিতে কি **PHP ও MySQL** (XAMPP / Laragon বা আলাদা PHP + MySQL) সেটআপ করা আছে?
2. `backend/` এবং `frontend/` ফোল্ডার তৈরি করে কোডিং শুরু করতে বললেই আমরা **ফেজ ১ (SQL Schema + PHP Auth & Wallet API)** দিয়ে শুরু করব।
