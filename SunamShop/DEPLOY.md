# SunamShop ERP — Live Server Deployment Guide

এই গাইডে আমাদের প্রোজেক্টের বর্তমান স্ট্রাকচার (`admin/` React + Vite এবং `server/` Pure PHP + MySQL) অনুযায়ী লাইভ সার্ভারে (cPanel / Shared Hosting / Apache VPS) ডিপ্লয় করার সব ধাপ দেওয়া হলো।

---

## ডিপ্লয় করার আগে দ্রুত চেকলিস্ট

1. `admin/` ফোল্ডারে প্রোডাকশন বিল্ড (`npm run build`) সম্পন্ন করা
2. MySQL ডাটাবেজ তৈরি করে SQL ফাইল ইমপোর্ট করা
3. `server/.env` প্রোডাকশন কনফিগারেশন সেট করা
4. ফাইল আপলোড ও `.htaccess` (API, Uploads, Authorization হেডার, SPA রিলোড ফিক্স) সেট করা
5. PHP ভার্সন/লিমিট, ফোল্ডার পারমিশন, SSL ও পাসওয়ার্ড চেক করা

---

## ধাপ ১: React-এর Production Build তৈরি (`admin/dist/`)

আপনার লোকাল কম্পিউটারে টার্মিনালে গিয়ে টাইপ চেক ও প্রোডাকশন বিল্ড রান করুন:

```powershell
cd admin
npx tsc --noEmit
npm run build
```

- বিল্ড সফল হলে `admin/dist/` ফোল্ডারে `index.html` ও `assets/` তৈরি হবে।
- লাইভ সার্ভারে Node.js বা `npm run dev` চালানোর **দরকার নেই** — শুধু `admin/dist/`-এর ভেতরের ফাইলগুলো সার্ভারে আপলোড করলেই হবে।

---

## ধাপ ২: লাইভ MySQL ডাটাবেজ তৈরি ও SQL ইমপোর্ট

1. লাইভ হোস্টিংয়ের **cPanel → MySQL® Databases** (বা VPS MySQL)-এ গিয়ে:
   - একটি নতুন ডাটাবেজ তৈরি করুন (যেমন: `yourcpanel_sunamshop_db`)
   - একটি নতুন MySQL ইউজার ও শক্তিশালী পাসওয়ার্ড তৈরি করুন
   - ইউজারটিকে ওই ডাটাবেজে **All Privileges** দিন
2. **phpMyAdmin**-এ গিয়ে নতুন ডাটাবেজ সিলেক্ট করে **Import** ট্যাবে যান:
   - ফ্রেশ সেটআপের জন্য `server/database/sunamshop_db.sql` ইমপোর্ট করুন।
   - আর লোকালে ইতিমধ্যে পণ্য/কাস্টমার/সেটিংস এন্ট্রি করে থাকলে লোকাল phpMyAdmin থেকে ওই ডাটাবেজ **Export (`.sql`)** করে লাইভে ইমপোর্ট করুন।

---

## ধাপ ৩: `server/.env` কনফিগারেশন

`server/.env.example` কপি করে লাইভ সার্ভারে `server/.env` নামে সেভ করুন ([Config.php](server/core/Config.php) এই ফাইলটি রিড করে):

```env
APP_ENV=production
APP_DEBUG=false

DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=yourcpanel_sunamshop_db
DB_USERNAME=yourcpanel_db_user
DB_PASSWORD=your_strong_db_password

APP_TIMEZONE=Asia/Dhaka
TOKEN_TTL_HOURS=24
MAX_UPLOAD_BYTES=20971520
```

> **গুরুত্বপূর্ণ:** লাইভে `APP_DEBUG=false` অবশ্যই রাখবেন, যাতে কোনো অনাকাঙ্ক্ষিত ডাটাবেজ বা কোড এরর ব্রাউজারে না দেখায়।

---

