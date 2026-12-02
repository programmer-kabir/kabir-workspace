# My Cash — সম্পূর্ণ Phase-by-Phase কাজের বিস্তারিত প্ল্যান (Master Execution Blueprint)

> **লক্ষ্য:** [PRD.md](./PRD.md), [DATABASE_AND_API.md](./DATABASE_AND_API.md) এবং [UI_UX_AND_ROADMAP.md](./UI_UX_AND_ROADMAP.md) অনুযায়ী পুরো **My Cash** অ্যাপটি শুরু থেকে শেষ পর্যন্ত (PHP + MySQL + React Mobile-First Web App -> Mobile App) কয়টি ধাপে এবং প্রতিটি ধাপে ঠিক কী কী কাজ করে শেষ করবেন, তার পূর্ণাঙ্গ গাইড।

---

## এক নজরে সবগুলো Phase (Summary Overview)

মোট **৭টি Phase (Phase 0 থেকে Phase 6)**-এ পুরো প্রজেক্টটি ১০০% শেষ হবে:

| Phase | নাম | মূল আউটপুট | আনুমানিক সময় |
|---|---|---|---|
| **Phase 0** | এনভায়রনমেন্ট সেটআপ ও ডাটাবেজ বুটস্ট্র্যাপ | লোকাল সার্ভার, ফোল্ডার, ১২টি SQL টেবিল ও ডিফল্ট ক্যাটাগরি রেডি | ১–২ দিন |
| **Phase 1** | ইউজার Auth, সিকিউরিটি ও ওয়ালেট কোর | লগইন/রেজিস্টার, PIN লক, ওয়ালেট/ক্রেডিট কার্ড ও মোবাইল-ফার্স্ট শেল | ৪–৫ দিন |
| **Phase 2** | কোর ক্যাশবুক (আয়, ব্যয়, ট্রান্সফার, স্প্লিট) | প্রতিদিনের আয়-ব্যয়, ফি-সহ ট্রান্সফার, স্প্লিট বিল ও সুরক্ষিত রসিদ | ৫–৬ দিন |
| **Phase 3** | লোন, দোকান বাকি ও কিস্তি (Khata Engine) | ব্যক্তি লোন, দোকান বাকি, অগ্রিম জমা, EMI কিস্তি ও মাসিক ফিক্সড বিল | ৬–৭ দিন |
| **Phase 4** | সঞ্চয়, জামানত, সম্পদ ও রিকনসিলিয়েশন | DPS/FDR, বাসা অ্যাডভান্স, সম্পদ, বাজেট ও পকেটের টাকা মেলানোর টুল | ৪–৫ দিন |
| **Phase 5** | Full Monitoring Board, রিপোর্ট ও QA টেস্ট | এক্সিকিউটিভ ড্যাশবোর্ড, চার্ট, PDF/CSV/Backup ও ১৯টি লেনদেনের অটো টেস্ট | ৫–৬ দিন |
| **Phase 6** | ওয়েব লাইভ ও Mobile App-এ রূপান্তর | অনলাইন হোস্টিং + PWA + Capacitor দিয়ে Android `.apk` / iOS বিল্ড | ৩–৪ দিন |

> **মোট সময়:** সাধারণত **৪ থেকে ৫ সপ্তাহ** (দিনে ২–৩ ঘণ্টা কাজ করলে), আর ফুল-টাইম কাজ করলে **২.৫ থেকে ৩ সপ্তাহ**।

---

## Phase 0: এনভায়রনমেন্ট সেটআপ ও ডাটাবেজ বুটস্ট্র্যাপ

### ১. মূল লক্ষ্য
কাজ শুরু করার আগে পিসিতে PHP, MySQL, React এবং পুরো প্রজেক্টের ফোল্ডার ও ডাটাবেজ কাঠামো প্রস্তুত করা।

