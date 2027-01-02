# `database/` — MySQL Schema & SQL Codebase Guide

> Complete microscopic reference for **`server/database/sunamshop_db.sql`** — the single source of truth for all **68 tables**, bootstrap seed rows, constraints, relationships, migrations, and safe SQL diagnostics.
>
> **Source file (do not duplicate):** [`server/database/sunamshop_db.sql`](../server/database/sunamshop_db.sql) (`96,457` bytes · `1,843` lines · `InnoDB` · `utf8mb4_unicode_ci`).

---

## 1. Snapshot & Compatibility Facts

| Property | Value |
| :--- | :--- |
| **Canonical File** | `server/database/sunamshop_db.sql` |
| **Engine / Charset** | `InnoDB` / `utf8mb4_unicode_ci` (MySQL 8.0+ / MariaDB compatible) |
| **Total Tables** | **`68`** (`CREATE TABLE`) |
| **Views / Triggers / `ALTER TABLE`** | `0` views, `0` triggers, `0` `ALTER TABLE` statements |
| **`LOCK TABLES` Statements** | `0` (safe for shared hosting / phpMyAdmin import without lock privilege errors) |
| **Bootstrap Seeded Tables** | `16` tables (`INSERT INTO`) — all remaining **`52`** transactional/catalog/investor/ledger tables start empty at `AUTO_INCREMENT = 1` |
| **Session Timezone** | Header imports in `+00:00`, runtime PHP `Database::connection()` executes `SET time_zone = '+06:00'` (`Asia/Dhaka`) |
| **JSON Columns** | Stored as `longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin` with `CHECK (json_valid(...))` on key config/meta columns |

---

## 2. Core Entity-Relationship Diagram

```mermaid
erDiagram
  businesses ||--o{ business_locations : "has branches"
  businesses ||--o{ users : "owns"
  businesses ||--o{ roles : "defines"
  users ||--o{ user_roles : "assigned"
  roles ||--o{ user_roles : "maps"
  roles ||--o{ role_has_permissions : "grants"
  permissions ||--o{ role_has_permissions : "mapped"
  users ||--o| staff_profiles : "staff meta"
  users ||--o{ personal_access_tokens : "sessions (admin/user)"
  users ||--o{ contacts : "linked via user_id"
  businesses ||--o{ products : "catalog"
  products ||--o{ variations : "SKUs (no product_variations tbl)"
  variations ||--o{ variation_location_details : "qty_available/branch"
  products ||--o{ combo_product_items : "bundle items"
  businesses ||--o{ transactions : "polymorphic docs"
  transactions ||--o{ purchase_lines : "lots & FIFO"
  transactions ||--o{ transaction_sell_lines : "sale items"
  transactions ||--o{ stock_adjustment_lines : "adj items"
  transactions ||--o{ expense_lines : "expense lines"
  transactions ||--o{ transaction_payments : "payments"
  payment_accounts ||--o{ account_transactions : "account ledger"
  account_transactions ||--o| cash_ledger : "1:1 sync"
  cash_ledger ||--o| cash_ledger : "reversal_of_id"
  coupons ||--o{ coupon_redemptions : "reserved/redeemed"
  contacts ||--o{ reward_credit_ledger : "credit ledger"
  investors ||--o| investor_kyc : "KYC docs"
  investors ||--o{ investor_payments : "share payments"
  investors ||--o{ investor_notes : "follow-ups"
  investor_profit_distributions ||--o{ investor_profit_payouts : "payouts"
```

---

## 3. Bootstrap Seed Data Included in `sunamshop_db.sql`

All `16` `INSERT INTO` tables in a clean import (the other `52` tables are empty with `AUTO_INCREMENT=1`):

