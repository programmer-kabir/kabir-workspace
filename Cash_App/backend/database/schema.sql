-- My Cash — Enterprise Personal Money Management Database Schema
-- Compatible with MySQL 8.0+ / MariaDB 10.11+

CREATE DATABASE IF NOT EXISTS my_cash_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE my_cash_db;

-- 1. ইউজার অ্যাকাউন্ট (যার যার ইউজার বুঝে আলাদা হিসাব)
CREATE TABLE IF NOT EXISTS users (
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

-- 2. ওয়ালেট (নগদ ক্যাশ, বিকাশ, নগদ/Nagad, রকেট, ব্যাংক, ক্রেডিট কার্ড)
CREATE TABLE IF NOT EXISTS wallets (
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

-- 3. আয় ও ব্যয়ের ক্যাটাগরি (প্রধান ও সাব-ক্যাটাগরি)
CREATE TABLE IF NOT EXISTS categories (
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

-- 4. ব্যক্তি ও দোকান (লোন দেওয়া/নেওয়া ব্যক্তি, বাকি খাওয়ার দোকান, এবং ঐচ্ছিক কাস্টমার)
CREATE TABLE IF NOT EXISTS parties (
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

-- 5. মূল লেনদেন টেবিল (ক্যাশবুক — টাকা আসা/যাওয়া/ট্রান্সফার)
CREATE TABLE IF NOT EXISTS transactions (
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

-- 6. লোন ও দোকানের বাকি খাতা (প্রতি ব্যক্তি/দোকানের বিস্তারিত লেজার)
CREATE TABLE IF NOT EXISTS ledger_entries (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    party_id BIGINT UNSIGNED NOT NULL,
    idempotency_key VARCHAR(64) NULL,
    entry_type ENUM(
        'loan_given',
        'loan_taken',
        'repay_received',
        'repay_paid',
        'baki_added',
        'baki_paid',
        'shop_advance',
        'customer_baki_added',
        'customer_baki_paid',
        'discount_waived',
        'payable_waived',
        'bad_debt_writeoff'
    ) NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    advance_used_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00 COMMENT 'Portion of baki_added paid from shop_advance',
    items_json LONGTEXT NULL COMMENT 'Shop baki item breakdown JSON [{name, qty, price}]',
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

-- 7. ব্যাংক / এনজিও / কিস্তি লোন (EMI Tracker)
CREATE TABLE IF NOT EXISTS emi_loans (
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

-- 8. মাসিক/সাপ্তাহিক/বাৎসরিক ফিক্সড বিল ও সাবস্ক্রিপশন
CREATE TABLE IF NOT EXISTS recurring_bills (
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

-- 9. সঞ্চয় লক্ষ্য, DPS ও FDR
CREATE TABLE IF NOT EXISTS savings_goals (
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

-- 10. জামানত ও স্থায়ী সম্পদ/বিনিয়োগ (Security Deposits & Assets)
CREATE TABLE IF NOT EXISTS deposits_assets (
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

-- 11. মাসিক বাজেট
CREATE TABLE IF NOT EXISTS budgets (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    category_id BIGINT UNSIGNED NULL COMMENT 'NULL = Overall Monthly Budget',
    month_key CHAR(7) NOT NULL COMMENT 'YYYY-MM',
    limit_amount DECIMAL(15,2) NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uniq_budget (user_id, category_id, month_key)
) ENGINE=InnoDB;

-- 12. ব্যালেন্স রিকনসিলিয়েশন ও অডিট লগ (Enterprise Traceability)
CREATE TABLE IF NOT EXISTS reconciliations (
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

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    entity_type VARCHAR(50) NOT NULL COMMENT 'transactions, ledger_entries, wallets, etc.',
    entity_id BIGINT UNSIGNED NOT NULL,
    action ENUM('create', 'update', 'soft_delete', 'reconcile') NOT NULL,
    old_data LONGTEXT NULL,
    new_data LONGTEXT NULL,
    ip_address VARCHAR(45) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_audit_user (user_id, created_at)
) ENGINE=InnoDB;