### ২. বিস্তারিত কাজের তালিকা (Tasks)
- [x] **লোকাল সার্ভার ইনস্টল:** XAMPP বা Laragon (PHP 8.5+ ও MySQL/MariaDB 10.11) এবং Node.js (LTS) চালু করা।
- [x] **প্রজেক্ট ফোল্ডার তৈরি:** `Cash_App/`-এর ভেতরে `backend/` ও `frontend/` ফোল্ডার তৈরি (গাইড: [UI_UX_AND_ROADMAP.md](./UI_UX_AND_ROADMAP.md))।
- [x] **MySQL ডাটাবেজ তৈরি:** `backend/database/schema.sql` ফাইলে [DATABASE_AND_API.md](./DATABASE_AND_API.md)-এর ১৩টি টেবিল (`users`, `wallets`, `categories`, `parties`, `transactions`, `ledger_entries`, `emi_loans`, `recurring_bills`, `savings_goals`, `deposits_assets`, `budgets`, `reconciliations`, `audit_logs`) লিখে ইমপোর্ট করা।
- [x] **ডিফল্ট ক্যাটাগরি সিডিং (`seed.sql`):** বাংলা ও ইংরেজি নামসহ ডিফল্ট আয় ক্যাটাগরি (বেতন, ব্যবসা, ফ্রিল্যান্সিং, উপহার, রিফান্ড) ও ব্যয় ক্যাটাগরি (খাবার, বাজার, ভাড়া, বিল, যাতায়াত, চিকিৎসা, MFS ফি) ইনসার্ট করা।
- [x] **PHP কোর হেল্পার তৈরি:**
  - `backend/config/database.php`: PDO কানেকশন (`ATTR_EMULATE_PREPARES => false`, `utf8mb4`)।
  - `backend/config/env.php`: `JWT_SECRET`, `UPLOAD_PATH`, `ALLOWED_ORIGIN`।
  - `backend/public/.htaccess` এবং `index.php`: সিঙ্গেল রাউটার (`/api/v1/...`) ও স্ট্যান্ডার্ড JSON রেসপন্স ফাংশন।
  - `backend/middleware/CorsMiddleware.php`: React থেকে API কলের CORS অনুমতি।
- [x] **React অ্যাপ বুটস্ট্র্যাপ:** `frontend/`-এ `Vite + React + Tailwind CSS` ইনস্টল, বাংলা ফন্ট (`Hind Siliguri` / `Inter`) যুক্ত করা।

### ৩. Phase 0 শেষ হওয়ার প্রমাণ (Acceptance Criteria)
- MySQL-এ সব টেবিল কোনো এরর ছাড়া ইমপোর্ট হয়েছে এবং `categories` টেবিলে ডিফল্ট বাংলা/ইংরেজি খাত আছে।
- ব্রাউজারে `http://localhost/.../api/v1/health` হিট করলে `{"success": true}` JSON আসে।
- React সার্ভার চালু হয়ে মোবাইল ভিউপোর্টে (`375px`) পরিষ্কার বাংলা লেখা দেখায়।

---

## Phase 1: ইউজার Auth, সিকিউরিটি ও ওয়ালেট কোর

### ১. মূল লক্ষ্য
"যার যার ইউজার বুঝে" আলাদা অ্যাকাউন্ট সিস্টেম, পিন সিকিউরিটি, ওয়ালেট/ক্রেডিট কার্ড সেটআপ এবং Mobile-First অ্যাপের মূল নেভিগেশন শেল তৈরি করা।

### ২. Backend (PHP) Deliverables
- [x] `AuthMiddleware.php`: JWT টোকেন থেকে `user_id` ও `token_version` যাচাই।
- [x] `AuthController.php`:
  - `POST /api/v1/auth/register`: পাসওয়ার্ড `password_hash()` দিয়ে সেভ + নতুন ইউজারের ডিফল্ট `Cash` ওয়ালেট তৈরি।
  - `POST /api/v1/auth/login`: `token_version`সহ JWT প্রদান।
  - `POST /api/v1/auth/logout-all`: `token_version++` করে সব ডিভাইস লগআউট।
  - `POST /api/v1/auth/pin-verify`: ৪-৬ ডিজিট PIN যাচাই; ৫ বার ভুল হলে `pin_locked_until` ৫ মিনিটের জন্য লক।
  - `GET/PUT /api/v1/profile`: নাম, ভাষা (`bn`/`en`), টাইমজোন (`Asia/Dhaka`), পিন সেট/পরিবর্তন।
- [x] `WalletController.php`:
  - `GET/POST/PUT /api/v1/wallets`: `cash`, `mfs` (`cashout_fee_percent`), `bank`, এবং `credit_card` (`credit_limit`, `billing_day`, `due_day`) যোগ/এডিট।