| Seeded Table | Rows | Next `AUTO_INCREMENT` | Summary of Seeded Records |
| :--- | :-: | :-: | :--- |
| `businesses` | `1` | `2` | `id=1`, `business_code='S066'`, `name='সুনামশপ'`, `BDT` / `৳`, `Asia/Dhaka`, `accounting_method='fifo'`, `default_profit_percent=25.00`, `transaction_edit_days=30` |
| `business_locations` | `1` | `2` | `id=1`, `location_id='BL0001'`, `name='সুনামশপ'`, `মঙ্গলকাটা বাজার, সুনামগঞ্জ সদর, সুনামগঞ্জ।`, `auto_print=1`, `printer_type='browser'` |
| `business_settings` | `5` | `6` | Groups: `prefixes` (`PO`, `ST`, `SA`, `CN`, `EP`, `CO`, `PP`, `SP`, `BL`), `dashboard` (`stock_expiry_alert_days=30`), `system` (`theme_color='blue'`, `25`/page), `delivery_offer` (`৳ 50` default, free `৳ 1,000+`, `allow_coupon_stack_with_bxgy=true`), `reward_credit` (`enabled=true`, `৳ 100 = 1 cr`, `1 cr = ৳ 1`, `earn_trigger='paid_or_delivered'`, `exclude_delivery_from_earn=true`) |
| `roles` | `4` | `5` | `1`: `admin` (`অ্যাডমিন`, `is_system=1`), `2`: `cashier` (`ক্যাশিয়ার`), `3`: `investor` (`Investor`), `4`: `customer` (`কাস্টমার (Customer)`) |
| `permissions` | `60` | `88` | `60` permission keys across **`32`** unique `group_name` values |
| `role_has_permissions` | `61` | — | Default role-permission mappings |
| `users` | `2` | `3` | Bootstrap Admin account & Walk-In Customer identity *(password hash redacted in docs)* |
| `user_roles` | `2` | `3` | Role assignments for the 2 bootstrap users |
| `staff_profiles` | `1` | `2` | Staff profile record for bootstrap admin user |
| `contacts` | `1` | `2` | `CO0001` (`type='customer'`, `is_default=1`, linked to `user_id=2`) — Walk-In Customer |
| `units` | `2` | `3` | `Pieces` (`Pc(s)`, `allow_decimal=0`), `Pack` (`Pack`, `allow_decimal=0`) |
| `expense_categories` | `16` | `17` | Pre-seeded business expense categories (matching `phase13_expense_categories_seed.sql`) |
| `payment_accounts` | `4` | `5` | `1`: `Cash Drawer` (`CASH-001`), `2`: `bKash Merchant`, `3`: `Nagad Merchant`, `4`: `Islami Bank` |
| `invoice_schemes` | `1` | `2` | `Default` (`scheme_type='blank'`, `total_digits=4`, `is_default=1`) |
| `invoice_layouts` | `1` | `2` | `Default` (`design='classic'`, `is_default=1`) |
| `investor_settings` | `1` | — | `id=1` default share settings (`100` slots, `৳ 20,000`/slot, `৳ 2,000,000` target) |

---

## 4. Complete Schema Reference — All 68 Tables

> **Legend:** `PK` = Primary Key · `UQ` = Unique Key · `FK` = SQL Foreign Key constraint · `IDX` = Secondary Index · `GEN` = Generated Column.

### 4.1 Tenancy, Auth, RBAC & Audit (12 Tables)

