# Product Requirements Document (PRD) — v3.1 (100% Bulletproof & Production-Ready)

**প্রজেক্টের নাম:** Sunamshop.com Investor & Fundraising Portal  
**উদ্যোক্তা প্রতিষ্ঠান:** সাপ্লাইলিংক বাংলাদেশ লিমিটেড (Supplylink Bangladesh Ltd.)  
**ডোমেইন:** `sunamshop.com`  
**প্রজেক্টের মূল লক্ষ্য:** ১০০% আইনি স্বচ্ছতা, ডেটা সিকিউরিটি ও কনকারেন্সি-সেফ স্লট ব্যবস্থাপনার মাধ্যমে ১০০টি নির্বাচিত পরিবারের কাছ থেকে ২০,০০০ টাকা করে মোট **২০,০০,০০০ (বিশ লক্ষ) টাকা** প্রজেক্ট ফান্ড সংগ্রহ।

> **v3.0 থেকে v3.1-এ যে গ্যাপ ও সম্ভাব্য কোড/SQL এরর সমাধান করা হয়েছে:**
> 1. `Rejected` ও `Expired` ইউজারের ক্ষেত্রে `UNIQUE` কনস্ট্রেইন্ট ও একই মোবাইল-এনআইডিতে মাল্টি-রো লগইন অস্পষ্টতা দূর করা।
> 2. Cron রান হওয়ার আগেই ২৪ ঘণ্টা পূর্ণ হলে ইন-ট্রানজেকশন অটো-এক্সপায়ারি আপডেট (যাতে ভুয়া Duplicate Entry এরর না আসে)।
> 3. ফর্ম সাবমিশন, রি-সাবমিশন ও অফলাইন এন্ট্রিতে `SELECT ... FOR UPDATE` ট্রানজেকশন লক এবং `slot_number` (1–100 `TINYINT`) ভিত্তিক গ্যাপ-সেফ সিরিয়াল অ্যাসাইনমেন্ট।
> 4. রিজেক্টেড বা এক্সপায়ার্ড পেমেন্টের বৈধ `transaction_id` পুনঃব্যবহারের জন্য `active_tx_id` Generated Column ও অফলাইনের জন্য অটো-রেফারেন্স।
> 5. `payments.amount` সার্ভার-সাইড এনফোর্সমেন্ট (`settings.per_slot_amount`), `'cash'` পেমেন্ট মেথড এবং `ON DELETE RESTRICT` ফরেন-কি সুরক্ষা।
> 6. `signature_base64`-এর বদলে স্যানিটাইজড PNG ফাইল স্টোরেজ (SVG XSS ও DB ব্লোট প্রতিরোধ)।
> 7. `mPDF` বাংলা যুক্তাক্ষর (`useOTL => 0xFF`), writable `tempDir`, স্ট্যাম্প পেপার মার্জিন ও লোকাল QR কোড লাইব্রেরি (`chillerlan/php-qrcode` / `endroid/qr-code`) নির্দিষ্টকরণ।
> 8. `view_doc.php`-তে Path Traversal প্রতিরোধ (`investor_id` + `doc_type` লুকআপ, `$_GET['file']` নিষিদ্ধ), Timezone সিঙ্ক (`Asia/Dhaka` / `+06:00`), PHP Upload Limits ও সেশন হার্ডেনিং।

---

## ১. ইউজার রোলস (User Roles)

1. **ভিজিটর (Public Visitor):** প্রজেক্টের বিস্তারিত, লাইভ ফান্ডিং কাউন্টার, লভ্যাংশ ক্যালকুলেটর দেখবেন এবং স্লট বুকিং ফর্ম পূরণ করবেন।
2. **ইনভেস্টর (Verified Investor — ১০০ পরিবার):** অ্যাপ্রুভড হওয়ার পর ড্যাশবোর্ডে লগইন করে বাংলা ও ইংরেজি ডিজিটাল চুক্তিপত্র, ইনভেস্টমেন্ট সার্টিফিকেট এবং QR মেম্বারশিপ কার্ড ডাউনলোড করবেন।
3. **সুপার অ্যাডমিন (Chairman & MD):** জনাব মো: শুকুর আলী (চেয়ারম্যান) এবং জনাব শাহরিয়ার রুবেল (ব্যবস্থাপনা পরিচালক)—যারা পেমেন্ট ভেরিফাই, স্লট অ্যাপ্রুভ/রিজেক্ট, অফলাইন এন্ট্রি, রিফান্ড লগ, রিসেট পিন এবং সাইট কন্ট্রোল করবেন।

