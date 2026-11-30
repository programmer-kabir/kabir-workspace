# 🚀 RenderPy Studio — Next-Gen Upgrade Roadmap & Architecture Plan

> **ভেক্টর অ্যানিমেশন স্টুডিওর ভবিষ্যৎ রূপরেখা:** SVG মোশন ইঞ্জিন, অ্যানিমেটেড GIF এক্সপোর্ট পাইপলাইন এবং হিস্ট্রি গ্যালারি বাস্তবায়নের সম্পূর্ণ মাইক্রোস্কোপিক ব্লুপ্রিন্ট।

---

## 📑 সূচিপত্র
1. [সিস্টেম আর্কিটেকচার ও ডাটা ফ্লো](#-১-সিস্টেম-আর্কিটেকচার-ও-ডাটা-ফ্লো)
2. [ধাপ ১: SVG ভেক্টর মোশন ইঞ্জিন](#-ধাপ-১-svg-ভেক্টর-মোশন-ইঞ্জিন-core--desktop)
3. [ধাপ ২: আল্ট্রা-হাই কোয়ালিটি অ্যানিমেটেড GIF পাইপলাইন](#-ধাপ-২-আল্ট্রা-হাই-কোয়ালিটি-অ্যানিমেটেড-gif-পাইপলাইন)
4. [ধাপ ৩: রিসেন্ট প্রজেক্টস ও হিস্ট্রি গ্যালারি](#-ধাপ-৩-রিসেন্ট-প্রজেক্টস-ও-হিস্ট্রি-গ্যালারি)
5. [ধাপ ৪: স্টুডিও থ্রি-মোড UI/UX কনসোল](#-ধাপ-৪-স্টুডিও-থ্রি-মোড-uiux-কনসোল)
6. [ধাপ ৫: মাইক্রোস্কোপিক ভেরিফিকেশন ও কোয়ালিটি কন্ট্রোল](#-ধাপ-৫-মাইক্রোস্কোপিক-ভেরিফিকেশন-ও-কোয়ালিটি-কন্ট্রোল)
7. [ইমপ্লিমেন্টেশন চেকলিস্ট](#-ইমপ্লিমেন্টেশন-চেকলিস্ট)

---

## 🌐 ১. সিস্টেম আর্কিটেকচার ও ডাটা ফ্লো

```mermaid
flowchart TD
    subgraph UI ["Studio Frontend (UnifiedStudio.tsx)"]
        ModeTab["3-Mode Switcher: AI Prompt | SVG Motion | Script"]
        SVGDrop["SVG Drag & Drop + Live Vector Preview"]
        PresetGrid["4 Motion Presets + AI Motion Prompt"]
        ExportBar["Duration + Resolution + Formats (MP4, WebM, GIF)"]
        MasterBtn["⚡ Generate Motion Video"]
        HistorySec["📜 Project History Gallery (Re-play & Re-download)"]
    end

    subgraph Backend ["Engine & API Layer (Python & Bottle)"]
        API["server.py (/api/svg/upload & /api/render/start)"]
        SVGEngine["desktop/svg_animator.py (Vector Transforms)"]
        AIGen["desktop/ai_generator.py (Gemini Custom Logic)"]
        Bridge["desktop/bridge.py (Job Controller & Status)"]
    end

    subgraph Core ["Render & Encode Core"]
        Cairo["PyCairo ImageSurface Context"]
        FFmpegPipe["core/pipeline.py (Dual-Pass Palettegen GIF / H.264)"]
    end

    ModeTab --> SVGDrop
    SVGDrop --> PresetGrid
    PresetGrid --> MasterBtn
    MasterBtn --> API
    API --> SVGEngine
    SVGEngine --> Cairo
    Cairo --> FFmpegPipe
    FFmpegPipe --> HistorySec
```

---

## 🎨 ধাপ ১: SVG ভেক্টর মোশন ইঞ্জিন (`core/` & `desktop/`)

### ১.১ লক্ষ্য ও উদ্দেশ্য
ব্যবহারকারী যেকোনো লোগো, আইকন বা ইলাস্ট্রেশনের `.svg` ফাইল আপলোড করলেই RenderPy সেটিকে স্বয়ংক্রিয়ভাবে একটি স্মুথ, হাই-রেজোলিউশন মোশন গ্রাফিক্সে রূপান্তর করবে।

### ১.২ টেকনিক্যাল মেকানিজম
* **SVG স্ট্রাকচার পার্সিং:**
  - আপলোড করা ফাইলের `viewBox`, `width`, `height`, এবং পাথ ডাটা রিড করা।
  - ক্যানভাসের সেন্টারে (1080p, 4K, 9:16 Shorts) পারফেক্ট অ্যাস্পেক্ট রেশিও বজায় রেখে স্কেলিং ম্যাট্রিক্স তৈরি।
* **৪টি রেডিমেড মোশন প্রিসেট (Built-in Motion Presets):**
  1. **Stroke Reveal / Outline Draw:** পেন টুলের মতো SVG-এর আউটলাইন ০ সেকেন্ড থেকে শুরু হয়ে ধীরে ধীরে ড্র হবে এবং ফিল কালার ফুটে উঠবে।
  2. **Cyber Neon Glow & Pulse:** লোগোর চারপাশে নিয়ন ব্যালান্সড কালার তৈরি হবে এবং সাইবারপাঙ্ক স্টাইলে আলো ছড়িয়ে পড়বে।
  3. **3D Floating & Smooth Tilt:** ভেক্টর অবজেক্টটি পানিতে বা বাতাসে ভাসার মতো ত্রিমাত্রিক সাইন-ওয়েভ কার্ভে দুলবে।
  4. **Elastic Bounce-In:** স্প্রিং ফিজিক্স দিয়ে লোগোটি স্ক্রিনের মধ্যভাগে বাউন্স করে পপ-ইন করবে।
* **AI Custom Prompt Integration (ঐচ্ছিক):**
  - ব্যবহারকারী চাইলে রেডিমেড প্রিসেটের বাইরে যেকোনো কাস্টম আইডিয়া প্রম্পট হিসেবে দিতে পারবে (যেমন: *"Make this logo disintegrate into stardust"*), এবং Gemini AI স্বয়ংক্রিয়ভাবে ওই SVG-এর জন্য ম্যাথমেটিক্যাল মোশন স্ক্রিপ্ট লিখে দেবে।

---

## 🎞️ ধাপ ২: আল্ট্রা-হাই কোয়ালিটি অ্যানিমেটেড GIF পাইপলাইন

### ২.১ সাধারণ সমস্যা ও সমাধান
সাধারণ ভিডিও থেকে তৈরি হওয়া GIF-এ কালার ফেটে যায় বা ব্যান্ডিং দেখা যায়। RenderPy-তে যুক্ত হবে **Dual-Pass Palettegen & Paletteuse** টেকনোলজি:

```
Raw Frames 
   │
   ├── Pass 1: [palettegen] ──> ২৫৬টি নিখুঁত শেডের কাস্টম কালার প্যালেট তৈরি
   │
   └── Pass 2: [paletteuse + lanczos] ──> ক্রিস্টাল ক্লিয়ার, মসৃণ অ্যানিমেটেড GIF
```

### ২.২ সুবিধা
* কোনো কালার নষ্ট হবে না।
* ফাইল সাইজ অপ্টিমাইজড থাকবে।
* সোশ্যাল মিডিয়া, ব্লগ, গিটহাব বা মেসেঞ্জারে সরাসরি শেয়ারযোগ্য।
* UI-এর এক্সপোর্ট ফরম্যাটে যুক্ত হবে ৩য় অপশন: **`GIF`**।

---

## 📜 ধাপ ৩: রিসেন্ট প্রজেক্টস ও হিস্ট্রি গ্যালারি

### ৩.১ গ্যালারি আর্কিটেকচার
রেন্ডার হওয়া প্রতিটি সফল ভিডিও ব্রাউজারের লোকাল স্টোরেজে একটি মেটাডাটা রেকর্ড তৈরি করবে:
```typescript
interface VideoHistoryItem {
  id: string;
  title: string;
  mode: 'ai' | 'svg' | 'script';
  format: 'mp4' | 'webm' | 'gif';
  duration: number;
  resolution: string;
  fps: number;
  outputPath: string;
  videoUrl: string;
  timestamp: number;
}
```

### ৩.২ ইউজার বেনিফিট
* আগের তৈরি করা ভিডিও কখনো হারাবে না।
* স্টুডিও কনসোলের নিচে সুন্দর কার্ড হিসেবে পূর্বের প্রজেক্টগুলো সাজানো থাকবে।
* এক ক্লিকে যেকোনো পুরোনো ভিডিও প্লে করা বা পুনরায় ডাউনলোড করা যাবে।

---

## 🎛️ ধাপ ৪: স্টুডিও থ্রি-মোড UI/UX কনসোল

### ৪.১ মোড বিন্যাস
কনসোলের শীর্ষে থাকবে একটি প্রিমিয়াম সেগমেন্টেড ট্যাব সুইচার:
1. **✨ AI Text-to-Video:** টেক্সট প্রম্পট থেকে সরাসরি সম্পূর্ণ ভিডিও।
2. **🎨 SVG Vector Animator:** আপলোড করা ভেক্টর লোগো থেকে অ্যানিমেশন।
3. **📁 Python Script:** অ্যাডভান্সড ব্যবহারকারীদের জন্য কাস্টম স্ক্রিপ্ট আপলোড।

### ৪.২ SVG অ্যানিমেটর প্যানেলের ডিজাইন
* **ভেক্টর ড্রপজোন:** ড্র্যাগ অ্যান্ড ড্রপ করলেই লাইভ ভেক্টর প্রিভিউ।
* **স্টাইল প্রিসেট কার্ডস:** ৪টি আইকনযুক্ত ভিজ্যুয়াল মোশন বাটন।
* **আউটপুট কন্ট্রোল:** সময়সীমা স্লাইডার (১-১৫ সেকেন্ড), রেজোলিউশন (1080p, 4K, 9:16 Shorts, 1:1 Square) এবং এক্সপোর্ট ফরম্যাট (MP4 / WebM / GIF)।
* **মাস্টার বাটন:** একটি মাত্র বাটন **"Generate Motion Video"**।

---

## 🧪 ধাপ ৫: মাইক্রোস্কোপিক ভেরিফিকেশন ও কোয়ালিটি কন্ট্রোল

1. **ইউনিট টেস্ট:** SVG লোডার এবং GIF পাইপলাইনের জন্য নতুন টেস্ট কেস যুক্ত করা।
2. **ফরম্যাট অডিট:** বিভিন্ন ডাইমেনশনের SVG ফাইল (স্কয়ার, ওয়াইড, সার্কুলার) টেস্ট করা।
3. **মেমোরি ও পারফরম্যান্স:** GIF এনকোডিংয়ের সময় মেমোরি কনজাম্পশন পরিমাপ ও অপটিমাইজেশন।

---

## ✅ ইমপ্লিমেন্টেশন চেকলিস্ট

| কাজ | স্ট্যাটাস | ফাইলসমূহ |
| :--- | :---: | :--- |
| **১. আর্কিটেকচারাল রোডম্যাপ তৈরি** | ✅ সম্পন্ন | `RENDERPY_UPGRADE_ROADMAP.md` |
| **২. GIF Dual-Pass Pipeline যুক্ত করা** | ⏳ পরবর্তী কাজ | `core/pipeline.py` |
| **৩. SVG Motion Engine তৈরি** | ⏳ পেন্ডিং | `desktop/svg_animator.py`, `server.py` |
| **৪. স্টুডিও UI-তে ৩-মোড ও SVG ড্রপজোন** | ⏳ পেন্ডিং | `frontend/src/components/UnifiedStudio.tsx` |
| **৫. হিস্ট্রি গ্যালারি ইন্টিগ্রেশন** | ⏳ পেন্ডিং | `frontend/src/components/UnifiedStudio.tsx` |
| **৬. টেস্ট স্যুট ও অ্যান্ড-টু-অ্যান্ড ভেরিফিকেশন** | ⏳ পেন্ডিং | `tests/test_pipeline.py` |

---

*দলিলটি RenderPy প্রজেক্ট রুটে সংরক্ষিত হয়েছে এবং যে কোনো সময় আপডেটযোগ্য।*
