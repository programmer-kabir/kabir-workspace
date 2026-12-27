# SunamShop ERP — Final Full-Site Release Audit Issues

> **তারিখ:** 2026-12-27  
> **স্ট্যাটাস:** `PARITY_6_PHASE_PLAN.md` (Phase 1–6) সম্পন্ন ও GitHub-এ (`166f7d0`) পুশ করা আছে।  
> **লক্ষ্য:** লাইভ প্রোডাকশনে ১০০% নিরাপত্তা, নির্ভরযোগ্যতা ও নির্ভুলতা নিশ্চিত করতে বাকি থাকা সব ইস্যু এখানে অগ্রাধিকার অনুযায়ী তালিকাভুক্ত করা হলো।

---

## যা ইতিমধ্যেই ১০০% পাস ও ক্লিন (Verified Green)
- [x] `server/`-এর **১৮৯ / ১৮৯টি** PHP ফাইলে `php -l` পাস (`FAIL=0`)
- [x] `server/public/index.php`-এ সব **১৮টি কোর ক্লাস** `require_once` করা আছে
- [x] `admin/src/` ও `user/src/`-এর **৩০৬টি** API কলের সবগুলোই আসল PHP ফাইলের সাথে মেলে (**০টি 404**)
- [x] `admin/src/layouts/navigation.ts`-এর সব সাইডবার লিংক আসল `<Route>`-এর সাথে মেলে (**০টি dead link**)
- [x] `0` `parent_sell_line_id`, `0` `dangerouslySetInnerHTML`, `0` `console.log`/`var_dump`/`dd`/`TODO`, `0` reused PDO `:placeholder`
- [x] ৩টি SQL Migration (`phase2_products.sql`, `phase3_contacts.sql`, `phase5_accounts.sql`) সব PHP রেফারেন্সের সাথে সামঞ্জস্যপূর্ণ
- [x] `admin/` ও `user/` দুই অ্যাপেই `tsc --noEmit` এবং `vite build` পাস

---

## CRITICAL (সবার আগে ফিক্স করতে হবে — ৩টি)

- [x] **1. `Response::success()` ফ্যাটাল ক্র্যাশ (HTTP 500)** *(Fixed)*
  - **ফাইল:** `server/api/V1/User/portal/reviews.php:38, 73`
  - **সমস্যা:** `Response::success()` মেথডটি `server/core/Response.php`-এ নেই (শুধু `json()`, `error()`, `requestJson()` আছে)। ইউজার পোর্টালে প্রোডাক্ট রিভিউ লোড (`GET`) ও সাবমিট (`POST`) দুটোই `500` এরর দেয়।
  - **ফিক্স:** `Response::success(...)` বদলে `Response::json(...)` করুন। (সাথে লাইন ৪৬-এ `Response::requestJson()` ব্যবহার করুন।)

- [x] **2. `ensureCustomerContact()`-এ Contact Hijacking ঝুঁকি** *(Fixed)*
  - **ফাইল:** `server/core/Models/User.php:231-265`
  - **সমস্যা:** `WHERE c.business_id = :biz AND (c.user_id IS NULL OR (ou.phone = :m OR ou.email = :e)) LIMIT 1` দিয়ে যেকোনো `user_id IS NULL` বা একই ফোন/ইমেইলের অন্য ইউজারের কন্টাক্ট রো নিজের `:uid` দিয়ে ওভাররাইট করে দিতে পারে।
  - **ফিক্স:** কখনোই `c.user_id IS NOT NULL AND c.user_id <> :uid` রো ওভাররাইট করবেন না; এবং আনলিংকড (`user_id IS NULL`) রো কেবল নিশ্চিত ম্যাচ হলেই লিংক করুন।

- [x] **3. `demo-reset.php`-এ Cross-Tenant Investor Wipe** *(Fixed)*
  - **ফাইল:** `server/api/V1/Admin/settings/demo-reset.php:131-141`
  - **সমস্যা:** `clear_all` মোডে কোনো `business_id` ফিল্টার ছাড়াই `DELETE FROM investor_audit_logs / investor_notes / investor_payments / investor_kyc / investors` চালায়। `keep_investors` মোডেও সব বিজনেসের `user_id` সিলেক্ট করে।
  - **ফিক্স:** সব `DELETE` ও `SELECT`-এ `business_id = :biz` স্কোপিং (বা `investors` টেবিলে `business_id` না থাকলে `users.business_id` দিয়ে জয়েন) যোগ করুন।

---

## HIGH (নিরাপত্তা ও বড় ফাংশনাল বাগ — ৬টি)

