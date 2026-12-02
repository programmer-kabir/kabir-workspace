import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowDown,
  CheckCircle2,
  TrendingUp,
  Percent,
  CalendarClock,
  FileCheck2,
  ShoppingBag,
  Store,
  Landmark,
  Wallet,
  Sparkles,
  Users,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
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
      <Navbar summary={summary} />

      {/* Light Architectural Grid + Subtle Ambient Warm/Cool Glows */}
      <div className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.45]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(15, 23, 42, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.04) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(201,154,59,0.10),transparent_42%),radial-gradient(circle_at_bottom_left,rgba(14,165,233,0.06),transparent_42%)]" />

        {/* Section 1: Clean White Modern Hero */}
        <section className="relative border-b border-slate-200/80">
          <div className="w-full px-4 py-14 sm:px-8 sm:py-20 lg:px-14">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50/90 px-4 py-1.5 text-xs font-semibold text-amber-900 shadow-sm">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-amber-700" />
                  <span>Powered by Supplylink Bangladesh Ltd. — Sunamshop.com</span>
                </div>

                <h1 className="mt-5 font-serif text-3xl font-bold leading-[1.28] tracking-tight text-slate-900 sm:text-5xl">
                  সুনামগঞ্জের ১০০ পরিবারের নিজস্ব সুপার শপ উদ্যোগ
                </h1>

                <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                  আমাদের লক্ষ্য ১০০টি পরিবারের কাছ থেকে ৳ ২০,০০০ করে মোট{' '}
                  <strong className="text-slate-900">{formatBdt(targetAmount)}</strong> প্রজেক্ট ফান্ড গড়ে তোলা।
                  আগ্রহী হলে শুধু নাম ও নম্বর দিন—আমাদের টিম কথা বলে কনফার্ম করার পর পাবেন অফিসিয়াল QR কার্ড ও চুক্তিপত্র।
                </p>

                {/* Crisp White Bento 3-Stat Cards */}
                <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-500">প্রতি স্লট</span>
                      <Wallet className="h-4 w-4 text-slate-700" />
                    </div>
                    <p className="mt-1.5 font-mono text-xl font-bold text-slate-900">৳ ২০,০০০</p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-500">মুনাফা শেয়ার</span>
                      <TrendingUp className="h-4 w-4 text-amber-600" />
                    </div>
                    <p className="mt-1.5 font-mono text-xl font-bold text-amber-700">০.৬% নিট</p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-500">বাজার সুবিধা</span>
                      <Percent className="h-4 w-4 text-sky-600" />
                    </div>
                    <p className="mt-1.5 font-mono text-xl font-bold text-slate-900">৫% আজীবন</p>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <a
                    href="#interest-form"
                    className="inline-flex min-h-[50px] items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-slate-900/15 transition-all hover:-translate-y-0.5 hover:bg-slate-800"
                  >
                    <span>আগ্রহী হিসেবে নাম লেখান</span>
                    <ArrowDown className="h-4 w-4 text-brass-light" />
                  </a>
                  <a
                    href="#about"
                    className="inline-flex min-h-[50px] items-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:bg-slate-50"
                  >
                    বিস্তারিত জানুন
                  </a>
                </div>
              </div>

              {/* Right: White Shell with Executive QR Card + Live Progress */}
              <div className="lg:col-span-5">
                <div className="rounded-[1.75rem] border border-slate-200 bg-white/90 p-4 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.12)] backdrop-blur-xl sm:p-5 space-y-4">
                  <MembershipCardPreview
                    slotCode="SSM-001"
                    fullName="কনফার্মড মেম্বার কার্ড"
                    phone="017XX-XXXXXX"
                    isSample
                  />

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600">
                        কনফার্ম হয়েছে:{' '}
                        <strong className="text-slate-900">
                          {toBnDigits(approved)} / {toBnDigits(totalSlots)} পরিবার
                        </strong>
                      </span>
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-900">
                        {toBnDigits(available)} স্লট বাকি
                      </span>
                    </div>

                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-slate-900 to-brass transition-all duration-500"
                        style={{ width: `${Math.max(pct, approved > 0 ? 3 : 0)}%` }}
                      />
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>সংগৃহীত: {formatBdt(confirmedAmount)}</span>
                      <span>অ্যাডমিন কনফার্মের পর QR কার্ড সক্রিয় হয়</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Capital Allocation + 3 Benefit Cards */}
        <section id="about" className="relative border-b border-slate-200/80">
          <div className="w-full px-4 py-14 sm:px-8 sm:py-20 lg:px-14">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3.5 py-1 text-xs font-semibold text-slate-800">
                  <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                  আমাদের লক্ষ্য ও মূল শর্তাবলি
                </span>
                <h2 className="mt-3 font-serif text-2xl font-bold text-slate-900 sm:text-4xl">
                  কেন যুক্ত হবেন এবং কী কী সুবিধা পাবেন
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-slate-600">
                ১০০টি পরিবারের সম্মিলিত ৳ ২০,০০,০০০ মূলধনে পরিচালিত হবে{' '}
                <strong className="text-slate-900">Sunamshop.com</strong> সুপার শপ — Powered by{' '}
                <strong className="text-slate-900">Supplylink Bangladesh Ltd.</strong>
              </p>
            </div>

            {/* Visual Capital Allocation Card */}
            <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-slate-900">
                  সম্মিলিত ৳ ২০,০০,০০০ মূলধন বণ্টন পরিকল্পনা
                </p>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
                  ১০০% স্বচ্ছ তহবিল কাঠামো
                </span>
              </div>

              <div className="mt-4 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full bg-slate-900" style={{ width: '60%' }} title="পণ্য ক্রয় ৬০%" />
                <div className="h-full bg-brass" style={{ width: '25%' }} title="শপ ডেকোরেশন ২৫%" />
                <div className="h-full bg-sky-600" style={{ width: '15%' }} title="রিজার্ভ ফান্ড ১৫%" />
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                    <ShoppingBag className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-mono text-lg font-bold text-slate-900">৬০%</p>
                    <p className="text-xs font-semibold text-slate-600">পণ্য ক্রয়</p>
                  </div>
                </div>

                <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                    <Store className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-mono text-lg font-bold text-amber-700">২৫%</p>
                    <p className="text-xs font-semibold text-slate-600">শপ ডেকোরেশন</p>
                  </div>
                </div>

                <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
                    <Landmark className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-mono text-lg font-bold text-sky-700">১৫%</p>
                    <p className="text-xs font-semibold text-slate-600">রিজার্ভ ফান্ড</p>
                  </div>
                </div>
              </div>
            </div>

            {/* 3-Column Benefit Cards */}
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
              <div className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-md">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-900 transition-colors group-hover:bg-slate-900 group-hover:text-white">
                  <TrendingUp className="h-6 w-6" />
                </div>
                <h3 className="mt-5 font-serif text-lg font-bold text-slate-900">
                  নিট মুনাফার ৬০% বণ্টন (০.৬% প্রতি পরিবার)
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  সুপার শপের অর্জিত নিট মুনাফার ৬০% সমানভাবে ১০০ পরিবারের মধ্যে বণ্টন করা হবে।
                </p>
              </div>

              <div className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-amber-300 hover:shadow-md">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 transition-colors group-hover:bg-amber-600 group-hover:text-white">
                  <Percent className="h-6 w-6" />
                </div>
                <h3 className="mt-5 font-serif text-lg font-bold text-slate-900">
                  আজীবন ৫% ফ্ল্যাট ডিসকাউন্ট (QR কার্ড)
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  আপনার ডিজিটাল মেম্বারশিপ কার্ডের QR কোড স্ক্যান করে দোকানে প্রতিদিনের বাজারে ৫% ছাড় পাবেন।
                </p>
              </div>

              <div className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-md">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-700 transition-colors group-hover:bg-slate-900 group-hover:text-brass-light">
                  <CalendarClock className="h-6 w-6" />
                </div>
                <h3 className="mt-5 font-serif text-lg font-bold text-slate-900">
                  ২ বছর লক-ইন পিরিয়ড ও আইনি চুক্তিপত্র
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  কনফার্ম হওয়ার পর ৩০০ টাকার স্ট্যাম্প ফরম্যাটে চুক্তিপত্র এবং অফিশিয়াল সার্টিফিকেট পাবেন।
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: 4-Step Timeline + Supplylink & Board Authority */}
        <section id="steps" className="relative border-b border-slate-200/80 bg-slate-50/50">
          <div className="w-full px-4 py-14 sm:px-8 sm:py-20 lg:px-14">
            <div className="mx-auto max-w-2xl text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-semibold text-slate-800 shadow-sm">
                <FileCheck2 className="h-3.5 w-3.5 text-amber-700" />
                যুক্ত হওয়ার সহজ ধাপসমূহ
              </span>
              <h2 className="mt-3 font-serif text-2xl font-bold text-slate-900 sm:text-4xl">
                কীভাবে আপনার QR কার্ড চালু হবে?
              </h2>
            </div>

            {/* 4-Step Connected Timeline */}
            <div className="relative mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="pointer-events-none absolute left-12 right-12 top-11 hidden h-0.5 bg-gradient-to-r from-slate-200 via-amber-300 to-slate-200 lg:block" />

              {[
                { n: '১', t: 'আগ্রহী ফর্ম পূরণ করুন', d: 'নিচের ফর্মে শুধু আপনার নাম, মোবাইল নম্বর ও ঠিকানা দিন।' },
                { n: '২', t: 'আমাদের টিম যোগাযোগ করবে', d: 'অ্যাডমিন টিম ফোনে বা সরাসরি কথা বলে সবকিছু বুঝিয়ে দেবেন।' },
                { n: '৩', t: 'অ্যাডমিন কনফার্মেশন', d: '৳ ২০,০০০ বিনিয়োগ সম্পন্ন হলে সুপার অ্যাডমিন আপনার স্লট কনফার্ম করবেন।' },
                { n: '৪', t: 'ওয়েবসাইটে QR ও ডকুমেন্টস', d: 'লগইন করে আপনার স্থায়ী SSM আইডি, QR কার্ড ও চুক্তিপত্র ডাউনলোড করুন।' },
              ].map((step) => (
                <div
                  key={step.n}
                  className="relative flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                >
                  <div className="relative z-10 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900 font-mono text-base font-bold text-brass-light shadow-sm ring-4 ring-white">
                    {step.n}
                  </div>
                  <h3 className="mt-5 font-serif text-base font-bold text-slate-900">{step.t}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{step.d}</p>
                </div>
              ))}
            </div>

            {/* Supplylink Powered & Board of Directors Authority Strip */}
            <div className="mt-10 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-900">
                    <ShieldCheck className="h-3.5 w-3.5 text-amber-700" />
                    Powered by Supplylink Bangladesh Ltd.
                  </span>
                  <h3 className="mt-3 font-serif text-xl font-bold text-slate-900">
                    পরিচালনা পর্ষদ ও প্রাতিষ্ঠানিক তত্ত্বাবধান
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    সাপ্লাইলিংক বাংলাদেশ লিমিটেড-এর প্রত্যক্ষ ব্যবস্থাপনা ও তত্ত্বাবধানে পরিচালিত।
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                  <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-brass-light">
                      <Users className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-amber-700">চেয়ারম্যান</p>
                      <p className="text-sm font-bold text-slate-900">জনাব মো: শুকুর আলী</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-brass-light">
                      <CheckCircle2 className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-amber-700">ব্যবস্থাপনা পরিচালক</p>
                      <p className="text-sm font-bold text-slate-900">জনাব শাহরিয়ার রুবেল</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Split 2-Column Interest Form */}
        <LeadForm summary={summary} onSubmitted={loadSummary} />
      </div>

      {/* Clean Light Footer */}
      <Footer />
    </div>
  );
}
