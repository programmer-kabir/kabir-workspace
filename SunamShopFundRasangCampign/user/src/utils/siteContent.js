const STORAGE_KEY = 'sunamshop_site_content_v2';

export const DEFAULT_SITE_CONTENT = {
  brand: {
    site_name: 'Sunamshop',
    navbar_company: 'Supplylink Bangladesh Ltd.',
    navbar_mobile_trust: '১০০ পরিবার',
    footer_brand: 'Sunamshop.com',
    footer_badge: 'Powered by Supplylink Bangladesh Ltd.',
    footer_tagline:
      'সাপ্লাইলিংক বাংলাদেশ লিমিটেড (Supplylink Bangladesh Ltd.) — ১০০ পরিবারের ফাউন্ডার ইনভেস্টমেন্ট পোর্টাল',
    copyright: 'Sunamshop.com • Powered by Supplylink Bangladesh Ltd. — সর্বস্বত্ব সংরক্ষিত',
  },
  hero: {
    badge: 'Supplylink Bangladesh Ltd. কর্তৃক পরিচালিত',
    title: 'সুনামগঞ্জের ১০০ পরিবারের নিজস্ব সুপার শপ অংশীদারিত্ব',
    description:
      'মাত্র ৳ ২০,০০০ শেয়ারে যুক্ত হোন সুনামগঞ্জের আধুনিক কমিউনিটি সুপার শপ Sunamshop-এর ১০০ ফাউন্ডার পরিবারের তালিকায়। মোট ৳ ২০,০০,০০০ মূলধনের এই উদ্যোগে নিট মুনাফার অংশ ও আজীবন বাজার ছাড়ের সুবিধা পান অফিসিয়াল চুক্তিপত্রসহ।',
    primary_cta: 'আগ্রহী হিসেবে নাম লেখান',
    secondary_cta: 'সুবিধা ও মূলধন হিসাব দেখুন',
    highlights: [
      { label: 'প্রতি শেয়ার', value: '৳ ২০,০০০' },
      { label: 'মুনাফা অংশ', value: '০.৬% নিট' },
      { label: 'বাজার ছাড়', value: '২% আজীবন' },
      { label: 'লক-ইন মেয়াদ', value: '২ বছর' },
    ],
  },
  demo_card: {
    brand: 'SUNAMSHOP',
    company: 'Supplylink Bangladesh Ltd.',
    badge: 'আজীবন ২% ছাড়',
    slot_code: 'SSM-001',
    full_name: 'ফাউন্ডার মেম্বার কার্ড',
    share_label: 'শেয়ার: ৳ ২০,০০০',
    phone: '017XX-XXXXXX',
    qr_label: 'SAMPLE QR',
    ledger_title: 'মোট ফাউন্ডার পরিবার',
    ledger_note: 'কনফার্মের পর QR কার্ড চালু হয়',
  },
  about: {
    title: 'অংশীদারিত্বের সুবিধা ও স্বচ্ছ চুক্তি কাঠামো',
    subtitle:
      'সুনামগঞ্জের ১০০টি পরিবার নিয়ে গড়ে ওঠা এই সুপার শপের প্রতিটি বিনিয়োগ অফিসিয়াল নন-জুডিশিয়াল স্ট্যাম্প চুক্তি এবং QR ভেরিফায়েড কার্ডের মাধ্যমে সংরক্ষিত থাকবে।',
    benefits: [
      {
        title: 'নিট মুনাফার ৬০% বণ্টন (০.৬% প্রতি পরিবার)',
        description:
          'সুপার শপের অর্জিত নিট মুনাফার ৬০% সমানভাবে ১০০টি ফাউন্ডার পরিবারের মধ্যে বণ্টন করা হবে।',
      },
      {
        title: 'আজীবন ২% ফ্ল্যাট ডিসকাউন্ট সুবিধা',
        description:
          'কাউন্টারে আপনার পার্সোনাল QR কার্ড স্ক্যান করে প্রতিদিনের বাজারে সরাসরি ২% ফ্ল্যাট ছাড় পাবেন।',
      },
      {
        title: '২ বছর লক-ইন ও নমিনি অধিকার',
        description:
          'বিনিয়োগকৃত ৳ ২০,০০০ দুই বছরের জন্য শপ মূলধনে সুরক্ষিত থাকবে এবং নমিনির আইনি অধিকার চুক্তিতে উল্লেখ থাকবে।',
      },
    ],
  },
  capital: {
    kicker: 'তহবিল ব্যবহারের পরিকল্পনা',
    title: 'মোট ৳ ২০,০০,০০০ মূলধন বণ্টন',
    badge: '১০০% স্বচ্ছ বাজেট',
    items: [
      {
        title: 'সুপার শপ পণ্য ক্রয় ও স্টক',
        subtitle: 'দৈনন্দিন গ্রোসারি ও নিত্যপ্রয়োজনীয় পণ্য',
        amount: '৳ ১২,০০,০০০',
        percent: 60,
        short_label: '৬০% স্টক',
      },
      {
        title: 'শপ ডেকোরেশন, র‍্যাক ও POS',
        subtitle: 'ইনটেরিয়র, ফ্রিজার ও বিলিং কাউন্টার',
        amount: '৳ ৫,০০,০০০',
        percent: 25,
        short_label: '২৫% শপ',
      },
      {
        title: 'জরুরি রিজার্ভ ও অপারেশন ফান্ড',
        subtitle: 'নিরাপদ ব্যাকআপ ও তাৎক্ষণিক রি-স্টকিং',
        amount: '৳ ৩,০০,০০০',
        percent: 15,
        short_label: '১৫%',
      },
    ],
  },
  steps: {
    title: 'অংশীদারিত্ব কনফার্ম ও QR কার্ড চালুর ৪টি ধাপ',
    subtitle: 'আগে তথ্য জেনে কথা বলে নিশ্চিত হয়ে তবেই বিনিয়োগ সম্পন্ন করুন।',
    items: [
      {
        num: '০১',
        title: 'আগ্রহী ফর্ম পূরণ',
        description: 'নিচের সহজ ফর্মে শুধু আপনার নাম, মোবাইল নম্বর ও ঠিকানা জমা দিন।',
      },
      {
        num: '০২',
        title: 'প্রতিনিধির যোগাযোগ',
        description: 'আমাদের টিম ফোনে বা সরাসরি কথা বলে শর্তাবলি বুঝিয়ে দেবেন।',
      },
      {
        num: '০৩',
        title: 'অ্যাডমিন কনফার্মেশন',
        description: 'NID ও ৳ ২০,০০০ পেমেন্ট যাচাইয়ের পর সুপার অ্যাডমিন স্লট কনফার্ম করবেন।',
      },
      {
        num: '০৪',
        title: 'ডকুমেন্টস ও QR কার্ড',
        description: 'পোর্টালে লগইন করে স্থায়ী SSM আইডি, স্ট্যাম্প চুক্তি ও QR কার্ড ডাউনলোড করুন।',
      },
    ],
  },
  authority: {
    kicker: 'প্রাতিষ্ঠানিক ব্যবস্থাপনায়',
    company: 'Supplylink Bangladesh Ltd.',
    subtitle: 'সাপ্লাইলিংক বাংলাদেশ লিমিটেড-এর সরাসরি পরিচালনা পর্ষদের তত্ত্বাবধানে পরিচালিত।',
    chairman_label: 'চেয়ারম্যান',
    chairman_name: 'জনাব মো: শুকুর আলী',
    md_label: 'ব্যবস্থাপনা পরিচালক',
    md_name: 'জনাব শাহরিয়ার রুবেল',
  },
  lead_form: {
    badge: 'আগ্রহী বিনিয়োগকারী নিবন্ধন ফর্ম',
    title: 'অংশ নিতে চাইলে আপনার নাম ও নম্বর দিন',
    subtitle:
      'এখন কোনো টাকা বা ডকুমেন্ট লাগবে না। ফর্ম পূরণ করলে আমাদের প্রতিনিধি ফোনে বিস্তারিত কথা বলে কনফার্ম করবেন।',
    form_title: 'আপনার প্রাথমিক তথ্য দিন',
    form_subtitle: 'তারকা (*) চিহ্নিত ঘরগুলো পূরণ করা আবশ্যক — দল সরাসরি কথা বলবে',
    submit_label: 'তথ্য জমা দিন',
    footer_note: 'অ্যাডমিন টিম সরাসরি আপনার নম্বরে যোগাযোগ করবেন',
    features: [
      {
        title: 'এখন কোনো টাকা লাগবে না',
        description: 'আগে সব কিছু জেনে বুঝে তারপর কনফার্ম করার সুযোগ',
      },
      {
        title: 'সরাসরি ফোনে যোগাযোগ',
        description: 'আমাদের টিম কথা বলে সকল শর্ত ও ধাপ পরিষ্কার করবে',
      },
      {
        title: 'অ্যাডমিন কনফার্মের পর QR কার্ড',
        description: 'স্থায়ী SSM আইডি, ৩০০ টাকার স্ট্যাম্প চুক্তিপত্র ও সার্টিফিকেট',
      },
    ],
  },
};

function mergeNode(incoming, fallback) {
  if (typeof fallback === 'number') {
    const n = Number(incoming);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : fallback;
  }
  if (typeof fallback === 'string') {
    return typeof incoming === 'string' && incoming.trim() !== '' ? incoming : fallback;
  }
  if (Array.isArray(fallback)) {
    const arr = Array.isArray(incoming) ? incoming : [];
    return fallback.map((defItem, idx) => mergeNode(arr[idx], defItem));
  }
  if (fallback && typeof fallback === 'object') {
    const src = incoming && typeof incoming === 'object' ? incoming : {};
    const out = {};
    Object.keys(fallback).forEach((key) => {
      out[key] = mergeNode(src[key], fallback[key]);
    });
    return out;
  }
  return fallback;
}

export function mergeSiteContent(remote) {
  return mergeNode(remote, DEFAULT_SITE_CONTENT);
}

export function cacheSiteContent(content) {
  try {
    if (content) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(content));
    }
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function getInitialSiteContent() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return mergeSiteContent(JSON.parse(raw));
    }
  } catch {
    // Ignore malformed cache
  }
  return DEFAULT_SITE_CONTENT;
}
