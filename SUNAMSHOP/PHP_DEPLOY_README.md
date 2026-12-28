# SunamShop ERP — Modified PHP & SQL Files (Hostinger Deploy Guide)

এই ফাইলে এই সেশনে (Profit Distribution, Company Agreement, এবং **Phase 1–4**) যতগুলো **SQL Migration** এবং **PHP ফাইল** নতুন তৈরি বা এডিট করা হয়েছে, তার সম্পূর্ণ চেকলিস্ট ও আপলোড অর্ডার দেওয়া আছে।

---

## ডিপ্লয় করার সঠিক ক্রম (Upload Order)

### ধাপ ১: phpMyAdmin-এ SQL Migration চালান (একবার, PHP আপলোডের আগে!)
> যদি আগেই চালানো হয়ে থাকে, তাহলে আবার চালানোর দরকার নেই।

- [ ] `server/database/migrations/phase2_products.sql` — `products` টেবিলে ৯টি নতুন কলাম (`sub_unit_ids`, `enable_imei`, `weight`, `rack`, `row_pos`, `position`, `expiry_period`, `expiry_period_type`, `brochure_path`) এবং `combo_product_items` টেবিল যোগ করে।
- [ ] `server/database/migrations/phase3_contacts.sql` — `contacts` টেবিলে ৯টি নতুন কলাম (`contact_kind`, `alternate_number`, `landline`, `dob`, `crm_source`, `life_stage`, `shipping_address`, `assigned_to_json`, `is_active`) এবং `contact_documents` টেবিল যোগ করে।
- [ ] `server/database/migrations/phase5_accounts.sql` — `account_types`, `payment_accounts`, `account_transactions` টেবিল এবং `transaction_payments.account_id` + `business_locations.default_account_map` কলাম যোগ করে।
- [ ] `server/database/migrations/product_reviews.sql` *(NEW)* — User Portal প্রোডাক্ট রেটিং ও রিভিউয়ের জন্য `product_reviews` টেবিল তৈরি করে।

*(Phase 1 ও Phase 4-এর জন্য কোনো নতুন SQL Migration লাগবে না।)*

---

### ধাপ ২: Core Services (`api.sunamshop.com/core/Services/`) — ৫টি ফাইল
- [ ] `server/core/Services/BusinessRules.php` — Phase 4 + Polish: শেয়ার্ড `tryNormalizeDateTime()` ও `normalizeDateTime()` (`datetime-local` `YYYY-MM-DDTHH:mm` → MySQL `DATETIME`)।
- [ ] `server/core/Services/CatalogCrud.php` — Phase 2 QA: `units`-এ `base_unit_id` ownership/self-ref চেক + শেয়ার্ড `ImageService::publicRoot()`।
- [ ] `server/core/Services/ImageService.php` — Phase 2/3 QA: `publicRoot()` public static + `deleteRelativeFile()` (path traversal সুরক্ষাসহ)।
- [ ] `server/core/Services/InvestorService.php` — Phase 1 QA: কার্ড ইমেজে পুরোনো `2% LIFETIME DISCOUNT` লেখা সরানো।
- [ ] `server/core/Services/SalesService.php` — Phase 1–4 + Polish: `INVESTOR_DISCOUNT_PERCENT = 0.0`, combo প্রোডাক্ট বিক্রিতে কম্পোনেন্ট স্টক ডিডাকশন, `?int $transactionId` on `recordRegisterMovement`, inactive customer ব্লক (`$existingId`), `normalizeDateTime()`, এবং নন-নেগেটিভ `item_tax` ফলব্যাক।

---

### ধাপ ৩: Templates (`api.sunamshop.com/templates/`) — ৪টি ফাইল
- [ ] `server/templates/card_pdf.php` — Phase 1 QA: PDF কার্ডে `2%` ফ্ল্যাট ডিসকাউন্ট লেখা সরানো।
- [ ] `server/templates/certificate.php` — Final QA: সার্টিফিকেটে `২% বাজার ডিসকাউন্ট` লেখা সরানো।
- [ ] `server/templates/contract_bn.php` — Final QA: বাংলা চুক্তিপত্রে ধারা ৯ অনুযায়ী `ফ্ল্যাট ডিসকাউন্ট নেই` আপডেট।
- [ ] `server/templates/contract_en.php` — Phase 1 QA: চুক্তিপত্রে ধারা ৯ অনুযায়ী `No Flat Discount Policy` আপডেট।

---

### ধাপ ৪: Investors & Settings — ৩টি ফাইল
- [ ] `server/api/V1/Admin/investors/agreement.php` *(NEW)* — প্রাইভেট `private_storage/agreements/company-agreement.pdf` view/download/replace API।
- [ ] `server/api/V1/Admin/investors/profit-distribution.php` — `i.contact_id` SQL ক্র্যাশ ফিক্স, `COALESCE(u.phone,'')`, `CREATE TABLE` DDL রিমুভ, নেট প্রফিট ব্রেকডাউন, `FOR UPDATE` লক, `business_id` স্কোপিং, `mark_paid` অডিট ও নোটিফিকেশন।
- [ ] `server/api/V1/Admin/settings/roles.php` — `agreement.view` ও `agreement.manage` পারমিশন সিডিং।

