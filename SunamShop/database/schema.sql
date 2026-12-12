-- ========================================================
-- SUNAM SHOP — Complete 29-Table Normalized Relational Schema
-- Location: Sunamganj Sadar, Bangladesh
-- Encoding: UTF-8 Unicode (utf8mb4_unicode_ci)
-- ========================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- --------------------------------------------------------
-- Group 1: Identity & Access Management
-- --------------------------------------------------------

DROP TABLE IF EXISTS `user_addresses`;
DROP TABLE IF EXISTS `audit_logs`;
DROP TABLE IF EXISTS `notifications`;
DROP TABLE IF EXISTS `product_reviews`;
DROP TABLE IF EXISTS `idempotency_keys`;
DROP TABLE IF EXISTS `payments`;
DROP TABLE IF EXISTS `refunds`;
DROP TABLE IF EXISTS `expenses`;
DROP TABLE IF EXISTS `promotions`;
DROP TABLE IF EXISTS `order_sourcing`;
DROP TABLE IF EXISTS `order_status_history`;
DROP TABLE IF EXISTS `order_items`;
DROP TABLE IF EXISTS `deliveries`;
DROP TABLE IF EXISTS `orders`;
DROP TABLE IF EXISTS `delivery_zone_areas`;
DROP TABLE IF EXISTS `delivery_zones`;
DROP TABLE IF EXISTS `stock_movements`;
DROP TABLE IF EXISTS `inventory`;
DROP TABLE IF EXISTS `purchase_items`;
DROP TABLE IF EXISTS `purchases`;
DROP TABLE IF EXISTS `supplier_categories`;
DROP TABLE IF EXISTS `suppliers`;
DROP TABLE IF EXISTS `product_variants`;
DROP TABLE IF EXISTS `product_images`;
DROP TABLE IF EXISTS `products`;
DROP TABLE IF EXISTS `categories`;
DROP TABLE IF EXISTS `settings`;
DROP TABLE IF EXISTS `users`;
DROP TABLE IF EXISTS `roles`;

-- 1. roles
CREATE TABLE `roles` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(50) NOT NULL UNIQUE,
    `display_name` VARCHAR(100) NULL,
    `description` VARCHAR(255) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. users
CREATE TABLE `users` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `role_id` INT NOT NULL,
    `phone` VARCHAR(20) NOT NULL UNIQUE,
    `full_name` VARCHAR(100) NOT NULL,
    `email` VARCHAR(100) NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `status` ENUM('ACTIVE', 'INACTIVE', 'SUSPENDED') DEFAULT 'ACTIVE',
    `is_phone_verified` TINYINT(1) DEFAULT 0,
    `deleted_at` TIMESTAMP NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_users_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. user_addresses
CREATE TABLE `user_addresses` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT NOT NULL,
    `delivery_zone_id` INT NOT NULL,
    `delivery_zone_area_id` INT NULL,
    `address_label` VARCHAR(50) DEFAULT 'Home',
    `address_details` TEXT NOT NULL,
    `landmark` VARCHAR(255) NULL,
    `is_default` TINYINT(1) DEFAULT 0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_user_addresses_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Group 2: Catalog & Categories
-- --------------------------------------------------------

-- 4. categories
CREATE TABLE `categories` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `parent_id` INT NULL,
    `name_bn` VARCHAR(100) NOT NULL,
    `name_en` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(100) NOT NULL UNIQUE,
    `icon` VARCHAR(100) NULL,
    `image` VARCHAR(255) NULL,
    `display_order` INT DEFAULT 0,
    `is_active` TINYINT(1) DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_categories_parent` FOREIGN KEY (`parent_id`) REFERENCES `categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. products