- [x] `CategoryController.php`:
  - `GET/POST/PUT/DELETE /api/v1/categories`: সিস্টেম ডিফল্ট + ইউজারের নিজস্ব কাস্টম ক্যাটাগরি/সাব-ক্যাটাগরি।

### ৩. Frontend (React Mobile-First) Deliverables
- [x] `AuthContext`, `LanguageContext` (`bn`/`en`), `ThemeContext` (Light/Dark), `PrivacyContext` (`👁️` ব্যালেন্স হাইড)।
- [x] `LoginRegisterPage.jsx` ও প্রথম লগইনে **Onboarding Wizard** (এখন হাতে/বিকাশে/ব্যাংকে কত টাকা আছে)।
- [x] `PinLockModal.jsx`: অ্যাপ খুললে বা ইনঅ্যাক্টিভ থাকলে দ্রুত PIN আনলক।
- [x] **Responsive App Shell:** মোবাইলে ৫-ট্যাবের `MobileBottomNav` (`মনিটর`, `খাতা`, `+`, `লোন ও বাকি`, `আরও`) এবং ডেস্কটপে `DesktopSidebar` + `TopBar` + `OfflineBanner`।
- [x] `SettingsPage.jsx`-এর ভেতর **ওয়ালেট ম্যানেজার** ও **কাস্টম ক্যাটাগরি ম্যানেজার**।

### ৪. Phase 1 শেষ হওয়ার প্রমাণ (Acceptance Criteria)
- User A ও User B আলাদা অ্যাকাউন্ট খুলে লগইন করলে কেউ কারো ওয়ালেট বা ক্যাটাগরি দেখতে পায় না।
- পরপর ৫ বার ভুল PIN দিলে অ্যাকাউন্ট ৫ মিনিটের জন্য লক হয়।
- মোবাইলে (`360px`–`430px`) বটম নেভিগেশন ও ডেস্কটপে (`1280px`) সাইডবার সঠিকভাবে কাজ করে।

---

## Phase 2: কোর ক্যাশবুক — আয়, ব্যয়, ট্রান্সফার ও স্প্লিট বিল

### ১. মূল লক্ষ্য
প্রতিদিনের টাকা আসা-যাওয়া ("যা আসবো, যা যাইবো"), ক্রেডিট কার্ড খরচ, ওয়ালেট ট্রান্সফার, বন্ধুদের সাথে শেয়ার্ড বিল এবং রসিদ আপলোডসহ নির্ভুল ক্যাশবুক তৈরি করা।

### ২. Backend (PHP) Deliverables
- [x] `AuditService.php`: `idempotency_key` চেক (ডাবল সাবমিট ঠেকানো) + `audit_logs`-এ `old_data`/`new_data` লগ করা।
- [x] `AccountingService.php`:
  - `cash`/`mfs`/`bank` vs `credit_card` (Card হলে ব্যালেন্স বাড়বে, অন্যথায় কমবে/বাড়বে)।
  - `PDO::beginTransaction()` + `SELECT ... FOR UPDATE` দিয়ে নিরাপদ ব্যালেন্স আপডেট।
- [x] `TransactionController.php`:
  - `GET /api/v1/transactions`: তারিখ, ধরন, ওয়ালেট, ক্যাটাগরি, সার্চ ও পেজিনেশন।
  - `POST /api/v1/transactions`: `income` (বৈদেশিক মুদ্রা কনভার্শনসহ), `expense`, `card_bill_pay`।
  - `POST /api/v1/wallets/transfer`: উৎস ওয়ালেট (-), গন্তব্য ওয়ালেট (+) এবং `fee_amount > 0` হলে আলাদা `fee` খরচ এন্ট্রি।
  - `POST /api/v1/transactions/split`: পুরো বিল ওয়ালেট থেকে কাটবে, ইউজারের নিজের অংশ `expense`, আর বন্ধুদের অংশ অটো `ledger_entries`-এ `loan_given` (পাওনা) হিসেবে বসবে।
  - `PUT/DELETE /api/v1/transactions/{id}`: এডিট বা সফট-ডিলিট করলে `reference_type`/`reference_id` অনুযায়ী ওয়ালেট ও সংশ্লিষ্ট রেকর্ড রোলব্যাক + Audit Log।