> নোট: `private_storage/agreements/company-agreement.pdf` ফাইলটি Hostinger-এ আগে থেকেই আপলোড করা থাকলে পুনরায় আপলোডের প্রয়োজন নেই।

---

### ধাপ ৫: Products (`api.sunamshop.com/api/V1/Admin/products/`) — ১১টি ফাইল
- [ ] `server/api/V1/Admin/products/create.php` — Phase 2 + QA: অতিরিক্ত কলাম, brochure আপলোড (`ImageService::publicRoot()`), combo dedupe/self-ref/tenant চেক।
- [ ] `server/api/V1/Admin/products/update.php` — Phase 2 + QA: `barcode_type`, `custom_fields` merge, brochure replace/remove ও unlink, combo চেক, `AND business_id = :biz`।
- [ ] `server/api/V1/Admin/products/show.php` — Phase 2: নতুন প্রোডাক্ট কলাম ও `combo_items` রিটার্ন।
- [ ] `server/api/V1/Admin/products/list.php` — Phase 2: `tax_id`, `active_state`, `not_for_selling` ফিল্টার।
- [ ] `server/api/V1/Admin/products/labels.php` — Phase 2: `lot_number` সাপোর্ট ও `business_id` স্কোপিং।
- [ ] `server/api/V1/Admin/products/delete.php` — Phase 2 + QA: `combo_product_items`, প্রোডাক্ট ফোল্ডার ও brochure ফাইল ডিলিট।
- [ ] `server/api/V1/Admin/products/bulk-action.php` — Phase 2 QA: bulk delete-এ `combo_product_items` ও brochure ফাইল ক্লিনআপ।
- [ ] `server/api/V1/Admin/products/delete-all.php` — Phase 2 QA: delete-all-এ `combo_product_items` ও brochure ফাইল ক্লিনআপ।
- [ ] `server/api/V1/Admin/products/variations.php` — Phase 2 QA: write RBAC ও `PUT` cross-tenant IDOR ফিক্স।
- [ ] `server/api/V1/Admin/products/price-group-io.php` — Phase 2 QA: `POST` write RBAC ও export-এ `business_id` স্কোপিং।
- [ ] `server/api/V1/Admin/products/import.php` — Phase 1 QA + Polish: `MAX(id)+1` SKU লুপ, `name_en`/`description_en` টেমপ্লেট ও সেভ, `selling_price`/`sell_price` অ্যালিয়াস, `barcode_type`/`product_type`/`custom_fields_json`, এবং `opening_stock` ট্রানজেকশন/`purchase_lines`।

---

### ধাপ ৬: Contacts (`api.sunamshop.com/api/V1/Admin/contacts/`) — ৯টি ফাইল
- [ ] `server/api/V1/Admin/contacts/create.php` — Phase 1 & 3 + QA: `Mobile *` বাধ্যতামূলক, নতুন CRM কলাম, স্টাফ `profile_photo`/রোল সুরক্ষা, `both` RBAC, `dob`/length/`assigned_to` ভ্যালিডেশন।
- [ ] `server/api/V1/Admin/contacts/update.php` — Phase 3 + QA: নতুন CRM কলাম, ৪টি পুরোনো ফিল্ড preserve-on-omit, `both`/type-switch RBAC, `dob`/length/`assigned_to` ভ্যালিডেশন, `AND business_id = :biz`।
- [ ] `server/api/V1/Admin/contacts/import.php` — Phase 3 + QA: `alternate_number`, `landline`, `dob` (২৭/২৭ কলাম), `MAX(id)+1` লুপ, row-wise RBAC, `pay_term_period` lowercase।
- [ ] `server/api/V1/Admin/contacts/list.php` — Phase 1 & 3 + QA: `ORDER BY is_default DESC, id ASC`, `contact_is_active`/`user_is_active` অ্যালিয়াস, `assigned_to`/`status`, `return_due`, `staff_users`, এবং `t.status`/`business_id` ফিল্টার।
- [ ] `server/api/V1/Admin/contacts/show.php` — Phase 3 + QA: SQL `SUM` aggregate, `t.status` ও `unlinked_paid` ফিক্স, `documents_count`, `both` RBAC, `ledger_truncated`।
- [ ] `server/api/V1/Admin/contacts/delete.php` — Phase 3 + QA: `both` RBAC, লেনদেন/পেমেন্ট/ব্যালেন্স থাকলে ডিলিট ব্লক, `contact_documents` ফাইল unlink, `AND business_id = :biz`।
- [ ] `server/api/V1/Admin/contacts/status.php` *(NEW)* — Phase 3 + QA: কন্টাক্ট Active/Inactive (`FILTER_VALIDATE_BOOLEAN`, `is_default` সুরক্ষা)।
- [ ] `server/api/V1/Admin/contacts/documents.php` *(NEW)* — Phase 3 + QA: কন্টাক্ট ডকুমেন্ট ও নোট CRUD (`ImageService::publicRoot()`, MIME/10 MB/`realpath` নিরাপত্তা, DB fail-এ unlink)।
- [ ] `server/api/V1/Admin/contacts/pay.php` *(NEW)* — Phase 3 + QA: FIFO দ্রুত পেমেন্ট, `advance` ডিডাকশন (`consumeContactAdvance`), `opening_balance` সেটেলমেন্ট, `side` লক, inactive ব্লক, validation ও register movement।