CREATE TABLE `products` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `category_id` INT NOT NULL,
    `name_bn` VARCHAR(255) NOT NULL,
    `name_en` VARCHAR(255) NOT NULL,
    `slug` VARCHAR(255) NOT NULL UNIQUE,
    `sku` VARCHAR(100) NOT NULL UNIQUE,
    `unit` VARCHAR(50) NOT NULL DEFAULT 'KG',
    `selling_price` DECIMAL(12,2) NOT NULL,
    `discount_price` DECIMAL(12,2) NULL,
    `cost_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `stock_quantity` DECIMAL(12,2) DEFAULT 0.00,
    `sourcing_type` ENUM('OWN_STOCK', 'LOCAL_MARKET', 'BOTH') DEFAULT 'OWN_STOCK',
    `is_variable_weight` TINYINT(1) DEFAULT 0,
    `weight_tolerance_percentage` DECIMAL(5,2) DEFAULT 10.00,
    `availability_status` ENUM('IN_STOCK', 'OUT_OF_STOCK', 'PREORDER') DEFAULT 'IN_STOCK',
    `is_featured` TINYINT(1) DEFAULT 0,
    `description_bn` TEXT NULL,
    `description_en` TEXT NULL,
    `deleted_at` TIMESTAMP NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_products_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. product_images
CREATE TABLE `product_images` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `product_id` BIGINT NOT NULL,
    `image_url` VARCHAR(255) NOT NULL,
    `alt_text_bn` VARCHAR(255) NULL,
    `alt_text_en` VARCHAR(255) NULL,
    `is_primary` TINYINT(1) DEFAULT 0,
    `display_order` INT DEFAULT 0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_product_images_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. product_variants
CREATE TABLE `product_variants` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `product_id` BIGINT NOT NULL,
    `variant_name_bn` VARCHAR(100) NOT NULL,
    `variant_name_en` VARCHAR(100) NOT NULL,
    `sku` VARCHAR(100) NULL,
    `unit_value` DECIMAL(10,2) NOT NULL DEFAULT 1.00,
    `unit` VARCHAR(50) NOT NULL DEFAULT 'KG',
    `price` DECIMAL(12,2) NOT NULL,
    `discount_price` DECIMAL(12,2) NULL,
    `stock_quantity` DECIMAL(12,2) DEFAULT 0.00,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_product_variants_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Group 3: Suppliers & Procurement
-- --------------------------------------------------------

-- 8. suppliers
CREATE TABLE `suppliers` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name_bn` VARCHAR(150) NOT NULL,
    `name_en` VARCHAR(150) NULL,
    `phone` VARCHAR(20) NOT NULL,
    `market_location` VARCHAR(100) NOT NULL,
    `current_balance` DECIMAL(12,2) DEFAULT 0.00,
    `is_active` TINYINT(1) DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. supplier_categories
