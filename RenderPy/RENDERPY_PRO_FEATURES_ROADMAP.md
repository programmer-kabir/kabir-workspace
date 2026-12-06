# RenderPy Studio — Pro-Level Features & Future Upgrade Roadmap

> **উদ্দেশ্য:** RenderPy Studio-তে এখন পর্যন্ত যে ফিচারগুলো তৈরি ও ভেরিফাই করা হয়েছে তার সম্পূর্ণ তালিকা এবং সামনে সাইটটিকে একটি পূর্ণাঙ্গ **Pro SaaS / Motion & Microstock Studio** (Figma / Jitter / LottieFiles / Runway-মানের) বানাতে যেসব ফিচার যুক্ত করা যেতে পারে তার সংরক্ষিত মাস্টার রোডম্যাপ।

---

## 📑 সূচিপত্র

1. [ইতিমধ্যেই সম্পন্ন ও ভেরিফাইকৃত ফিচার (Completed)](#-১-ইতিমধ্যেই-সম্পন্ন-ও-ভেরিফাইকৃত-ফিচার-completed)
2. [স্তর ১: সবচেয়ে গেম-চেঞ্জার ফিচার (Game-Changers)](#-২-স্তর-১-সবচেয়ে-গেম-চেঞ্জার-ফিচার)
3. [স্তর ২: ক্রিয়েটর ও মাইক্রোস্টক পাওয়ার-ইউজার ফিচার](#-৩-স্তর-২-ক্রিয়েটর-ও-মাইক্রোস্টক-পাওয়ার-ইউজার-ফিচার)
4. [স্তর ৩: SaaS প্রোডাকশন, শেয়ারিং ও অটোমেশন](#-৪-স্তর-৩-saas-প্রোডাকশন-শেয়ারিং-ও-অটোমেশন)
5. [কাজের প্রায়োরিটি সাজেশন (Recommended Order)](#-৫-কাজের-প্রায়োরিটি-সাজেশন)
6. [মাস্টার ট্র্যাকিং চেকলিস্ট](#-৬-মাস্টার-ট্র্যাকিং-চেকলিস্ট)

---

## ✅ ১. ইতিমধ্যেই সম্পন্ন ও ভেরিফাইকৃত ফিচার (Completed)

নিচের ফিচারগুলো ইতিমধ্যে কোডবেসে যুক্ত, টেস্ট করা এবং লাইভ স্টুডিওতে চালু আছে:

* **Phase 1 — Responsive UI, SVG Motion Paste & Quick Cleanup:**
  * `1280px`-এর নিচে ডান পাশের AI Copilot খোলা থাকলে বাম সাইডবার অটো-কলাপ্স এবং `SVG Motion` ব্লুপ্রিন্ট ব্যাজকে হেডারে স্থানান্তর ([UnifiedStudio.tsx](frontend/src/components/UnifiedStudio.tsx), [App.tsx](frontend/src/App.tsx)).
  * `SVG Motion` ট্যাবে **`Paste SVG`** মোডাল যুক্ত করা.
  * `Icon Lab`-এ viewport height ও accessibility (`aria-label`, ডাইনামিক SEO keyword count) ফিক্স ([IconAnimatorStudio.tsx](frontend/src/components/IconAnimatorStudio.tsx)).
  * `My Videos` গ্যালারিতে **`Icon Lab`** আলাদা ফিল্টার ([MyVideosGallery.tsx](frontend/src/components/MyVideosGallery.tsx)).
* **Phase 2 — Inline Python Editor, Frame Scrubber, Audio Mux & Batch UI:**
  * ব্যাকগ্রাউন্ড অডিও আপলোড ও ফাইনাল ভিডিওর সাথে FFmpeg muxing (`POST /api/upload-audio`, [server.py](desktop/server.py), [render_manager.py](desktop/render_manager.py)).
  * এক্সপোর্ট ফরম্যাট বিস্তার: **`MP4`**, **`WebM`**, **`MOV`**, **`PNG Zip`** ও **`Transparent Alpha Background`** টগল ([pipeline.py](core/pipeline.py), [renderer.py](core/renderer.py)).
  * `Script` ও `AI Prompt` মোডে **`0%–100%` Time Frame Scrubber** এবং **`Save & Re-Inspect`** সহ ইনলাইন **Code Editor** (`GET /api/script/content`, `POST /api/script/save`).
  * যেকোনো ট্যাব থেকে চলমান কাজের প্রোগ্রেস দেখার জন্য গ্লোবাল হেডার **`Rendering X%`** স্ট্যাটাস পিল ([StudioAgentContext.tsx](frontend/src/context/StudioAgentContext.tsx), [App.tsx](frontend/src/App.tsx)).
  * `Icon Lab`-এ Sequential **`Batch Export All`** ওয়ার্কফ্লো.
* **Phase 3 — Animated GIF, 4-Backdrop Stock Pack & Security Hardening:**
  * FFmpeg `palettegen` / `paletteuse` সহ উচ্চমানের **`GIF`** এক্সপোর্ট (opaque ও transparent alpha উভয়ই) এবং গ্যালারিতে GIF প্লেব্যাক ([pipeline.py](core/pipeline.py), [validator.py](core/validator.py)).
  * `Icon Lab`-এ ১ ক্লিকে **`Export 4-Backdrop Pack`** (`White BG`, `Dark BG`, `Green Screen` MP4 + `Alpha WebM`) এবং **Shutterstock + Adobe Stock CSV** সহ ZIP ডাউনলোড (`POST /api/videos/bundle`).
  * `POST /api/script/save`-এ `validate_script_ast` সিকিউরিটি চেক ও `/favicon.svg` সাপোর্ট.
* **`My Videos` Multi-Select Bulk Manager:**
  * চেকবক্স দিয়ে একাধিক ভিডিও সিলেক্ট করে **Bulk ZIP + Stock CSV Export** ও **Bulk Delete** (`POST /api/videos/bulk-delete`, [MyVideosGallery.tsx](frontend/src/components/MyVideosGallery.tsx)).
* **`SVG Motion` Adobe After Effects (`.jsx`) Export:**
  * প্রি-স্টেজ ব্লুপ্রিন্ট, `Live Interactive SVG Stage`, ও রেন্ডার রেজাল্ট থেকে **`Export AE (.jsx)`** ডাউনলোড (`POST /api/svg/export-ae`, [ae_exporter.py](desktop/ae_exporter.py), [svg_animator.py](desktop/svg_animator.py), [SvgLiveStage.tsx](frontend/src/components/SvgLiveStage.tsx)).
  * After Effects-এ `File → Scripts → Run Script File...` চালালে Native Editable Shape Layers, Trim Paths, Easy Ease Keyframes ও Camera Null তৈরি হয়।

---

## 🚀 ২. স্তর ১: সবচেয়ে গেম-চেঞ্জার ফিচার

এই ৪টি ফিচার যোগ করলে সাধারণ ইউজার ও ডিজাইনারদের কাছে টুলটি **"বাহ!"** বলার মতো অবস্থানে চলে যাবে:

### ১. Animated SVG (`.svg`), Lottie (`.json`) ও React/Tailwind Component Export
* **মূল ধারণা:** এখন `Icon Lab` ও `SVG Motion` শুধু ভিডিও (`MP4`/`WebM`/`MOV`/`GIF`) বা PNG দেয়। ওয়েব ও অ্যাপ ডেভেলপারদের জন্য সরাসরি লাইটওয়েট ভেক্টর কোড এক্সপোর্ট যোগ করা।
* **যা যা থাকবে:**
  * এক ক্লিকে **Pure Animated `.svg` (CSS keyframes / SMIL)** ডাউনলোড।
  * **Lottie `.json`** ফরম্যাটে এক্সপোর্ট (মোবাইল অ্যাপ ও ওয়েবের জন্য)।
  * **Copy React / Tailwind JSX Component** বাটন (কপি করেই প্রজেক্টে পেস্ট করা যাবে)।
* **সম্ভাব্য ফাইল:** [desktop/ae_exporter.py](desktop/ae_exporter.py)-এর মতো আলাদা exporter মডিউল, [desktop/server.py](desktop/server.py), [frontend/src/components/SvgLiveStage.tsx](frontend/src/components/SvgLiveStage.tsx), [frontend/src/components/IconAnimatorStudio.tsx](frontend/src/components/IconAnimatorStudio.tsx).

### ২. After Effects স্টাইল ড্র্যাগ-এন্ড-ড্রপ Visual Timeline + Easing Curve Editor
* **মূল ধারণা:** `SVG Motion`-এর লাইভ স্টেজে এখন শুধু স্লাইডার/ইন্সপেক্টর দিয়ে টাইমিং বদলাতে হয়। স্টেজের নিচে একটি প্রফেশনাল **Multi-Track Visual Timeline** যুক্ত করা।
* **যা যা থাকবে:**
  * প্রতিটি SVG গ্রুপ/লেয়ারের জন্য আলাদা রঙিন টাইমলাইন ট্র্যাক বার।
  * মাউস দিয়ে বার ড্র্যাগ করে `delay` (শুরু হওয়ার সময়) ও `duration` (স্থায়িত্ব) ছোট-বড় করা।
  * ড্র্যাগেবল Playhead স্ক্রাবার ও Visual **Cubic-Bezier Easing Curve Editor** (`ease-out`, `bounce`, `elastic`, custom handles).
* **সম্ভাব্য ফাইল:** [frontend/src/components/SvgLiveStage.tsx](frontend/src/components/SvgLiveStage.tsx), [frontend/src/utils/choreoEngine.ts](frontend/src/utils/choreoEngine.ts).

### ৩. 1 Prompt → 4–6টি AI SVG Variation জেনারেটর (`Icon Lab`)
* **মূল ধারণা:** এখন বাইরে থেকে SVG আপলোড/পেস্ট বা Copilot চ্যাট থেকে একটি করে SVG বানানো যায়। `Icon Lab`-এর ভেতরেই এক প্রম্পট থেকে সরাসরি **৪–৬টি ভেরিয়েশন** বানানোর ব্যাচ জেনারেটর।
* **যা যা থাকবে:**
  * প্রম্পট বক্স: যেমন *"Generate 6 SaaS Fintech Icons"*।
  * AI সরাসরি ৪–৬টি আলাদা **clean multi-layer SVG** তৈরি করে একসাথে `Icon Lab` কিউতে সাজিয়ে দেবে।
  * তারপরে ১ ক্লিকে **`Batch Export All`** অথবা **`4-Backdrop Pack + Stock CSV`**।
* **সম্ভাব্য ফাইল:** [desktop/agent_assistant.py](desktop/agent_assistant.py), [desktop/server.py](desktop/server.py), [frontend/src/components/IconAnimatorStudio.tsx](frontend/src/components/IconAnimatorStudio.tsx).

### ৪. Live Stage-এ Direct Canvas Drag / Resize / Animated Text & Lower-Third Overlay
* **মূল ধারণা:** লাইভ স্টেজ শুধু প্রিভিউ ও সিলেকশন নয়, সরাসরি ক্যানভাসেই লেয়ার মুভ, স্কেল ও টাইপোগ্রাফি লেয়ার যোগ করার সুবিধা।
* **যা যা থাকবে:**
  * যেকোনো SVG গ্রুপে ক্লিক করে মাউস দিয়ে সরাসরি **X/Y পজিশন সরানো** ও বাউন্ডিং বক্স ধরে **Scale / Rotate** করা।
  * প্রোমো বা এক্সপ্লেইনার ভিডিওর জন্য **Animated Title / Lower-Third Text Overlay** যোগ করা (ফন্ট, রঙ, এন্ট্রান্স মোশনসহ)।
* **সম্ভাব্য ফাইল:** [frontend/src/components/SvgLiveStage.tsx](frontend/src/components/SvgLiveStage.tsx), [desktop/svg_animator.py](desktop/svg_animator.py), [desktop/ae_exporter.py](desktop/ae_exporter.py).

---

## 🎯 ৩. স্তর ২: ক্রিয়েটর ও মাইক্রোস্টক পাওয়ার-ইউজার ফিচার

কনটেন্ট ক্রিয়েটর ও স্টক সেলারদের প্রোডাকশন স্পিড বহুগুণ বাড়ানোর ফিচার:

### ৫. 1-Click Social Multi-Ratio Reframe (`16:9` + `9:16 Reels` + `1:1 Square`) Bundle
* **মূল ধারণা:** `4-Backdrop Pack`-এর মতো একই অ্যানিমেশন থেকে এক ক্লিকে সব প্রধান সোশ্যাল মিডিয়া সাইজের ভিডিও বানিয়ে ১টি ZIP ডাউনলোড।
* **যা যা থাকবে:**
  * **YouTube (`1920×1080`, 16:9)**, **Reels / Shorts (`1080×1920`, 9:16)** এবং **Instagram Feed (`1080×1080`, 1:1)** অটো-ফিট ও ফ্রেমিং।
  * এক ক্লিকে ৩টি রেশিও পরপর রেন্ডার করে ১টি ZIP ফাইলে প্যাকেজ + `My Videos`-তে সংরক্ষণ।
* **সম্ভাব্য ফাইল:** [frontend/src/components/UnifiedStudio.tsx](frontend/src/components/UnifiedStudio.tsx), [desktop/svg_animator.py](desktop/svg_animator.py), [desktop/server.py](desktop/server.py).

### ৬. Audio Mixer: Volume, Start Trim, Fade-in/Out (`afade`) ও Built-in SFX
* **মূল ধারণা:** এখন শুধু অডিও ফাইল অ্যাটাচ করা যায়; এর ওপর সম্পূর্ণ অডিও কন্ট্রোল ও ফ্রি সাউন্ড এফেক্ট যোগ করা।
* **যা যা থাকবে:**
  * **Volume Slider (`0%–100%`)** এবং **Audio Start Offset / Trim**।
  * FFmpeg `afade` ফিল্টার দিয়ে স্মুথ **Fade-in / Fade-out (সেকেন্ড অনুযায়ী)**।
  * মোশনের সাথে সিঙ্ক করার জন্য Built-in Royalty-Free **Whoosh / Pop / Click / Chime SFX** প্রিসেট।
* **সম্ভাব্য ফাইল:** [core/pipeline.py](core/pipeline.py), [desktop/render_manager.py](desktop/render_manager.py), [frontend/src/components/UnifiedStudio.tsx](frontend/src/components/UnifiedStudio.tsx).

### ৭. Built-in Template Gallery & Brand Kit (`Safe Zone` সহ)
* **মূল ধারণা:** প্রতিবার শূন্য থেকে শুরু না করে রেডিমেড প্রফেশনাল টেমপ্লেট এবং সেভ করা ব্র্যান্ড পরিচয় ব্যবহার করা।
* **যা যা থাকবে:**
  * **Ready Templates:** KPI Data Chart, App UI Reveal, Logo Intro, HUD Loader, Kinetic Quote ইত্যাদি।
  * **Saved Brand Kit:** ইউজারের প্রিয় Brand Colors প্যালেট, কাস্টম ফন্ট ও কর্নার Watermark/Logo।
  * স্টেজে টগলযোগ্য **Safe Zone / Rule of Thirds Grid Overlay** (Reels/Shorts UI এরিয়া বাঁচিয়ে টেক্সট/আইকন বসানোর জন্য)।
* **সম্ভাব্য ফাইল:** [desktop/auth_db.py](desktop/auth_db.py), [desktop/server.py](desktop/server.py), [frontend/src/components/UnifiedStudio.tsx](frontend/src/components/UnifiedStudio.tsx), [frontend/src/components/SvgLiveStage.tsx](frontend/src/components/SvgLiveStage.tsx).

### ৮. Copilot Vision Auto-Critique (`1-Click Fix Motion`)
* **মূল ধারণা:** রেন্ডারের পর অথবা প্রিভিউতে Copilot নিজেই ফ্রেম দেখে ভুল ধরে অটো-সংশোধন করবে।
* **যা যা থাকবে:**
  * ভিডিও বা স্ক্রিপ্টের `t = 0.2s, 0.5s, 0.8s` ফ্রেম ক্যাপচার করে Vision মডেল দিয়ে বিশ্লেষণ।
  * কোনো টেক্সট বা শেপ ক্যানভাসের বাইরে কেটে গেলে, কনট্রাস্ট দুর্বল হলে বা মোশন ফ্ল্যাট লাগলে Copilot নিজেই প্রবলেম চিহ্নিত করে **`1-Click Fix Motion`** প্রস্তাব দেবে।
* **সম্ভাব্য ফাইল:** [desktop/agent_assistant.py](desktop/agent_assistant.py), [desktop/server.py](desktop/server.py).

---

## 🌐 ৪. স্তর ৩: SaaS প্রোডাকশন, শেয়ারিং ও অটোমেশন

সাইটটিকে পাবলিকলি লাইভ হোস্ট করা এবং টিম/ক্লায়েন্ট বা অটোমেশন ওয়ার্কফ্লোর সাথে যুক্ত করার ফিচার:

### ৯. Public Shareable Video Preview Links (`/share/<token>`) + Developer REST API Keys
* **মূল ধারণা:** ক্লায়েন্ট রিভিউ ও বাহ্যিক অটোমেশন টুল (n8n, Zapier, Custom Backend) সাপোর্ট।
* **যা যা থাকবে:**
  * যেকোনো ভিডিওর জন্য টোকেনভিত্তিক **Read-Only `/share/<token>` প্রিভিউ লিংক** (লগইন ছাড়াই দেখা যাবে; চাইলে লিংক disable/revoke করা যাবে)।
  * ইউজার প্রোফাইলে **Personal REST API Key** তৈরি ও রিভোক করার সুবিধা (প্রোগ্রাম্যাটিক রেন্ডারের জন্য)।
* **সম্ভাব্য ফাইল:** [desktop/auth_db.py](desktop/auth_db.py), [desktop/server.py](desktop/server.py), [frontend/src/components/MyVideosGallery.tsx](frontend/src/components/MyVideosGallery.tsx).

### ১০. Production / VPS Deployment Hardening & Storage Quotas
* **মূল ধারণা:** লোকাল সার্ভারের গণ্ডি পেরিয়ে প্রোডাকশন সার্ভারে নিরাপদে একাধিক ইউজার চালানোর প্রস্তুতি।
* **যা যা থাকবে:**
  * **Waitress / Gunicorn** প্রোডাকশন WSGI রানার কনফিগ।
  * Login ও AI এন্ডপয়েন্টে **Rate Limiting**।
  * প্রতি ইউজারের জন্য **Storage Quota** ট্র্যাকিং ও `.workspace`-এর পুরানো অস্থায়ী/টেম্প ফাইল **Auto-Cleanup** জব।
  * **Docker / One-Command Deploy** (`Dockerfile` + `docker-compose.yml` সহ FFmpeg & Cairo dependencies)।
* **সম্ভাব্য ফাইল:** [desktop/server.py](desktop/server.py), [desktop/auth_db.py](desktop/auth_db.py), প্রজেক্ট রুটে `Dockerfile`.

---

## 🧭 ৫. কাজের প্রায়োরিটি সাজেশন

আপনার লক্ষ্য অনুযায়ী নিচের যেকোনো একটি ট্র্যাক ধরে ধাপে ধাপে এগোতে পারেন:

| লক্ষ্য / ব্যবহারের ক্ষেত্র | প্রথমে কোন ফিচারগুলো করা উচিত |
| :--- | :--- |
| **Microstock / Freelance Design ফোকাস** | ১. **1 Prompt → 4–6 AI SVG Variation Generator (`Icon Lab`)**<br>২. **Animated `.svg` / Lottie `.json` / React Component Export** |
| **Video / Reels / Motion Ads ফোকাস** | ১. **After Effects-style Visual Multi-Track Timeline**<br>২. **Audio Mixer (Volume, Trim, Fade-in/Out & SFX)**<br>৩. **1-Click Social Multi-Ratio Reframe (`16:9` + `9:16` + `1:1`) + Templates** |
| **SaaS Launch / Client Delivery ফোকাস** | ১. **Public Share Links (`/share/<token>`) + API Keys**<br>২. **VPS Deployment Hardening (WSGI, Rate-Limit, Quota, Docker)** |

---

## 📋 ৬. মাস্টার ট্র্যাকিং চেকলিস্ট

| # | ফিচার | স্তর | স্ট্যাটাস |
| :-: | :--- | :---: | :---: |
| — | Phase 1: Responsive UI, `Paste SVG`, Icon Lab Height & Filter | Foundation | ✅ সম্পন্ন |
| — | Phase 2: Inline Code Editor, Frame Scrubber, Audio Mux, `Rendering X%`, Batch All | Foundation | ✅ সম্পন্ন |
| — | Phase 3: Animated `GIF`, `4-Backdrop Pack + Stock CSV ZIP`, AST Guard | Foundation | ✅ সম্পন্ন |
| — | `My Videos` Multi-Select Bulk Export & Bulk Delete | Bulk Ops | ✅ সম্পন্ন |
| — | `SVG Motion` Adobe After Effects ExtendScript (`Export AE .jsx`) | Pro Export | ✅ সম্পন্ন |
| **১** | **Animated SVG (`.svg`) / Lottie (`.json`) / React Component Export** | স্তর ১ | ⏳ পেন্ডিং |
| **২** | **Visual Multi-Track Timeline + Easing Curve Editor** | স্তর ১ | ⏳ পেন্ডিং |
| **৩** | **1 Prompt → 4–6 AI SVG Variation Generator (`Icon Lab`)** | স্তর ১ | ⏳ পেন্ডিং |
| **৪** | **Live Stage Direct Drag / Resize / Animated Text Overlay** | স্তর ১ | ⏳ পেন্ডিং |
| **৫** | **1-Click Social Multi-Ratio Reframe (`16:9` + `9:16` + `1:1`) Bundle** | স্তর ২ | ⏳ পেন্ডিং |
| **৬** | **Audio Mixer: Volume, Start Trim, Fade-in/Out & Built-in SFX** | স্তর ২ | ⏳ পেন্ডিং |
| **৭** | **Built-in Template Gallery & Brand Kit (`Safe Zone` সহ)** | স্তর ২ | ⏳ পেন্ডিং |
| **৮** | **Copilot Vision Auto-Critique (`1-Click Fix Motion`)** | স্তর ২ | ⏳ পেন্ডিং |
| **৯** | **Public Share Links (`/share/<token>`) + Developer API Keys** | স্তর ৩ | ⏳ পেন্ডিং |
| **১০** | **Production / VPS Deployment Hardening & Storage Quotas** | স্তর ৩ | ⏳ পেন্ডিং |

---

*সর্বশেষ আপডেট: ৬ ডিসেম্বর ২০২৬ — মূল রোডম্যাপের সব ধাপ সম্পন্ন হওয়ার পরবর্তী Pro Upgrade তালিকা হিসেবে সংরক্ষিত।*
