# My Cash — এন্টারপ্রাইজ MySQL ডাটাবেজ স্কিমা ও PHP REST API স্পেসিফিকেশন

> **উদ্দেশ্য:** [PRD.md](./PRD.md)-এর প্রতিটি ফিচার বাস্তবায়নের জন্য পূর্ণাঙ্গ SQL টেবিল ডিজাইন এবং PHP v1 REST API কন্ট্রাক্ট।  
> **মূল এন্টারপ্রাইজ নীতি:**  
> 1. টাকার কোনো কলামে `FLOAT`/`DOUBLE` নয় — সর্বদা `DECIMAL(15, 2)` ব্যবহার হবে।  
> 2. প্রতিটি PHP রাইট অপারেশন (`POST / PUT / DELETE`) `PDO::beginTransaction()` দিয়ে অ্যাটমিক (Atomic) হবে — যেন টাকা কেটে গেলে লেনদেন সেভ না হওয়ার ঝুঁকি না থাকে।  
> 3. **Idempotency & Audit Trail:** প্রতিটি এন্ট্রিতে `idempotency_key` (ডাবল এন্ট্রি প্রতিরোধ), `Soft Delete (deleted_at)` এবং `audit_logs` বজায় থাকবে।  
> 4. **No Hard Delete on Financial History:** `parties` বা `wallets`-এ কখনো `ON DELETE CASCADE` দিয়ে পুরনো লেনদেন মুছে ফেলা হবে না (`RESTRICT` + `is_archived` / `deleted_at`)।

---

## ১. সম্পূর্ণ MySQL / MariaDB ডাটাবেজ স্কিমা (SQL DDL)

