# Sunamshop.com — প্রজেক্ট ইমপ্লিমেন্টেশন ফেজ প্ল্যান (Phase-by-Phase Roadmap)

**ভিত্তি ডকুমেন্ট:** [prd-v3.1.md](prd-v3.1.md)  
**প্রজেক্ট:** Sunamshop.com Investor & Fundraising Portal (`sunamshop.com`)  
**মোট ইমপ্লিমেন্টেশন ফেজ:** ৭টি ধাপ (**Phase 0 থেকে Phase 6**) + **Phase 7 (ভবিষ্যৎ v4.0 / যা এই ধাপে হচ্ছে না)**

---

## টেকনোলজি স্ট্যাক (Technology Stack)

এই প্রজেক্টটি **React + Tailwind CSS** (ফ্রন্টএন্ড) এবং **PHP + MySQL (SQL)** (ব্যাকএন্ড REST API ও ডকুমেন্ট ইঞ্জিন) দিয়ে তৈরি হবে:

| লেয়ার | টেকনোলজি / টুল | ব্যবহার |
| :--- | :--- | :--- |
| **Frontend UI** | **React 18+ (Vite)** | পাবলিক ল্যান্ডিং পেজ, ৪-ধাপের বুকিং ফর্ম, ইনভেস্টর ড্যাশবোর্ড, অ্যাডমিন প্যানেল ও `/verify` পেজ |
| **Styling & UI** | **Tailwind CSS** | রেসপন্সিভ ডিজাইন, মোবাইল-ফ্রেন্ডলি কার্ড, প্রগ্রেস বার, মডাল ও প্রিমিয়াম লেআউট |
| **Frontend Utilities** | **HTML5 Canvas API** + Client Image Compression | ডিজিটাল স্বাক্ষর প্যাড এবং আপলোডের আগে `< 800KB` ইমেজ কমপ্রেশন |
| **Backend API** | **Native PHP 8.2+ (JSON REST API)** | `server/public/api/` এন্ডপয়েন্ট, সেশন অথেনটিকেশন, CSRF গার্ড, ফাইল ভ্যালিডেশন ও স্ট্রিমিং |
| **Database (SQL)** | **MySQL 8.0+ / MariaDB 10.3+ (InnoDB)** | PDO Prepared Statements, Generated Columns (`active_nid`, `active_phone`, `active_tx_id`), `FOR UPDATE` লকিং |
| **PDF ও ডকুমেন্ট ইঞ্জিন** | **mPDF** (`mpdf/mpdf`) + **SolaimanLipi / Nikosh** | বাংলা (৩০০ টাকার স্ট্যাম্প ফরম্যাট) ও ইংরেজি ডিজিটাল চুক্তিপত্র ও ইনভেস্টমেন্ট সার্টিফিকেট (PDF) |
| **QR ও কার্ড ইমেজ** | **chillerlan/php-qrcode** + **PHP GD / Imagick** | লোকাল অফলাইন-সেফ QR জেনারেশন, `PNG` মেম্বারশিপ কার্ড ও ইমেজ রি-এনকোডিং |
| **Email & Automation** | **PHPMailer** + **PHP CLI Cron** | SMTP নোটিফিকেশন এবং প্রতি ১০ মিনিটে `server/cron/expire_slots.php` অটো-এক্সপায়ারি |

---

## একনজরে ফেজ ওভারভিউ