---

## ২. কোর সিস্টেম লজিক ও সুরক্ষা নীতিমালা (Flawless Architecture)

### ২.১ এক পরিবার, এক স্লট নীতি (`1 NID = 1 Slot`) ও Safe Re-application ফ্লো
* প্রতিটি পরিবারের জন্য কেবল একটি সক্রিয় (`pending` বা `approved`) স্লট থাকতে পারবে।
* `investors` টেবিলে **MySQL Generated Column** (`active_nid`, `active_phone`) ব্যবহার করা হবে—যা কেবল `status IN ('pending', 'approved')` হলেই মান ধারণ করবে এবং `rejected` বা `expired` হলে `NULL` হবে।
* **ডুপ্লিকেট অ্যাকাউন্ট ও লগইন কনফ্লিক্ট প্রতিরোধ:**
  * `index.php` ফর্ম সাবমিশনের সময় ট্রানজেকশন লকের ভেতরে আগে `expires_at <= NOW()` পেন্ডিং রো-গুলোকে `expired` করে নিয়ে তারপর `phone` ও `nid_number` চেক করা হবে:
    * `pending` বা `approved` থাকলে -> সাবমিশন ব্লক।
    * অন্য কোনো NID-র সাথে এই `phone` (বা অন্য `phone`-এর সাথে এই `nid_number`) পূর্বে `rejected`/`expired` হিসেবে যুক্ত থাকলে -> সাবমিশন ব্লক করে সঠিক তথ্য দিতে বা অ্যাডমিনের সাথে যোগাযোগ করতে বলবে (যাতে দুই ব্যক্তির অ্যাকাউন্ট এক ফোনে মিশে না যায়)।
    * একই `phone + nid_number` পূর্বের `rejected`/`expired` রেকর্ড হলে -> ইউজারকে `login.php` দিয়ে লগইন করে ড্যাশবোর্ড থেকে রি-সাবমিট করার নির্দেশনা দেবে (অথবা ড্যাশবোর্ডেই স্লিপ রি-আপলোড করবে)। এতে এক পরিবারের নামে ডাটাবেসে একটিই ক্লিন `investors` রো থাকবে।

### ২.২ স্মার্ট স্লট লকিং, Concurrency ও Auto-Expiry
* মোট স্লট = `100` (`slot_number` `1` থেকে `100` পর্যন্ত)।
* **Active Pending শর্ত:** একটি স্লটকে কেবল তখনই রিজার্ভড ধরা হবে যখন `status = 'pending' AND expires_at > NOW()`।
* `Available Slots = 100 - (Approved Slots + Active Pending Slots)`।
* **Race Condition প্রতিরোধ (Pessimistic Locking):**
  * পাবলিক ফর্ম সাবমিশন, `Rejected`/`Expired` ইউজারের রি-সাবমিশন, অ্যাডমিন অফলাইন এন্ট্রি এবং অ্যাডমিন `Approve`—এই ৪টি অ্যাকশনের প্রতিটিই MySQL InnoDB ট্রানজেকশনের (`BEGIN ... COMMIT`) ভেতরে চলবে।
  * **অ্যাকশন সিকোয়েন্স (লকের ভেতর):**
    1. `SELECT total_slots, per_slot_amount, registration_status FROM settings WHERE id = 1 FOR UPDATE` দিয়ে রো-লক নেওয়া।
    2. `UPDATE investors SET status = 'expired', updated_at = NOW() WHERE status = 'pending' AND expires_at <= NOW()` এবং সংশ্লিষ্ট `payments`-এ `payment_status = 'expired'` আপডেট করা (যাতে Cron রান না হলেও সদ্য-এক্সপায়ার্ড স্লট ও `transaction_id` তাৎক্ষণিক মুক্ত হয়)।
    3. `COUNT(*)` (`status IN ('approved', 'pending')`) `< 100` এবং (`registration_status = 'open'`—অ্যাডমিন অফলাইন এন্ট্রি ছাড়া) যাচাই করে তবেই ইনসার্ট/অ্যাপ্রুভ করা।