```sql
CREATE DATABASE IF NOT EXISTS my_cash_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE my_cash_db;

-- ১. ইউজার অ্যাকাউন্ট (যার যার ইউজার বুঝে আলাদা হিসাব)
CREATE TABLE users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    identifier VARCHAR(150) NOT NULL UNIQUE COMMENT 'Mobile number or Email',
    password_hash VARCHAR(255) NOT NULL,
    pin_hash VARCHAR(255) NULL COMMENT 'Optional 4-6 digit app lock PIN',
    failed_pin_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
    pin_locked_until TIMESTAMP NULL DEFAULT NULL,
    token_version INT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Increment on logout-all or password change',
    currency VARCHAR(10) NOT NULL DEFAULT 'BDT',
    language ENUM('bn', 'en') NOT NULL DEFAULT 'bn',
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Dhaka',
    monthly_income_target DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ২. ওয়ালেট (নগদ ক্যাশ, বিকাশ, নগদ/Nagad, রকেট, ব্যাংক, ক্রেডিট কার্ড)
CREATE TABLE wallets (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(100) NOT NULL COMMENT 'Cash, bKash, Nagad, Rocket, DBBL, Credit Card',
    wallet_type ENUM('cash', 'mfs', 'bank', 'credit_card') NOT NULL DEFAULT 'cash',
    balance DECIMAL(15,2) NOT NULL DEFAULT 0.00 COMMENT 'cash/mfs/bank: available funds (+); credit_card: used debt liability (+)',
    credit_limit DECIMAL(15,2) NULL COMMENT 'Only for credit_card (Available = credit_limit - balance)',
    billing_day TINYINT UNSIGNED NULL COMMENT '1-31 for credit card statement',
    due_day TINYINT UNSIGNED NULL COMMENT '1-31 for credit card payment',
    cashout_fee_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    account_last4 VARCHAR(10) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_wallets_user (user_id, is_active, deleted_at)
) ENGINE=InnoDB;

-- ৩. আয় ও ব্যয়ের ক্যাটাগরি (প্রধান ও সাব-ক্যাটাগরি)
CREATE TABLE categories (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL COMMENT 'NULL = system default category',
    parent_id BIGINT UNSIGNED NULL COMMENT 'For sub-category',
    name_bn VARCHAR(100) NOT NULL,
    name_en VARCHAR(100) NOT NULL,
    type ENUM('income', 'expense') NOT NULL,
    icon VARCHAR(50) NULL,
    color VARCHAR(20) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL,
    INDEX idx_cat_user_type (user_id, type, is_active)
) ENGINE=InnoDB;

-- ৪. ব্যক্তি ও দোকান (লোন দেওয়া/নেওয়া ব্যক্তি, বাকি খাওয়ার দোকান, এবং ঐচ্ছিক কাস্টমার)
CREATE TABLE parties (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    party_type ENUM('person', 'shop', 'customer') NOT NULL DEFAULT 'person',
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(30) NULL,
    shop_category VARCHAR(80) NULL COMMENT 'Grocery, Hotel, Pharmacy, etc.',
    address_note TEXT NULL,
    is_archived TINYINT(1) NOT NULL DEFAULT 0,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_parties_user_type (user_id, party_type, deleted_at)
) ENGINE=InnoDB;

-- ৫. মূল লেনদেন টেবিল (ক্যাশবুক — টাকা আসা/যাওয়া/ট্রান্সফার)
CREATE TABLE transactions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    idempotency_key VARCHAR(64) NULL COMMENT 'Prevents duplicate submit on slow mobile/offline sync',
    tx_type ENUM(
        'income',
        'expense',
        'transfer',
        'fee',
        'loan_given',
        'loan_taken',
        'loan_repay_in',
        'loan_repay_out',
        'baki_payment',
        'shop_advance',
        'customer_baki_in',
        'emi_payment',
        'savings_transfer',
        'savings_withdraw',
        'deposit_out',
        'deposit_refund',
        'deposit_deduction',
        'card_bill_pay',
        'reconcile_adjust'
    ) NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    fee_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    wallet_id BIGINT UNSIGNED NOT NULL,
    to_wallet_id BIGINT UNSIGNED NULL COMMENT 'Used in transfer / card_bill_pay',
    category_id BIGINT UNSIGNED NULL,
    party_id BIGINT UNSIGNED NULL,
    reference_type ENUM('emi_loan', 'savings_goal', 'deposit_asset', 'recurring_bill', 'ledger_entry') NULL,
    reference_id BIGINT UNSIGNED NULL COMMENT 'Exact target record ID for clean edit/rollback',
    foreign_amount DECIMAL(15,2) NULL COMMENT 'e.g. 100 USD',
    foreign_currency VARCHAR(10) NULL COMMENT 'e.g. USD',
    exchange_rate DECIMAL(10,4) NULL,
    note TEXT NULL,
    receipt_filename VARCHAR(255) NULL COMMENT 'UUID filename served via authorized PHP endpoint',
    tx_date DATETIME NOT NULL,
    split_group_id VARCHAR(64) NULL COMMENT 'Links shared split expenses',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE RESTRICT,
    FOREIGN KEY (to_wallet_id) REFERENCES wallets(id) ON DELETE RESTRICT,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    FOREIGN KEY (party_id) REFERENCES parties(id) ON DELETE RESTRICT,
    UNIQUE KEY uniq_tx_idempotency (user_id, idempotency_key),
    INDEX idx_tx_user_date (user_id, tx_date, deleted_at),
    INDEX idx_tx_type (user_id, tx_type),
    INDEX idx_tx_party (user_id, party_id),
    INDEX idx_tx_ref (user_id, reference_type, reference_id)
) ENGINE=InnoDB;

-- ৬. লোন ও দোকানের বাকি খাতা (প্রতি ব্যক্তি/দোকানের বিস্তারিত লেজার)
CREATE TABLE ledger_entries (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    party_id BIGINT UNSIGNED NOT NULL,
    idempotency_key VARCHAR(64) NULL,
    entry_type ENUM(
        'loan_given',        -- আমি দিলাম (পাওনা +)
        'loan_taken',        -- আমি আনলাম (দেনা +)
        'repay_received',    -- দেওয়া লোন ফেরত পেলাম (পাওনা -)
        'repay_paid',        -- নেওয়া লোন শোধ করলাম (দেনা -)
        'baki_added',        -- দোকানে বাকি/অগ্রিম থেকে খেলাম
        'baki_paid',         -- দোকানের বাকি শোধ করলাম
        'shop_advance',      -- দোকানে অগ্রিম জমা দিলাম (Prepaid Asset)
        'customer_baki_added', -- (ঐচ্ছিক) কাস্টমার আমার দোকানে বাকি নিল
        'customer_baki_paid',  -- (ঐচ্ছিক) কাস্টমার বাকি পরিশোধ করল
        'discount_waived',   -- দোকানদার ছাড় দিল অথবা আমি পাওনা ছাড় দিলাম
        'payable_waived',    -- পাওনাদার আমার নেওয়া লোনের কিছু অংশ মাফ করল
        'bad_debt_writeoff'  -- ডুবে যাওয়া টাকা মওকুফ
    ) NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    advance_used_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00 COMMENT 'Portion of baki_added paid from shop_advance (counts as immediate expense)',
    items_json JSON NULL COMMENT 'Shop baki item breakdown [{name, qty, price}]',
    wallet_id BIGINT UNSIGNED NULL COMMENT 'NULL when baki_added / discount / writeoff',
    transaction_id BIGINT UNSIGNED NULL COMMENT 'Links to transactions table when cash moved',
    due_date DATE NULL,
    promise_note VARCHAR(255) NULL,
    note TEXT NULL,
    entry_date DATETIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (party_id) REFERENCES parties(id) ON DELETE RESTRICT,
    FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE RESTRICT,
    FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL,
    UNIQUE KEY uniq_ledger_idempotency (user_id, idempotency_key),
    INDEX idx_ledger_party (user_id, party_id, entry_date, deleted_at),
    INDEX idx_ledger_due (user_id, due_date)
) ENGINE=InnoDB;

-- ৭. ব্যাংক / এনজিও / কিস্তি লোন (EMI Tracker)
CREATE TABLE emi_loans (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(150) NOT NULL COMMENT 'Bike EMI, Bank Personal Loan',
    lender_name VARCHAR(150) NOT NULL,
    principal_amount DECIMAL(15,2) NOT NULL,
    total_payable DECIMAL(15,2) NOT NULL,
    paid_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    installment_amount DECIMAL(15,2) NOT NULL,
    total_installments INT NOT NULL,
    paid_installments INT NOT NULL DEFAULT 0,
    next_due_date DATE NOT NULL,
    status ENUM('active', 'completed') NOT NULL DEFAULT 'active',
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ৮. মাসিক/সাপ্তাহিক/বাৎসরিক ফিক্সড বিল ও সাবস্ক্রিপশন
CREATE TABLE recurring_bills (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(120) NOT NULL,
    flow_type ENUM('income', 'expense') NOT NULL DEFAULT 'expense',
    frequency ENUM('weekly', 'monthly', 'yearly') NOT NULL DEFAULT 'monthly',
    amount DECIMAL(15,2) NOT NULL,
    category_id BIGINT UNSIGNED NULL,
    wallet_id BIGINT UNSIGNED NULL,
    day_of_month TINYINT UNSIGNED NOT NULL COMMENT '1-31 for monthly, 1-7 for weekly',
    last_paid_date DATE NULL,
    last_paid_month CHAR(7) NULL COMMENT 'Format: YYYY-MM',
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ৯. সঞ্চয় লক্ষ্য, DPS ও FDR
CREATE TABLE savings_goals (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(150) NOT NULL,
    goal_type ENUM('goal', 'dps', 'fdr', 'emergency') NOT NULL DEFAULT 'goal',
    target_amount DECIMAL(15,2) NOT NULL,
    current_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    monthly_installment DECIMAL(15,2) NULL,
    interest_rate DECIMAL(5,2) NULL,
    maturity_date DATE NULL,
    status ENUM('active', 'completed', 'broken') NOT NULL DEFAULT 'active',
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ১০. জামানত ও স্থায়ী সম্পদ/বিনিয়োগ (Security Deposits & Assets)
CREATE TABLE deposits_assets (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    asset_type ENUM('security_deposit', 'investment', 'gold_property', 'equipment') NOT NULL,
    title VARCHAR(150) NOT NULL COMMENT 'House Rent Advance, Gold, Business Share',
    holder_name VARCHAR(150) NULL COMMENT 'Landlord or Platform name',
    invested_amount DECIMAL(15,2) NOT NULL,
    current_value DECIMAL(15,2) NOT NULL,
    refunded_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    deducted_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    status ENUM('active', 'refunded', 'sold') NOT NULL DEFAULT 'active',
    acquired_date DATE NOT NULL,
    note TEXT NULL,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ১১. মাসিক বাজেট
CREATE TABLE budgets (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    category_id BIGINT UNSIGNED NULL COMMENT 'NULL = Overall Monthly Budget',
    month_key CHAR(7) NOT NULL COMMENT 'YYYY-MM',
    limit_amount DECIMAL(15,2) NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uniq_budget (user_id, category_id, month_key)
) ENGINE=InnoDB;

-- ১২. ব্যালেন্স রিকনসিলিয়েশন ও অডিট লগ (Enterprise Traceability)
CREATE TABLE reconciliations (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    wallet_id BIGINT UNSIGNED NOT NULL,
    expected_balance DECIMAL(15,2) NOT NULL,
    actual_counted DECIMAL(15,2) NOT NULL,
    difference DECIMAL(15,2) NOT NULL,
    transaction_id BIGINT UNSIGNED NULL,
    note VARCHAR(255) NULL,
    reconciled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    entity_type VARCHAR(50) NOT NULL COMMENT 'transactions, ledger_entries, wallets, etc.',
    entity_id BIGINT UNSIGNED NOT NULL,
    action ENUM('create', 'update', 'soft_delete', 'reconcile') NOT NULL,
    old_data JSON NULL,
    new_data JSON NULL,
    ip_address VARCHAR(45) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_audit_user (user_id, created_at)
) ENGINE=InnoDB;
```