| Table | PK / UQ / FK | Important Columns, Types & Enums |
| :--- | :--- | :--- |
| **`businesses`** | PK(`id`), UQ(`business_code`) | `name`, `start_date`, `currency_code` (`BDT`), `currency_symbol` (`৳`), `currency_symbol_placement` `enum('before','after')`, `time_zone` (`Asia/Dhaka`), `logo`, `fy_start_month`, `accounting_method` `enum('fifo','lifo','avco')`, `default_profit_percent`, `transaction_edit_days`, `date_format`, `time_format` `enum('12','24')`, `currency_precision`, `quantity_precision`, `is_active` |
| **`business_locations`** | PK(`id`), UQ(`business_id`,`location_id`), FK→`businesses` | `name`, `landmark`, `city`, `zip_code`, `state`, `country`, `mobile`, `alternate_number`, `email`, `website`, `invoice_scheme_id`, `invoice_layout_id`, `sale_invoice_layout_id`, `selling_price_group_id`, `default_payment_accounts` (JSON), `default_account_map`, `receipt_settings_json` (JSON), `custom_fields_json` (JSON), `is_active` |
| **`users`** | PK(`id`), UQ(`username`), FK→`businesses` | `prefix`, `first_name`, `middle_name`, `last_name`, `phone`, `email`, `password`, `language` (`bn`), `profile_photo`, `allow_login`, `is_active`, `failed_login_attempts`, `locked_until` |
| **`staff_profiles`** | PK(`id`), UQ(`user_id`) | `cmmsn_percent` (5,2), `max_sales_discount_percent` (5,2 nullable), `selected_contacts`, `location_ids_json`, `more_info_json`, `bank_details_json`, `hrm_details_json` *(note: stored here, NOT directly on `users`)* |
| **`roles`** | PK(`id`), UQ(`business_id`,`name`), FK→`businesses` | `name`, `display_name`, `is_system` (`1` locks admin role) |
| **`permissions`** | PK(`id`), UQ(`name`) | `group_name`, `label` |
| **`role_has_permissions`** | PK(`role_id`,`permission_id`), FK→`roles`, `permissions` | Pivot granting permissions to roles |
| **`user_roles`** | PK(`id`), UQ(`user_id`,`role_id`), IDX(`role_id`) | Multi-role pivot linking `users` ↔ `roles` |
| **`personal_access_tokens`** | PK(`id`), UQ(`token_hash`), FK→`users` | `token_hash` (`char(64)` SHA-256), `guard_scope` `enum('admin','user')`, `expires_at`, `last_used_at` |
| **`user_keyboard_shortcuts`** | PK(`id`), UQ(`user_id`,`action_key`) | `shortcut_key` (`varchar(40)`) |
| **`activity_logs`** | PK(`id`), IDX(`business_id`,`created_at`), FK→`businesses` | `user_id`, `subject_type`, `subject_id`, `action`, `description`, `properties_json` (JSON) |
| **`notifications`** | PK(`id`), IDX(`business_id`,`target_role`,`target_user_id`,`is_read`,`created_at`) | `target_role` `enum('admin','user')`, `target_user_id` (`NULL` = broadcast), `type`, `title_bn`, `title_en`, `message_bn`, `message_en`, `link`, `is_read` |

### 4.2 Settings & Templates (9 Tables)

| Table | PK / UQ / FK | Important Columns, Types & Enums |
| :--- | :--- | :--- |
| **`business_settings`** | PK(`id`), UQ(`business_id`,`setting_group`), FK→`businesses` | `setting_group` (`prefixes`, `dashboard`, `system`, `delivery_offer`, `reward_credit`, `cash_approval`, etc.), `settings_json` (JSON) |
| **`ai_settings`** | PK(`id`), UQ(`business_id`) | `provider` (`gemini`), `model_name` (`gemini-2.5-flash`), `api_key`, `is_enabled` |
| **`email_settings`** | PK(`id`), UQ(`business_id`) | `is_enabled`, `smtp_host`, `smtp_port`, `smtp_encryption` `enum('ssl','tls','none')`, `smtp_user`, `smtp_pass`, `from_name`, `from_email`, `portal_url` |
| **`email_logs`** | PK(`id`), IDX(`business_id`,`created_at`) | `recipient_email`, `subject`, `event_type`, `status` `enum('sent','failed','skipped')`, `error_message` |
| **`invoice_schemes`** | PK(`id`), FK→`businesses` | `name`, `scheme_type` `enum('blank','year')`, `prefix`, `start_number`, `invoice_count`, `total_digits`, `is_default` |
| **`invoice_layouts`** | PK(`id`), FK→`businesses` | `name`, `design` `enum('classic','elegant','detailed','columnize_taxes','slim','slim2')`, `header_text`, `footer_text`, `logo`, `show_logo`, `show_business_name`, `show_location_name`, `show_customer`, `show_payment_info`, `show_qr_code`, `settings_json` (JSON), `is_default` |
| **`barcode_settings`** | PK(`id`) | `business_id`, `name`, `description`, `width`, `height`, `paper_width`, `paper_height`, `top_margin`, `left_margin`, `row_distance`, `col_distance`, `stickers_in_one_row`, `stickers_in_one_sheet`, `is_continuous`, `is_default` |
| **`notification_templates`** | PK(`id`), UQ(`business_id`,`template_for`), FK→`businesses` | `sms_body`, `auto_send_sms`, `auto_send_authority`, `authority_numbers` |
| **`tax_rates`** | PK(`id`), FK→`businesses` | `name`, `amount` (8,4), `is_tax_group`, `for_tax_group`, `sub_tax_ids_json` (JSON) |

