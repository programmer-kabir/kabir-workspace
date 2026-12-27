# SunamShop — User Portal Post-Fix Regression Audit Issues

> **তারিখ:** 2026-12-27  
> **নোট:** আগের ৩৫টি অডিট ইস্যু ফিক্স করার পর পুনরায় মাইক্রোস্কোপিক রিগ্রেশন অডিটে পাওয়া **নতুন ও অবশিষ্ট ১৭টি ইস্যু** এখানে তালিকাভুক্ত করা হলো।  
> **সর্বশেষ যাচাই:** `php -l` (**২৪ / ২৪টি পরিবর্তিত PHP ফাইল পাস, `FAIL=0`**), `admin` বিল্ড পাস (`8.70s`), `user` বিল্ড পাস (`4.35s`)।

---

## CRITICAL (১টি — সবার আগে ফিক্স করতে হবে!)

- [ ] **1. `place-order.php:194` — Out-of-scope `$resolvedLines` এর কারণে প্রতিটি অর্ডারে HTTP `500` ক্র্যাশ**
  - **ফাইল:** `server/api/V1/User/portal/place-order.php:55, 179-187, 194`
  - **সমস্যা:** `$resolvedLines` শুধু `Database::transaction(...)` ক্লোজারের ভেতরে আছে, রিটার্ন করা হয়নি। ক্লোজারের বাইরে `count($resolvedLines)` কল করায় অর্ডার DB-তে সেভ হওয়ার পর PHP 8.x-এ `Undefined variable` + fatal `TypeError` দেয়।
  - **প্রভাব:** ইউজার `500` দেখে আবার ক্লিক করে ডুপ্লিকেট অর্ডার তৈরি করবে এবং অ্যাডমিন নোটিফিকেশন যাবে না।
  - **ফিক্স:** ক্লোজার থেকে `'item_count' => count($resolvedLines)` রিটার্ন করে লাইন ১৯৪-এ `(int) ($result['item_count'] ?? 0)` ব্যবহার করুন।

---

## HIGH (৩টি)

- [ ] **2. Pusher `$_ENV` / `getenv()` পড়ছে, `Config::get()` নয় (রিয়েলটাইম সম্পূর্ণ বন্ধ)**
  - **ফাইল:** `server/core/Services/NotificationService.php:57-60`, `server/api/V1/User/portal/pusher-auth.php:25-26`, `server/api/V1/Admin/pusher-auth.php:25-26`
  - **সমস্যা:** `Config::load()` `.env` মানগুলো private static `$env`-এ রাখে (`putenv()` বা `$_ENV` সেট করে না)। ফলে `PUSHER_*` সেট করা থাকলেও `pusher-auth.php` `503` দেবে ও `triggerPusher()` নীরবে বাদ পড়বে।
  - **ফিক্স:** সব জায়গায় `Config::get('PUSHER_*', $_ENV['PUSHER_*'] ?? getenv('PUSHER_*') ?: '')` ব্যবহার করুন।

- [ ] **3. `InvestorService::requireInvestorAuth()`-এ `FIELD()` `'lead'`-কে `'approved'`-এর আগে সাজায়**
  - **ফাইল:** `server/core/Services/InvestorService.php:168`
  - **সমস্যা:** MySQL-এ `FIELD()` অজানা মানের (`'lead'`) জন্য `0` রিটার্ন করে, যা `'approved'` (`1`)-এর আগে চলে আসে।
  - **ফিক্স:** `ORDER BY FIELD(status, 'approved', 'pending', 'rejected', 'expired', 'lead'), id DESC`।

- [ ] **4. Admin প্যানেলে HTTP `401` অটো-লগআউট এখনো যোগ হয়নি**
  - **ফাইল:** `admin/src/lib/api.ts:76-78`, `admin/src/lib/auth-context.tsx`
  - **সমস্যা:** সেশন এক্সপায়ার হলে `setStoredToken(null)` করলেও React লগইন পেজে রিডাইরেক্ট করে না (ফলে `"Contact not found."`-এর মতো বিভ্রান্তিকর এরর দেখায়)।
  - **ফিক্স:** `user` পোর্টালের মতো `sunamshop:unauthorized` ইভেন্ট ডিসপ্যাচ করে `AuthProvider`-এ স্টেট রিসেট করুন।

---

## MEDIUM (৪টি)

