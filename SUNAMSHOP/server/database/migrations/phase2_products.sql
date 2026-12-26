-- =====================================================================
-- SunamShop ERP — Phase 2 Products Parity Migration
-- Run ONCE in phpMyAdmin (Hostinger MySQL / MariaDB) before uploading
-- the updated server/api/V1/Admin/products/{create,update,show}.php files.
-- =====================================================================

ALTER TABLE `products`
  ADD COLUMN `sub_unit_ids` VARCHAR(255) NULL DEFAULT NULL AFTER `unit_id`,
  ADD COLUMN `enable_imei` TINYINT(1) NOT NULL DEFAULT 0 AFTER `enable_stock`,
  ADD COLUMN `weight` VARCHAR(64) NULL DEFAULT NULL AFTER `barcode_type`,
  ADD COLUMN `rack` VARCHAR(64) NULL DEFAULT NULL AFTER `weight`,
  ADD COLUMN `row_pos` VARCHAR(64) NULL DEFAULT NULL AFTER `rack`,
  ADD COLUMN `position` VARCHAR(64) NULL DEFAULT NULL AFTER `row_pos`,
  ADD COLUMN `expiry_period` DECIMAL(8,2) NULL DEFAULT NULL AFTER `position`,
  ADD COLUMN `expiry_period_type` VARCHAR(16) NULL DEFAULT NULL AFTER `expiry_period`,
  ADD COLUMN `brochure_path` VARCHAR(255) NULL DEFAULT NULL AFTER `image`;

CREATE TABLE IF NOT EXISTS `combo_product_items` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `business_id` INT UNSIGNED NOT NULL,
  `product_id` INT UNSIGNED NOT NULL,
  `component_product_id` INT UNSIGNED NOT NULL,
  `component_variation_id` INT UNSIGNED NOT NULL,
  `quantity` DECIMAL(12,4) NOT NULL DEFAULT 1.0000,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_combo_parent` (`business_id`, `product_id`),
  KEY `idx_combo_component` (`component_variation_id`),
  UNIQUE KEY `uniq_combo_item` (`product_id`, `component_variation_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
