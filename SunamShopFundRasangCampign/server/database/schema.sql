-- Sunamshop.com Investor & Fundraising Portal
-- Complete Full Database Schema + Initial Seed Data (v7.0)
-- Select your target database (e.g. sunamshop_fundraising or cPanel DB) in phpMyAdmin before importing.

SET NAMES utf8mb4;
SET time_zone = '+06:00';
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Admins (Super Admin: Chairman & MD | Normal Admin: Field/Team Staff)
CREATE TABLE IF NOT EXISTS `admins` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `designation` VARCHAR(100) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `role` ENUM('super_admin', 'normal_admin') NOT NULL DEFAULT 'super_admin',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `daily_target` SMALLINT UNSIGNED NULL DEFAULT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `failed_login_attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `locked_until` DATETIME NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_admins_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Investors & Leads (Supports Website Organic Leads & Admin-Added Entries)
CREATE TABLE IF NOT EXISTS `investors` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slot_number` TINYINT UNSIGNED NULL DEFAULT NULL,
  `slot_code` VARCHAR(10) NULL DEFAULT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `guardian_name` VARCHAR(150) NOT NULL DEFAULT '',
  `phone` VARCHAR(15) NOT NULL,
  `email` VARCHAR(120) NULL DEFAULT NULL,
  `address` TEXT NOT NULL,
  `lead_note` TEXT NULL DEFAULT NULL,
  `callback_at` DATETIME NULL DEFAULT NULL,
  `callback_status` ENUM('none', 'scheduled', 'done', 'cancelled') NOT NULL DEFAULT 'none',
  `last_contacted_at` DATETIME NULL DEFAULT NULL,
  `last_note_preview` VARCHAR(255) NOT NULL DEFAULT '',
  `notes_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `source` ENUM('website', 'admin') NOT NULL DEFAULT 'website',
  `added_by_admin_id` INT UNSIGNED NULL DEFAULT NULL,
  `nid_number` VARCHAR(20) NOT NULL DEFAULT '',
  `nid_front` VARCHAR(255) NOT NULL DEFAULT '',
  `nid_back` VARCHAR(255) NOT NULL DEFAULT '',
  `investor_photo` VARCHAR(255) NOT NULL DEFAULT '',
  `nominee_name` VARCHAR(150) NOT NULL DEFAULT '',
  `nominee_relation` VARCHAR(80) NOT NULL DEFAULT '',
  `nominee_nid_phone` VARCHAR(40) NOT NULL DEFAULT '',
  `signature_file` VARCHAR(255) NOT NULL DEFAULT '',
  `verification_hash` CHAR(64) NULL DEFAULT NULL,
  `ip_address` VARCHAR(45) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL DEFAULT '',
  `reset_pin_hash` VARCHAR(255) NULL DEFAULT NULL,
  `reset_pin_expires_at` DATETIME NULL DEFAULT NULL,
  `failed_login_attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `locked_until` DATETIME NULL DEFAULT NULL,
  `status` ENUM('lead', 'pending', 'approved', 'rejected', 'expired') NOT NULL DEFAULT 'lead',
  `active_nid` VARCHAR(20) GENERATED ALWAYS AS (
    CASE WHEN `nid_number` <> '' THEN `nid_number` ELSE NULL END
  ) STORED,
  `active_phone` VARCHAR(15) GENERATED ALWAYS AS (
    CASE WHEN `phone` <> '' THEN `phone` ELSE NULL END
  ) STORED,
  `reject_reason` TEXT NULL DEFAULT NULL,
  `approved_by` INT UNSIGNED NULL DEFAULT NULL,
  `expires_at` DATETIME NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `approved_at` DATETIME NULL DEFAULT NULL,
  `rejected_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_investors_slot_number` (`slot_number`),
  UNIQUE KEY `uk_investors_slot_code` (`slot_code`),
  UNIQUE KEY `uk_investors_verification_hash` (`verification_hash`),
  UNIQUE KEY `uk_investors_active_nid` (`active_nid`),
  UNIQUE KEY `uk_investors_active_phone` (`active_phone`),
  KEY `idx_investors_status_expires` (`status`, `expires_at`),
  KEY `idx_investors_source_admin` (`source`, `added_by_admin_id`),
  KEY `idx_investors_callback` (`callback_status`, `callback_at`),
  KEY `idx_investors_created_status` (`created_at`, `status`),
  KEY `idx_investors_approved_at` (`approved_at`),
  KEY `idx_investors_notes_count` (`notes_count`),
  KEY `idx_investors_phone` (`phone`),
  KEY `idx_investors_nid` (`nid_number`),
  CONSTRAINT `chk_investors_slot_number` CHECK (`slot_number` IS NULL OR (`slot_number` >= 1 AND `slot_number` <= 100)),
  CONSTRAINT `fk_investors_added_by` FOREIGN KEY (`added_by_admin_id`) REFERENCES `admins` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_investors_approved_by` FOREIGN KEY (`approved_by`) REFERENCES `admins` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Payments History (Supports resubmissions & unique active/verified TX IDs)
CREATE TABLE IF NOT EXISTS `payments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `investor_id` INT UNSIGNED NOT NULL,
  `amount` DECIMAL(10,2) NOT NULL,
  `payment_method` ENUM('bank_transfer', 'bank_deposit', 'bkash', 'nagad', 'cash') NOT NULL,
  `transaction_id` VARCHAR(100) NOT NULL,
  `active_tx_id` VARCHAR(100) GENERATED ALWAYS AS (
    CASE
      WHEN `payment_status` IN ('pending_verification', 'verified')
      THEN UPPER(TRIM(`transaction_id`))
      ELSE NULL
    END
  ) STORED,
  `slip_file` VARCHAR(255) NULL DEFAULT NULL,
  `payment_status` ENUM('pending_verification', 'verified', 'rejected', 'expired', 'refunded') NOT NULL DEFAULT 'pending_verification',
  `verified_by` INT UNSIGNED NULL DEFAULT NULL,
  `verified_at` DATETIME NULL DEFAULT NULL,
  `refund_note` TEXT NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_payments_active_tx_id` (`active_tx_id`),
  KEY `idx_payments_investor_status` (`investor_id`, `payment_status`),
  KEY `idx_payments_tx_id` (`transaction_id`),
  CONSTRAINT `fk_payments_investor` FOREIGN KEY (`investor_id`) REFERENCES `investors` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_payments_verified_by` FOREIGN KEY (`verified_by`) REFERENCES `admins` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. System Settings (Single row id=1, locked via FOR UPDATE on slot mutations)