- [x] **4. ভাঙা অ্যাডমিন নোটিফিকেশন লিংক (`place-order.php`)** *(Fixed)*
  - **ফাইল:** `server/api/V1/User/portal/place-order.php:184`
  - **সমস্যা:** লিংক দেওয়া আছে `'/sells/online-orders'`, কিন্তু আসল রুট **`'/online-orders'`** (`operationsRoutes.tsx:52`, `navigation.ts:45`)। ক্লিক করলে `/home`-এ রিডাইরেক্ট হয়।
  - **ফিক্স:** `'/sells/online-orders'` বদলে `'/online-orders'` করুন।

- [x] **5. অনিরাপদ লোগো আপলোড ও ভুল Hostinger পাথ (`business.php`)** *(Fixed)*
  - **ফাইল:** `server/api/V1/Admin/settings/business.php:63-81`
  - **সমস্যা:** `$_FILES['logo']['error']`, `is_uploaded_file()`, এবং `finfo` MIME চেক নেই; **`.svg` (stored XSS)** অনুমোদিত; এবং `ImageService::publicRoot()`-এর বদলে হার্ডকোডেড `dirname(__DIR__, 4) . '/public/uploads/logos'`।
  - **ফিক্স:** `UPLOAD_ERR_OK`, `is_uploaded_file()`, `finfo` allowlist (`jpg`/`png`/`webp`/`gif`, `.svg` বাদ), `ImageService::publicRoot()`, rollback orphan cleanup এবং post-commit পুরোনো ফাইল ডিলিট যোগ করুন।

- [x] **6. অনিরাপদ অ্যাভাটার আপলোড ও ভুল Hostinger পাথ (`profile.php`)** *(Fixed)*
  - **ফাইল:** `server/api/V1/Admin/auth/profile.php:40-57`
  - **সমস্যা:** `business.php`-এর মতোই `error`/`is_uploaded_file`/`finfo` MIME/cleanup নেই এবং হার্ডকোডেড `public/uploads/avatars` পাথ।
  - **ফিক্স:** `ImageService::publicRoot()` + `finfo` MIME allowlist + post-commit old-file ও rollback cleanup।

- [x] **7. নন-অ্যাডমিন `user.update` দিয়ে System Admin অ্যাকাউন্ট এডিট গার্ড মিসিং** *(Fixed)*
  - **ফাইল:** `server/api/V1/Admin/settings/users.php:242-254`
  - **সমস্যা:** নন-অ্যাডমিন স্টাফ `Admin` রোল অ্যাসাইন করতে না পারলেও বিদ্যমান `Admin` ইউজারের পাসওয়ার্ড/ইমেইল/`is_active` পরিবর্তন করতে পারে।
  - **ফিক্স:** টার্গেট ইউজারের রোল `is_system = 1` হলে কেবল সিস্টেম অ্যাডমিনকেই এডিটের অনুমতি দিন (`403 Forbidden`)।

- [x] **8. `ImageService::downloadFromUrl()` SSRF ও TLS বাইপাস** *(Fixed)*
  - **ফাইল:** `server/core/Services/ImageService.php:90-120`
  - **সমস্যা:** `verify_peer => false`, `verify_peer_name => false`, প্রাইভেট/লুপব্যাক IP ব্লক নেই, সাইজ লিমিট নেই, এবং URL পাথ থেকে এক্সটেনশন নেয় (`finfo` MIME নেই)।
  - **ফিক্স:** TLS ভেরিফিকেশন চালু করুন, `filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)` দিয়ে IP চেক, সাইজ ক্যাপ (5 MB), এবং `finfo` MIME যাচাই করুন।

- [x] **9. হার্ডকোডেড Pusher Secret (`NotificationService.php`)** *(Fixed in code — ⚠️ Pusher Dashboard থেকে secret rotate ও Hostinger `.env` আপডেট করতে হবে)*
  - **ফাইল:** `server/core/Services/NotificationService.php:57-60`
  - **সমস্যা:** `PUSHER_SECRET` (`ea2b832f213ae2e43e94`) সোর্স কোডে ফলব্যাক হিসেবে কমিট করা আছে।
  - **ফিক্স:** কোড থেকে হার্ডকোড secret সরিয়ে শুধু `.env` থেকে পড়ুন, এবং **Pusher Dashboard থেকে secret-টি rotate করুন**।

---

## MEDIUM (ডেটা কনসিস্টেন্সি, এজ-কেস ও পলিশ — ১২টি)

- [x] **10. `locations.php` অসম্পূর্ণ টেন্যান্ট FK চেক ও `DELETE` স্কোপিং** *(Fixed)*
  - **ফাইল:** `server/api/V1/Admin/settings/locations.php:72-320`
  - **ফিক্স:** `POST`/`PUT`-এ `invoice_scheme_id`, `invoice_layout_id`, `sale_invoice_layout_id`, `selling_price_group_id` ও `default_account_map`-এর `business_id` যাচাই, ডাইনামিক ডিফল্ট স্কিম/লেআউট ফলব্যাক, এবং `DELETE` `UPDATE`-এ `AND business_id = :biz` যোগ করা হয়েছে।