---

### ধাপ ৭: Purchases (`api.sunamshop.com/api/V1/Admin/purchases/`) — ৭টি ফাইল
- [ ] `server/api/V1/Admin/purchases/list.php` — Phase 4: `supStmt`-এ ঠিকানা, `tax_number`, `purchase_due` এবং `COALESCE(c.is_active,1)=1`।
- [ ] `server/api/V1/Admin/purchases/show.php` — Phase 4: `v.default_sell_price, v.sell_price_inc_tax` রিটার্ন (edit করলে sell price ওভাররাইট হওয়া বন্ধ)।
- [ ] `server/api/V1/Admin/purchases/create.php` — Phase 3 & 4: inactive supplier ব্লক + `normalizeDateTime()`।
- [ ] `server/api/V1/Admin/purchases/update.php` — Phase 4: `normalizeDateTime()`।
- [ ] `server/api/V1/Admin/purchases/add-payment.php` — Phase 4: `normalizeDateTime()`।
- [ ] `server/api/V1/Admin/purchases/return-create.php` — Phase 4 + Polish: `tax_id`, `lot_number`, PDF সাপোর্ট (`ImageService::publicRoot()`, `UPLOAD_ERR_OK`, `is_uploaded_file`, `finfo` MIME ভেরিফিকেশন), `enforceLocationAccess`, supplier ownership/active চেক, `normalizeDateTime()`।
- [ ] `server/api/V1/Admin/purchases/returns.php` — Phase 4: `DELETE`-এ `releaseFifoLines('quantity_returned')`, `enforceLocationAccess`, `enforceTransactionEditDays`, ও settled payment গার্ড।

---

### ধাপ ৮: POS, Sales, Expenses, Stock & User Portal — ১৫টি ফাইল
- [ ] `server/api/V1/Admin/pos/create.php` — Final QA: `$input['id']` দিলে `suspended draft` বা `pos.update` RBAC যাচাই।
- [ ] `server/api/V1/Admin/sales/delete.php` — Final QA: `SalesService::restoreLineStock()` (combo কম্পোনেন্ট স্টক রিস্টোর)।
- [ ] `server/api/V1/Admin/sales/returns.php` — Final QA: `POST`-এ `normalizeDateTime()` + combo স্টক রিস্টোর; `DELETE`-এ `business_id` লক, `enforceLocationAccess`, edit-days, স্টক/FIFO/রিফান্ড/parent রিভার্সাল।
- [ ] `server/api/V1/Admin/sales/update.php` — Phase 4 + Final QA: `normalizeDateTime()` এবং `sell.create` সরিয়ে write RBAC (`sell.update`, `pos.update`)।
- [ ] `server/api/V1/Admin/sales/import.php` — Phase 4 + Final QA + Polish: ১৫টি কলাম (`customer_address`, `product_unit`, `item_tax`), `customer_email` ম্যাচ, ভুল `sale_date` row skip + warning (`tryNormalizeDateTime`), SKU warning, collision-safe `batchId`, এবং `DELETE` batch rollback (`restoreLineStock`)।
- [ ] `server/api/V1/Admin/sales/quotations.php` — Phase 4: `product_id` ফিল্টার যোগ।
- [ ] `server/api/V1/Admin/sales/shipments.php` — Phase 4 + Final QA: `PUT`-এ `enforceLocationAccess` ও শুধু `sell.update` পারমিশন।
- [ ] `server/api/V1/Admin/expenses/create.php` — Phase 4 + Final QA: `normalizeDateTime()` ও `location_id` টেন্যান্ট চেক।
- [ ] `server/api/V1/Admin/expenses/update.php` — Phase 4: `normalizeDateTime()`।
- [ ] `server/api/V1/Admin/stock/adjustments.php` — Phase 4: `DELETE`-এ `releaseFifoLines('quantity_adjusted')`, `enforceLocationAccess`, `enforceTransactionEditDays`।
- [ ] `server/api/V1/Admin/stock/adjustment-create.php` — Phase 4 + Final QA: `normalizeDateTime()` ও `location_id` টেন্যান্ট চেক।
- [ ] `server/api/V1/Admin/stock/transfer-create.php` — Phase 4 + Final QA: `normalizeDateTime()` ও `from`/`to` `location_id` টেন্যান্ট চেক।
- [ ] `server/api/V1/User/portal/place-order.php` — Phase 2 QA: undefined `$preferredMethod` → `$payMethod` ফিক্স।
- [ ] `server/api/V1/User/portal/dues.php` — Final QA + Polish: unlinked opening-balance পেমেন্ট `total_paid`-এ যুক্ত (`ADV-`/`PP-` বাদে) এবং `sell_return` রিফান্ড পেমেন্ট বিয়োগ (`Admin/contacts/show.php`-এর সাথে সামঞ্জস্য)।
- [ ] `server/api/V1/User/portal/overview.php` — Final QA + Polish: unlinked opening-balance পেমেন্ট `total_paid`-এ যুক্ত (`ADV-`/`PP-` বাদে) এবং `sell_return` রিফান্ড পেমেন্ট বিয়োগ (`Admin/contacts/show.php`-এর সাথে সামঞ্জস্য)।

