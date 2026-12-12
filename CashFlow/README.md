# CashFlow — Multi-User Cloud Finance & Wallet Manager

**Live Web App:** https://p-cashflow.web.app  
**Firebase Console:** https://console.firebase.google.com/project/p-cashflow/overview  
**GitHub Repository:** https://github.com/programmer-kabir/CashFlow.git

---

## যা যা ইতিমধ্যেই রেডি ও ডেপ্লয় করা আছে

- **Multi-User Authentication:** Email & Password দিয়ে Sign Up, Login, এবং Password Reset (`src/context/AuthContext.jsx`, `src/pages/LoginPage.jsx`)।
- **Per-User Data Isolation:** প্রতিটি ইউজারের হিসাব (`transactions`, `loans`, `shops`, `shop_entries`, `contacts`, `daily_closings`, `wallets`, `budgets`, `savingsGoals`, `subscriptions`, `categories`) Firebase Firestore-এ `users/{uid}` পাথে আলাদাভাবে সংরক্ষিত।
- **Per-User Security Lock:** প্রতিটি ইউজারের জন্য আলাদা **4-Digit PIN**, **Fingerprint / Biometric (WebAuthn)**, Auto-Lock টাইমার, এবং ইমেইল-পাসওয়ার্ড দিয়ে **Forgot PIN** রিসেট সুবিধা।
- **Firestore Security Rules:** `firestore.rules` ইতিমধ্যে Firebase-এ রিলিজ করা আছে যাতে একজন ইউজার শুধু নিজের `users/{uid}` ডেটাই পড়তে ও লিখতে পারেন।
- **PWA / TWA Assets:** `public/manifest.json`, `public/sw.js`, এবং PNG আইকন (`192x192`, `512x512`, `any` ও `maskable`) সহ Firebase Hosting-এ লাইভ ডেপ্লয় করা আছে।

---

## এখন আপনাকে যা যা করতে হবে (Step-by-Step Checklist)

### ১. Firebase Console-এ Authentication চালু নিশ্চিত করা
1. ওপেন করুন: https://console.firebase.google.com/project/p-cashflow/authentication/providers
2. **Sign-in method** ট্যাবে গিয়ে **Email/Password** প্রোভাইডারটি **Enable** আছে কিনা দেখুন (না থাকলে Enable করে Save দিন)।
3. *(ঐচ্ছিক)* ইমেইল পাসওয়ার্ড রিসেট ও ভেরিফিকেশন ঠিক রাখতে **Authentication -> Templates** এবং **Settings -> Authorized domains**-এ `p-cashflow.web.app` যুক্ত আছে কিনা চেক করে নিন।

---

### ২. PWABuilder দিয়ে Android APK তৈরি করা
1. ব্রাউজারে যান: **https://www.pwabuilder.com**
2. URL বক্সে নিচের লাইভ লিংকটি পেস্ট করে **Start** ক্লিক করুন:
   ```text
   https://p-cashflow.web.app
   ```
3. রিপোর্ট লোড হলে **Package for Stores** বাটনে ক্লিক করে **Android** সিলেক্ট করুন।
4. **Package ID** (যেমন: `app.web.p_cashflow.twa` বা নিজের পছন্দমতো), **App Name** (`CashFlow`), এবং **Signing key** (নতুন Play Store / APK-এর জন্য **New** সিলেক্ট রাখুন) দিয়ে **Generate Package** -> **Download** করুন।
5. ডাউনলোড করা `.zip` ফাইলটি Extract করলে তার ভেতর পাবেন:
   - একটি `.apk` ফাইল (ফোনে সরাসরি ইনস্টল করে ব্যবহার করার জন্য)
   - একটি **`assetlinks.json`** ফাইল (ফুল-স্ক্রিন TWA ভেরিফিকেশনের জন্য)
   - সাইনিং কীস্টোর ফাইল (`.keystore` ও পাসওয়ার্ড — ভবিষ্যতে অ্যাপ আপডেট দেওয়ার জন্য নিরাপদে রেখে দিন)

---

### ৩. অ্যাপ ফুল-স্ক্রিন করার জন্য `assetlinks.json` সেটআপ (গুরুত্বপূর্ণ)
> এই ধাপটি না করলে APK ওপেন হওয়ার সময় উপরে Chrome-এর URL বার দেখাবে।

1. প্রজেক্টের ভেতর নিচের ফোল্ডার ও ফাইল তৈরি করে PWABuilder-এর জিপ থেকে পাওয়া `assetlinks.json`-এর কনটেন্ট পেস্ট করুন:
   ```text
   public/.well-known/assetlinks.json
   ```
   *(নোট: `firebase.json` ইতিমধ্যে `.well-known/assetlinks.json` ফাইলটিকে হোস্টিংয়ে পাবলিশ করার জন্য কনফিগার করা আছে।)*

2. ফাইলটি সেভ করার পর টার্মিনালে (PowerShell) প্রজেক্ট ফোল্ডারে গিয়ে নিচের কমান্ডগুলো চালান:
   ```powershell
   npm.cmd run build
   firebase.cmd deploy --only hosting
   ```

3. ডেপ্লয় শেষ হলে ব্রাউজারে `https://p-cashflow.web.app/.well-known/assetlinks.json` খুলে চেক করুন JSON দেখা যাচ্ছে কিনা। দেখা গেলেই ফোনের APK-টি বন্ধ করে আবার ওপেন করলে একদম ফুল-স্ক্রিন নেটিভ অ্যাপের মতো চলবে!

---

### ৪. ভবিষ্যতে কোনো কোড আপডেট করলে যা করবেন

```powershell
# ১. লোকাল চেক ও প্রোডাকশন বিল্ড
npm.cmd run lint
npm.cmd run build

# ২. Firebase Hosting-এ আপডেট লাইভ করা
firebase.cmd deploy --only hosting

# (যদি firestore.rules পরিবর্তন করেন তবে)
firebase.cmd deploy --only hosting,firestore:rules

# ৩. GitHub-এ কোড সেভ করা
git add -A
git commit -m "your update message"
git push origin main
```

---

## লোকাল ডেভেলপমেন্ট কমান্ড (Windows PowerShell)

```powershell
npm.cmd install
npm.cmd run dev
```