- [x] **11. `tax-rates.php` group `PUT` ও silent no-op** *(Fixed)*
  - **ফাইল:** `server/api/V1/Admin/settings/tax-rates.php:59-155`
  - **ফিক্স:** `PUT`-এ `404` চেক, `is_tax_group`/`for_tax_group`/`amount` preserve-on-omit, self-reference ও nested/cross-tenant sub-tax ব্লক (`is_tax_group = 0` ও exact count চেক), এবং `DELETE`-এ `404` চেক যোগ করা হয়েছে।

- [x] **12. `demo-reset.php` অর্ফান রো ও হার্ডকোডেড `units.id > 1`** *(Fixed)*
  - **ফাইল:** `server/api/V1/Admin/settings/demo-reset.php:67-215`
  - **ফিক্স:** `combo_product_items`, `notifications`, ও `staff_profiles` ক্লিনআপ যোগ করা হয়েছে; এবং `units.id > 1` বদলে বিজনেস-ভিত্তিক `MIN(id)` ইউনিট সংরক্ষণ করা হয়েছে।

- [x] **13. Reflected CORS Origin with Credentials** *(Fixed)*
  - **ফাইল:** `server/public/index.php:28-40`
  - **ফিক্স:** `CORS_ALLOWED_ORIGINS` (`.env`) allowlist ছাড়া কোনো `Origin` রিফ্লেক্ট বা `Access-Control-Allow-Credentials: true` পাঠানো হবে না; `Vary: Origin` যোগ করা হয়েছে। (`server/.env.example`-এ ডকুমেন্টেড।)

- [x] **14. Paid `final` sale-কে `draft`/`quotation`-এ বদলালে পেমেন্ট অর্ফান থাকে** *(Fixed)*
  - **ফাইল:** `server/core/Services/SalesService.php:369-375, 695-705`
  - **ফিক্স:** পেমেন্ট থাকা `final` সেলকে `draft`/`quotation`/`proforma`-এ ডাউনগ্রেড করা `422` দিয়ে ব্লক করা হয়েছে এবং ডুপ্লিকেট ইনলাইন combo স্টক ডিডাকশন সরিয়ে `self::consumeLineStock()` ব্যবহার করা হয়েছে।

- [x] **15. `CatalogCrud.php` oversized ফাইল সাইলেন্টলি ইগনোর করে** *(Fixed)*
  - **ফাইল:** `server/core/Services/CatalogCrud.php:157-190`
  - **ফিক্স:** `tmp_name`-এর আগে `$_FILES[$fileField]['error']` ও `$size <= 0 || $size > $maxBytes` যাচাই যোগ করা হয়েছে।

- [x] **16. `ImageService::publicRoot()` `DOCUMENT_ROOT` ফলব্যাক এজ-কেস** *(Fixed)*
  - **ফাইল:** `server/core/Services/ImageService.php:7-19`
  - **ফিক্স:** `public_html` → `public` → `DOCUMENT_ROOT` ক্রমে অগ্রাধিকার দেওয়া হয়েছে।

- [x] **17. `MailService.php:390` ঐতিহাসিক রসিদে হার্ডকোডেড `(২%)` লেখা** *(Fixed)*
  - **ফাইল:** `server/core/Services/MailService.php:390`
  - **ফিক্স:** `ইনভেস্টর এক্সট্রা ছাড় (২%)` → `ইনভেস্টর এক্সট্রা ছাড়` করা হয়েছে।

- [ ] **18. Baseline SQL Schema ডাম্প অনুপস্থিত** *(Manual action — live DB dump needed)*
  - **ফোল্ডার:** `server/database/`
  - **সমস্যা:** `product_reviews`, `investor_profit_distributions`, `notifications` ইত্যাদি বেসলাইন টেবিলের DDL রিপোতে নেই।
  - **করণীয়:** Hostinger **phpMyAdmin → Export (Structure only, `.sql`)** থেকে আসল স্কিমা এক্সপোর্ট করে `server/database/baseline_schema.sql` হিসেবে সেভ করুন (অনুমানভিত্তিক DDL লেখা নিরাপদ নয়)।