- [x] `ReceiptController.php`:
  - আপলোড করার সময় MIME + Magic Bytes চেক, UUID নামে `backend/storage/uploads/receipts/`-এ সেভ।
  - `GET /api/v1/receipts/{filename}`: শুধু মালিক ইউজারকে JWT যাচাই করে ইমেজ রিটার্ন।

### ৩. Frontend (React) Deliverables
- [x] `QuickEntrySheet.jsx` (`+` বাটনে নিচ থেকে উঠে আসা Bottom Sheet)।
- [x] আয়, খরচ, ট্রান্সফার, ক্রেডিট কার্ড বিল ও স্প্লিট বিল ফর্ম (ক্যাটাগরি আইকন, রসিদ ক্যামেরা/ফাইল আপলোড, ইউনিক `idempotency_key` জেনারেটর)।
- [x] `TransactionsPage.jsx`: দৈনিক গ্রুপিংসহ লেনদেন লিস্ট, ফিল্টার চিপস, সার্চ, এবং লেনদেন ডিটেইল/এডিট/ডিলিট ড্রয়ার।

### ৪. Phase 2 শেষ হওয়ার প্রমাণ (Acceptance Criteria)
- একই ফর্মে দুইবার দ্রুত Save চাপলেও বা অফলাইন থেকে পুনরায় সিঙ্ক হলেও `idempotency_key`-এর কারণে একবারই সেভ হয়।
- বিকাশ থেকে ২,০০০ টাকা ক্যাশআউট (`fee: 37`) করলে বিকাশ `২,০৩৭` কমে, ক্যাশ `২,০০০` বাড়ে এবং খরচে `৩৭ টাকা` দেখা যায় (২,০০০ নয়)।
- ৯০০ টাকার স্প্লিট বিলে (৩ জন) ওয়ালেট `৯০০` কমে, খরচ `৩০০` হয় এবং ২ বন্ধুর কাছে `৩০০+৩০০` পাওনা বসে।
- রসিদের URL অন্য ইউজারের টোকেন দিয়ে খুললে `403 Forbidden` দেয়।

---

## Phase 3: লোন খাতা, দোকান বাকি খাতা ও কিস্তি ইঞ্জিন (Core Khata Engine)

### ১. মূল লক্ষ্য
ব্যক্তির লোন (দেওয়া, আনা, ক্লিয়ার, আবার লোন, মিউচুয়াল নেটিং), দোকানের বাকি খাতা (দফায় দফায় বাকি, অগ্রিম জমা, পরে শোধ, ছাড়) এবং ব্যাংক/সমিতি EMI ও ফিক্সড বিল সম্পূর্ণভাবে সচল করা।

### ২. Backend (PHP) Deliverables
- [x] `LedgerService.php` & `PartyLedgerController.php`:
  - `GET/POST/PUT /api/v1/parties?type=person|shop|customer`: ব্যক্তি ও দোকানের তালিকা (লাইভ নেট ব্যালেন্স, Overdue স্ট্যাটাসসহ)।
  - `GET /api/v1/parties/{id}/ledger`: তারিখ অনুযায়ী সম্পূর্ণ টাইমলাইন + চলমান ব্যালেন্স।
  - `POST /api/v1/ledger/loan`:
    - `loan_given`, `loan_taken`, `repay_received`, `repay_paid`, `discount_waived`, `payable_waived`, `bad_debt_writeoff`।
    - প্রতিটি নগদ লেনদেনের সাথে `transactions` টেবিলে লিংক এবং `due_date`/`promise_note` আপডেট।
  - `POST /api/v1/ledger/baki`:
    - `baki_added` (আইটেম JSON সহ): দোকানে আগের `shop_advance` থাকলে তা অটো কেটে `advance_used_amount` হিসেবে ওই দিনের খরচে যোগ করবে; বাকিটা দোকানের বকেয়ায় যুক্ত হবে।
    - `baki_paid`: আংশিক বা পূর্ণ শোধ — ওয়ালেট থেকে কমবে এবং খরচে যোগ হবে।
    - `shop_advance`: দোকানে অগ্রিম জমা (ওয়ালেট কমবে, Prepaid Asset বাড়বে)।
    - `discount_waived`: দোকানদারের দেওয়া ছাড় (বাকি কমে ০ হবে)।
    - `(ঐচ্ছিক)` `customer_baki_added` ও `customer_baki_paid`।
