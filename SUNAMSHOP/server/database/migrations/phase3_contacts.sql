-- =====================================================================
-- SunamShop ERP — Phase 3 Contacts & CRM Parity Migration
-- Run ONCE in phpMyAdmin (Hostinger MySQL / MariaDB) BEFORE uploading
-- the updated server/api/V1/Admin/contacts/*.php files.
-- =====================================================================

ALTER TABLE `contacts`
  ADD COLUMN `contact_kind` ENUM('individual','business') NOT NULL DEFAULT 'individual' AFTER `type`,
  ADD COLUMN `alternate_number` VARCHAR(32) NULL DEFAULT NULL AFTER `contact_kind`,
  ADD COLUMN `landline` VARCHAR(32) NULL DEFAULT NULL AFTER `alternate_number`,
  ADD COLUMN `dob` DATE NULL DEFAULT NULL AFTER `landline`,
  ADD COLUMN `crm_source` VARCHAR(100) NULL DEFAULT NULL AFTER `dob`,
  ADD COLUMN `life_stage` VARCHAR(100) NULL DEFAULT NULL AFTER `crm_source`,
  ADD COLUMN `shipping_address` TEXT NULL DEFAULT NULL AFTER `zip_code`,
  ADD COLUMN `assigned_to_json` TEXT NULL DEFAULT NULL AFTER `custom_fields_json`,
  ADD COLUMN `is_active` TINYINT(1) NOT NULL DEFAULT 1 AFTER `assigned_to_json`;

CREATE TABLE IF NOT EXISTS `contact_documents` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `business_id` INT UNSIGNED NOT NULL,
  `contact_id` INT UNSIGNED NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `note` TEXT NULL,
  `file_path` VARCHAR(255) NULL,
  `file_name` VARCHAR(255) NULL,
  `created_by` INT UNSIGNED NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_contact_docs_lookup` (`business_id`, `contact_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
