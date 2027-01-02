# `users`, `user_roles` & `investors` Tables — Updated Schema (`sunamshop_db`)

## 1. `users` (Single Identity)
| Field | Type | Null | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | NO | PRI | NULL | auto_increment |
| `business_id` | `bigint(20) unsigned` | NO | MUL | NULL | |
| `prefix` | `varchar(20)` | YES | | NULL | |
| `first_name` | `varchar(100)` | NO | | NULL | |
| `last_name` | `varchar(100)` | YES | | NULL | |
| `username` | `varchar(150)` | NO | UNI | NULL | |
| `phone` | `varchar(20)` | YES | | NULL | |
| `email` | `varchar(191)` | YES | | NULL | |
| `password` | `varchar(255)` | NO | | NULL | |
| `language` | `varchar(10)` | NO | | bn | |
| `profile_photo` | `varchar(255)` | YES | | NULL | |
| `allow_login` | `tinyint(1)` | NO | | 1 | |
| `is_active` | `tinyint(1)` | NO | | 1 | |
| `failed_login_attempts` | `tinyint(3) unsigned` | NO | | 0 | |
| `locked_until` | `datetime` | YES | | NULL | |
| `cmmsn_percent` | `decimal(5,2)` | NO | | 0.00 | |
| `max_sales_discount_percent` | `decimal(5,2)` | YES | | NULL | |
| `selected_contacts` | `tinyint(1)` | NO | | 0 | |
| `location_ids_json` | `longtext` | YES | | NULL | |
| `more_info_json` | `longtext` | YES | | NULL | |
| `bank_details_json` | `longtext` | YES | | NULL | |
| `hrm_details_json` | `longtext` | YES | | NULL | |
| `created_at` | `timestamp` | YES | | current_timestamp() | |
| `updated_at` | `timestamp` | YES | | current_timestamp() | on update current_timestamp() |

---

## 2. `user_roles` (Multi-Role Pivot)
| Field | Type | Null | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | NO | PRI | NULL | auto_increment |
| `user_id` | `bigint(20) unsigned` | NO | MUL | NULL | |
| `role_id` | `bigint(20) unsigned` | NO | MUL | NULL | |
| `created_at` | `timestamp` | YES | | current_timestamp() | |

---

## 3. `investors` (Investor Extension)
| Field | Type | Null | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | NO | PRI | NULL | auto_increment |
| `user_id` | `bigint(20) unsigned` | YES | | NULL | |
| `slot_number` | `tinyint(3) unsigned` | YES | UNI | NULL | |
| `slot_code` | `varchar(12)` | YES | UNI | NULL | |
| `guardian_name` | `varchar(150)` | NO | | | |
| `address` | `text` | NO | | NULL | |
| `lead_note` | `text` | YES | | NULL | |
| `callback_at` | `datetime` | YES | | NULL | |
| `callback_status` | `enum('none','scheduled','done','cancelled')` | NO | | none | |
| `last_contacted_at` | `datetime` | YES | | NULL | |
| `last_note_preview` | `varchar(255)` | NO | | | |
| `notes_count` | `smallint(5) unsigned` | NO | | 0 | |
| `source` | `enum('website','admin')` | NO | | website | |
| `added_by_admin_id` | `bigint(20) unsigned` | YES | MUL | NULL | |
| `nid_number` | `varchar(25)` | NO | | | |
| `nid_front` | `varchar(255)` | NO | | | |
| `nid_back` | `varchar(255)` | NO | | | |
| `nominee_name` | `varchar(150)` | NO | | | |
| `nominee_relation` | `varchar(80)` | NO | | | |
| `nominee_nid_phone` | `varchar(40)` | NO | | | |
| `signature_file` | `varchar(255)` | NO | | | |
| `verification_hash` | `char(64)` | YES | | NULL | |
| `ip_address` | `varchar(45)` | NO | | 127.0.0.1 | |
| `status` | `enum('lead','pending','approved','rejected','expired')` | NO | MUL | lead | |
| `active_nid` | `varchar(25)` | YES | UNI | NULL | STORED GENERATED |
| `reject_reason` | `text` | YES | | NULL | |
| `approved_by` | `bigint(20) unsigned` | YES | MUL | NULL | |
| `expires_at` | `datetime` | NO | | NULL | |
| `created_at` | `datetime` | NO | | current_timestamp() | |
| `updated_at` | `datetime` | NO | | current_timestamp() | on update current_timestamp() |
| `approved_at` | `datetime` | YES | | NULL | |
| `rejected_at` | `datetime` | YES | | NULL | |