- [x] `EmiController.php`:
  - `GET/POST /api/v1/emi` ও `POST /api/v1/emi/{id}/pay`: কিস্তি লোন তৈরি ও কিস্তি পেমেন্ট (`paid_installments` ও `paid_amount` আপডেট + `next_due_date` অগ্রসর)।
- [x] `BillController.php`:
  - `GET/POST /api/v1/bills` ও `POST /api/v1/bills/{id}/pay`: মাসিক/সাপ্তাহিক/বাৎসরিক ফিক্সড বিল ট্র্যাকার ও ১-ক্লিক পেমেন্ট।

### ৩. Frontend (React) Deliverables
- [x] `LoansAndBakiPage.jsx`: ৩টি সেগমেন্ট ট্যাব (`ব্যক্তি লোন` | `দোকান বাকি` | `কাস্টমার বাকি` + EMI/বিল লিংক)।
- [x] `PartyDetailPage.jsx`:
  - ব্যক্তির জন্য: নেট পাওনা/দেনা, লোন সাইকেল হিস্ট্রি, Promise Log, WhatsApp/SMS সামারি কপি, `+ লোন দাও/নাও` ও `✓ পরিশোধ / ক্লিয়ার` বাটন।
  - দোকানের জন্য: আইটেম ব্রেকডাউন কার্ড, `+ বাকি যোগ (আইটেমসহ)`, `+ অগ্রিম জমা`, ও `৳ বাকি শোধ / ডিসকাউন্ট` বাটন।
- [x] `VaultsPage.jsx` (অংশ ১): **EMI কিস্তি** ও **মাসিক ফিক্সড বিল** Paid/Pending চেকলিস্ট।

### ৪. Phase 3 শেষ হওয়ার প্রমাণ (Acceptance Criteria)
- একই ব্যক্তির কাছ থেকে লোন নিয়ে শোধ করার পর আবার নতুন লোন দিলেও পূর্বের `Cleared` হিস্ট্রি থাকে এবং বর্তমান নেট ব্যালেন্স নির্ভুল দেখায়।
- দোকানে ২,০০০ টাকা অগ্রিম রেখে ১০০ টাকা খেলে হাতের ক্যাশ কমে না, অগ্রিম ১,৯০০ হয় এবং খরচের রিপোর্টে ১০০ টাকা যুক্ত হয়।
- ১,৫৩০ টাকার বাকি ১,৫০০ টাকায় ৩০ টাকা ছাড়সহ শোধ করলে দোকান ব্যালেন্স `০ (Cleared)` হয় এবং ওয়ালেট থেকে ১,৫০০ টাকা কমে।

---

## Phase 4: সঞ্চয়, জামানত, সম্পদ ও ব্যালেন্স রিকনসিলিয়েশন

### ১. মূল লক্ষ্য
মানুষের সঞ্চয়, DPS/FDR, বাসা ভাড়ার অ্যাডভান্স/জামানত, স্থায়ী সম্পদ, মাসিক বাজেট এবং পকেটের আসল টাকার সাথে অ্যাপ মেলানোর ব্যবস্থা তৈরি করা।

### ২. Backend (PHP) Deliverables
- [x] `SavingsAssetController.php`:
  - `GET/POST /api/v1/savings`: Savings Goal, DPS, FDR ও Emergency Fund।
  - `POST /api/v1/savings/{id}/deposit` (`savings_transfer`): ওয়ালেট (-) -> সেভিংস (+)।
  - `POST /api/v1/savings/{id}/withdraw` (`savings_withdraw`): সেভিংস (-) -> ওয়ালেট (+)।
  - `GET/POST /api/v1/assets` ও `POST /api/v1/assets/{id}/refund`: জামানত (`security_deposit`), গোল্ড/জমি/বিনিয়োগ যোগ, বর্তমান ভ্যালু আপডেট এবং আংশিক রিফান্ড + কর্তন খরচ (`deposit_refund` + `deposit_deduction`) হ্যান্ডলিং।
- [x] `BudgetController.php`:
  - `GET/POST/DELETE /api/v1/budgets`: মাসিক মোট ও ক্যাটাগরি ভিত্তিক বাজেট এবং % ব্যবহার হিসাব।