| ফেজ | নাম | মূল কাজ | স্ট্যাটাস / স্কোপ |
| :--- | :--- | :--- | :--- |
| **Phase 0** | সার্ভার এনভায়রনমেন্ট ও প্রজেক্ট সেটআপ | `user/`, `admin_frontend/`, `server/` কাঠামো, Composer ও PHP কনফিগ | **কাজ হবে (v3.1)** |
| **Phase 1** | ডাটাবেস স্কিমা (SQL) ও কোর PHP সিকিউরিটি | `server/database/schema.sql`, ট্রানজেকশন লকিং, CSRF, Rate Limit, ফাইল স্যানিটাইজার ও Timezone সিঙ্ক | **কাজ হবে (v3.1)** |
| **Phase 2** | পাবলিক ল্যান্ডিং পেজ ও স্লট বুকিং (`user/` + `server/`) | লাইভ কাউন্টার, ক্যালকুলেটর, ৪ ধাপের React ফর্ম, ইমেজ কমপ্রেশন, Canvas স্বাক্ষর ও `book-slot.php` | **কাজ হবে (v3.1)** |
| **Phase 3** | ইনভেস্টর পোর্টাল ও ড্যাশবোর্ড (`user/` + `server/`) | লগইন, অ্যাডমিন Reset PIN, লাইভ স্ট্যাটাস ও `Rejected`/`Expired` রি-সাবমিশন | **কাজ হবে (v3.1)** |
| **Phase 4** | PDF/PNG ডকুমেন্ট ইঞ্জিন ও QR ভেরিফিকেশন | বাংলা ও ইংরেজি চুক্তিপত্র, সার্টিফিকেট, `PNG/PDF` মেম্বারশিপ কার্ড ও `verify.php` / `/verify` | **কাজ হবে (v3.1)** |
| **Phase 5** | সুপার অ্যাডমিন প্যানেল (`admin_frontend/` + `server/`) | React অ্যাডমিন UI, `view_doc.php`, অফলাইন এন্ট্রি, CSV এক্সপোর্ট, নোটিফিকেশন ও Cron | **কাজ হবে (v3.1)** |
| **Phase 6** | QA টেস্টিং, সিকিউরিটি অডিট ও লাইভ ডিপ্লয়মেন্ট | `user/` ও `admin_frontend/` বিল্ড, Race condition টেস্ট, XSS/Path Traversal চেক ও গো-লাইভ | **কাজ হবে (v3.1)** |
| **Phase 7 (v4.0)** | পোস্ট-ফান্ডিং ও POS/গেটওয়ে অটোমেশন | লভ্যাংশ বণ্টন লেজার, দোকানের POS ডিসকাউন্ট ও অটো পেমেন্ট গেটওয়ে | **এখন হবে না (v4.0)** |

---

## বিস্তারিত ফেজ প্ল্যান (কী কী কাজ হবে)

### Phase 0: প্রজেক্ট সেটআপ ও সার্ভার কনফিগারেশন
* **মূল ৩-ফোল্ডার কাঠামো তৈরি:**
  * `user/` (React + Vite + Tailwind CSS): পাবলিক ল্যান্ডিং পেজ, বুকিং ফর্ম, ইনভেস্টর লগইন ও ড্যাশবোর্ড। প্রোডাকশন বিল্ড যাবে `server/public/`-এ (ডেভে পোর্ট `5173` থেকে `/api` প্রক্সি হবে)।
  * `admin_frontend/` (React + Vite + Tailwind CSS): সুপার অ্যাডমিন প্যানেল (চেয়ারম্যান ও এমডি)। প্রোডাকশন বিল্ড যাবে `server/public/admin/`-এ `base: '/admin/'` সহ (ডেভে পোর্ট `5174`)।
  * `server/` (PHP 8.2+ ও SQL ব্যাকএন্ড):
    * Web Root (`server/public/`): `api/{public,investor,admin,documents}/`, `admin/`, `verify.php`, `.htaccess` (ডুয়াল SPA রাউটিং + সিকিউরিটি হেডার), `.user.ini`।
    * Web Root-এর বাইরে (`server/private_storage/`): `kyc_docs/`, `signatures/`, `mpdf_tmp/`।
    * ব্যাকএন্ড মডিউল: `server/includes/`, `server/templates/`, `server/resources/fonts/`, `server/database/`, `server/cron/`।
* **PHP লাইব্রেরি ও ফন্ট (`server/composer.json`):**
  * `mpdf/mpdf` (বাংলা ও ইংরেজি PDF জেনারেশন)।
  * `chillerlan/php-qrcode` (অফলাইন-সেফ লোকাল QR কোড ইমেজ তৈরি)।
  * `phpmailer/phpmailer` (SMTP ইমেইল নোটিফিকেশন)।
  * বাংলা ইউনিকোড ফন্ট (`SolaimanLipi.ttf` / `Nikosh.ttf`) `server/resources/fonts/`-এ সেটআপ।
* **Frontend প্যাকেজ (`user/package.json` ও `admin_frontend/package.json`):**
  * `react`, `react-dom`, `react-router-dom`, `tailwindcss`, `lucide-react`।
* **সার্ভার ও PHP কনফিগ:**
  * `upload_max_filesize >= 5M`, `post_max_size >= 16M` নিশ্চিত করা।
  * `session.cookie_httponly = 1`, `session.cookie_samesite = 'Lax'` (এবং HTTPS প্রোডাকশনে `cookie_secure = 1`)।
  * `date_default_timezone_set('Asia/Dhaka')` সেটআপ।

---

