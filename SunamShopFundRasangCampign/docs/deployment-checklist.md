# Sunamshop.com — প্রোডাকশন ডিপ্লয়মেন্ট ও গো-লাইভ চেকলিস্ট

এই চেকলিস্টটি অনুসরণ করে `server/`, `user/`, এবং `admin_frontend/` প্রোডাকশনে (`https://sunamshop.com`) লাইভ করবেন।

---

## ১. প্রোডাকশন বিল্ড যাচাই
* `user/` বিল্ড: `npm --prefix user run build` -> আউটপুট `server/public/index.html` এবং `server/public/assets/user/`।
* `admin_frontend/` বিল্ড: `npm --prefix admin_frontend run build` -> আউটপুট `server/public/admin/index.html` এবং `server/public/admin/assets/`।
* সার্ভার ডিপেনডেন্সি: `server/` ফোল্ডারে `composer install --no-dev --optimize-autoloader` নিশ্চিত করুন।

## ২. `server/.env` এবং সিকিউরিটি কনফিগারেশন
* `APP_ENV=production`
* `APP_URL=https://sunamshop.com`
* `APP_TIMEZONE=Asia/Dhaka`
* `APP_SECRET=` নতুন ৬৪-ক্যারেক্টার র‍্যান্ডম হেক্স কী সেট করুন (যেমন: `php -r "echo bin2hex(random_bytes(32));"`)।
* `CORS_ALLOWED_ORIGINS=` সেম-অরিজিন হোস্টিং হলে খালি রাখুন (অথবা কেবল অনুমোদিত ডোমেইন দিন)।
* প্রোডাকশন MySQL ক্রেডেনশিয়াল (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`) ও SMTP (`MAIL_ENABLED=true`, `MAIL_*`) সেট করুন।

## ৩. ডাটাবেস ও অ্যাডমিন অ্যাকাউন্ট
* `server/database/schema.sql` ও `server/database/seed.sql` ইমপোর্ট করুন।
* `php server/database/seed_admins.php` রান করে **চেয়ারম্যান ও এমডি-র ডিফল্ট পাসওয়ার্ড সাথে সাথে পরিবর্তন করুন** (অথবা `.env`-এ শক্তিশালী `SEED_CHAIRMAN_PASS` ও `SEED_MD_PASS` দিয়ে রান করুন)।
* অ্যাডমিন প্যানেল থেকে (`সেটিংস` ট্যাব) আসল ব্যাংক অ্যাকাউন্ট, রাউটিং নম্বর এবং বিকাশ/নগদ মার্চেন্ট নম্বর আপডেট করুন।

## ৪. ওয়েব সার্ভার, PHP এক্সটেনশন ও ফোল্ডার পারমিশন
* ওয়েব সার্ভারের **DocumentRoot** পয়েন্ট করবে শুধুমাত্র `server/public/`-এ (কখনোই `server/` রুটে নয়)।
* `server/private_storage/` (`kyc_docs/`, `signatures/`, `mpdf_tmp/`) Web Root-এর বাইরে থাকবে এবং PHP প্রসেসের রাইট পারমিশন (`chmod 750` / `770`) থাকবে।
* PHP 8.2+ এক্সটেনশন সক্রিয় আছে কি না নিশ্চিত করুন: `pdo_mysql`, `gd`, `fileinfo`, `mbstring`, `openssl`।
* `php.ini` / `.user.ini`-তে `upload_max_filesize = 5M`, `post_max_size = 16M`, এবং HTTPS প্রোডাকশনে `session.cookie_secure = 1` নিশ্চিত করুন।
* **Nginx ব্যবহার করলে:** `.htaccess`-এর বদলে `try_files $uri $uri/ /index.html;` এবং `/admin/` লোকেশনে `try_files $uri $uri/ /admin/index.html;` কনফিগ যোগ করুন।

## ৫. বাংলা ফন্ট ও PDF যাচাই
* `server/resources/fonts/`-এ `SolaimanLipi.ttf` (অথবা `Nikosh.ttf` / `HindSiliguri-Regular.ttf` + `HindSiliguri-Bold.ttf`) আছে কি না যাচাই করুন।

## ৬. Cron Job ও ব্যাকআপ অটোমেশন
* প্রতি ১০ মিনিটে স্বয়ংক্রিয় স্লট এক্সপায়ারি Cron সেট করুন:
  ```cron
  */10 * * * * /usr/bin/php /path/to/server/cron/expire_slots.php >> /var/log/sunamshop_cron.log 2>&1
  ```
* ডেইলি MySQL ব্যাকআপ (`mysqldump`) ও `server/private_storage/` অফসাইট ব্যাকআপ সক্রিয় করুন।
* SSL সার্টিফিকেট (HTTPS) এবং HTTP -> HTTPS অটো-রিডাইরেক্ট চালু করুন।