- [x] `WalletController.php` (`reconcile`):
  - `POST /api/v1/wallets/reconcile`: `expected_balance` vs `actual_counted` পার্থক্য বের করে `reconcile_adjust` ট্রানজেকশন ও `reconciliations` + `audit_logs` রেকর্ড তৈরি।

### ৩. Frontend (React) Deliverables
- [x] `VaultsPage.jsx` (অংশ ২): **Savings/DPS/FDR** (প্রগ্রেস বার, জমা ও জরুরি উত্তোলন) এবং **জামানত ও সম্পদ** ট্যাব (রিফান্ড ও কর্তন ফর্মসহ)।
- [x] `ReconcileModal.jsx`: প্রতিটি ওয়ালেটের পাশে `⚖️ মিলাও` বাটন — পকেটের আসল টাকা লিখলেই গড়মিল সমন্বয়।
- [x] `Budget` সেটআপ ও সতর্কতা প্রগ্রেস বার (৮০% হলুদ, ১০০% লাল)।

### ৪. Phase 4 শেষ হওয়ার প্রমাণ (Acceptance Criteria)
- ২৫,০০০ টাকার বাসা ভাড়ার জামানত থেকে ৫,০০০ টাকা মেরামত কেটে ২০,০০০ টাকা ফেরত নিলে ওয়ালেটে ২০,০০০ বাড়ে, খরচে ৫,০০০ বসে এবং জামানত `Refunded` হয়।
- সেভিংস গোলে জমা ও উত্তোলন করলে মোট `Net Worth` অপরিবর্তিত থাকে (শুধু Liquid Cash ও Savings-এর মধ্যে স্থানান্তর হয়)।

---

## Phase 5: Full Monitoring Board, রিপোর্ট, ব্যাকআপ ও QA টেস্টিং

### ১. মূল লক্ষ্য
পুরো অ্যাপের ডেটা একত্র করে **Enterprise Command & Monitoring Board**, ভিজ্যুয়াল চার্ট, PDF/CSV এক্সপোর্ট, JSON ব্যাকআপ, অডিট লগ ভিউয়ার তৈরি এবং সব হিসাবের ওপর স্বয়ংক্রিয় QA টেস্ট চালানো।

### ২. Backend (PHP) Deliverables
- [x] `DashboardController.php` (`GET /api/v1/dashboard/monitor?month=YYYY-MM`):
  - **KPI:** Liquid Cash (`Cash+MFS+Bank`), Total Receivables (`Loan+Advance+Deposits`), Total Liabilities (`Loan Payable+Shop Baki+Credit Card Due+Remaining EMI`), Total Savings & Assets, এবং **True Net Worth**।
  - **Cashflow Health:** Operating Expense vs Debt/EMI Outflow, Monthly Income, Savings Rate (%), Daily Burn Rate, Cash Runway (দিন)।
  - **Live Alerts Engine:** Overdue লোন, ৭ দিনের মধ্যে আসন্ন বিল/EMI, Credit Card Due তারিখ, ৮০%+ বাজেট সতর্কতা।
  - **Analytics Data:** গত ৬ মাসের Income vs Expense ট্রেন্ড এবং শীর্ষ খরচ ক্যাটাগরি।
- [x] `ReportController.php`:
  - `GET /api/v1/reports/export`: CSV/JSON রিপোর্ট (মাসিক বা ব্যক্তি/দোকান লেজার)।
  - `GET /api/v1/backup/export`: ইউজারের সম্পূর্ণ ডাটার নিরাপদ JSON ব্যাকআপ।
  - `GET /api/v1/audit-logs`: ইউজারের সব পরিবর্তন ও সফট-ডিলিট ইতিহাস।

### ৩. Frontend (React) Deliverables
- [x] `MonitorBoardPage.jsx`: [PRD.md](./PRD.md)-এর ৪নং সেকশনের লেআউট অনুযায়ী সম্পূর্ণ Monitoring Board (Drill-down লিংক ও রেসপন্সিভ চার্টসহ)।
- [x] `ReportsPage.jsx`: মাসিক রিপোর্ট, প্রিন্টেবল/PDF স্টেটমেন্ট ভিউ, CSV ও Full Backup ডাউনলোড এবং Audit Log ভিউয়ার।
- [x] `WhatsApp/SMS Share Card`: লোন বা দোকানের বাকি সামারি ১ ক্লিকে কপি/শেয়ার।