* **সিরিয়াল স্লট অ্যাসাইনমেন্ট (`SSM-001`..`SSM-100`):**
  * `COUNT(*)+1` বা স্ট্রিং `MAX()` ব্যবহার না করে ট্রানজেকশন লকের ভেতর `SELECT slot_number FROM investors WHERE slot_number IS NOT NULL` থেকে `1..100`-এর মধ্যে **সর্বনিম্ন খালি পূর্ণসংখ্যা (`TINYINT`)** নির্বাচন করা হবে এবং সেটিকে `SSM-` + ৩-ডিজিট প্যাডিং (`sprintf('SSM-%03d', $n)`) দিয়ে `slot_code` সেট করা হবে। DB লেভেলেও `slot_number` (`UNIQUE`, `CHECK (slot_number BETWEEN 1 AND 100)`) সুরক্ষা থাকবে।
* **Hybrid Auto-Expiry ও Late Verification:**
  * প্রতি ১০ মিনিটে `cron/expire_slots.php` (CLI/Cron) মেয়াদোত্তীর্ণ `pending` রেকর্ডকে `expired` করবে ও `audit_logs`-এ লিখবে।
  * কোনো প্রকৃত পেমেন্ট ২৪ ঘণ্টা পর `expired` হয়ে গেলে:
    * স্লট খালি থাকলে অ্যাডমিন **"Re-open & Approve"** করতে পারবেন (ট্রানজেকশন লকে `< 100` যাচাই করে)।
    * ১০০ স্লট পূর্ণ হয়ে গেলে অ্যাডমিন **"Mark as Refund Required"** সিলেক্ট করে `refund_note` সংরক্ষণ করবেন।

### ২.৩ ডুপ্লিকেট পেমেন্ট প্রতিরোধ (Online ও Offline)
* `payments` টেবিলে `active_tx_id` Generated Column থাকবে: `CASE WHEN payment_status IN ('pending_verification', 'verified') THEN UPPER(TRIM(transaction_id)) ELSE NULL END` (`STORED UNIQUE`)।
* **কেন এটি জরুরি:** কোনো বিনিয়োগকারী অস্পষ্ট NID ছবির কারণে `rejected` হলে বা ২৪ ঘণ্টায় `expired` হলে তার `payments.payment_status` হবে `'rejected'` বা `'expired'`—ফলে একই বৈধ `transaction_id` দিয়ে সে পুনরায় আবেদন করতে পারবে, কিন্তু ভেরিফায়েড বা পেন্ডিং কোনো ট্রানজেকশন আইডি দ্বিতীয়বার ব্যবহার করা যাবে না।
* **অফলাইন/ক্যাশ পেমেন্ট:** অ্যাডমিন অফলাইন এন্ট্রিতে `Cash` বা ট্রানজেকশন আইডি ছাড়া ব্যাংক ডিপোজিট দিলে সার্ভার থেকে অটো-জেনারেটেড ইউনিক রেফারেন্স (যেমন: `OFFLINE-YYYYMMDD-<uniqid>`) তৈরি হবে।
* **Amount টেম্পারিং প্রতিরোধ:** ক্লায়েন্ট POST থেকে কোনো `amount` গ্রহণ করা হবে না; সার্ভার সবসময় `settings.per_slot_amount` (৳ ২০,০০০) সেট করবে।

### ২.৪ পাবলিক QR ভেরিফিকেশন ও Timezone সিঙ্ক
* প্রতিটি সার্টিফিকেট ও কার্ডে `https://sunamshop.com/verify.php?code=SSM-XXX&hash=YYYY` থাকবে (`verification_hash = bin2hex(random_bytes(32))`)।
* `verify.php`-তে `code` এবং `hash` (`hash_equals()` দিয়ে timing-safe তুলনা) উভয়ই মিললে এবং `status = 'approved'` হলে কেবল পাবলিক তথ্য দেখাবে; অন্যথায় `"Invalid or Inactive Membership"` দেখাবে।
* **Timezone সামঞ্জস্য:** PHP বুটস্ট্র্যাপে `date_default_timezone_set('Asia/Dhaka')` এবং PDO কানেকশনের সাথে সাথে `SET time_zone = '+06:00'` সেট করা হবে, যাতে PHP-র টাইম ও MySQL-এর `NOW()` / `expires_at` শতভাগ মিলে থাকে।