CREATE TABLE IF NOT EXISTS `settings` (
  `id` TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `target_amount` DECIMAL(12,2) NOT NULL DEFAULT 2000000.00,
  `total_slots` SMALLINT UNSIGNED NOT NULL DEFAULT 100,
  `per_slot_amount` DECIMAL(10,2) NOT NULL DEFAULT 20000.00,
  `daily_lead_target` SMALLINT UNSIGNED NOT NULL DEFAULT 10,
  `bank_info` TEXT NOT NULL,
  `bkash_info` TEXT NOT NULL,
  `gemini_api_key` VARCHAR(255) NOT NULL DEFAULT '',
  `gemini_model` VARCHAR(80) NOT NULL DEFAULT 'gemini-3.5-flash-lite',
  `registration_status` ENUM('open', 'closed') NOT NULL DEFAULT 'open',
  `site_content` LONGTEXT NULL DEFAULT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `chk_settings_single_row` CHECK (`id` = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Audit Logs
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `admin_id` INT UNSIGNED NULL DEFAULT NULL,
  `action` VARCHAR(80) NOT NULL,
  `target_investor_id` INT UNSIGNED NULL DEFAULT NULL,
  `details` TEXT NULL DEFAULT NULL,
  `ip_address` VARCHAR(45) NOT NULL,
  `timestamp` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_action_time` (`action`, `timestamp`),
  KEY `idx_audit_target` (`target_investor_id`),
  CONSTRAINT `fk_audit_admin` FOREIGN KEY (`admin_id`) REFERENCES `admins` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_audit_investor` FOREIGN KEY (`target_investor_id`) REFERENCES `investors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. IP + Action Rate Limits
CREATE TABLE IF NOT EXISTS `rate_limits` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ip_address` VARCHAR(45) NOT NULL,
  `action_key` VARCHAR(60) NOT NULL,
  `attempts` INT UNSIGNED NOT NULL DEFAULT 1,
  `window_start` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_rate_ip_action` (`ip_address`, `action_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Investor Notes & Call/Callback History
CREATE TABLE IF NOT EXISTS `investor_notes` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `investor_id` INT UNSIGNED NOT NULL,
  `admin_id` INT UNSIGNED NULL DEFAULT NULL,
  `note_type` ENUM('note', 'call', 'face_to_face', 'callback') NOT NULL DEFAULT 'note',
  `call_outcome` ENUM('none', 'interested', 'busy', 'no_answer', 'will_pay', 'not_interested') NOT NULL DEFAULT 'none',
  `note_text` TEXT NOT NULL,
  `callback_at` DATETIME NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notes_investor_id` (`investor_id`, `id`),
  KEY `idx_notes_admin_created` (`admin_id`, `created_at`),
  CONSTRAINT `fk_notes_investor` FOREIGN KEY (`investor_id`) REFERENCES `investors` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_notes_admin` FOREIGN KEY (`admin_id`) REFERENCES `admins` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- Initial Seed Data (Safe on re-import: keeps existing rows unchanged)
-- ============================================================================

INSERT INTO `settings` (
  `id`,
  `target_amount`,
  `total_slots`,
  `per_slot_amount`,
  `daily_lead_target`,
  `bank_info`,
  `bkash_info`,
  `gemini_api_key`,
  `gemini_model`,
  `registration_status`
) VALUES (
  1,
  2000000.00,
  100,
  20000.00,
  10,
  '{"bank_name":"Update Bank Name","branch":"Sunamganj Branch","account_name":"Supplylink Bangladesh Ltd.","account_number":"0000-0000000000","routing_number":"000000000"}',
  '{"bkash_merchant":"01XXXXXXXXX","nagad_merchant":"01XXXXXXXXX","reference_note":"Use your NID last 4 digits as reference"}',
  '',
  'gemini-3.5-flash-lite',
  'open'
)
ON DUPLICATE KEY UPDATE `id` = `id`;

-- Default Super Admin login: sunamshop@gmail.com / 123456 (change password after first login)
INSERT IGNORE INTO `admins` (
  `id`,
  `name`,
  `designation`,
  `email`,
  `role`,
  `is_active`,
  `daily_target`,
  `password_hash`
) VALUES (
  1,
  'Sunamshop Super Admin',
  'Chairman & Managing Director',
  'sunamshop@gmail.com',
  'super_admin',
  1,
  NULL,
  '$2y$12$fsPQZ66aCLI0wLhBnShewOWLJsdckKw531VcDe8kIrvDZ688xNftO'
);