### 4.3 Catalog, Pricing & Reviews (13 Tables)

| Table | PK / UQ / FK | Important Columns, Types & Enums |
| :--- | :--- | :--- |
| **`categories`** | PK(`id`), FK→`businesses` | `name` *(bilingual convention: `বাংলা (English)`)*, `short_code`, `parent_id` (`0` = root), `category_type` (`product`), `description`, `image` |
| **`brands`** | PK(`id`), FK→`businesses` | `name`, `description`, `use_for_repair` |
| **`units`** | PK(`id`), FK→`businesses` | `actual_name`, `short_name`, `allow_decimal`, `base_unit_id`, `base_unit_multiplier` |
| **`warranties`** | PK(`id`), FK→`businesses` | `name`, `description`, `duration`, `duration_type` `enum('days','months','years')` |
| **`selling_price_groups`** | PK(`id`), FK→`businesses` | `name`, `description`, `is_active` |
| **`variation_templates`** | PK(`id`), FK→`businesses` | `name` |
| **`variation_template_values`** | PK(`id`), FK→`variation_templates` | `name` |
| **`products`** | PK(`id`), UQ(`business_id`,`sku`), FK→`businesses` | `name`, `name_en`, `type` `enum('single','variable','combo')`, `unit_id`, `sub_unit_ids`, `brand_id`, `category_id`, `sub_category_id`, `tax_id`, `tax_type` `enum('inclusive','exclusive')`, `enable_stock`, `enable_imei`, `alert_quantity`, `sku`, `barcode_type` (`C128`), `weight`, `rack`, `row_pos`, `position`, `expiry_period`, `expiry_period_type`, `warranty_id`, `not_for_selling`, `image`, `brochure_path`, `description`, `description_en`, `custom_fields_json` (JSON), `is_inactive` |
| **`variations`** | PK(`id`), FK→`products` | `product_id`, `name` (`DUMMY` for single), `sub_sku`, `default_purchase_price`, `dpp_inc_tax`, `profit_percent`, `default_sell_price`, `sell_price_inc_tax` |
| **`variation_location_details`** | PK(`id`), UQ(`variation_id`,`location_id`), FK→`business_locations`, `variations` | `product_id`, `qty_available` (18,4) — authoritative per-branch live stock |
| **`variation_group_prices`** | PK(`id`), UQ(`variation_id`,`price_group_id`), FK→`selling_price_groups`, `variations` | `price_inc_tax` (18,4) |
| **`combo_product_items`** | PK(`id`), IDX(`business_id`,`product_id`), IDX(`component_variation_id`) | `product_id`, `component_product_id`, `component_variation_id`, `quantity` (12,4) |
| **`product_reviews`** | PK(`id`), UQ(`business_id`,`product_id`,`user_id`), IDX(`business_id`,`product_id`,`created_at`) | `reviewer_name`, `rating` (tinyint default `5`), `comment` |

### 4.4 Contacts (3 Tables)

| Table | PK / UQ / FK | Important Columns, Types & Enums |
| :--- | :--- | :--- |
| **`customer_groups`** | PK(`id`), FK→`businesses` | `name`, `amount` (8,2), `price_calculation_type` `enum('percentage','selling_price_group')`, `selling_price_group_id` |
| **`contacts`** | PK(`id`), UQ(`business_id`,`contact_id`), IDX(`user_id`), FK→`businesses` | `user_id`, `type` `enum('supplier','customer','both')`, `contact_kind` `enum('individual','business')`, `contact_id` (`CO0001`), `supplier_business_name`, `tax_number`, `pay_term_number`, `pay_term_type` `enum('days','months')`, `credit_limit`, `opening_balance`, `advance_balance`, **`reward_credit_balance`**, **`reward_credit_enabled`**, `customer_group_id`, address fields, `custom_fields_json` (JSON), `assigned_to_json`, `is_active`, `is_default` |
| **`contact_documents`** | PK(`id`), IDX(`business_id`,`contact_id`) | `title`, `note`, `file_path`, `file_name`, `created_by` |