---

## ২. ব্যালেন্স ও ওয়ালেট সাইন কনভেনশন (নির্ভুল হিসাবের সূত্র)

### ক) ওয়ালেট ব্যালেন্স পরিবর্তন নিয়ম (`AccountingService.php`):
- **`cash` / `mfs` / `bank`:** আয় বা টাকা এলে `+amount`, খরচ বা টাকা বের হলে `-amount`।
- **`credit_card` (Liability Wallet):** খরচ করলে `balance` **বাড়ে (`+amount`)**, আর `card_bill_pay` বা রিফান্ড এলে `balance` **কমে (`-amount`)**।  
  - কার্ডে বাকি লিমিট = `credit_limit - balance`।
  - কোনো ওয়ালেট ব্যালেন্স নেগেটিভ হওয়া আটকাতে `cash/mfs/bank`-এ অপর্যাপ্ত ব্যালেন্স চেক (বা কনফার্মেশন ওয়ার্নিং) থাকবে।

### খ) একজন ব্যক্তির (Person) লোন ব্যালেন্স নির্ণয়:
$$\text{Net Person Balance} = (\text{loan\_given} + \text{repay\_paid} + \text{payable\_waived}) - (\text{loan\_taken} + \text{repay\_received} + \text{bad\_debt\_writeoff} + \text{discount\_waived})$$
- মান **`> 0`** হলে -> **আমি পামু (Receivable Asset)**
- মান **`< 0`** হলে -> **আমার দেনা (Payable Liability)**
- মান **`= 0`** হলে -> **লোন ক্লিয়ার (`Cleared`)**

