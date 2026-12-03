import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowDown,
  CheckCircle2,
  TrendingUp,
  Percent,
  CalendarClock,
  ShoppingBag,
  Store,
  Landmark,
  Users,
  Lock,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import MobileBottomNav from '../components/MobileBottomNav';
import MembershipCardPreview from '../components/MembershipCardPreview';
import LeadForm from '../components/LeadForm';
import { apiFetch } from '../utils/api';
import { formatBdt, toBnDigits } from '../utils/formatters';

export default function LandingPage() {
  const [summary, setSummary] = useState(null);
  const location = useLocation();

  const loadSummary = useCallback(async () => {
    try {
      const data = await apiFetch('/api/public/summary.php');
      setSummary(data.summary || null);
    } catch {
      // Keep graceful defaults if offline
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [location.hash]);

  const totalSlots = summary?.total_slots ?? 100;
  const approved = summary?.approved_slots ?? 0;
  const available = summary?.available_slots ?? totalSlots;
  const confirmedAmount = summary?.confirmed_amount ?? 0;
  const targetAmount = summary?.target_amount ?? 2000000;
  const pct = Math.min(100, Math.round((approved / totalSlots) * 100));

  return (
    <div id="top" className="relative min-h-screen bg-white text-slate-900">
      <Navbar />

      {/* Section 1: Editorial White Hero with Signature Emerald-Gold Passbook Card */}
      <section className="relative overflow-hidden border-b border-slate-200/80">
        {/* Subtle crisp architectural background lines */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(6, 36, 29, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(6, 36, 29, 0.04) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />
        <div className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-emerald-500/[0.06] blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-80 w-80 rounded-full bg-amber-500/[0.07] blur-3xl" />

        <div className="relative w-full px-4 py-8 sm:px-8 sm:py-16 lg:px-14 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-8 sm:gap-12 lg:grid-cols-12">
            {/* Left Copy & Primary Action */}
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/80 px-3.5 py-1 text-[11px] font-semibold text-[#06241D] sm:px-4 sm:py-1.5 sm:text-xs">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700 sm:h-4 sm:w-4" />
                <span>Supplylink Bangladesh Ltd. কর্তৃক পরিচালিত</span>
              </div>

              <h1 className="mt-4 font-serif text-[28px] font-bold leading-[1.24] tracking-tight text-[#06241D] sm:mt-5 sm:text-5xl lg:text-[52px]">
                সুনামগঞ্জের ১০০ পরিবারের নিজস্ব সুপার শপ অংশীদারিত্ব
              </h1>

              <p className="mt-3.5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:mt-5 sm:text-lg">
                মাত্র ৳ ২০,০০০ শেয়ারে যুক্ত হোন সুনামগঞ্জের আধুনিক কমিউনিটি সুপার শপ{' '}
                <strong className="text-[#06241D]">Sunamshop</strong>-এর ১০০ ফাউন্ডার পরিবারের তালিকায়।
                মোট <strong className="text-[#06241D]">{formatBdt(targetAmount)}</strong> মূলধনের এই উদ্যোগে
                নিট মুনাফার অংশ ও আজীবন বাজার ছাড়ের সুবিধা পান অফিসিয়াল চুক্তিপত্রসহ।
              </p>

              {/* CTA Buttons */}
              <div className="mt-6 grid grid-cols-1 gap-2.5 sm:mt-8 sm:flex sm:flex-wrap sm:items-center sm:gap-3.5">
                <a
                  href="#interest-form"
                  className="inline-flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#06241D] px-7 py-3 text-sm font-bold text-white shadow-[0_14px_28px_-10px_rgba(6,36,29,0.45)] transition-all active:scale-[0.98] hover:-translate-y-0.5 hover:bg-[#0B3329] sm:w-auto"
                >
                  <span>আগ্রহী হিসেবে নাম লেখান</span>
                  <ArrowDown className="h-4 w-4 text-brass-light" />
                </a>
                <a
                  href="#about"
                  className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition-all active:scale-[0.98] hover:border-slate-400 hover:bg-slate-50 sm:w-auto"
                >
                  সুবিধা ও মূলধন হিসাব দেখুন
                </a>
              </div>

              {/* Clean Architectural Key Figures Strip */}
              <div className="mt-7 grid grid-cols-2 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white/95 shadow-sm sm:mt-9 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="p-3.5 sm:p-4">
                  <p className="text-xs font-medium text-slate-600">প্রতি শেয়ার</p>
                  <p className="mt-1 font-mono text-base font-bold text-[#06241D] sm:text-lg">
                    ৳ ২০,০০০
                  </p>
                </div>
                <div className="border-l border-slate-200 p-3.5 sm:border-l-0 sm:p-4">
                  <p className="text-xs font-medium text-slate-600">মুনাফা অংশ</p>
                  <p className="mt-1 font-mono text-base font-bold text-emerald-700 sm:text-lg">
                    ০.৬% নিট
                  </p>
                </div>
                <div className="p-3.5 sm:p-4">
                  <p className="text-xs font-medium text-slate-600">বাজার ছাড়</p>
                  <p className="mt-1 font-mono text-base font-bold text-amber-700 sm:text-lg">
                    ৫% আজীবন
                  </p>
                </div>
                <div className="border-l border-slate-200 p-3.5 sm:border-l-0 sm:p-4">
                  <p className="text-xs font-medium text-slate-600">লক-ইন মেয়াদ</p>
                  <p className="mt-1 font-mono text-base font-bold text-slate-900 sm:text-lg">
                    ২ বছর
                  </p>
                </div>
              </div>
            </div>

            {/* Right Centerpiece: Executive Founder Card + Live Funding Ledger */}
            <div className="lg:col-span-5">
              <div className="rounded-[1.75rem] border border-slate-200/90 bg-white p-4 shadow-[0_28px_65px_-20px_rgba(6,36,29,0.16)] sm:p-5 space-y-4">
                <MembershipCardPreview
                  slotCode="SSM-001"
                  fullName="ফাউন্ডার মেম্বার কার্ড"
                  phone="017XX-XXXXXX"
                  isSample
                />

                {/* Live Ledger Box */}
                <div className="rounded-2xl border border-slate-200/90 bg-slate-50/90 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-600">
                      মোট ফাউন্ডার পরিবার
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-800">
                      {toBnDigits(available)} স্লট খালি আছে
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between">
                    <p className="font-mono text-xl font-bold text-[#06241D]">
                      {toBnDigits(approved)}
                      <span className="ml-1.5 font-sans text-xs font-medium text-slate-600">
                        / {toBnDigits(totalSlots)} কনফার্ম হয়েছে
                      </span>
                    </p>
                    <span className="font-mono text-xs font-bold text-emerald-700">
                      {toBnDigits(pct)}%
                    </span>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#06241D] via-emerald-700 to-brass transition-all duration-500"
                      style={{ width: `${Math.max(pct, approved > 0 ? 4 : 0)}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5 text-xs text-slate-600">
                    <span>
                      সংগৃহীত: <strong className="text-slate-900">{formatBdt(confirmedAmount)}</strong>
                    </span>
                    <span>কনফার্মের পর QR কার্ড চালু হয়</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Benefits & Transparent Capital Breakdown */}
      <section id="about" className="scroll-mt-20 border-b border-slate-200/80 bg-slate-50/60">
        <div className="w-full px-4 py-10 sm:px-8 sm:py-16 lg:px-14 lg:py-20">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* Left: Editorial Overview & 3 Core Privileges */}
            <div className="lg:col-span-6 space-y-6">
              <div>
                <h2 className="font-serif text-2xl font-bold leading-snug text-[#06241D] sm:text-4xl">
                  অংশীদারিত্বের সুবিধা ও স্বচ্ছ চুক্তি কাঠামো
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
                  সুনামগঞ্জের ১০০টি পরিবার নিয়ে গড়ে ওঠা এই সুপার শপের প্রতিটি বিনিয়োগ অফিসিয়াল
                  নন-জুডিশিয়াল স্ট্যাম্প চুক্তি এবং QR ভেরিফায়েড কার্ডের মাধ্যমে সংরক্ষিত থাকবে।
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#06241D] sm:text-lg">
                      নিট মুনাফার ৬০% বণ্টন (০.৬% প্রতি পরিবার)
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                      সুপার শপের অর্জিত নিট মুনাফার ৬০% সমানভাবে ১০০টি ফাউন্ডার পরিবারের মধ্যে বণ্টন করা হবে।
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <Percent className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#06241D] sm:text-lg">
                      আজীবন ৫% ফ্ল্যাট ডিসকাউন্ট সুবিধা
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                      কাউন্টারে আপনার পার্সোনাল QR কার্ড স্ক্যান করে প্রতিদিনের বাজারে সরাসরি ৫% ফ্ল্যাট ছাড় পাবেন।
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#06241D]">
                    <CalendarClock className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#06241D] sm:text-lg">
                      ২ বছর লক-ইন ও নমিনি অধিকার
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                      বিনিয়োগকৃত ৳ ২০,০০০ দুই বছরের জন্য শপ মূলধনে সুরক্ষিত থাকবে এবং নমিনির আইনি অধিকার চুক্তিতে উল্লেখ থাকবে।
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Visual Capital Allocation Charter Card */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs font-semibold text-emerald-700">তহবিল ব্যবহারের পরিকল্পনা</p>
                    <h3 className="mt-1 font-serif text-xl font-bold text-[#06241D]">
                      মোট ৳ ২০,০০,০০০ মূলধন বণ্টন
                    </h3>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                    <Lock className="h-3 w-3 text-emerald-700" />
                    ১০০% স্বচ্ছ বাজেট
                  </span>
                </div>

                {/* Segmented Allocation Bar */}
                <div>
                  <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full bg-[#06241D]" style={{ width: '60%' }} title="পণ্য ক্রয় ৬০%" />
                    <div className="h-full bg-brass" style={{ width: '25%' }} title="শপ ডেকোরেশন ২৫%" />
                    <div className="h-full bg-emerald-600" style={{ width: '15%' }} title="রিজার্ভ ফান্ড ১৫%" />
                  </div>
                  <div className="mt-2.5 flex w-full text-xs font-mono font-semibold text-slate-600">
                    <span className="flex w-[60%] items-center gap-1.5">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#06241D]" />
                      <span className="truncate">৬০% স্টক</span>
                    </span>
                    <span className="flex w-[25%] items-center gap-1.5">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-brass" />
                      <span className="truncate">২৫% শপ</span>
                    </span>
                    <span className="flex w-[15%] items-center justify-end gap-1">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-600" />
                      <span className="truncate">১৫%</span>
                    </span>
                  </div>
                </div>

                {/* Exact Taka Breakdown Rows */}
                <div className="divide-y divide-slate-100">
                  <div className="flex items-center justify-between gap-3 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#06241D] text-white">
                        <ShoppingBag className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">সুপার শপ পণ্য ক্রয় ও স্টক</p>
                        <p className="text-xs text-slate-600">দৈনন্দিন গ্রোসারি ও নিত্যপ্রয়োজনীয় পণ্য</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="whitespace-nowrap font-mono text-sm font-bold text-[#06241D]">৳ ১২,০০,০০০</p>
                      <p className="text-xs font-semibold text-slate-600">৬০%</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                        <Store className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">শপ ডেকোরেশন, র‍্যাক ও POS</p>
                        <p className="text-xs text-slate-600">ইনটেরিয়র, ফ্রিজার ও বিলিং কাউন্টার</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="whitespace-nowrap font-mono text-sm font-bold text-amber-700">৳ ৫,০০,০০০</p>
                      <p className="text-xs font-semibold text-slate-600">২৫%</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                        <Landmark className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">জরুরি রিজার্ভ ও অপারেশন ফান্ড</p>
                        <p className="text-xs text-slate-600">নিরাপদ ব্যাকআপ ও তাৎক্ষণিক রি-স্টকিং</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="whitespace-nowrap font-mono text-sm font-bold text-emerald-700">৳ ৩,০০,০০০</p>
                      <p className="text-xs font-semibold text-slate-600">১৫%</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: 4-Step Process & Supplylink Authority Charter */}
      <section id="steps" className="scroll-mt-20 border-b border-slate-200/80 bg-white">
        <div className="w-full px-4 py-10 sm:px-8 sm:py-16 lg:px-14 lg:py-20">
          <div className="max-w-2xl">
            <h2 className="font-serif text-2xl font-bold text-[#06241D] sm:text-4xl">
              অংশীদারিত্ব কনফার্ম ও QR কার্ড চালুর ৪টি ধাপ
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              আগে তথ্য জেনে কথা বলে নিশ্চিত হয়ে তবেই বিনিয়োগ সম্পন্ন করুন।
            </p>
          </div>

          <div className="relative mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { n: '০১', t: 'আগ্রহী ফর্ম পূরণ', d: 'নিচের সহজ ফর্মে শুধু আপনার নাম, মোবাইল নম্বর ও ঠিকানা জমা দিন।' },
              { n: '০২', t: 'প্রতিনিধির যোগাযোগ', d: 'আমাদের টিম ফোনে বা সরাসরি কথা বলে শর্তাবলি বুঝিয়ে দেবেন।' },
              { n: '০৩', t: 'অ্যাডমিন কনফার্মেশন', d: 'NID ও ৳ ২০,০০০ পেমেন্ট যাচাইয়ের পর সুপার অ্যাডমিন স্লট কনফার্ম করবেন।' },
              { n: '০৪', t: 'ডকুমেন্টস ও QR কার্ড', d: 'পোর্টালে লগইন করে স্থায়ী SSM আইডি, স্ট্যাম্প চুক্তি ও QR কার্ড ডাউনলোড করুন।' },
            ].map((step) => (
              <div
                key={step.n}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-5 transition-colors hover:border-emerald-300 hover:bg-white"
              >
                <div>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#06241D] font-mono text-sm font-bold text-brass-light">
                    {step.n}
                  </span>
                  <h3 className="mt-4 font-serif text-base font-bold text-[#06241D]">{step.t}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{step.d}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Institutional Authority Strip */}
          <div className="mt-8 rounded-3xl border border-emerald-900/15 bg-gradient-to-r from-[#06241D] to-[#0B3329] p-6 text-white shadow-lg sm:p-8">
            <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-[11px] font-semibold text-brass-light">
                  প্রাতিষ্ঠানিক ব্যবস্থাপনায়
                </p>
                <h3 className="mt-1 font-serif text-xl font-bold text-white">
                  Supplylink Bangladesh Ltd.
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-emerald-100/80">
                  সাপ্লাইলিংক বাংলাদেশ লিমিটেড-এর সরাসরি পরিচালনা পর্ষদের তত্ত্বাবধানে পরিচালিত।
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-7">
                <div className="flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brass/20 text-brass-light">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-brass-light">চেয়ারম্যান</p>
                    <p className="text-sm font-bold text-white">জনাব মো: শুকুর আলী</p>
                  </div>
                </div>

                <div className="flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-300">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-emerald-300">ব্যবস্থাপনা পরিচালক</p>
                    <p className="text-sm font-bold text-white">জনাব শাহরিয়ার রুবেল</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Interest Form */}
      <LeadForm summary={summary} onSubmitted={loadSummary} />

      {/* Footer + Mobile App Bottom Nav */}
      <Footer withBottomNav />
      <MobileBottomNav mode="public" />
    </div>
  );
}