### 4.5 Purchases, Sales, Stock, Expenses & Cash Registers (9 Tables)

| Table | PK / UQ / FK | Important Columns, Types & Enums |
| :--- | :--- | :--- |
| **`transactions`** | PK(`id`), IDX(`business_id`,`type`,`transaction_date`), IDX(`business_id`,`coupon_id`), FK→`businesses` | Polymorphic core table: `type` `enum('purchase','purchase_return','sell','sell_return','stock_transfer','stock_adjustment','expense','opening_stock')`, `sub_type`, `status`, `payment_status` `enum('paid','due','partial')`, `contact_id`, `invoice_no`, `ref_no`, `return_parent_id`, `transfer_parent_id`, `transaction_date`, `total_before_tax`, `tax_id`, `tax_amount`, `discount_type`, `discount_amount`, `coupon_id`, `coupon_code`, `investor_discount_percent`, `investor_discount_amount`, `shipping_charges`, `free_shipping_applied`, `offer_meta_json` (JSON), `shipping_status`, `additional_expense_amount`, `final_total`, `reward_credits_earned`, `reward_credits_redeemed`, `reward_credit_discount`, `total_amount_recovered`, `adjustment_type` `enum('normal','abnormal')`, `expense_category_id`, `expense_sub_category_id`, recurring fields, `commission_agent`, `is_suspended`, `is_direct_sale`, `document`, `import_batch`, `selling_price_group_id`, `created_by` |
| **`purchase_lines`** | PK(`id`), FK→`transactions` | `product_id`, `variation_id`, `quantity`, `quantity_sold`, `quantity_adjusted`, `quantity_returned`, `purchase_price`, `purchase_price_inc_tax`, `lot_number`, `exp_date` (FIFO source lots) |
| **`transaction_sell_lines`** | PK(`id`), FK→`transactions` | `product_id`, `variation_id`, `quantity`, `quantity_returned`, `unit_price_before_discount`, `unit_price`, `line_discount_type`, `line_discount_amount`, `unit_price_inc_tax`, `tax_id`, `item_tax`, `sell_line_note` (tags BXGY free gifts) |
| **`stock_adjustment_lines`** | PK(`id`), FK→`transactions` | `product_id`, `variation_id`, `quantity`, `unit_price` |
| **`transaction_payments`** | PK(`id`), IDX(`account_id`), FK→`businesses` | `transaction_id`, `contact_id`, `amount`, `method` (`cash`, `bkash`, `nagad`, etc.), `account_id`, `payment_ref_no`, `paid_on`, `note`, `is_return`, `created_by` |
| **`expense_categories`** | PK(`id`), FK→`businesses` | `name`, `code`, `parent_id` |
| **`expense_lines`** | PK(`id`), FK→`transactions` | `expense_category_id`, `sub_category_id`, `note`, `amount` |
| **`cash_registers`** | PK(`id`), FK→`businesses` | `location_id`, `user_id`, `status` `enum('open','close')`, `closing_amount`, `closed_at`, `closing_note` |
| **`cash_register_transactions`** | PK(`id`), FK→`cash_registers` | `amount`, `pay_method`, `type` `enum('credit','debit')`, `transaction_type` `enum('initial','sell','refund','expense')`, `transaction_id` |

### 4.6 Offers, Reward Credits, Cart & Wishlist (7 Tables)