---

### ধাপ ৯: Phase 5 — Payment Accounts & Lot Report (`server/core/Services/` + `account/` + `reports/` + `dashboard/` + `settings/`)
- [ ] `server/core/Services/AccountService.php` *(NEW)* — `resolveAccountId()`, `recordPaymentEntry()` (`advance`/`return_credit` স্কিপ), `deleteEntriesForTransaction()`, `linkExistingPaymentToAccount()`।
- [ ] `server/api/V1/Admin/account/types.php` *(NEW)* — Account Types CRUD (parent/sub hierarchy)।
- [ ] `server/api/V1/Admin/account/accounts.php` *(NEW)* — Accounts CRUD, Close/Reopen, Deposit, Atomic Fund Transfer (`FOR UPDATE`)।
- [ ] `server/api/V1/Admin/account/balance-sheet.php` *(NEW)* — Liabilities vs Assets (Customer/Supplier Due, Advance, Closing Stock, Account Balances)।
- [ ] `server/api/V1/Admin/account/cash-flow.php` *(NEW)* — True Opening Balance ও Running Balance রিপোর্ট।
- [ ] `server/api/V1/Admin/account/payment-account-report.php` *(NEW)* — পেমেন্ট রিপোর্ট ও আনলিংকড পেমেন্ট লিংকিং।
- [ ] `server/api/V1/Admin/reports/lot-report.php` *(NEW)* — `purchase_lines` থেকে লট স্টক/মেয়াদ/বিক্রি/অ্যাডজাস্ট রিপোর্ট।
- [ ] `server/api/V1/Admin/settings/locations.php` — `default_account_map` decode ও partial-safe save।
- [ ] `server/api/V1/Admin/settings/demo-reset.php` — `account_transactions` ক্লিনআপ।
- [ ] `server/api/V1/Admin/dashboard/totals.php` — `account_report` (`total_in`, `total_out`, `net_flow`, `total_balance`)।
- [ ] `server/api/V1/Admin/purchases/delete.php` — `AccountService::deleteEntriesForTransaction()` ও `AND business_id = :biz`।
- [ ] `server/api/V1/Admin/products/delete-all.php` — `account_transactions` ক্লিনআপ।
- [ ] `server/api/V1/Admin/sales/online-orders.php` — `AccountService` পেমেন্ট লিংক।
- [ ] *(আগের তালিকাভুক্ত `SalesService.php`, `roles.php`, `sales/{update,returns,delete,import}.php`, `purchases/{create,add-payment}.php`, `expenses/{create,update,delete}.php`, `contacts/pay.php` ফাইলগুলোও Phase 5-এ আপডেট করা হয়েছে।)*

---

### ধাপ ১০: Phase 1–5 Master Audit Fixes (অতিরিক্ত আপলোড ফাইল)
> নিচের ফাইলগুলো আগে তালিকায় না থাকলেও মাস্টার অডিটে ফিক্স করা হয়েছে — অবশ্যই আপলোড করবেন!
- [ ] `server/public/index.php` *(CRITICAL)* — `AccountService.php` `require_once` যোগ করা হয়েছে।
- [ ] `server/core/Services/MailService.php` — `sendInvestorConfirmed()` থেকে পুরোনো `২%` ফ্ল্যাট ডিসকাউন্ট লেখা সরানো হয়েছে।
- [ ] `server/api/V1/Admin/products/price-groups.php` *(CRITICAL)* — write RBAC (`product.create`/`product.update`/`product.delete`/`settings.manage`)।
- [ ] `server/api/V1/Admin/products/warranties.php` *(CRITICAL)* — write RBAC (`product.create`/`product.update`/`product.delete`/`settings.manage`)।
- [ ] `server/api/V1/Admin/purchases/update.php` *(CRITICAL)* — missing `$pdo = Database::connection()`, supplier/product/variation ownership ও `AND business_id = :biz`।

