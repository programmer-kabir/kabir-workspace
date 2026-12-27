-- =====================================================================
-- SunamShop ERP — Phase 5 Payment Accounts & Lot Report Migration
-- Run ONCE in phpMyAdmin (Hostinger MySQL / MariaDB) BEFORE uploading
-- the updated PHP files listed in PHP_DEPLOY_README.md.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `account_types` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `business_id` INT UNSIGNED NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `parent_account_type_id` INT UNSIGNED NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_acc_types_biz` (`business_id`, `parent_account_type_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `payment_accounts` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `business_id` INT UNSIGNED NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `account_number` VARCHAR(100) NULL DEFAULT NULL,
  `account_type_id` INT UNSIGNED NULL DEFAULT NULL,
  `opening_balance` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `account_details_json` TEXT NULL DEFAULT NULL,
  `note` TEXT NULL DEFAULT NULL,
  `is_closed` TINYINT(1) NOT NULL DEFAULT 0,
  `created_by` INT UNSIGNED NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_pay_acc_biz` (`business_id`, `is_closed`),
  KEY `idx_pay_acc_type` (`account_type_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `account_transactions` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `business_id` INT UNSIGNED NOT NULL,
  `account_id` INT UNSIGNED NOT NULL,
  `transaction_id` INT UNSIGNED NULL DEFAULT NULL,
  `transaction_payment_id` INT UNSIGNED NULL DEFAULT NULL,
  `type` ENUM('debit','credit') NOT NULL,
  `sub_type` VARCHAR(40) NOT NULL DEFAULT 'payment',
  `amount` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  `operation_date` DATETIME NOT NULL,
  `note` VARCHAR(255) NULL DEFAULT NULL,
  `transfer_transaction_id` INT UNSIGNED NULL DEFAULT NULL,
  `created_by` INT UNSIGNED NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_acc_tx_biz_acc_date` (`business_id`, `account_id`, `operation_date`),
  KEY `idx_acc_tx_tx` (`transaction_id`),
  KEY `idx_acc_tx_pay` (`transaction_payment_id`),
  KEY `idx_acc_tx_transfer` (`transfer_transaction_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `transaction_payments`
  ADD COLUMN `account_id` INT UNSIGNED NULL DEFAULT NULL AFTER `method`,
  ADD KEY `idx_tp_account` (`account_id`);

ALTER TABLE `business_locations`
  ADD COLUMN `default_account_map` TEXT NULL DEFAULT NULL AFTER `default_payment_accounts`;
