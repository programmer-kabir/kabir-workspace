-- Initial Seed Data for Sunamshop.com Investor & Fundraising Portal
USE `sunamshop_db`;

INSERT INTO `settings` (
  `id`,
  `target_amount`,
  `total_slots`,
  `per_slot_amount`,
  `bank_info`,
  `bkash_info`,
  `registration_status`
) VALUES (
  1,
  2000000.00,
  100,
  20000.00,
  '{"bank_name":"Update Bank Name","branch":"Sunamganj Branch","account_name":"Supplylink Bangladesh Ltd.","account_number":"0000-0000000000","routing_number":"000000000"}',
  '{"bkash_merchant":"01XXXXXXXXX","nagad_merchant":"01XXXXXXXXX","reference_note":"Use your NID last 4 digits as reference"}',
  'open'
)
ON DUPLICATE KEY UPDATE `id` = `id`;