## ধাপ ৪: সার্ভারে ফাইল আপলোড (Same Domain — সবচেয়ে সহজ পদ্ধতি)

বর্তমানে ফ্রন্টএন্ডের [api.ts](admin/src/lib/api.ts)-এ `API_BASE = '/api/V1/Admin'` সেট করা আছে এবং লোগো/ছবি `/uploads/...` থেকে লোড হয়। তাই একই ডোমেইনে (`https://yourdomain.com`) ডিপ্লয় করলে কোনো কোড পরিবর্তন ছাড়াই সব চলবে।

### অপশন A: Shared Hosting (`public_html/`-এর ভেতর `server/` রেখে — সহজতম)

আপনার ডোমেইনের `public_html/` ফোল্ডারের ভেতর ফাইলগুলো এভাবে রাখুন:

```text
public_html/
├── .htaccess          ← নিচের ধাপ ৫-এর কোড বসবে
├── index.html         ← admin/dist/ থেকে
├── assets/            ← admin/dist/assets/ থেকে
└── server/            ← লোকাল server/ ফোল্ডার (node_modules নেই)
    ├── .env           ← ধাপ ৩-এ তৈরি করা প্রোডাকশন .env
    ├── api/
    ├── core/
    ├── database/
    └── public/
        ├── index.php
        └── uploads/
```

### অপশন B: `server/` ফোল্ডার `public_html`-এর বাইরে রাখা (VPS / উন্নত নিরাপত্তা)

- `/home/username/sunamshop-server/` ফোল্ডারে `server/` রাখুন।
- শুধু `server/public/uploads` কে `public_html/uploads` হিসেবে symlink করুন এবং `public_html/.htaccess`-এ `/api/...` রিকোয়েস্টকে `server/public/index.php`-এ রাউট করুন (অথবা VirtualHost `Alias /api` ব্যবহার করুন)।

---

## ধাপ ৫: Apache `.htaccess` কনফিগারেশন (অপশন A-এর জন্য)

cPanel/Apache শেয়ার্ড হোস্টিংয়ে ৩টি বিষয় নিশ্চিত করতে হয়:
1. `/api/...` রিকোয়েস্টগুলো `server/public/index.php`-এ পাঠানো
2. `/uploads/...` ছবিগুলো `server/public/uploads/` থেকে সার্ভ করা
3. Apache যেন `Authorization: Bearer <token>` হেডার কেটে না দেয় (`AuthMiddleware.php`-এর জন্য জরুরি)
4. React পেজ রিলোড (`F5`) দিলে যেন 404 না হয়ে `index.html` লোড হয়
5. `server/.env`, `server/core/`, `server/database/` ডিরেক্ট ব্রাউজার এক্সেস ব্লক করা

### ১) `public_html/.htaccess`

```apache
<IfModule mod_rewrite.c>
    RewriteEngine On

    # 1. Preserve Authorization Bearer token header for PHP (cPanel/FastCGI fix)
    RewriteCond %{HTTP:Authorization} .
    RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]

    # 2. Block direct web access to private server internals
    RewriteRule ^server/(core|database|\.env|composer\.json) - [F,L,NC]

    # 3. Route /uploads/* files to server/public/uploads/*
    RewriteRule ^uploads/(.*)$ server/public/uploads/$1 [L]

    # 4. Route /api/* requests to PHP API front controller
    RewriteRule ^api(/.*)?$ server/public/index.php [QSA,L]

    # 5. Serve existing static React files directly
    RewriteCond %{REQUEST_FILENAME} -f [OR]
    RewriteCond %{REQUEST_FILENAME} -d
    RewriteRule ^ - [L]

    # 6. React SPA fallback for all client routes (/home, /sells, /products, etc.)
    RewriteRule ^ index.html [L]
</IfModule>
```

### ২) `public_html/server/.htaccess` (অতিরিক্ত নিরাপত্তা স্তর)