| Table | PK / UQ / FK | Important Columns, Types & Enums |
| :--- | :--- | :--- |
| **`discounts`** | PK(`id`), FK→`businesses` | `name`, `product_ids_json` (JSON), `brand_id`, `category_id`, `location_id`, `priority`, `discount_type` `enum('fixed','percentage')`, `discount_amount`, `starts_at`, `ends_at`, `is_active`, `spg`, `applicable_in_cg` |
| **`coupons`** | PK(`id`), UQ(`business_id`,`code`), IDX(`business_id`,`is_active`,`starts_at`,`ends_at`) | `title_bn`, `title_en`, `discount_type` `enum('percentage','fixed','free_shipping')`, `discount_value`, `max_discount_amount`, `min_order_amount`, `usage_limit_total`, `usage_limit_per_user`, `used_count`, `first_order_only`, `applies_to_type` `enum('all','category','product')`, `applies_to_ids_json` (JSON), `starts_at`, `ends_at`, `is_active` |
| **`coupon_redemptions`** | PK(`id`), UQ(`coupon_id`,`transaction_id`) | `user_id`, `contact_id`, `coupon_code`, `discount_amount`, `free_shipping_applied`, `status` `enum('reserved','redeemed','released')` |
| **`bxgy_offers`** | PK(`id`), IDX(`business_id`,`is_active`,`priority`,`starts_at`,`ends_at`) | `name_bn`, `name_en`, `buy_scope` `enum('product','variation','category')`, `buy_target_id`, `buy_qty`, `get_mode` `enum('same_item','specific_variation')`, `get_product_id`, `get_variation_id`, `get_qty`, `max_gift_qty_per_order`, `priority`, `starts_at`, `ends_at`, `is_active` |
| **`reward_credit_ledger`** | PK(`id`), UQ(`business_id`,`idempotency_key`) | `contact_id`, `user_id`, `transaction_id`, `entry_type` `enum('earn','redeem','refund_redeem','reverse_earn','manual_add','manual_deduct','expire')`, `credits`, `remaining_credits`, `taka_value`, `balance_after`, `idempotency_key`, `note`, `expires_at`, `created_by` |
| **`user_carts`** | PK(`id`), UQ(`business_id`,`user_id`,`product_id`), UQ(`business_id`,`guest_token`,`product_id`) | `user_id`, `guest_token`, `product_id`, `quantity` (14,3) |
| **`user_wishlists`** | PK(`id`), UQ(`business_id`,`user_id`,`product_id`) | `user_id`, `product_id` |

### 4.7 Payment Accounts & Master Cashbook (6 Tables)

| Table | PK / UQ / FK | Important Columns, Types & Enums |
| :--- | :--- | :--- |
| **`account_types`** | PK(`id`), IDX(`business_id`,`parent_account_type_id`) | `name`, `parent_account_type_id` |
| **`payment_accounts`** | PK(`id`), IDX(`business_id`,`is_closed`), IDX(`account_type_id`) | `name`, `account_number`, `account_type_id`, `opening_balance`, `account_details_json`, `note`, `is_closed`, `created_by` |
| **`account_transactions`** | PK(`id`), IDX(`business_id`,`account_id`,`operation_date`) | `account_id`, `transaction_id`, `transaction_payment_id`, `type` `enum('debit','credit')`, `sub_type` (`payment`), `amount`, `operation_date`, `note`, `transfer_transaction_id`, `created_by` |
| **`cash_ledger`** | PK(`id`), UQ(`business_id`,`source_key`), UQ(`account_tx_id`), UQ(`reversal_of_id`) | `direction` `enum('in','out')`, `category`, `account_id`, `account_tx_id`, `reversal_of_id`, `reversed_by_id`, `transfer_group_uuid` (`char(36)`), `transaction_id`, `transaction_payment_id`, `source_key`, `source_ref`, `party_type`, `party_id`, `party_name`, `party_phone`, `amount`, `fee_amount`, `fee_mode`, `entry_date`, `due_date`, `payment_method`, `note`, `receipt_file`, `approval_status` `enum('pending','approved','rejected','cancelled')`, `created_by`, `approved_by`, `approved_at`, `reject_reason` |
| **`cash_closings`** | PK(`id`), UQ(`business_id`,`account_id`,`closing_date`) | `system_balance`, `physical_balance`, `variance`, `denominations_json`, `status` `enum('pending','approved','rejected')`, `note`, `submitted_by`, `approved_by`, `approved_at` |
| **`cash_recurring_bills`** | PK(`id`), IDX(`business_id`,`is_active`,`due_day`) | `location_id`, `expense_category_id`, `account_id`, `title`, `default_amount`, `due_day`, `party_name`, `note`, `is_active`, `last_paid_month` (`char(7)`), `last_tx_id`, `created_by` |

### 4.8 Investors & Profit Distribution (9 Tables)