### গ) একটি দোকানের (Shop) বাকি ও অগ্রিম ব্যালেন্স নির্ণয়:
$$\text{Net Shop Balance} = \text{baki\_added} - (\text{baki\_paid} + \text{shop\_advance} + \text{discount\_waived})$$
- মান **`> 0`** হলে -> **দোকানে বাকি আছে (Payable Liability)**
- মান **`< 0`** হলে -> **দোকানে অগ্রিম জমা আছে (Prepaid Asset = `abs(Net Shop Balance)`)**
- মান **`= 0`** হলে -> **দোকান ক্লিয়ার (`Cleared`)**
- **খরচ রিপোর্টে যুক্ত হবে:** `SUM(baki_payment)` + `SUM(advance_used_amount)`।

### ঘ) (ঐচ্ছিক) কাস্টমার বাকি ব্যালেন্স (`party_type = 'customer'`):
$$\text{Net Customer Due} = \text{customer\_baki\_added} - (\text{customer\_baki\_paid} + \text{discount\_waived} + \text{bad\_debt\_writeoff})$$
- মান **`> 0`** হলে -> কাস্টমারের কাছে পাওনা (`Receivable`)।

---

## ৩. PHP REST API স্পেসিফিকেশন (`/api/v1`)

সব রেসপন্স স্ট্যান্ডার্ড JSON ফরম্যাটে হবে:
```json
{
  "success": true,
  "message": "লেনদেন সফলভাবে সংরক্ষিত হয়েছে",
  "data": { ... }
}
```
সব রাইট (`POST`) রিকোয়েস্টে হেডার বা বডিতে `idempotency_key` (UUID) পাঠানো বাধ্যতামূলক হবে।