---

## ৩. বিস্তারিত মডিউল ও ফিচারসমূহ

### মডিউল ১: পাবলিক ইনভেস্টমেন্ট ল্যান্ডিং পেজ (`index.php`)
* **১.১ লাইভ ফান্ডিং ট্র্যাকার ও FOMO কাউন্টার:**
  * মোট লক্ষ্য: **৳ ২০,০০,০০০** (১০০ স্লট × ৳ ২০,০০০)।
  * রিয়েল-টাইম প্রগ্রেস বার: Confirmed টাকা, Active Reserved টাকা, যুক্ত পরিবার (`X / ১০০ পরিবার`) এবং খালি স্লট (`Y টি বাকি`)।
  * ১০০ স্লট পূর্ণ বা `registration_status = 'closed'` হলে UI এবং backend POST উভয়ই লক হয়ে *"সকল ১০০টি স্লট বুকড হয়ে গেছে / রেজিস্ট্রেশন বন্ধ রয়েছে"* নোটিশ দেখাবে।
* **১.২ বিশ্বাসযোগ্যতা ও প্রজেক্ট প্রোফাইল:**
  * সাপ্লাইলিংক বাংলাদেশ লিমিটেডের পরিচিতি, ট্রেড লাইসেন্স ও ইনকর্পোরেশন তথ্য; বাজেট ব্রেকডাউন; মূল ৩ শর্ত (**নিট লাভের ৬০% বণ্টন = ০.৬% প্রতি পরিবার + আজীবন ৫% বাজার ডিসকাউন্ট + ২ বছর লক-ইন**)।
* **১.৩ ইন্টারেক্টিভ লভ্যাংশ ও সাশ্রয় ক্যালকুলেটর:**
  * ইনপুট: পরিবারের মাসিক বাজার খরচ + সুপার শপের সম্ভাব্য মাসিক নিট লাভ। আউটপুট: বাৎসরিক ৫% সাশ্রয় + ০.৬% লভ্যাংশ + মোট বাৎসরিক রিটার্ন (%)।
* **১.৪ অনলাইন ইনভেস্টমেন্ট ও স্লট বুকিং ফর্ম:**
  * পেমেন্ট নির্দেশনা বক্স (ব্যাংক ও বিকাশ/নগদ মার্চেন্ট নম্বর, এক-ক্লিক কপি বাটন)।
  * **ধাপ ১ (ব্যক্তিগত তথ্য):** পূর্ণ নাম, পিতা/স্বামীর নাম, মোবাইল নম্বর (`^01[3-9][0-9]{8}$`), ইমেইল (ঐচ্ছিক—খালি থাকলে `NULL`, দিলে `FILTER_VALIDATE_EMAIL`), বর্তমান ঠিকানা, এনআইডি (`10/13/17` ডিজিট), পাসওয়ার্ড (ন্যূনতম ৮ ক্যারেক্টার)।
  * **ধাপ ২ (নমিনি তথ্য):** নমিনির নাম, সম্পর্ক, নমিনির মোবাইল/NID নম্বর।
  * **ধাপ ৩ (ডকুমেন্ট ও পেমেন্ট আপলোড):** NID ফ্রন্ট ও ব্যাক ছবি ও পেমেন্ট স্লিপ (`JPG/PNG/WEBP`, ক্লায়েন্ট-সাইডে `< 800KB`-তে কমপ্রেসড, সার্ভার সর্বোচ্চ `3MB` প্রতি ফাইল; `php.ini`-তে `upload_max_filesize >= 5M`, `post_max_size >= 16M` কনফিগার্ড), পেমেন্ট মেথড (`bank_transfer` / `bank_deposit` / `bkash` / `nagad`), ট্রানজেকশন আইডি।
  * **ধাপ ৪ (ডিজিটাল স্বাক্ষর ও সম্মতি):** HTML5 Canvas স্বাক্ষর প্যাড (`Clear` বাটনসহ)। সার্ভার-সাইডে শুধু বৈধ `PNG` স্ট্রিম (`<= 500KB`) যাচাই ও রি-এনকোড করে `../private_storage/signatures/`-এ ফাইল হিসেবে সংরক্ষণ করা হবে (DB-তে ফাইল পাথ `signature_file` থাকবে; SVG XSS ও DB ব্লোট রোধ)।

