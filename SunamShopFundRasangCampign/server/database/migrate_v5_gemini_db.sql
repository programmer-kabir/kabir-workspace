-- Add Gemini API Key & Model columns to settings table
USE `sunamshop_fundraising`;

ALTER TABLE `settings`
  ADD COLUMN `gemini_api_key` VARCHAR(255) NOT NULL DEFAULT '' AFTER `bkash_info`,
  ADD COLUMN `gemini_model` VARCHAR(80) NOT NULL DEFAULT 'gemini-3.5-flash-lite' AFTER `gemini_api_key`;