### ক) Auth & User Security
| Method | Endpoint | কাজ |
|---|---|---|
| `POST` | `/api/v1/auth/register` | নতুন ইউজার তৈরি + ডিফল্ট ক্যাটাগরি ও ওয়ালেট সেটআপ |
| `POST` | `/api/v1/auth/login` | লগইন ও JWT Bearer Token প্রদান (`token_version` সহ) |
| `POST` | `/api/v1/auth/logout-all` | `token_version++` করে সব ডিভাইস থেকে লগআউট |
| `POST` | `/api/v1/auth/pin-verify` | ৪-৬ ডিজিট PIN লক যাচাই (৫ বার ভুল হলে ৫ মিনিট লক) |
| `GET/PUT` | `/api/v1/profile` | প্রোফাইল, ভাষা (`bn`/`en`), টাইমজোন ও পাসওয়ার্ড/PIN আপডেট |

### খ) Monitoring Board, Categories, Budgets & Reports
| Method | Endpoint | কাজ |
|---|---|---|
| `GET` | `/api/v1/dashboard/monitor?month=2026-12` | **Full Monitoring Board:** Liquid Cash, Receivables (Loan+Advance+Deposit), Liabilities (Loan+Baki+Card+EMI), Net Worth, Operating Expense vs Debt Outflow, Burn Rate, Runway, Overdue Alerts, Budget Progress, Charts Data |
| `GET/POST/PUT/DELETE` | `/api/v1/categories` | আয়/ব্যয়ের কাস্টম ক্যাটাগরি ও সাব-ক্যাটাগরি ম্যানেজমেন্ট |
| `GET/POST/DELETE` | `/api/v1/budgets` | মাসিক ও ক্যাটাগরি ভিত্তিক বাজেট সেট ও প্রগ্রেস দেখা |
| `GET` | `/api/v1/reports/export?format=csv&from=...&to=...` | মাসিক বা কাস্টম রিপোর্ট CSV/JSON এক্সপোর্ট |
| `GET` | `/api/v1/backup/export` | সম্পূর্ণ ইউজার ডেটার JSON ব্যাকআপ ডাউনলোড |
| `GET` | `/api/v1/audit-logs` | এডিট/সফট-ডিলিট/রিকনসিল অডিট ইতিহাস দেখা |
| `GET` | `/api/v1/receipts/{filename}` | টোকেন যাচাই করে শুধু মালিক ইউজারকে রসিদের ছবি প্রদান |

### গ) Wallets & Reconciliation
| Method | Endpoint | কাজ |
|---|---|---|
| `GET/POST/PUT` | `/api/v1/wallets` | সব ওয়ালেট দেখা / নতুন ওয়ালেট বা ক্রেডিট কার্ড যোগ/এডিট |
| `POST` | `/api/v1/wallets/transfer` | ওয়ালেট ট্রান্সফার + চার্জ (`fee_amount`) আলাদা খরচ হিসেবে হ্যান্ডলিং |
| `POST` | `/api/v1/wallets/reconcile` | বাস্তব টাকার সাথে ব্যালেন্স মিলিয়ে Adjust করা |