- [x] **19. `GET` লিস্ট এন্ডপয়েন্টগুলোতে Branch (`location_id`) RBAC স্কোপিং** *(Fixed)*
  - **ফাইল:** `BusinessRules.php` (`allowedLocationIds`, `locationFilterSql`), `SalesService.php`, `purchases/{list,show,returns}.php`, `sales/{list,show,returns,shipments,quotations,drafts,import,online-orders}.php`, `pos/list.php`, `stock/adjustments.php`
  - **ফিক্স:** স্টাফ ইউজারের `location_ids_json` অনুযায়ী সব লিস্ট ও সিঙ্গেল-রেকর্ড `GET` এন্ডপয়েন্ট এবং মেটা ব্রাঞ্চ ড্রপডাউন স্কোপ করা হয়েছে।

- [x] **20. `balance-sheet.php` ঐতিহাসিক `end_date` স্ন্যাপশট সীমাবদ্ধতা** *(Fixed — metadata & note added)*
  - **ফাইল:** `server/api/V1/Admin/account/balance-sheet.php:181-190`
  - **ফিক্স:** অতীত `end_date` দিলে `is_historical_estimate: true` এবং সীমাবদ্ধতার স্পষ্ট `notes` রিটার্ন করে।

- [x] **21. `StockService::recalculateStockForBusiness()` ও `profit-distribution.php` COGS** *(Fixed)*
  - **ফাইল:** `server/core/Services/StockService.php:201-244`, `server/api/V1/Admin/investors/profit-distribution.php:50-128`
  - **ফিক্স:** স্টক রিপেয়ারে combo কম্পোনেন্ট বিক্রি বিয়োগ ও combo প্যারেন্ট ডাবল-কাউন্ট রোধ করা হয়েছে; প্রফিট ডিস্ট্রিবিউশনে `purchase_lines` থেকে পিরিয়ড-এন্ড weighted average COGS (ফলব্যাক `default_purchase_price`) এবং unreturned রেশিও অনুযায়ী অর্ডার ডিসকাউন্ট প্রো-রেট করা হয়েছে।

---

## LOW (মাইনর UI / কোড ক্লিনআপ — ৯টি)

- [ ] **22. `roles.php`** — `GET`-এ `INSERT INTO permissions` race condition, `POST`/`PUT`-এ `permission_ids` ভ্যালিডেশন ও ডুপ্লিকেট নাম চেক, চূড়ান্ত `PUT`/`DELETE`-এ `AND business_id = :biz`। (`server/api/V1/Admin/settings/roles.php:14-27, 93-101, 122, 131, 138-146, 169`)
- [ ] **23. `users.php` self-deactivate গার্ড** — নিজের অ্যাক্টিভ অ্যাডমিন অ্যাকাউন্ট `PUT` দিয়ে নিষ্ক্রিয়/`allow_login = 0` করার ব্লক নেই। (`server/api/V1/Admin/settings/users.php:213-220`)
- [ ] **24. `invoice-layouts.php` partial `PUT` ও UI লেবেল** — `show_location_name`/`show_customer`/`show_payment_info` না পাঠালে `1` রিসেট হয় (`:153-159`); `InvoiceLayoutFormPage.tsx:233` লেবেলে `1 MB` লেখা কিন্তু ব্যাকএন্ড `2 MB` নেয়, এবং বিদ্যমান `logo`-র রিমুভ বাটন নেই।
- [ ] **25. `LocationFormModal.tsx:232` প্রোডাক্ট লিস্ট ক্যাপ** — `productOptions.slice(0, 120)` থাকায় ১২১–৫০০ নম্বর পণ্য দেখায় না (সার্চ বক্স যোগ করা ভালো)।
- [ ] **26. `ReceiptDocumentCard.tsx:255-263` QR ও অব্যবহৃত লেআউট সেটিংস** — QR এখন টেক্সট বক্স হিসেবে রেন্ডার হয় (আসল QR লাইব্রেরি ইমেজ নয়), এবং `show_hsn`/`show_tax_1`/`show_city`/`show_state`/`show_zip`/`show_country`/`date_format`/`word_format`/`sales_order_heading`/`credit_note_heading` এখনো রেন্ডার হয় না।
- [ ] **27. `AccountService.php:251`** — `type = 'both'` কন্টাক্টের `PP-`/`ADV-PP-` প্রিফিক্স ছাড়া আনলিংকড পেমেন্ট `'credit'` ধরে নেয়।
- [ ] **28. `receiptTypes.ts:5`** — `resolveUploadUrl()` যেকোনো `data:` URI অনুমোদন করে (`data:image/` করা ভালো)।
- [ ] **29. `PosAuxModals.tsx:183-201`** — suspended cart resume-এ `available_qty: 999` ও `enable_stock: true` হার্ডকোড করা।
- [x] **30. `reviews.php:46`** — raw `json_decode(file_get_contents('php://input'))` এর বদলে `Response::requestJson()` ব্যবহার করুন। *(Fixed)*