| Table | PK / UQ / FK | Important Columns, Types & Enums |
| :--- | :--- | :--- |
| **`investor_settings`** | PK(`id`) | `target_amount` (`2000000.00`), `total_slots` (`100`), `per_slot_amount` (`20000.00`), `daily_lead_target` (`10`), `bank_info`, `bkash_info`, `registration_status` `enum('open','closed')`, `site_content` |
| **`investors`** | PK(`id`), UQ(`slot_number`), UQ(`slot_code`), FK→`users` (`added_by_admin_id`, `approved_by`) | `user_id`, `slot_number`, `slot_code` (`SSM-001`), `guardian_name`, `address`, `source` `enum('website','admin')`, `status` `enum('lead','pending','approved','rejected','expired')`, `reject_reason`, `expires_at`, `approved_at`, `rejected_at` |
| **`investor_kyc`** | PK(`id`), UQ(`investor_id`), IDX(`nid_number`) | `nid_number`, `nid_front`, `nid_back`, `signature_file`, `nominee_name`, `nominee_relation`, `nominee_nid_phone`, `verification_hash` (`char(64)`) |
| **`investor_payments`** | PK(`id`), UQ(`active_tx_id`), FK→`investors`, `users` | `amount`, `payment_method` `enum('bank_transfer','bank_deposit','bkash','nagad','cash')`, `bank_name`, `transaction_id`, **`active_tx_id` (GEN STORED)** *(enforces uniqueness only while `pending_verification`/`verified`)*, `slip_file`, `payment_status` `enum('pending_verification','verified','rejected','expired','refunded')`, `verified_by`, `verified_at`, `refund_note` |
| **`investor_notes`** | PK(`id`), FK→`investors`, `users` | `note_type` `enum('note','call','face_to_face','callback')`, `call_outcome` `enum('none','interested','busy','no_answer','will_pay','not_interested')`, `note_text`, `callback_at` |
| **`investor_audit_logs`** | PK(`id`), FK→`users`, `investors` | `action`, `target_investor_id`, `details`, `ip_address` |
| **`investor_profit_distributions`** | PK(`id`) | `business_id`, `start_date`, `end_date`, `net_profit`, `phase`, `fixed_pct` (`50.00`), `shopper_pct` (`30.00`), `company_pct` (`20.00`), `investor_pool`, `company_share`, `note`, `created_by` |
| **`investor_profit_payouts`** | PK(`id`), IDX(`distribution_id`), IDX(`investor_id`) | `slot_code`, `full_name`, `phone`, `shopping_amount`, `fixed_amount`, `shopper_bonus`, `total_amount`, `status` `enum('pending','paid')`, `paid_at` |
| **`investor_rate_limits`** | PK(`id`), UQ(`ip_address`,`action_key`) | `attempts`, `window_start` |

---

## 5. Schema Gotchas for Developers & AI Agents

1. **No `product_variations` table:** Unlike Laravel UltimatePOS, `variations.product_id` links directly to `products.id`.
2. **Staff profile columns live in `staff_profiles`:** `cmmsn_percent`, `max_sales_discount_percent`, `location_ids_json`, `bank_details_json`, and `hrm_details_json` are **not** on `users` — always `LEFT JOIN staff_profiles sp ON sp.user_id = u.id` (as `UserModel::findById()` does). Note that older `server/database/USERS_INVESTORS_README.md` still shows pre-split columns.
3. **Investor KYC is split into `investor_kyc`:** `nid_number`, `nid_front`, `nid_back`, `signature_file`, `nominee_*`, and `verification_hash` live in `investor_kyc`, not `investors`.
4. **Generated Unique Column (`investor_payments.active_tx_id`):** Upper-cases & trims `transaction_id` only when status is `pending_verification` or `verified`. Rejected/expired/refunded rows evaluate to `NULL`, allowing the same `transaction_id` to be resubmitted safely.
5. **App-Layer Integrity on Newer Tables:** Tables without SQL `FOREIGN KEY` constraints (`account_transactions`, `cash_ledger`, `reward_credit_ledger`, `user_carts`, `user_wishlists`, `coupons`, `coupon_redemptions`, `bxgy_offers`, `combo_product_items`, `investor_kyc`, `investor_profit_*`) rely on PHP service transactions (`Database::transaction()`). Never run raw ad-hoc `DELETE` on `transactions` or `account_transactions`—use the API or Master Cashbook `Reversal` instead.
6. **Idempotency Keys:** `reward_credit_ledger` uses `UNIQUE(business_id, idempotency_key)` and `cash_ledger` uses `UNIQUE(business_id, source_key)` / `UNIQUE(account_tx_id)` / `UNIQUE(reversal_of_id)` to prevent double-earning or double-posting.