CREATE TABLE `supplier_categories` (
    `supplier_id` INT NOT NULL,
    `category_id` INT NOT NULL,
    PRIMARY KEY (`supplier_id`, `category_id`),
    CONSTRAINT `fk_suppcat_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_suppcat_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. purchases
CREATE TABLE `purchases` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `supplier_id` INT NOT NULL,
    `invoice_number` VARCHAR(100) NOT NULL UNIQUE,
    `total_amount` DECIMAL(12,2) NOT NULL,
    `paid_amount` DECIMAL(12,2) DEFAULT 0.00,
    `purchase_date` DATE NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_purchases_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. purchase_items
CREATE TABLE `purchase_items` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `purchase_id` BIGINT NOT NULL,
    `product_id` BIGINT NOT NULL,
    `quantity` DECIMAL(12,2) NOT NULL,
    `unit_cost` DECIMAL(12,2) NOT NULL,
    `total_cost` DECIMAL(12,2) NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_purchase_items_purchase` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_purchase_items_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Group 4: Inventory & Stock Auditing
-- --------------------------------------------------------

-- 12. inventory
CREATE TABLE `inventory` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `product_id` BIGINT NOT NULL UNIQUE,
    `current_stock` DECIMAL(12,2) DEFAULT 0.00,
    `reserved_stock` DECIMAL(12,2) DEFAULT 0.00,
    `available_stock` DECIMAL(12,2) DEFAULT 0.00,
    `reorder_threshold` DECIMAL(12,2) DEFAULT 5.00,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_inventory_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. stock_movements
CREATE TABLE `stock_movements` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `product_id` BIGINT NOT NULL,
    `movement_type` ENUM('STOCK_IN','STOCK_OUT','ADJUSTMENT','DAMAGED','WASTED','ORDER_RESERVE','ORDER_RELEASE') NOT NULL,
    `quantity` DECIMAL(12,2) NOT NULL,
    `previous_stock` DECIMAL(12,2) NOT NULL,
    `new_stock` DECIMAL(12,2) NOT NULL,
    `reference_id` VARCHAR(100) NULL,
    `remarks` VARCHAR(255) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_stock_movements_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Group 5: Logistics & Zones
-- --------------------------------------------------------

-- 14. delivery_zones
CREATE TABLE `delivery_zones` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `zone_name_bn` VARCHAR(100) NOT NULL,
    `zone_name_en` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(100) NOT NULL UNIQUE,
    `delivery_charge` DECIMAL(12,2) NOT NULL DEFAULT 30.00,
    `min_order_amount` DECIMAL(12,2) NOT NULL DEFAULT 200.00,
    `estimated_delivery_time` VARCHAR(100) NOT NULL DEFAULT '৩০-৪৫ মিনিট',
    `display_order` INT DEFAULT 0,
    `is_active` TINYINT(1) DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. delivery_zone_areas
CREATE TABLE `delivery_zone_areas` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `delivery_zone_id` INT NOT NULL,
    `area_name_bn` VARCHAR(100) NOT NULL,
    `area_name_en` VARCHAR(100) NOT NULL,
    `postal_code` VARCHAR(10) NULL DEFAULT '3000',
    `is_active` TINYINT(1) DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_zone_areas_zone` FOREIGN KEY (`delivery_zone_id`) REFERENCES `delivery_zones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. deliveries
CREATE TABLE `deliveries` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `order_id` BIGINT NOT NULL UNIQUE,
    `rider_user_id` BIGINT NULL,
    `status` ENUM('PENDING','ASSIGNED','PICKED_UP','IN_TRANSIT','DELIVERED','FAILED') DEFAULT 'PENDING',
    `cash_to_collect` DECIMAL(12,2) DEFAULT 0.00,
    `cash_collected` DECIMAL(12,2) DEFAULT 0.00,
    `cash_settled` DECIMAL(12,2) DEFAULT 0.00,
    `settled_at` TIMESTAMP NULL,
    `settled_by_user_id` BIGINT NULL,
    `failure_reason` VARCHAR(255) NULL,
    `rider_notes` VARCHAR(255) NULL,
    `picked_up_at` TIMESTAMP NULL,
    `delivered_at` TIMESTAMP NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_deliveries_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_deliveries_rider` FOREIGN KEY (`rider_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Group 6: Orders & Sourcing
-- --------------------------------------------------------

-- 17. orders
CREATE TABLE `orders` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `order_number` VARCHAR(50) NOT NULL UNIQUE,
    `customer_id` BIGINT NULL,
    `customer_name` VARCHAR(100) NOT NULL,
    `customer_phone` VARCHAR(20) NOT NULL,
    `delivery_zone_id` INT NOT NULL,
    `delivery_address` TEXT NOT NULL,
    `subtotal` DECIMAL(12,2) NOT NULL,
    `delivery_fee` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `discount_amount` DECIMAL(12,2) DEFAULT 0.00,
    `total_amount` DECIMAL(12,2) NOT NULL,
    `final_adjusted_amount` DECIMAL(12,2) NULL,
    `has_variable_weight_items` TINYINT(1) DEFAULT 0,
    `variable_weight_confirmed` TINYINT(1) DEFAULT 0,
    `weight_approval_status` ENUM('NONE','PENDING_CUSTOMER','APPROVED','REJECTED') DEFAULT 'NONE',
    `order_status` ENUM('NEW','CONFIRMED','SOURCING','PACKING','READY_FOR_DELIVERY','OUT_FOR_DELIVERY','DELIVERED','CANCELLED','REFUND_PENDING','REFUNDED') DEFAULT 'NEW',
    `payment_method` ENUM('COD','BKASH','NAGAD') DEFAULT 'COD',
    `payment_status` ENUM('PENDING','PAID','PARTIAL','REFUNDED') DEFAULT 'PENDING',
    `customer_notes` TEXT NULL,
    `idempotency_key` VARCHAR(100) NULL UNIQUE,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_orders_customer` FOREIGN KEY (`customer_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
    CONSTRAINT `fk_orders_zone` FOREIGN KEY (`delivery_zone_id`) REFERENCES `delivery_zones` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. order_items
CREATE TABLE `order_items` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `order_id` BIGINT NOT NULL,
    `product_id` BIGINT NOT NULL,
    `product_name_bn` VARCHAR(255) NOT NULL,
    `product_name_en` VARCHAR(255) NOT NULL,
    `unit` VARCHAR(50) NOT NULL,
    `unit_price_snapshot` DECIMAL(12,2) NOT NULL,
    `cost_price_snapshot` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `ordered_quantity` DECIMAL(12,2) NOT NULL,
    `actual_quantity` DECIMAL(12,2) NULL,
    `line_total` DECIMAL(12,2) NOT NULL,
    `final_line_total` DECIMAL(12,2) NULL,
    `sourcing_type` ENUM('OWN_STOCK','LOCAL_MARKET','BOTH') DEFAULT 'OWN_STOCK',
    `is_variable_weight` TINYINT(1) DEFAULT 0,
    `weight_tolerance_percent` DECIMAL(5,2) DEFAULT 10.00,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_order_items_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_order_items_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. order_status_history
CREATE TABLE `order_status_history` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `order_id` BIGINT NOT NULL,
    `status` VARCHAR(50) NOT NULL,
    `changed_by_user_id` BIGINT NULL,
    `remarks` VARCHAR(255) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_order_history_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. order_sourcing
CREATE TABLE `order_sourcing` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `order_id` BIGINT NOT NULL,
    `order_item_id` BIGINT NOT NULL,
    `supplier_id` INT NULL,
    `bazaar_location` VARCHAR(100) NOT NULL,
    `sourcing_status` ENUM('PENDING','PROCURED','UNAVAILABLE') DEFAULT 'PENDING',
    `procured_quantity` DECIMAL(12,2) NULL,
    `actual_procured_cost` DECIMAL(12,2) NULL,
    `procured_at` TIMESTAMP NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_order_sourcing_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_order_sourcing_item` FOREIGN KEY (`order_item_id`) REFERENCES `order_items` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_order_sourcing_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Group 7: Finance & Transactions
-- --------------------------------------------------------

-- 21. payments
CREATE TABLE `payments` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `order_id` BIGINT NOT NULL,
    `payment_method` ENUM('COD','BKASH','NAGAD') NOT NULL,
    `amount` DECIMAL(12,2) NOT NULL,
    `transaction_id` VARCHAR(100) NULL,
    `payment_status` ENUM('PENDING','PAID','FAILED','REFUNDED') DEFAULT 'PENDING',
    `received_by_user_id` BIGINT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_payments_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. refunds
CREATE TABLE `refunds` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `order_id` BIGINT NOT NULL,
    `payment_id` BIGINT NULL,
    `refund_amount` DECIMAL(12,2) NOT NULL,
    `reason` TEXT NOT NULL,
    `authorized_by_user_id` BIGINT NOT NULL,
    `status` ENUM('PENDING','COMPLETED','REJECTED') DEFAULT 'PENDING',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_refunds_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 23. expenses
CREATE TABLE `expenses` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `expense_category` VARCHAR(100) NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `amount` DECIMAL(12,2) NOT NULL,
    `expense_date` DATE NOT NULL,
    `created_by_user_id` BIGINT NULL,
    `notes` TEXT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 24. promotions
CREATE TABLE `promotions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `code` VARCHAR(50) NOT NULL UNIQUE,
    `discount_type` ENUM('FIXED','PERCENTAGE') NOT NULL,
    `discount_value` DECIMAL(12,2) NOT NULL,
    `min_spend` DECIMAL(12,2) DEFAULT 0.00,
    `max_discount` DECIMAL(12,2) NULL,
    `start_date` DATE NOT NULL,
    `end_date` DATE NOT NULL,
    `usage_limit` INT DEFAULT 100,
    `is_active` TINYINT(1) DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Group 8: Customer Engagement & System Security
-- --------------------------------------------------------

-- 25. product_reviews
CREATE TABLE `product_reviews` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `product_id` BIGINT NOT NULL,
    `user_id` BIGINT NOT NULL,
    `rating` TINYINT NOT NULL,
    `comment` TEXT NULL,
    `is_verified_purchase` TINYINT(1) DEFAULT 1,
    `is_approved` TINYINT(1) DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_reviews_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_reviews_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 26. notifications
CREATE TABLE `notifications` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT NOT NULL,
    `title_bn` VARCHAR(255) NOT NULL,
    `title_en` VARCHAR(255) NOT NULL,
    `message_bn` TEXT NOT NULL,
    `message_en` TEXT NOT NULL,
    `is_read` TINYINT(1) DEFAULT 0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_notifications_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 27. settings
CREATE TABLE `settings` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `setting_key` VARCHAR(100) NOT NULL UNIQUE,
    `setting_value` TEXT NULL,
    `description` VARCHAR(255) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 28. audit_logs
CREATE TABLE `audit_logs` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT NULL,
    `action` VARCHAR(100) NOT NULL,
    `ip_address` VARCHAR(45) NULL,
    `snapshot_data` JSON NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 29. idempotency_keys
CREATE TABLE `idempotency_keys` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `idempotency_key` VARCHAR(100) NOT NULL UNIQUE,
    `response_payload` JSON NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
