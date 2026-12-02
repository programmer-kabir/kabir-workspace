-- Migration v6: Call Back, Investor Notes, Daily Progress, Normal Admin Report & Daily Base Target (10)
USE `sunamshop_fundraising`;

SET NAMES utf8mb4;
SET time_zone = '+06:00';

-- 1. Per-admin optional daily target override (NULL uses settings.daily_lead_target)
ALTER TABLE `admins`
  ADD COLUMN `daily_target` SMALLINT UNSIGNED NULL DEFAULT NULL AFTER `is_active`;

-- 2. Global base daily lead target (default 10)
ALTER TABLE `settings`
  ADD COLUMN `daily_lead_target` SMALLINT UNSIGNED NOT NULL DEFAULT 10 AFTER `per_slot_amount`;

-- 3. Callback & note summary columns + performance indexes on investors
ALTER TABLE `investors`
  ADD COLUMN `callback_at` DATETIME NULL DEFAULT NULL AFTER `lead_note`,
  ADD COLUMN `callback_status` ENUM('none', 'scheduled', 'done', 'cancelled') NOT NULL DEFAULT 'none' AFTER `callback_at`,
  ADD COLUMN `last_contacted_at` DATETIME NULL DEFAULT NULL AFTER `callback_status`,
  ADD COLUMN `last_note_preview` VARCHAR(255) NOT NULL DEFAULT '' AFTER `last_contacted_at`,
  ADD COLUMN `notes_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER `last_note_preview`,
  ADD KEY `idx_investors_callback` (`callback_status`, `callback_at`),
  ADD KEY `idx_investors_created_status` (`created_at`, `status`),
  ADD KEY `idx_investors_approved_at` (`approved_at`),
  ADD KEY `idx_investors_notes_count` (`notes_count`);

-- 4. Append-only Investor Notes & Call/Callback History
CREATE TABLE IF NOT EXISTS `investor_notes` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `investor_id` INT UNSIGNED NOT NULL,
  `admin_id` INT UNSIGNED NULL DEFAULT NULL,
  `note_type` ENUM('note', 'call', 'callback') NOT NULL DEFAULT 'note',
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

-- 5. Backfill existing non-empty investors.lead_note entries into investor_notes
INSERT INTO `investor_notes` (`investor_id`, `admin_id`, `note_type`, `call_outcome`, `note_text`, `created_at`)
SELECT i.`id`, i.`added_by_admin_id`, 'note', 'none', TRIM(i.`lead_note`), i.`created_at`
FROM `investors` i
WHERE i.`lead_note` IS NOT NULL AND TRIM(i.`lead_note`) <> ''
  AND NOT EXISTS (SELECT 1 FROM `investor_notes` n WHERE n.`investor_id` = i.`id`);

UPDATE `investors` i
LEFT JOIN (
  SELECT n.`investor_id`,
         COUNT(*) AS cnt,
         SUBSTRING_INDEX(GROUP_CONCAT(n.`note_text` ORDER BY n.`id` DESC SEPARATOR '\n'), '\n', 1) AS latest_txt
  FROM `investor_notes` n
  GROUP BY n.`investor_id`
) agg ON agg.`investor_id` = i.`id`
SET i.`notes_count` = COALESCE(agg.`cnt`, 0),
    i.`last_note_preview` = LEFT(TRIM(REPLACE(REPLACE(COALESCE(agg.`latest_txt`, ''), '\r', ' '), '\n', ' ')), 240);