---

## 6. Migrations & Seed Scripts (`server/database/`)

> Fresh deployments only need **`server/database/sunamshop_db.sql`** — all migrations below are already folded into it! Keep them for historical reference or upgrading older DB snapshots:

- `migrations/phase2_products.sql` (`1,684 B`)
- `migrations/phase3_contacts.sql` (`1,587 B`)
- `migrations/phase5_accounts.sql` (`2,745 B`)
- `migrations/phase7_offers.sql` (`5,555 B`)
- `migrations/phase8_reward_credits.sql` (`3,531 B`)
- `migrations/phase9_cash_ledger.sql` (`6,037 B`)
- `migrations/phase10_cash_safety.sql` (`2,177 B`)
- `migrations/phase11_cash_ops.sql` (`1,808 B`)
- `migrations/phase12_cash_recurring.sql` (`1,300 B`)
- `migrations/phase13_expense_categories_seed.sql` (`2,416 B`)
- `migrations/phase14_category_images.sql` (`589 B`)
- `migrations/phase15_cart_wishlist.sql` (`1,401 B`)
- `migrations/product_reviews.sql` (`897 B`)
- **Local/Demo PHP Seeders (never run on production):** `november_2026/seed_november_2026.php`, `seed_dec_16_18_2026.php`, `seed_demo_15days.php`, `seed_drafts_quotations.php`, `seed_low_stock_demo.php`.

---

## 7. Handy Read-Only Diagnostic Queries

```sql
-- 1. Live payment account balances (opening + credits - debits)
SELECT pa.id, pa.name,
       pa.opening_balance
       + COALESCE(SUM(CASE WHEN atx.type = 'credit' THEN atx.amount ELSE -atx.amount END), 0) AS live_balance
FROM payment_accounts pa
LEFT JOIN account_transactions atx ON atx.account_id = pa.id
WHERE pa.business_id = 1
GROUP BY pa.id, pa.name, pa.opening_balance;

-- 2. Compare branch stock vs received FIFO remaining purchase_lines (use Stock Repair for transfer-aware rebuild)
SELECT vld.variation_id, vld.location_id, vld.qty_available,
       COALESCE(f.fifo_remaining, 0) AS fifo_remaining
FROM variation_location_details vld
LEFT JOIN (
  SELECT pl.variation_id, t.location_id,
         SUM(pl.quantity - pl.quantity_sold - pl.quantity_adjusted - pl.quantity_returned) AS fifo_remaining
  FROM purchase_lines pl
  INNER JOIN transactions t ON t.id = pl.transaction_id
  WHERE t.type IN ('purchase', 'opening_stock')
    AND (t.type = 'opening_stock' OR t.status = 'received')
  GROUP BY pl.variation_id, t.location_id
) f ON f.variation_id = vld.variation_id AND f.location_id = vld.location_id
WHERE ABS(vld.qty_available - COALESCE(f.fifo_remaining, 0)) > 0.001;

-- 3. Active closed-date locks per cash account
SELECT account_id, MAX(closing_date) AS locked_through
FROM cash_closings
WHERE business_id = 1 AND status = 'approved'
GROUP BY account_id;

-- 4. Active investors with missing KYC documents
SELECT i.slot_code, u.first_name, u.phone, k.nid_number, k.signature_file
FROM investors i
INNER JOIN users u ON u.id = i.user_id
LEFT JOIN investor_kyc k ON k.investor_id = i.id
WHERE i.status = 'approved'
  AND (k.id IS NULL OR k.nid_number = '' OR k.nid_front = '' OR k.signature_file = '');
```