### ঘ) Transactions (Income, Expense, Split Bill)
| Method | Endpoint | কাজ |
|---|---|---|
| `GET` | `/api/v1/transactions` | ফিল্টার (`type`, `wallet_id`, `category_id`, `from`, `to`, `search`) ও পেজিনেশন |
| `POST` | `/api/v1/transactions` | আয় / ব্যয় / ক্রেডিট কার্ড খরচ যোগ (রসিদ আপলোডসহ) |
| `POST` | `/api/v1/transactions/split` | বন্ধু/মেস শেয়ার খরচ (নিজের অংশ খরচ + বন্ধুদের অংশ লোন পাওনা) |
| `PUT/DELETE` | `/api/v1/transactions/{id}` | এডিট বা সফট-ডিলিট (`reference_type`/`reference_id` সহ ওয়ালেট ও লেজার রোলব্যাক + Audit Log) |

### ঙ) Loans & Shop Baki (`parties` & `ledger_entries`)
| Method | Endpoint | কাজ |
|---|---|---|
| `GET/POST/PUT` | `/api/v1/parties?type=person|shop|customer` | ব্যক্তি/দোকান/কাস্টমার তালিকা (নেট ব্যালেন্সসহ) এবং যোগ/এডিট/আর্কাইভ |
| `GET` | `/api/v1/parties/{id}/ledger` | নির্দিষ্ট ব্যক্তি বা দোকানের সম্পূর্ণ টাইমলাইন ও চলমান ব্যালেন্স |
| `POST` | `/api/v1/ledger/loan` | লোন দেওয়া / আনা / আংশিক-পূর্ণ পরিশোধ / আবার লোন / মওকুফ |
| `POST` | `/api/v1/ledger/baki` | দোকানে বাকি যোগ (অগ্রিম অটো অ্যাডজাস্ট ও আইটেম লিস্টসহ), বাকি শোধ, অগ্রিম জমা বা ডিসকাউন্ট |

### চ) EMI, Recurring Bills, Savings & Deposits/Assets
| Method | Endpoint | কাজ |
|---|---|---|
| `GET/POST` | `/api/v1/emi` | কিস্তি লোন তৈরি ও কিস্তি পরিশোধ (`POST /api/v1/emi/{id}/pay`) |
| `GET/POST` | `/api/v1/bills` | ফিক্সড বিল ট্র্যাকার ও ১-ক্লিক বিল পে (`POST /api/v1/bills/{id}/pay`) |
| `GET/POST` | `/api/v1/savings` | সেভিংস গোল/DPS তৈরি, জমা (`POST /api/v1/savings/{id}/deposit`) ও উত্তোলন (`POST /api/v1/savings/{id}/withdraw`) |
| `GET/POST` | `/api/v1/assets` | জামানত/বিনিয়োগ যোগ ও পূর্ণ/আংশিক রিফান্ড (`POST /api/v1/assets/{id}/refund`) |

---

## ৪. PHP অ্যাটমিক ট্রানজেকশন উদাহরণ (কেন হিসাব কখনো ভুল হবে না)

যখন কেউ **দোকানের বাকি পরিশোধ (`baki_paid`)** করবে বা **কোনো লেনদেন Soft-Delete করবে**, তখন PHP ব্যাকএন্ডে অ্যাটমিকভাবে কাজ হবে:
1. `idempotency_key` চেক — আগে এই কী-তে কাজ হয়ে থাকলে ডুপ্লিকেট না করে আগের রেজাল্ট রিটার্ন করবে।
2. `PDO::beginTransaction()` শুরু।
3. `SELECT ... FOR UPDATE` দিয়ে `wallets` রো লক করে ব্যালেন্স আপডেট করা।
4. `transactions` টেবিলে রেকর্ড লেখা (সাথে `reference_type`, `reference_id`)।
5. `ledger_entries` (বা `emi_loans` / `savings_goals` / `deposits_assets`) আপডেট + `audit_logs`-এ এন্ট্রি।
6. সব সফল হলে `COMMIT`, কোনো ধাপে সমস্যা হলে `ROLLBACK` (ফলে আংশিক ডাটা সেভ হওয়ার সুযোগ শূন্য)।