### ৪. Automated Verification & QA (খুবই জরুরি)
- [x] সব **১৯টি `tx_type`** ও মডিউলের ওপর টেস্ট কেস: ওয়ালেট ব্যালেন্স, Operating Expense, Debt Outflow, Net Worth এবং Soft-Delete রোলব্যাক ১ পয়সাও এদিক-ওদিক হয় কিনা যাচাই।
- [x] ক্রস-ইউজার সিকিউরিটি টেস্ট: User A-এর টোকেন দিয়ে User B-এর ডেটা বা receipt URL অ্যাক্সেস করার চেষ্টা করলে বিচ্ছিন্ন/ব্লক (`403/404`) থাকে কিনা পরীক্ষা।

---

## Phase 6: ওয়েব প্রোডাকশন লাইভ ও Mobile App-এ রূপান্তর

### ১. মূল লক্ষ্য
ওয়েব অ্যাপটি অনলাইনে লাইভ করা এবং একই React + PHP কোড দিয়ে ফোনে ইনস্টলযোগ্য **PWA** ও আসল **Android APK / iOS App** তৈরি করা।

### ২. কাজের তালিকা (Tasks)
- [ ] **Production Web Deployment:**
  - যেকোনো PHP+MySQL হোস্টিং (VPS বা cPanel) এ `backend/` আপলোড, HTTPS (SSL) চালু, `env.php`-এ প্রোডাকশন `CORS_ORIGIN` ও শক্তিশালী `JWT_SECRET` সেট।
  - `frontend/`-এ `npm run build` করে ডিপ্লয় করা।
- [ ] **PWA (Progressive Web App):**
  - `manifest.json`, অ্যাপ আইকন এবং Service Worker (`sw.js`) কনফিগার করা + অফলাইনে এন্ট্রি করলে `IndexedDB/LocalStorage` Offline Queue দিয়ে নেট এলে অটো সিঙ্ক (`idempotency_key` সহ)।
- [ ] **Native Mobile App (Capacitor Conversion):**
  - `frontend/`-এ `@capacitor/core` ও `@capacitor/android` (এবং প্রয়োজনে `@capacitor/ios`) যুক্ত করা।
  - **নেটিভ মোবাইল ফিচার প্লাগিন যুক্ত করা:**
    - `@capacitor/camera`: সরাসরি ক্যামেরা দিয়ে রসিদের ছবি তোলা।
    - `Biometric Auth`: ফোনের ফিঙ্গারপ্রিন্ট/ফেস আইডি দিয়ে অ্যাপ আনলক।
    - `@capacitor/local-notifications`: রাত ৯টায় হিসাব লেখার রিমাইন্ডার ও Overdue লোন অ্যালার্ট।
  - Android Studio দিয়ে signed `.apk` / `.aab` বিল্ড করে ফোনে টেস্ট ও ব্যবহার শুরু করা।

### ৩. Phase 6 শেষ হওয়ার প্রমাণ (Acceptance Criteria)
- লাইভ ডোমেইনে HTTPS-এ ওয়েব অ্যাপ নির্বিঘ্নে চলে।
- মোবাইল ব্রাউজার থেকে PWA হিসেবে ইনস্টল করা যায় এবং অফলাইনে এন্ট্রি করে অনলাইনে এলে ডুপ্লিকেট ছাড়া সিঙ্ক হয়।
- Android ফোনে `.apk` ইনস্টল করে লগইন, আয়-ব্যয়, লোন, দোকান বাকি এবং Monitoring Board সবকিছু লাইভ ডাটাবেজের সাথে কাজ করে।

---

## প্রতিটি Phase শেষে আপনার করণীয় (Execution Rule)
1. একসাথে সব Phase শুরু না করে **একটি Phase শেষ করে, তার Acceptance Criteria যাচাই করে** পরের Phase-এ যাবেন।
2. প্রতি Phase শেষে MySQL ডাটাবেজের একটি ব্যাকআপ (`mysqldump`) রাখবেন।
3. **পরবর্তী প্রথম কাজ:** আপনার পিসিতে **Phase 0** শুরু করতে XAMPP/Laragon + Node.js রেডি থাকলে জানান, আমরা এখনই `backend/database/schema.sql` ও প্রজেক্ট সেটআপ শুরু করব।