- [ ] **5. `User/auth/login.php`-এর lead-only `403` গার্ড unreachable (dead code)**
  - **ফাইল:** `server/api/V1/User/auth/login.php:36-43`
  - **সমস্যা:** `InvestorService::ensureInvestorUser()` সব ইনভেস্টর/লিডকে `customer` রোল দেয়, তাই `!in_array('customer', $roleNames)` কখনো `true` হয় না। (নতুন লিড `allow_login = 0` দিয়ে ব্লক থাকে, তবে পুরোনো/ম্যানুয়াল `allow_login = 1` লিড বাইপাস হতে পারে।)

- [ ] **6. `profile.php`-তে ফোন `+88` / বাংলা সংখ্যা নরম্যালাইজ করা হয়নি**
  - **ফাইল:** `server/api/V1/User/portal/profile.php:17, 28, 40-45`
  - **সমস্যা:** `+8801712345678` ও `01712345678` আলাদা স্ট্রিং হিসেবে ইউনিক চেক বাইপাস করতে পারে।
  - **ফিক্স:** `InvestorService::normalizeBdPhone()` ব্যবহার করুন।

- [ ] **7. `getallheaders()` ফলব্যাক না থাকায় কিছু Apache/CGI সার্ভারে Bearer হেডার বাদ পড়তে পারে**
  - **ফাইল:** `server/api/V1/User/portal/change-password.php:34-45`, `server/core/Services/InvestorService.php:161-162`
  - **সমস্যা:** `change-password.php`-তে হেডার না পেলে `$currentTokenHash` খালি হয় এবং বর্তমান সেশনসহ **সব** টোকেন ডিলিট হয়ে যায়।
  - **ফিক্স:** `change-password.php`-তে `id <> :tid` (`$authUser['current_token_id']`) এবং `InvestorService`-এ `getallheaders()` ফলব্যাক ব্যবহার করুন।

- [ ] **8. `OrderTab.tsx` কার্ট সিঙ্ক স্টক `0` হওয়া পণ্য নীরবে সরিয়ে দেয়**
  - **ফাইল:** `user/src/pages/OrderTab.tsx:392-418`
  - **সমস্যা:** স্টক শেষ হয়ে গেলে কোনো নোটিশ না দিয়েই কার্ট ও `localStorage` থেকে পণ্যটি রিমুভ হয়ে যায়।

---

## LOW (৯টি)

- [ ] **9.** `book-slot.php:267-273` ও `lead.php:80-84` — concurrent race-condition ডুপ্লিকেটে `ensureInvestorUser(..., false)` `500` দেয় (`409` হওয়া উচিত)।
- [ ] **10.** `PurchasesTab.tsx:647-705, 838-880` — `purchase-detail.php` `net_quantity`/`net_line_total` দিলেও প্রিন্ট রসিদে `quantity_returned` দেখায় না।
- [ ] **11.** `admin/src/layouts/admin/AdminNotificationsMenu.tsx:44` — `isBn` বদলালে Pusher disconnect/reconnect হয় (`useRef` ব্যবহার করুন)।
- [ ] **12.** `server/api/V1/User/portal/catalog.php:45` — সার্চে `p.name` ও `p.sku`-এর সাথে `p.name_en` যুক্ত নেই।
- [ ] **13.** `server/api/V1/User/portal/investor-doc.php:24-38` — `uploads/` `realpath` প্রিফিক্স `$realBase . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR` করে আরও টাইট করা যায়।
- [ ] **14.** `server/api/V1/User/portal/dues.php:89` — `GROUP BY` ছাড়া `HAVING paid_amount < (t.final_total - 0.009)` (MySQL/MariaDB-তে চলে, সাবকুয়েরি `WHERE` আরও পোর্টেবল)।
- [ ] **15.** `server/api/V1/Admin/contacts/show.php:143-148` — `both` কন্টাক্ট টাইপে `advance_balance` বিয়োগ করা হয় না (ইচ্ছাকৃত কিনা যাচাইযোগ্য)।
- [ ] **16.** `user/src/pages/ProfileTab.tsx:33-40` — `user` প্রপ বদলালে `removePhoto` রিসেট হয় না।
- [ ] **17.** `server/api/V1/User/portal/change-password.php:16` — `strlen()`-এর বদলে `mb_strlen()` ব্যবহার করা ভালো।

---

## যা ১০০% ক্লিন পাওয়া গেছে (Verified Clean)
- `overview.php`, `dues.php`, `purchases.php`, `purchase-detail.php`, `reviews.php`, `notifications.php`, `investor.php`, `public/summary.php`
- `Admin/sales/online-orders.php`, `Admin/products/{list,search}.php`
- `user/src/App.tsx`, `user/src/lib/api.ts`, `user/src/lib/auth.tsx`, `user/src/pages/DuesTab.tsx`, `user/src/pages/OverviewTab.tsx`
