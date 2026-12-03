-- Migration v8: Store optional investor photo during confirmation / KYC
-- Select your target database (e.g. u647959341_sunamshop_db) in phpMyAdmin before running.

ALTER TABLE `investors`
  ADD COLUMN `investor_photo` VARCHAR(255) NOT NULL DEFAULT '' AFTER `nid_back`;
