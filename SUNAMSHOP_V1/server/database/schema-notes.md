# SunamShop ERP — Database Schema (`sunamshop_db.sql`)

Single importable MySQL 8.0+ / MariaDB (`InnoDB`, `utf8mb4_unicode_ci`) file designed for **XAMPP phpMyAdmin**.

## Table Groups
1. **Tenancy, Auth & RBAC:** `businesses`, `business_locations`, `roles`, `permissions`, `role_has_permissions`, `users`, `personal_access_tokens`, `activity_logs`
2. **Contacts:** `customer_groups`, `contacts`
3. **Product Catalog:** `units`, `categories`, `brands`, `variation_templates`, `variation_template_values`, `warranties`, `selling_price_groups`, `tax_rates`, `products`, `product_variations`, `variations`, `variation_location_details`
4. **Transactions & Inventory:** `transactions`, `purchase_lines`, `transaction_sell_lines`, `stock_adjustment_lines`, `transaction_payments`, `cash_registers`, `cash_register_transactions`, `discounts`, `expense_categories`
5. **Settings & Templates:** `invoice_schemes`, `invoice_layouts`, `barcode_settings`, `notification_templates`, `business_settings`

## Default Seeded Credentials & Records
- **Admin Login:** `admin@sunamshop` / `admin@sunamshop` (Role: `Admin`)
- **Business:** `সুনামশপ` (`BS CODE: S066`, Currency: `BDT ৳`, Timezone: `Asia/Dhaka`, Stock Method: `FIFO`)
- **Location:** `সুনামশপ` (`BL0001`, `মঙ্গলকাটা বাজার, সুনামগঞ্জ সদর, সুনামগঞ্জ।`)
- **Roles:** `Admin` (`অ্যাডমিন` — full access) & `Cashier` (`ক্যাশিয়ার` — POS & Cash Register preset)
- **Permissions:** All 29 module permission groups seeded
- **Default Contact:** `Walk-In Customer` (`CO0001`)
- **Default Unit:** `Pieces` (`Pc(s)`, `allow_decimal = 0`)
- **Default Invoice Scheme & Layout:** `Default` (`Classic`)