### Phase 1: ডাটাবেস আর্কিটেকচার (SQL) ও কোর PHP সিকিউরিটি লেয়ার
* **ডাটাবেস তৈরি (`server/database/schema.sql`):**
  * ৬টি InnoDB টেবিল: `admins`, `investors`, `payments`, `settings`, `audit_logs`, `rate_limits`।
  * Generated Columns: `active_nid`, `active_phone` (`investors`-এ) এবং `active_tx_id` (`payments`-এ)।
  * কনস্ট্রেইন্ট ও সুরক্ষা: `slot_number` (`TINYINT UNSIGNED UNIQUE`, `CHECK (1..100)`), `ON DELETE RESTRICT` ফরেন কি।
  * প্রাথমিক Seed ডেটা: `settings` টেবিলে লক্ষ্যমাত্রা `2000000`, `total_slots = 100`, `per_slot_amount = 20000`, `registration_status = 'open'` এবং চেয়ারম্যান ও এমডি-র `admins` অ্যাকাউন্ট।
* **কোর PHP হেল্পার ও লজিক (`server/includes/`):**
  * `db.php`: PDO কানেকশন (`ATTR_EMULATE_PREPARES => false`) + `SET time_zone = '+06:00'`।
  * `security.php`: JSON response helper, সেশন-ভিত্তিক CSRF টোকেন এন্ডপয়েন্ট + `hash_equals()` ভ্যালিডেশন, XSS escape (`htmlspecialchars`), `rate_limits` টেবিল দিয়ে IP+Account রেট-লিমিটিং, আলাদা `investor_id` ও `admin_id` সেশন গার্ড, এবং `finfo_file()` + `GD/Imagick` ইমেজ রি-এনকোডিং ভ্যালিডেটর।
  * `slot_engine.php`: `SELECT ... FROM settings WHERE id = 1 FOR UPDATE` ট্রানজেকশন লক, ইন-ট্রানজেকশন `expires_at <= NOW()` অটো-এক্সপায়ারি আপডেট এবং `1..100`-এর মধ্যে সর্বনিম্ন খালি `slot_number` বের করার ফাংশন।

---

### Phase 2: পাবলিক ল্যান্ডিং পেজ ও স্লট বুকিং ফ্লো (`user/` + `server/`)
* **PHP API এন্ডপয়েন্ট (`server/public/api/public/`):**
  * `GET /api/public/summary.php`: লাইভ ফান্ডিং স্ট্যাটাস (Confirmed টাকা, Active Pending টাকা, যুক্ত পরিবার `X / ১০০`, খালি স্লট, ব্যাংক/বিকাশ তথ্য ও `registration_status`)।
  * `POST /api/public/book-slot.php`: ট্রানজেকশন লক, `1 NID = 1 Slot`, ভিন্ন NID-র সাথে ফোন কনফ্লিক্ট ব্লক, `amount = settings.per_slot_amount` এনফোর্স, NID ও পেমেন্ট স্লিপ রি-এনকোড করে `server/private_storage/kyc_docs/`-এ সেভ, PNG স্বাক্ষর `server/private_storage/signatures/`-এ সেভ, `24h` `expires_at` সেট।
* **React + Tailwind UI (`user/` — রুট `/`):**
  * লাইভ ফান্ডিং প্রগ্রেস বার ও FOMO কাউন্টার (১০০ স্লট পূর্ণ বা `closed` হলে ফর্ম অটো-লক)।
  * সাপ্লাইলিংক বাংলাদেশ লিমিটেডের প্রোফাইল, বাজেট ব্রেকডাউন ও মূল ৩ শর্ত (৬০% লাভ বণ্টন = ০.৬% প্রতি পরিবার, আজীবন ৫% ডিসকাউন্ট, ২ বছর লক-ইন)।
  * ইন্টারেক্টিভ লভ্যাংশ ও সাশ্রয় ক্যালকুলেটর (Tailwind রেঞ্জ স্লাইডার)।
  * ৪ ধাপের বুকিং উইজার্ড: ধাপ ১–৪ ভ্যালিডেশন, ক্লায়েন্ট-সাইড ইমেজ কমপ্রেশন (`< 800KB`), ও HTML5 Canvas ডিজিটাল স্বাক্ষর প্যাড।

---