```apache
<FilesMatch "^\.env|composer\.(json|lock)|\.sql$|\.md$">
    Require all denied
</FilesMatch>
```

---

## ধাপ ৬: আলাদা সাবডোমেইনে ডিপ্লয় করতে চাইলে (ঐচ্ছিক)

যদি ফ্রন্টএন্ড `https://admin.yourdomain.com` আর ব্যাকএন্ড `https://api.yourdomain.com`-এ আলাদা রাখতে চান:
1. `api.yourdomain.com`-এর DocumentRoot সরাসরি `server/public/` ফোল্ডারে পয়েন্ট করুন।
2. `admin/src/lib/api.ts`-এ `API_BASE` এবং ছবি/লোগোর `/uploads/...` URL-গুলোতে `import.meta.env.VITE_API_ORIGIN` ব্যবহার করে `npm run build` দিন।
3. Same-Domain (ধাপ ৪) ব্যবহার করলে এগুলো কিছুই লাগবে না।

---

## ধাপ ৭: সার্ভার সেটিংস, পারমিশন ও সিকিউরিটি

1. **PHP ভার্সন ও এক্সটেনশন (cPanel → MultiPHP Manager / Select PHP Version):**
   - **PHP `8.1`**, **`8.2`** অথবা **`8.3`** সিলেক্ট করুন।
   - নিশ্চিত করুন `pdo_mysql`, `mbstring`, `fileinfo`, `json` এক্সটেনশন চালু আছে।
2. **PHP Upload Limit (MultiPHP INI Editor):**
   - `upload_max_filesize = 20M`
   - `post_max_size = 20M`
   - (`server/core/Config.php`-এ `MAX_UPLOAD_BYTES=20971520` অর্থাৎ 20MB নির্ধারিত আছে।)
3. **ফোল্ডার পারমিশন:**
   - `server/public/uploads/` ফোল্ডার (এবং এর ভেতরের সাবফোল্ডার)-এর পারমিশন **`755`** রাখুন।
4. **SSL (HTTPS) চালু করুন:**
   - cPanel → **SSL/TLS Status** থেকে AutoSSL রান করুন এবং **Domains → Force HTTPS Redirect** অন করুন।
5. **CORS লক করুন (`server/public/index.php`):**
   - লাইভে `server/public/index.php`-এর `$origin = $_SERVER['HTTP_ORIGIN'] ?? '*';` অংশটুকু আপনার নিজস্ব লাইভ ডোমেইনে (`https://yourdomain.com`) সীমাবদ্ধ করা নিরাপদ।
6. **ডিফল্ট পাসওয়ার্ড পরিবর্তন:**
   - লাইভে প্রথমবার লগইন করেই **Profile** থেকে `admin@sunamshop`-এর পাসওয়ার্ড পরিবর্তন করে শক্তিশালী পাসওয়ার্ড সেট করুন।

---

## ধাপ ৮: লাইভ করার পর ভেরিফিকেশন চেক

- [ ] `https://yourdomain.com/api/health` ওপেন করলে `{"success":true,"data":{"status":"ok",...}}` দেখায়
- [ ] `https://yourdomain.com/login` থেকে লগইন হয় এবং ব্রাউজার Console/Network-এ কোনো `401`/`500` এরর নেই
- [ ] `/sells` বা `/products` পেজে গিয়ে ব্রাউজার **Refresh (`F5`)** দিলে 404 না হয়ে পেজ ঠিকমতো লোড হয়
- [ ] Settings বা Profile থেকে নতুন লোগো/ছবি আপলোড করলে `uploads/` থেকে লোড হয় ও দেখায়
- [ ] `https://yourdomain.com/server/.env` ব্রাউজারে খুললে `403 Forbidden` দেখায় (ডাউনলোড হয় না)
- [ ] একটি টেস্ট POS বিক্রি, ইনভয়েস প্রিন্ট এবং রিপোর্ট যাচাই করা হয়েছে
