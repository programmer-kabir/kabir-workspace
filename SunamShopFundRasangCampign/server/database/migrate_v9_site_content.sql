-- Migration v9: Editable public landing page & banner copy in settings.site_content
-- Select your target database (e.g. u647959341_sunamshop_db) in phpMyAdmin before running.

ALTER TABLE `settings`
  ADD COLUMN `site_content` LONGTEXT NULL DEFAULT NULL AFTER `registration_status`;