### Phase 3: ইনভেস্টর পোর্টাল ও ড্যাশবোর্ড (`user/` + `server/`)
* **PHP API এন্ডপয়েন্ট (`server/public/api/investor/`):**
  * `POST /api/investor/login.php`: মোবাইল + পাসওয়ার্ড লগইন (`approved > pending > rejected > expired` প্রায়োরিটি), ৫ বার ভুলে ১৫ মিনিট অ্যাকাউন্ট লক।
  * `POST /api/investor/verify-pin.php` ও `POST /api/investor/set-password.php`: অ্যাডমিন-জেনারেটেড ৬-ডিজিট Reset PIN ভেরিফিকেশন ও বাধ্যতামূলক নতুন পাসওয়ার্ড সেট।
  * `GET /api/investor/me.php` ও `POST /api/investor/resubmit.php`: ড্যাশবোর্ড ডেটা ও `Rejected`/`Expired` ইউজারের রি-সাবমিশন (ট্রানজেকশন লকের ভেতর)।
* **React + Tailwind UI (`user/` — `/login`, `/dashboard`):**
  * লগইন ও Reset PIN ফ্লো।
  * লাইভ স্ট্যাটাস কার্ড: `Pending` (২৪ ঘণ্টা কাউন্টডাউন), `Expired`, `Rejected` (কারণসহ) এবং `Approved` (`SSM-XXX` ব্যাজ ও ডকুমেন্ট ডাউনলোড বাটন)।

---

### Phase 4: অফিশিয়াল ডকুমেন্ট ইঞ্জিন ও QR ভেরিফিকেশন
* **ডকুমেন্ট ডাউনলোড এন্ডপয়েন্ট (`server/public/api/documents/` — কেবল `Approved` ইনভেস্টরের সেশনে):**
  * **বাংলা ও ইংরেজি ডিজিটাল চুক্তিপত্র (`contract.php?lang=bn|en&stamp=physical|digital`):** `mPDF` (`useOTL => 0xFF`, `useKashida => 75`, `mpdf_tmp`), ৩০০ টাকার ফিজিক্যাল স্ট্যাম্পে প্রিন্টের ৩.২ ইঞ্চি টপ-মার্জিন অপশন + ডিজিটাল স্ট্যাম্প অপশন, ইনভেস্টর, নমিনি, স্বাক্ষর, IP ও Timestamp।
  * **ইনভেস্টমেন্ট সার্টিফিকেট (`certificate.php`):** `mPDF`—সিল, চেয়ারম্যান ও এমডি স্বাক্ষর ও `chillerlan/php-qrcode` দিয়ে তৈরি QR কোড।
  * **ডিজিটাল মেম্বারশিপ কার্ড (`card.php?format=png|pdf`):** PDF (`mPDF`) ও `PNG` (PHP `GD`/`Imagick`)—নাম, `SSM-XXX` ও স্ক্যানযোগ্য QR কোডসহ।
* **পাবলিক ভেরিফিকেশন (`server/public/verify.php`, `/api/public/verify.php` ও `user/` `/verify`):**
  * `https://sunamshop.com/verify.php?code=SSM-XXX&hash=YYYY`-তে `hash_equals()` ও `status = 'approved'` যাচাই করে প্রাইভেসি-সেফ পাবলিক কার্ড দেখানো; ভুল হ্যাশে `"Invalid or Inactive Membership"`।

---

### Phase 5: সুপার অ্যাডমিন প্যানেল, অফলাইন এন্ট্রি ও অটোমেশন (`admin_frontend/` + `server/`)
* **PHP API ও ডকুমেন্ট ভিউয়ার (`server/public/api/admin/`):**
  * `login.php`, `overview.php`, `investors.php` (ফিল্টার/সার্চ)।
  * `view_doc.php`: কেবল `investor_id` + `doc_type` হোয়াইটলিস্ট দিয়ে `server/private_storage/` থেকে সুরক্ষিত স্ট্রিমিং।
  * `approve.php` (ট্রানজেকশন লকে সর্বনিম্ন খালি `slot_number` `1..100` ও `verification_hash` অ্যাসাইন), `reject.php` (কারণ ও `refund_note`), `late_action.php` (`Re-open & Approve` / `Refund Required`)।
  * `offline_entry.php` (`cash`/ব্যাংক পেমেন্টে অটো `OFFLINE-YYYYMMDD-...` রেফারেন্সসহ সরাসরি `Approved`)।
  * `generate_pin.php` (৬-ডিজিট Reset PIN), `export_csv.php` (CSV Formula Injection সেফ), `settings.php` (`Open/Closed`, ব্যাংক/বিকাশ তথ্য)।
