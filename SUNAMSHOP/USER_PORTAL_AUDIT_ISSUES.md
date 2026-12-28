# SunamShop — User Portal Post-Fix Regression Audit Issues

> **তারিখ:** 2026-12-27  
> **নোট:** আগের ৩৫টি অডিট ইস্যু ফিক্স করার পর পুনরায় মাইক্রোস্কোপিক রিগ্রেশন অডিটে পাওয়া **নতুন ও অবশিষ্ট ১৭টি ইস্যু** এখানে তালিকাভুক্ত করা হলো।  
> **সর্বশেষ যাচাই:** `php -l` (**২৪ / ২৪টি পরিবর্তিত PHP ফাইল পাস, `FAIL=0`**), `admin` বিল্ড পাস (`8.70s`), `user` বিল্ড পাস (`4.35s`)।

---

## CRITICAL (১টি — সবার আগে ফিক্স করতে হবে!)

- [x] **1. `place-order.php:194` — Out-of-scope `$resolvedLines` এর কারণে প্রতিটি অর্ডারে HTTP `500` ক্র্যাশ** *(Fixed)*
  - **ফাইল:** `server/api/V1/User/portal/place-order.php`
  - **ফিক্স:** `Database::transaction(...)` ক্লোজার থেকে `'item_count' => count($resolvedLines)` রিটার্ন করে বাইরে `(int) ($result['item_count'] ?? 0)` ব্যবহার করা হয়েছে।

---

## HIGH (৩টি)

- [x] **2. Pusher `$_ENV` / `getenv()` পড়ছে, `Config::get()` নয় (রিয়েলটাইম সম্পূর্ণ বন্ধ)** *(Fixed)*
  - **ফাইল:** `server/core/Services/NotificationService.php`, `server/api/V1/User/portal/pusher-auth.php`, `server/api/V1/Admin/pusher-auth.php`
  - **ফিক্স:** সব জায়গায় `Config::get('PUSHER_*', ...)` ব্যবহার করা হয়েছে।

- [x] **3. `InvestorService::requireInvestorAuth()`-এ `FIELD()` `'lead'`-কে `'approved'`-এর আগে সাজায়** *(Fixed)*
  - **ফাইল:** `server/core/Services/InvestorService.php`
  - **ফিক্স:** `ORDER BY FIELD(status, 'approved', 'pending', 'rejected', 'expired', 'lead'), id DESC`।

- [x] **4. Admin প্যানেলে HTTP `401` অটো-লগআউট এখনো যোগ হয়নি** *(Fixed)*
  - **ফাইল:** `admin/src/lib/api.ts`, `admin/src/lib/auth-context.tsx`
  - **ফিক্স:** HTTP `401`-এ `sunamshop:unauthorized` ইভেন্ট ডিসপ্যাচ করে `AuthProvider`-এ স্টেট রিসেট করা হয়েছে।

---

## MEDIUM (৪টি)

- [x] **5. `User/auth/login.php`-এর lead-only `403` গার্ড unreachable (dead code)** *(Fixed)*
  - **ফাইল:** `server/api/V1/User/auth/login.php`
  - **ফিক্স:** `status = 'lead'` আছে, কিন্তু কোনো non-lead investor রো বা `transactions` নেই — এমন অ্যাকাউন্ট `403` দিয়ে ব্লক করা হয়েছে।

- [x] **6. `profile.php`-তে ফোন `+88` / বাংলা সংখ্যা নরম্যালাইজ করা হয়নি** *(Fixed)*
  - **ফাইল:** `server/api/V1/User/portal/profile.php`
  - **ফিক্স:** `InvestorService::normalizeBdPhone()` ব্যবহার করে validation ও ডুপ্লিকেট চেক করা হচ্ছে।

- [x] **7. `getallheaders()` ফলব্যাক না থাকায় কিছু Apache/CGI সার্ভারে Bearer হেডার বাদ পড়তে পারে** *(Fixed)*
  - **ফাইল:** `server/api/V1/User/portal/change-password.php`, `server/core/Services/InvestorService.php`
  - **ফিক্স:** `change-password.php`-তে `$authUser['current_token_id']` (`id <> :tid`) এবং `InvestorService`-এ `getallheaders()` ফলব্যাক যুক্ত।

- [x] **8. `OrderTab.tsx` কার্ট সিঙ্ক স্টক `0` হওয়া পণ্য নীরবে সরিয়ে দেয়** *(Fixed)*
  - **ফাইল:** `user/src/pages/OrderTab.tsx`
  - **ফিক্স:** স্টক শেষ বা কমে গিয়ে কার্ট বদলালে স্পষ্ট বাংলা/ইংরেজি নোটিশ (`feedback`) দেখানো হচ্ছে।

---

## LOW (৯টি)

- [x] **9.** `book-slot.php` ও `lead.php` — concurrent race-condition ডুপ্লিকেটে `ensureInvestorUser(..., false)` `409` কোড থ্রো করে `409 Conflict` দেয় *(Fixed)*
- [x] **10.** `PurchasesTab.tsx` — প্রিন্ট রসিদে `quantity_returned > 0` হলে `Returned` ব্যাজ দেখায় *(Fixed)*
- [x] **11.** `admin/src/layouts/admin/AdminNotificationsMenu.tsx` — `isBnRef` ও `toastTimerRef` দিয়ে রিকানেক্ট ও টাইমার ওভারল্যাপ ফিক্স *(Fixed)*
- [x] **12.** `server/api/V1/User/portal/catalog.php` — সার্চে `p.name_en` যুক্ত *(Fixed)*
- [x] **13.** `server/api/V1/User/portal/investor-doc.php` — `uploads/` `realpath` প্রিফিক্স `uploads/` সাব-ডিরেক্টরি পর্যন্ত টাইট করা হয়েছে *(Fixed)*
- [x] **14.** `server/api/V1/User/portal/dues.php` — `dueStmt` সাবকুয়েরি `WHERE`-এ রূপান্তরিত (পোর্টেবল SQL) *(Fixed)*
- [x] **15.** `server/api/V1/Admin/contacts/show.php` — `both` কন্টাক্ট টাইপে signed নেট ব্যালেন্স রাখা ইচ্ছাকৃত (customer/supplier-এ `advance_balance` বিয়োগ ও `max(0, ...)` সক্রিয়) *(Verified Intentional)*
- [x] **16.** `user/src/pages/ProfileTab.tsx` — `user` প্রপ বদলালে `setRemovePhoto(false)` রিসেট হয় *(Fixed)*
- [x] **17.** `server/api/V1/User/portal/change-password.php` — `mb_strlen()` ব্যবহার করা হয়েছে *(Fixed)*

---

## যা ১০০% ক্লিন পাওয়া গেছে (Verified Clean)
- `overview.php`, `dues.php`, `purchases.php`, `purchase-detail.php`, `reviews.php`, `notifications.php`, `investor.php`, `public/summary.php`
- `Admin/sales/online-orders.php`, `Admin/products/{list,search}.php`
- `user/src/App.tsx`, `user/src/lib/api.ts`, `user/src/lib/auth.tsx`, `user/src/pages/DuesTab.tsx`, `user/src/pages/OverviewTab.tsx`