### মডিউল ২: ইনভেস্টর ড্যাশবোর্ড (`login.php` ও `dashboard.php`)
* **২.১ লগইন ও পাসওয়ার্ড রিকভারি (`login.php`):**
  * মোবাইল + পাসওয়ার্ড লগইন (প্রায়োরিটি অর্ডার: `approved` > `pending` > `rejected` > `expired`)।
  * **অ্যাডমিন রিসেট পিন ফ্লো:** অ্যাডমিন প্যানেল থেকে `random_int(100000, 999999)` দিয়ে ৬-ডিজিট পিন জেনারেট হবে (অ্যাডমিন স্ক্রিনে একবার দেখাবে; DB-তে `reset_pin_hash` ৩০ মিনিট মেয়াদে সেভ হবে)। ইউজার পিন দিয়ে ভেরিফাই করলে `failed_login_attempts`/`locked_until` রিসেট হয়ে বাধ্যতামূলক নতুন পাসওয়ার্ড সেট করার ফর্মে নিয়ে যাবে।
* **২.২ লাইভ স্ট্যাটাস কার্ড ও রি-সাবমিশন:**
  * *Pending:* পেমেন্ট ভেরিফিকেশন চলমান ও ২৪ ঘণ্টার লাইভ কাউন্টডাউন।
  * *Expired / Rejected:* কারণসহ স্ট্যাটাস এবং (স্লট খালি থাকলে ও `registration_status = 'open'` অথবা অ্যাডমিন অনুমোদিত হলে) নতুন ট্রানজেকশন আইডি ও স্লিপ আপলোডের ফর্ম—যা আগের রো-তে `payments`-এ নতুন রেকর্ড যোগ করে `investors.status = 'pending'` ও `expires_at = NOW() + INTERVAL 24 HOUR` আপডেট করবে।
  * *Approved:* অভিনন্দন ব্যানার ও স্থায়ী স্লট আইডি (`SSM-001`..`SSM-100`)।
* **২.৩ ডাউনলোডযোগ্য ডকুমেন্টস (শুধুমাত্র `Approved` ইউজারদের জন্য):**
  * **mPDF কনফিগারেশন (Critical):** writable `'tempDir' => __DIR__ . '/../private_storage/mpdf_tmp'`, `'mode' => 'utf-8'`, বাংলা ফন্ট (`SolaimanLipi` / `Nikosh`) এর জন্য `'useOTL' => 0xFF, 'useKashida' => 75` এবং `'autoScriptToLang' => true, 'autoLangToFont' => true` বাধ্যতামূলক (যাতে বাংলা যুক্তাক্ষর ভেঙে না যায়)।
  * **বাংলা চুক্তিপত্র (PDF):** ৩০০ টাকার স্ট্যাম্প ফরম্যাট (প্রিন্টের জন্য ফিজিক্যাল স্ট্যাম্পের ৩.২ ইঞ্চি টপ-মার্জিন অপশনসহ ও ডিজিটাল স্ট্যাম্প হেডার অপশনসহ), ইনভেস্টর ও নমিনির তথ্য, স্বাক্ষর, IP ও Timestamp।
  * **ইংরেজি চুক্তিপত্র (PDF):** পূর্ণাঙ্গ ইংরেজি ভার্সন।
  * **ইনভেস্টমেন্ট সার্টিফিকেট (PDF):** সিল, চেয়ারম্যান ও এমডি-র স্বাক্ষর ও লোকাল QR কোড (`chillerlan/php-qrcode` বা `endroid/qr-code`—কোনো এক্সটার্নাল QR API নয়)।
  * **ডিজিটাল মেম্বারশিপ কার্ড (`PNG` ও `PDF`):** PDF-এর জন্য `mPDF` এবং `PNG` ইমেজের জন্য সার্ভার-সাইড PHP `GD`/`Imagick` দিয়ে কার্ড রেন্ডারিং।