---

### ধাপ ১১: Phase 6 — Settings, Users & Invoice Layouts
- [ ] `server/api/V1/Admin/settings/users.php` — `confirm_password`, `role_id`/`location_ids` টেন্যান্ট যাচাই, সিস্টেম `Admin` রোল প্রোটেকশন, এবং partial `PUT` সুরক্ষা।
- [ ] `server/api/V1/Admin/settings/locations.php` — `GET`-এ `products`, `featured_products` (`receipt_settings_json`-এ মার্জ), ও `selling_price_group_id` টেন্যান্ট যাচাই।
- [ ] `server/api/V1/Admin/settings/invoice-layouts.php` — Hostinger `ImageService::publicRoot()`, `finfo` MIME চেক, আলাদা `logo`/`letterhead`/`watermark` আপলোড ও ডিলিট ক্লিনআপ, এবং ব্যবহৃত লেআউট ডিলিট গার্ড।

*(Phase 6-এর জন্য কোনো নতুন SQL Migration লাগবে না।)*

---

### ধাপ ১২: Final Audit — CRITICAL & HIGH Security Fixes (৬টি নতুন তালিকাভুক্ত ফাইল)
- [ ] `server/api/V1/User/portal/reviews.php` *(CRITICAL #1)* — `Response::success()` → `Response::json()`, `Response::requestJson()`, এবং `product_id` `business_id` যাচাই।
- [ ] `server/core/Models/User.php` *(CRITICAL #2)* — `ensureCustomerContact()`-এ contact hijacking ব্লক রিমুভ।
- [ ] `server/api/V1/Admin/settings/business.php` *(HIGH #5)* — `UPLOAD_ERR_OK`, `is_uploaded_file()`, `finfo` MIME allowlist (`.svg` XSS বাদ), `ImageService::publicRoot()`, rollback ও post-commit cleanup।
- [ ] `server/api/V1/Admin/auth/profile.php` *(HIGH #6)* — অ্যাভাটার আপলোডে `UPLOAD_ERR_OK`, `is_uploaded_file()`, `finfo` MIME allowlist, `ImageService::publicRoot()`, rollback ও post-commit cleanup।
- [ ] `server/core/Services/NotificationService.php` *(HIGH #9)* — হার্ডকোডেড Pusher credentials/secret রিমুভ; শুধু `.env` (`PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`) থেকে পড়বে।
- [ ] *(আগের তালিকাভুক্ত `demo-reset.php`, `place-order.php`, `users.php`, `ImageService.php` ফাইলগুলোও এই ধাপে আপডেট করা হয়েছে।)*

---

### ধাপ ১৩: Final Audit — MEDIUM Fixes (নতুন যুক্ত ফাইল)
- [ ] `server/api/V1/Admin/settings/tax-rates.php` *(MEDIUM #11)* — `PUT` partial preserve, self/nested sub-tax গার্ড, `404` চেক।
- [ ] `server/core/Services/StockService.php` *(MEDIUM #21)* — `recalculateStockForBusiness()`-এ combo কম্পোনেন্ট স্টক গণনা।
- [ ] `server/api/V1/Admin/sales/drafts.php` *(MEDIUM #19)* — branch `location_id` RBAC ফিল্টার।
- [ ] `server/api/V1/Admin/pos/list.php` *(MEDIUM #19)* — branch `location_id` RBAC ফিল্টার।
- [ ] *(আগের তালিকাভুক্ত `public/index.php`, `BusinessRules.php`, `CatalogCrud.php`, `ImageService.php`, `MailService.php`, `SalesService.php`, `locations.php`, `demo-reset.php`, `balance-sheet.php`, `profit-distribution.php`, `purchases/{list,show,returns}.php`, `sales/{list,show,returns,shipments,quotations,import,online-orders}.php`, `stock/adjustments.php` ফাইলগুলোও এই ধাপে আপডেট করা হয়েছে।)*

---

### ধাপ ১৪: Final Audit — LOW Fixes
- [ ] *(আগের তালিকাভুক্ত ৫টি PHP ফাইল `roles.php`, `users.php`, `invoice-layouts.php`, `AccountService.php`, `SalesService.php` আপডেট করা হয়েছে — নতুন কোনো PHP ফাইল যোগ হয়নি।)*

---

### ধাপ ১৫: Full Parity Polish — Real Barcode/QR, Receipt Fields & Email/WhatsApp Templates
- [ ] `server/api/V1/Admin/settings/notification-templates.php` — Email (`email_subject`, `email_body`, `cc`, `bcc`, `auto_send_email`) ও WhatsApp (`whatsapp_body`, `auto_send_whatsapp`) টেমপ্লেট `business_settings` (`notification_templates_extra`) এ সেভ করা (কোনো নতুন SQL Migration লাগবে না!)।
- [ ] *(আগের তালিকাভুক্ত `server/api/V1/Admin/products/labels.php`-এ `p.barcode_type` এবং `server/core/Services/SalesService.php`-এ `location_state`/`zip_code`/`country` ও `category_name` যুক্ত করা হয়েছে।)*

---

### ধাপ ১৬: Full-Flow UI QA Bug Fixes
- [ ] *(আগের তালিকাভুক্ত `server/api/V1/Admin/account/balance-sheet.php` ফাইলটি আপডেট করা হয়েছে — linked payment attribution `COALESCE(t.contact_id, tp.contact_id)` ও `supplier_opening_balance`/`customer_opening_balance` ব্রেকডাউন যোগ করা হয়েছে।)*

---

### ধাপ ১৭: QA Run #2 Fixes — Combo Available Stock & Cost
- [ ] `server/api/V1/Admin/products/search.php` *(NEW entry in guide)* — `p.type = 'combo'`-এর জন্য কম্পোনেন্ট স্টক অনুযায়ী ডাইনামিক `qty_available` (`MIN(FLOOR(comp_stock / comp_qty))`) এবং `product_type` রিটার্ন।
- [ ] *(আগের তালিকাভুক্ত `server/api/V1/Admin/products/list.php`-তে combo `current_stock` ও `computed_purchase_price` যুক্ত করা হয়েছে।)*

---

### ধাপ ১৮: User Portal Microscopic Audit — CRITICAL Fixes (#1–#6)
- [ ] `server/api/V1/User/portal/pusher-auth.php` *(NEW)* — ইউজার প্রাইভেট Pusher চ্যানেল Auth (`private-sunamshop-user-{id}`)।
- [ ] `server/api/V1/Admin/pusher-auth.php` *(NEW)* — অ্যাডমিন প্রাইভেট Pusher চ্যানেল Auth (`private-sunamshop-admin-{biz}`)।
- [ ] `server/api/V1/User/public/book-slot.php` — বিদ্যমান `users` অ্যাকাউন্ট হাইজ্যাক ব্লক (`409`)।
- [ ] `server/api/V1/User/public/lead.php` — বিদ্যমান `users` অ্যাকাউন্ট ব্লক (`409`) ও `allow_login = 0`।
- [ ] `server/api/V1/User/auth/login.php` — `lead`-only অ্যাকাউন্ট লগইন ব্লক (`403`)।
- [ ] `server/api/V1/User/portal/catalog.php` — Combo পণ্যের কম্পোনেন্ট-ভিত্তিক `stock_qty` হিসাব।
- [ ] *(আগের তালিকাভুক্ত `InvestorService.php`, `NotificationService.php`, `place-order.php`, `online-orders.php` ফাইলগুলোও এই ধাপে আপডেট করা হয়েছে।)*

---

### ধাপ ১৯: User Portal Microscopic Audit — HIGH Fixes (#7–#12, #14–#15)
- [ ] `server/api/V1/User/portal/purchase-detail.php` — রি-অর্ডারের জন্য `tsl.variation_id` রিটার্ন।
- [ ] `server/api/V1/User/portal/profile.php` — BD ফোন ভ্যালিডেশন, `email`/`phone` ডুপ্লিকেট চেক (`409`), এবং নিরাপদ `500` এরর মেসেজ।
- [ ] `server/api/V1/User/portal/change-password.php` — min password `8` এবং পাসওয়ার্ড বদলালে অন্যান্য সেশন টোকেন বাতিল।
- [ ] *(আগের তালিকাভুক্ত `catalog.php`, `dues.php`, `reviews.php`, `place-order.php`, `User/auth/login.php`, `Admin/contacts/show.php` ফাইলগুলোও এই ধাপে আপডেট করা হয়েছে।)*

---

### ধাপ ২০: User Portal Microscopic Audit — MEDIUM Fixes (#16–#28)
- [ ] `server/api/V1/User/portal/purchases.php` — `business_id` স্কোপিং।
- [ ] `server/api/V1/User/portal/investor.php` — `refunded`/`rejected`/`expired` পেমেন্ট হিস্ট্রি রিটার্ন।
- [ ] `server/api/V1/User/portal/notifications.php` — `is_broadcast` ফ্ল্যাগ ও `Response::requestJson()`।
- [ ] `server/api/V1/User/portal/investor-doc.php` — `type=slip` `realpath` + `finfo` MIME allowlist এবং `uploads/` প্রোফাইল ছবি সার্ভিং।
- [ ] *(আগের তালিকাভুক্ত `catalog.php`, `place-order.php`, `overview.php`, `dues.php`, `purchase-detail.php`, `profile.php`, `InvestorService.php`, `online-orders.php` ফাইলগুলোও এই ধাপে আপডেট করা হয়েছে।)*

---

### ধাপ ২১: User Portal Microscopic Audit — LOW Fixes (#29–#34)
- [ ] `server/api/V1/User/public/summary.php` — IP rate limiting (`60` রিকোয়েস্ট/মিনিট)।
- [ ] *(আগের তালিকাভুক্ত `online-orders.php`-এ পেমেন্টসহ অ্যাপ্রুভে সম্মিলিত একক নোটিফিকেশন যুক্ত করা হয়েছে।)*

---

### ধাপ ২২: Post-Fix Regression Fixes — CRITICAL #1 ও HIGH #2–#3
- [ ] *(আগের তালিকাভুক্ত ৫টি PHP ফাইল আপডেট করা হয়েছে: `place-order.php`, `NotificationService.php`, `User/portal/pusher-auth.php`, `Admin/pusher-auth.php`, `InvestorService.php` — নতুন কোনো PHP ফাইল যোগ হয়নি।)*

---

### ধাপ ২৩: Post-Fix Regression Fixes — MEDIUM #5–#7
- [ ] *(আগের তালিকাভুক্ত ৪টি PHP ফাইল আপডেট করা হয়েছে: `User/auth/login.php`, `profile.php`, `change-password.php`, `InvestorService.php` — নতুন কোনো PHP ফাইল যোগ হয়নি।)*

---

### ধাপ ২৪: Post-Fix Regression Fixes — LOW #9–#17
- [ ] *(আগের তালিকাভুক্ত ৭টি PHP ফাইল আপডেট করা হয়েছে: `catalog.php`, `investor-doc.php`, `dues.php`, `change-password.php`, `InvestorService.php`, `book-slot.php`, `lead.php` — নতুন কোনো PHP ফাইল যোগ হয়নি।)*

---

### ধাপ ২৫: Live E2E QA Fixes — `product_reviews`, Combo Low Stock Alert ও `variation_name`
- [ ] `server/database/migrations/product_reviews.sql` *(NEW)* — phpMyAdmin-এ একবার চালান।
- [ ] `server/api/V1/Admin/dashboard/stock-alert.php` — Dashboard Low Stock Alert-এ combo পণ্যের ডাইনামিক কম্পোনেন্ট স্টক (`MIN(FLOOR(comp_stock / comp_qty))`) হিসাব।
- [ ] *(আগের তালিকাভুক্ত `server/api/V1/User/portal/reviews.php`-এ missing table `42S02` গার্ড এবং `server/api/V1/Admin/sales/online-orders.php`-এ `variation_id`/`variation_name` রিটার্ন যুক্ত করা হয়েছে।)*

---

### ধাপ ২৬: Phase 7 Offers Engine — Phase 1, 2 ও 3 (Database, `OfferService.php`, Admin Offers & Order/Return Wiring)
- [ ] `server/database/migrations/phase7_offers.sql` *(NEW — `.gitignore`-এ `**/*.sql` বাদ থাকায় Hostinger phpMyAdmin-এ ম্যানুয়ালি একবার চালান; MariaDB ও MySQL 5.7/8.0 উভয়েই idempotent/safe)*।
  - নতুন টেবিল: `coupons`, `coupon_redemptions`, `bxgy_offers`
  - `transactions`-এ নতুন কলাম: `coupon_id`, `coupon_code`, `free_shipping_applied`, `offer_meta_json`
- [ ] `server/core/Services/OfferService.php` *(NEW)* — Coupon, Buy X Get Y ও Free Delivery-র একক সোর্স-অফ-ট্রুথ ইঞ্জিন (`42S02` গার্ড সহ)।
- [ ] `server/public/index.php` — `OfferService.php` `require_once` যুক্ত করা হয়েছে।
- [ ] `server/api/V1/Admin/offers/coupons.php` *(NEW)* — Coupon CRUD, toggle, duplicate-code `409`, ব্যবহৃত কুপন hard-DELETE গার্ড।
- [ ] `server/api/V1/Admin/offers/bxgy.php` *(NEW)* — Buy X Get Y CRUD, toggle, tenant ownership চেক।
- [ ] `server/api/V1/Admin/offers/delivery.php` *(NEW)* — Free Delivery থ্রেশহোল্ড, চার্জ, স্ট্যাকিং ও ব্যানার সেটিংস।
- [ ] `server/api/V1/User/portal/apply-offer.php` *(NEW)* — কার্ট ও কুপন কোডের লাইভ সার্ভার-সাইড প্রিভিউ API।
- [ ] `server/api/V1/User/portal/catalog.php` — `delivery_offer` সেটিংস ও পণ্যে `bxgy_badge` রিটার্ন।
- [ ] `server/api/V1/User/portal/place-order.php` — ট্রানজাকশনে `OfferService::evaluateOrderOffers(..., lockCoupon: true)`, ফ্রি গিফট লাইন (`৳0`), ও `reserveCouponRedemption()`।
- [ ] `server/api/V1/User/portal/purchase-detail.php` — `coupon_code`, `free_shipping_applied`, `offer_meta`, ও `is_free_gift` ফ্ল্যাগ।
- [ ] `server/api/V1/Admin/sales/online-orders.php` — Paid+Free স্টক অ্যাগ্রিগেশন, কুপন-সুরক্ষা ডিসকাউন্ট লিমিট, অ্যাপ্রুভে `redeemCouponOnApprove()`, রিজেক্টে `releaseCouponOnCancel()`।
- [ ] `server/api/V1/Admin/sales/delete.php` — সেল ডিলিটে `releaseCouponOnCancel()`।
- [ ] `server/api/V1/Admin/sales/returns.php` — `same_item` ডুপ্লিকেট `variation_id`-তে `sell_line_id` বাধ্যতামূলক, ফ্রি গিফট লাইনে সার্ভার-লকড `unit_price = 0`, এবং ডিলিটে সঠিক লাইন সিঙ্ক।
- [ ] `server/api/V1/Admin/offers/preview.php` *(NEW)* — POS ও Direct Sale-এর জন্য লাইভ Coupon + BXGY প্রিভিউ API।
- [ ] `server/core/Services/SalesService.php` — POS ও Direct Sale সেভ করার সময় সার্ভার-সাইড Coupon (`FOR UPDATE`, `fixed` ক্যাপ সংরক্ষণ) ও Buy X Get Y ফ্রি গিফট লাইন (`৳0`), `redeem`/`release` কোটা সিঙ্ক।

---

### ধাপ ২৭: Phase 8 Customer-Only Reward Credit — Phase 1, 2 ও 3 (Full Backend)
- [ ] `server/database/migrations/phase8_reward_credits.sql` *(NEW — `.gitignore`-এ `**/*.sql` বাদ থাকায় Hostinger phpMyAdmin-এ একবার চালান; MariaDB ও MySQL 5.7/8.0 উভয়েই idempotent/safe)*।
  - নতুন টেবিল: `reward_credit_ledger` (`idempotency_key` UNIQUE, `remaining_credits` FIFO expiry)
  - `contacts`-এ নতুন কলাম: `reward_credit_balance`, `reward_credit_enabled`
  - `transactions`-এ নতুন কলাম: `reward_credits_earned`, `reward_credits_redeemed`, `reward_credit_discount`
- [ ] `server/core/Services/RewardCreditService.php` *(NEW)* — Customer-Only Store Credit (Approved Investor ও Walk-in বাদ, কোনো cashout নেই, `42S02` গার্ড ও `FOR UPDATE` লক)।
- [ ] `server/public/index.php` — `RewardCreditService.php` `require_once` যুক্ত করা হয়েছে।
- [ ] `server/api/V1/Admin/offers/rewards.php` *(NEW)* — Reward Credit সেটিংস, কাস্টমার ব্যালেন্স লিস্ট, ম্যানুয়াল Adjust (`add`/`deduct`), কাস্টমার Enable/Block, ও লেজার API।
- [ ] `server/api/V1/User/portal/apply-offer.php`, `place-order.php`, `purchase-detail.php`, `overview.php` — প্রিভিউ, ফ্লেক্সিবল রিডিম (`FOR UPDATE`), ইনভয়েস মেটা ও ড্যাশবোর্ড ওয়ালেট।
- [ ] `server/api/V1/Admin/sales/online-orders.php` — `approve`-এ `reward_credit_discount` সংরক্ষণ (অতিরিক্ত ম্যানুয়াল ডিসকাউন্টে অটো ফেরত), `approve`/`collect_payment`/`deliver`/`update_shipping`-এ অটো আর্ন, `reject`-এ অটো রিফান্ড।
- [ ] `server/api/V1/Admin/contacts/pay.php` — ডিউ পরিশোধে `paid` হলে অটো আর্ন।
- [ ] `server/api/V1/Admin/offers/preview.php` ও `server/core/Services/SalesService.php` — POS ও Direct Sale-এ ফ্লেক্সিবল রিডিম ও অটো আর্ন।
- [ ] `server/api/V1/Admin/sales/delete.php` ও `returns.php` — ডিলিটে রিফান্ড/রিভার্স, আংশিক রিটার্নে আনুপাতিক `reverse_earn` (`reverse_earn:ret:{returnTxId}`)।
- [ ] `server/api/V1/Admin/reports/profit-loss.php` — `reward_credit_discount`-কে `sell_discount`-এ যুক্ত (সঠিক লাভ-লোকসান হিসাব)।

---

**মোট:** **৬টি SQL Migration** + **১০৭টি PHP ফাইল** (২১টি নতুন PHP ফাইল সহ)।  
**সর্বশেষ যাচাই:** Live E2E QA ফিক্সের **৩ / ৩টি** PHP ফাইলে `php -l` পাস (`FAIL=0`); `admin` বিল্ড (`7.92s`) ও `user` বিল্ড (`4.10s`) পাস।