* **React + Tailwind Admin UI (`admin_frontend/` — `/admin/*`):**
  * ওভারভিউ স্ট্যাটস, `All`/`Pending`/`Approved`/`Rejected`/`Expired` ট্যাব, Zoom/Rotate ইমেজ ভিউয়ার মডাল, কপি-টু-হোয়াটসঅ্যাপ বাংলা মেসেজ টেমপ্লেট, অফলাইন এন্ট্রি ফর্ম ও সেটিংস পেজ।
* **অটোমেশন ও নোটিফিকেশন:**
  * `server/includes/mailer.php` (PHPMailer SMTP + ঐচ্ছিক SMS হুক)।
  * `server/cron/expire_slots.php`: প্রতি ১০ মিনিটে মেয়াদোত্তীর্ণ `pending` রো-কে `expired` করা ও `audit_logs`-এ লেখা।

---

### Phase 6: QA টেস্টিং, সিকিউরিটি অডিট ও প্রোডাকশন ডিপ্লয়মেন্ট
* **কনকারেন্সি ও এজ-কেস টেস্ট:**
  * ৯৯টি স্লট পূর্ণ থাকা অবস্থায় একসাথে ৩টি রিকোয়েস্ট পাঠিয়ে ১০০ স্লট ক্যাপ ও ইউনিক `SSM-XXX` যাচাই।
  * ২৪ ঘণ্টা পার হওয়ার পর Cron রান হওয়ার আগেই রি-সাবমিশন ও `active_tx_id` রি-ইউজ টেস্ট।
* **সিকিউরিটি ও ডকুমেন্ট টেস্ট:**
  * `view_doc.php` Path Traversal, ভুয়া MIME/SVG পেলোড আপলোড, CSRF, Brute-force Lockout ও Timezone (`+06:00`) টেস্ট।
  * বাংলা চুক্তিপত্রে যুক্তাক্ষর রেন্ডারিং ও `PNG` কার্ডের কোয়ালিটি যাচাই।
* **প্রোডাকশন বিল্ড ও গো-লাইভ:**
  * `user/` থেকে `npm run build` (-> `server/public/`) এবং `admin_frontend/` থেকে `npm run build` (-> `server/public/admin/`) করে ডিপ্লয়।
  * `server/private_storage/` পারমিশন, Cron Job সেটআপ, HTTPS/SSL এনফোর্সমেন্ট ও ডেইলি DB ব্যাকআপ।

---

## যে কাজগুলো এই প্ল্যানে (v3.1) হবে না — ভবিষ্যৎ ফেজ (Phase 7 / v4.0)

v3.1 পোর্টালটি কেবল **১০০ পরিবার থেকে ৳ ২০,০০,০০০ ফান্ড সংগ্রহ, KYC যাচাই এবং ডিজিটাল চুক্তিপত্র/কার্ড ইস্যু** পর্যন্ত সীমাবদ্ধ। নিচের ফিচারগুলো এই ধাপে তৈরি হবে না (ভবিষ্যতে v4.0-এ যুক্ত করা যাবে):

1. **মুনাফা হিসাব ও লভ্যাংশ বণ্টন লেজার (Profit Distribution & Payout Ledger):** ২ বছর লক-ইন শেষ হওয়ার পর সুপার শপের নিট লাভ থেকে ০.৬% হারে ১০০ পরিবারকে টাকা পাঠানো ও পে-আউট ট্র্যাকিং।
2. **সুপার শপ POS বিলিং ও ৫% ডিসকাউন্ট ট্রানজেকশন লগ:** দোকানের ক্যাশ কাউন্টার সফটওয়্যারের (POS) সাথে API ইন্টেগ্রেশন ও ছাড়ের লগ রাখা (v3.1-এ ক্যাশিয়ার শুধু `verify.php` QR স্ক্যান করে সদস্যের স্ট্যাটাস যাচাই করবেন)।
3. **অটোমেটেড পেমেন্ট গেটওয়ে (SSLCommerz / bKash PGW):** গেটওয়ে চার্জ এড়াতে v3.1-এ সরাসরি ব্যাংক/বিকাশ/নগদ মার্চেন্টে পাঠিয়ে স্লিপ আপলোড + অ্যাডমিন ভেরিফিকেশন রাখা হয়েছে।
4. **ইনভেস্টর নিজের প্রোফাইল/নমিনি এডিট:** একবার সাবমিট ও অ্যাপ্রুভ হওয়ার পর আইনি নিরাপত্তার স্বার্থে ইনভেস্টর নিজে নাম, NID বা নমিনি পরিবর্তন করতে পারবেন না।
