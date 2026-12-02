-- Migration for existing v3.1 databases -> v4.0 (Lead-to-Confirm & Normal/Super Admin)
USE `sunamshop_fundraising`;

ALTER TABLE `admins`
  ADD COLUMN `role` ENUM('super_admin', 'normal_admin') NOT NULL DEFAULT 'super_admin' AFTER `email`,
  ADD COLUMN `is_active` TINYINT(1) NOT NULL DEFAULT 1 AFTER `role`;

ALTER TABLE `investors`
  DROP INDEX `uk_investors_active_nid`,
  DROP INDEX `uk_investors_active_phone`,
  DROP COLUMN `active_nid`,
  DROP COLUMN `active_phone`;

ALTER TABLE `investors`
  ADD COLUMN `lead_note` TEXT NULL DEFAULT NULL AFTER `address`,
  ADD COLUMN `source` ENUM('website', 'admin') NOT NULL DEFAULT 'website' AFTER `lead_note`,
  ADD COLUMN `added_by_admin_id` INT UNSIGNED NULL DEFAULT NULL AFTER `source`,
  MODIFY COLUMN `guardian_name` VARCHAR(150) NOT NULL DEFAULT '',
  MODIFY COLUMN `nid_number` VARCHAR(20) NOT NULL DEFAULT '',
  MODIFY COLUMN `nid_front` VARCHAR(255) NOT NULL DEFAULT '',
  MODIFY COLUMN `nid_back` VARCHAR(255) NOT NULL DEFAULT '',
  MODIFY COLUMN `nominee_name` VARCHAR(150) NOT NULL DEFAULT '',
  MODIFY COLUMN `nominee_relation` VARCHAR(80) NOT NULL DEFAULT '',
  MODIFY COLUMN `nominee_nid_phone` VARCHAR(40) NOT NULL DEFAULT '',
  MODIFY COLUMN `signature_file` VARCHAR(255) NOT NULL DEFAULT '',
  MODIFY COLUMN `password_hash` VARCHAR(255) NOT NULL DEFAULT '',
  MODIFY COLUMN `status` ENUM('lead', 'pending', 'approved', 'rejected', 'expired') NOT NULL DEFAULT 'lead',
  ADD COLUMN `active_nid` VARCHAR(20) GENERATED ALWAYS AS (
    CASE WHEN `status` IN ('pending', 'approved') AND `nid_number` <> '' THEN `nid_number` ELSE NULL END
  ) STORED AFTER `status`,
  ADD COLUMN `active_phone` VARCHAR(15) GENERATED ALWAYS AS (
    CASE WHEN `status` IN ('lead', 'pending', 'approved') THEN `phone` ELSE NULL END
  ) STORED AFTER `active_nid`,
  ADD UNIQUE KEY `uk_investors_active_nid` (`active_nid`),
  ADD UNIQUE KEY `uk_investors_active_phone` (`active_phone`),
  ADD KEY `idx_investors_source_admin` (`source`, `added_by_admin_id`),
  ADD CONSTRAINT `fk_investors_added_by` FOREIGN KEY (`added_by_admin_id`) REFERENCES `admins` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;
