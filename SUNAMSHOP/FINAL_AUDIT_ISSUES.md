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

- [ ] **10. `locations.php` অসম্পূর্ণ টেন্যান্ট FK চেক ও `DELETE` স্কোপিং**
  - **ফাইল:** `server/api/V1/Admin/settings/locations.php:105-115, 224-228, 257-258`
  - **সমস্যা:** `POST`/`PUT`-এ `invoice_scheme_id`, `invoice_layout_id`, `sale_invoice_layout_id`, `default_account_map` এবং (`PUT`-এ) `selling_price_group_id`-এর `business_id` চেক নেই; `DELETE` `UPDATE`-এ `AND business_id = :biz` নেই।

- [ ] **11. `tax-rates.php` group `PUT` ও silent no-op**
  - **ফাইল:** `server/api/V1/Admin/settings/tax-rates.php:86-124`
  - **সমস্যা:** `PUT`-এ `is_tax_group` আপডেট না করেই `sub_tax_ids_json` `null` করে দিতে পারে; self/nested group বাদ দেওয়া হয়নি; অস্তিত্বহীন ID-তেও `200 OK` দেয়।

- [ ] **12. `demo-reset.php` অর্ফান রো ও হার্ডকোডেড `units.id > 1`**
  - **ফাইল:** `server/api/V1/Admin/settings/demo-reset.php:29-185`
  - **সমস্যা:** `combo_product_items`, `staff_profiles`, `notifications` ক্লিন করা হয় না এবং `units.id > 1` অনুমান করে টেন্যান্ট ১-এর ডিফল্ট ইউনিট ID `1`।

- [ ] **13. Reflected CORS Origin with Credentials**
  - **ফাইল:** `server/public/index.php:29-31`
  - **সমস্যা:** যেকোনো `HTTP_ORIGIN` সরাসরি রিফ্লেক্ট করে `Access-Control-Allow-Credentials: true` পাঠায়।
  - **ফিক্স:** `.env`-এ নির্ধারিত allowed origin allowlist ব্যবহার করুন।

- [ ] **14. Paid `final` sale-কে `draft`/`quotation`-এ বদলালে পেমেন্ট অর্ফান থাকে**
  - **ফাইল:** `server/core/Services/SalesService.php:341-360, 503-548`
  - **সমস্যা:** স্টক রিস্টোর ও `payment_status = 'due'` হলেও পুরোনো `transaction_payments` ও `account_transactions` থেকে যায়। (এছাড়া লাইন `698-729`-এ `consumeLineStock()` ডুপ্লিকেট আছে।)

- [ ] **15. `CatalogCrud.php` oversized ফাইল সাইলেন্টলি ইগনোর করে**
  - **ফাইল:** `server/core/Services/CatalogCrud.php:155-161`
  - **সমস্যা:** `$_FILES[$fileField]['error']` চেক করার আগেই `!empty($_FILES[$fileField]['tmp_name'])` চেক করায় `UPLOAD_ERR_INI_SIZE` হলে কোনো এরর ছাড়াই `imagePath = null` সেভ হয়।

- [ ] **16. `ImageService::publicRoot()` `DOCUMENT_ROOT` ফলব্যাক এজ-কেস**
  - **ফাইল:** `server/core/Services/ImageService.php:7-17`
  - **সমস্যা:** সাব-ফোল্ডার XAMPP সেটআপে `public_html` না থাকলে `DOCUMENT_ROOT` প্যারেন্ট `htdocs` দেখাতে পারে।

- [ ] **17. `MailService.php:390` ঐতিহাসিক রসিদে হার্ডকোডেড `(২%)` লেখা**
  - **ফাইল:** `server/core/Services/MailService.php:390`
  - **সমস্যা:** শুধু `$invDiscount > 0` (পুরোনো ইনভয়েস) হলে দেখায়, তবে হার্ডকোড `(২%)` সরানো ভালো।

- [ ] **18. Baseline SQL Schema ডাম্প অনুপস্থিত**
  - **ফোল্ডার:** `server/database/`
  - **সমস্যা:** `product_reviews`, `investor_profit_distributions`, `notifications` ইত্যাদি বেসলাইন টেবিলের DDL রিপোতে নেই — তাই পূর্ণ ফ্রেশ-ইনস্টল স্কিমা রিপো থেকে তৈরি করা কঠিন।

- [ ] **19. `GET` লিস্ট এন্ডপয়েন্টগুলোতে Branch (`location_id`) RBAC স্কোপিং**
  - **ফাইল:** `purchases/{list,show,returns}.php`, `sales/{list,show,returns,shipments,quotations,import,online-orders}.php`, `stock/adjustments.php`
  - **সমস্যা:** স্টাফ ইউজারের অনুমোদিত `location_ids_json` অনুযায়ী `GET` লিস্ট ফিল্টার হয় না।

- [ ] **20. `balance-sheet.php` ঐতিহাসিক `end_date` স্ন্যাপশট সীমাবদ্ধতা**
  - **ফাইল:** `server/api/V1/Admin/account/balance-sheet.php:25-27, 98-99, 128-140`
  - **সমস্যা:** `contacts.opening_balance`, `contacts.advance_balance`, ও `closing_stock` তারিখ অনুযায়ী ফিল্টার হয় না; `both` কন্টাক্টে `opening`/`advance` সবসময় customer দিকে ধরে।

- [ ] **21. `StockService::recalculateStockForBusiness()` ও `profit-distribution.php` COGS**
  - **ফাইল:** `server/core/Services/StockService.php:184-232`, `server/api/V1/Admin/investors/profit-distribution.php:57, 71-78`
  - **সমস্যা:** স্টক রিপেয়ার combo এক্সপ্যান্ড করে না; প্রফিট ডিস্ট্রিবিউশন ঐতিহাসিক COGS বর্তমান `default_purchase_price` দিয়ে হিসাব করে এবং রিটার্ন হওয়া সেলের পূর্ণ অর্ডার ডিসকাউন্ট কাটে।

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