### মডিউল ৩: পাবলিক ভেরিফিকেশন পেজ (`verify.php`)
* `code` + `hash` (`hash_equals()`) ভ্যালিড এবং `status = 'approved'` হলে নাম, `SSM-XXX`, `৳ ২০,০০০`, `৫% ফ্ল্যাট ডিসকাউন্ট` ও `VERIFIED & ACTIVE` দেখাবে।

### মডিউল ৪: সুপার অ্যাডমিন প্যানেল (`admin/`)
* **৪.১ ওভারভিউ ড্যাশবোর্ড:** Confirmed টাকা, Active Pending টাকা, Approved (`X/100`), Active Reserved, Expired/Rejected ও খালি স্লট (`Y/100`)।
* **৪.২ ভেরিফিকেশন ও পেমেন্ট ম্যানেজমেন্ট:**
  * `All`, `Pending`, `Approved`, `Rejected`, `Expired` ট্যাব ও নাম/মোবাইল/Transaction ID সার্চ।
  * `view_doc.php`: কেবল `investor_id` ও `doc_type` (`nid_front`, `nid_back`, `slip`, `signature`) ইনপুট নেবে (কখনোই `$_GET['file']` নয়), DB থেকে ফাইল নাম নিয়ে Zoom/Rotate ভিউয়ারে দেখাবে।
  * **Approve / Reject / Late Verification:** ট্রানজেকশন লকের ভেতর `SSM-XXX` ও `verification_hash` অ্যাসাইন, Reject-এ `payments.payment_status = 'rejected'` ও কারণ সেভ, Expired-এ স্লট থাকলে "Re-open & Approve" এবং পূর্ণ থাকলে "Refund Required" + `refund_note`।
* **৪.৩ অফলাইন/ম্যানুয়াল এন্ট্রি:** অফিস ক্যাশ/ব্যাংক পেমেন্টে `cash` মেথড ও অটো-জেনারেটেড `OFFLINE-...` রেফারেন্সসহ সরাসরি `Approved` স্লট তৈরি।
* **৪.৪ নোটিফিকেশন, পিন রিসেট ও এক্সপোর্ট:** SMTP ইমেইল + ঐচ্ছিক SMS হুক, কপি-টু-হোয়াটসঅ্যাপ রেডি বাংলা মেসেজ টেমপ্লেট, রিসেট পিন জেনারেটর, CSV/Excel এক্সপোর্ট (CSV formula injection প্রতিরোধে `=`, `+`, `-`, `@` প্রিফিক্স স্যানিটাইজড), এবং `settings` কন্ট্রোল।

---

## ৪. ডাটাবেস আর্কিটেকচার (MySQL 8.0+ / MariaDB 10.3+ InnoDB Schema)

1. **`admins`**
   * `id`, `name`, `designation`, `email` (`UNIQUE`), `password_hash`, `failed_login_attempts` (`DEFAULT 0`), `locked_until` (`NULL`), `created_at`
2. **`investors`**
   * `id`, `slot_number` (`TINYINT UNSIGNED UNIQUE NULL`, `CHECK (slot_number BETWEEN 1 AND 100)`), `slot_code` (`VARCHAR(10) UNIQUE NULL`, e.g. `SSM-001`..`SSM-100`), `full_name`, `guardian_name`, `phone` (`VARCHAR(15) NOT NULL`), `email` (`VARCHAR(120) NULL`), `address`, `nid_number` (`VARCHAR(20) NOT NULL`), `nid_front`, `nid_back`, `nominee_name`, `nominee_relation`, `nominee_nid_phone`, `signature_file` (`VARCHAR(255)`), `verification_hash` (`CHAR(64) UNIQUE NULL`), `ip_address`, `password_hash`, `reset_pin_hash` (`NULL`), `reset_pin_expires_at` (`NULL`), `failed_login_attempts` (`DEFAULT 0`), `locked_until` (`NULL`), `status` (`ENUM('pending','approved','rejected','expired')`), `active_nid` (`VARCHAR(20) GENERATED ALWAYS AS (CASE WHEN status IN ('pending','approved') THEN nid_number ELSE NULL END) STORED UNIQUE`), `active_phone` (`VARCHAR(15) GENERATED ALWAYS AS (CASE WHEN status IN ('pending','approved') THEN phone ELSE NULL END) STORED UNIQUE`), `reject_reason`, `approved_by` (`FK -> admins.id NULL ON DELETE RESTRICT`), `expires_at`, `created_at`, `updated_at`, `approved_at`, `rejected_at`
3. **`payments`**
   * `id`, `investor_id` (`FK -> investors.id ON DELETE RESTRICT`), `amount` (`DECIMAL(10,2) NOT NULL`), `payment_method` (`ENUM('bank_transfer','bank_deposit','bkash','nagad','cash')`), `transaction_id` (`VARCHAR(100) NOT NULL`), `active_tx_id` (`VARCHAR(100) GENERATED ALWAYS AS (CASE WHEN payment_status IN ('pending_verification','verified') THEN UPPER(TRIM(transaction_id)) ELSE NULL END) STORED UNIQUE`), `slip_file` (`VARCHAR(255) NULL`), `payment_status` (`ENUM('pending_verification','verified','rejected','expired','refunded')`), `verified_by` (`FK -> admins.id NULL ON DELETE RESTRICT`), `verified_at`, `refund_note`, `created_at`
4. **`settings`**
   * `id` (`TINYINT PRIMARY KEY DEFAULT 1`), `target_amount`, `total_slots`, `per_slot_amount`, `bank_info`, `bkash_info`, `registration_status` (`ENUM('open','closed')`), `updated_at`
5. **`audit_logs`**
   * `id`, `admin_id` (`NULL` for system cron), `action`, `target_investor_id`, `details`, `ip_address`, `timestamp`
6. **`rate_limits`**
   * `id`, `ip_address`, `action_key`, `attempts`, `window_start` (`INDEX(ip_address, action_key)`)

*(দ্রষ্টব্য: হোস্টিং সার্ভারে পুরোনো MySQL 5.7 থাকলে `CHECK` বা Generated Column আচরণ মাইগ্রেশন স্ক্রিপ্ট চালানোর আগেই `SELECT VERSION()` দিয়ে যাচাই করে নিতে হবে।)*

---

## ৫. সিকিউরিটি, সার্ভার ও স্কোপ চেকলিস্ট

* **Web Root-এর বাইরে প্রাইভেট স্টোরেজ:** `../private_storage/kyc_docs/`, `../private_storage/signatures/`, ও `../private_storage/mpdf_tmp/` Web Root (`public_html`)-এর বাইরে থাকবে—Apache বা Nginx কোনোভাবেই সরাসরি অ্যাক্সেস সম্ভব নয়।
* **ফাইল আপলোড ও Path Traversal সুরক্ষা:** `finfo_file()` দিয়ে আসল MIME যাচাই + `GD`/`Imagick` রি-এনকোডিং (EXIF/পেলোড রিমুভ); `view_doc.php`-তে শুধু `investor_id` + `doc_type` হোয়াইটলিস্ট, `basename()` ও `realpath()` চেক, এবং `X-Content-Type-Options: nosniff` + `Cache-Control: no-store` হেডার।
* **সেশন হার্ডেনিং ও XSS/CSRF/SQLi:** `session.cookie_httponly = 1`, `session.cookie_secure = 1`, `session.cookie_samesite = 'Lax'`, লগইনে `session_regenerate_id(true)`, ইনভেস্টর ও অ্যাডমিন সেশন কি (`$_SESSION['investor_id']` বনাম `$_SESSION['admin_id']`) সম্পূর্ণ আলাদা; PDO (`ATTR_EMULATE_PREPARES => false`), `htmlspecialchars(..., ENT_QUOTES, 'UTF-8')` ও সব POST ফর্মে `hash_equals()` CSRF ভ্যালিডেশন।
* **CSV Formula Injection সুরক্ষা:** অ্যাডমিন CSV এক্সপোর্টে `=`, `+`, `-`, `@`, `\t`, `\r` দিয়ে শুরু হওয়া ভ্যালুর আগে `'` (single quote) যোগ করা হবে।
* **ভবিষ্যৎ ফেজ (v3.1 স্কোপের বাইরে):** ২ বছর লক-ইন পরবর্তী মুনাফা বণ্টন হিসাব (Profit Distribution Ledger) এবং সুপার শপ POS অটো-ডিসকাউন্ট বিলিং পরবর্তী সংস্করণে (v4.0) যুক্ত হবে।
