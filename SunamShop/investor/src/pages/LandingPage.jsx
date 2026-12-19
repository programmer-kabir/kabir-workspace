import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  TrendingUp,
  Percent,
  FileCheck2,
  Calculator,
  PieChart,
  ShieldCheck,
  ChevronDown,
  Users,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import MobileBottomNav from '../components/MobileBottomNav';
import LeadForm from '../components/LeadForm';
import { apiFetch } from '../utils/api';
import { formatBdt, toBnDigits } from '../utils/formatters';
import {
  cacheSiteContent,
  getInitialSiteContent,
  mergeSiteContent,
} from '../utils/siteContent';

export default function LandingPage() {
  const [summary, setSummary] = useState(null);
  const [siteContent, setSiteContent] = useState(() => getInitialSiteContent());
  const [monthlyGrocery, setMonthlyGrocery] = useState(12000);
  const [monthlyProfit, setMonthlyProfit] = useState(150000);
  const location = useLocation();

  const loadSummary = useCallback(async () => {
    try {
      const data = await apiFetch('/api/public/summary.php');
      setSummary(data.summary || null);
      if (data.site_content) {
        const merged = mergeSiteContent(data.site_content);
        setSiteContent(merged);
        cacheSiteContent(merged);
      }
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
  const pending = summary?.active_pending_slots ?? 0;
  const leadCount = summary?.lead_count ?? 0;
  const pendingApplicants = leadCount + pending;
  const available = summary?.available_slots ?? Math.max(0, totalSlots - (approved + pending));
  const confirmedAmount = summary?.confirmed_amount ?? 0;
  const reservedAmount = summary?.reserved_amount ?? 0;
  const raisedAmount = confirmedAmount + reservedAmount;
  const targetAmount = summary?.target_amount ?? 2000000;
  const pct = Math.min(100, Math.round(((approved + pending) / totalSlots) * 100));
  const isBookingOpen = summary ? Boolean(summary.is_booking_open) : true;

  const { brand, hero, steps, authority, lead_form: leadForm } = siteContent;

  const annualSavings = Math.round(monthlyGrocery * 12 * 0.02);
  const annualDividend = Math.round(monthlyProfit * 12 * 0.006);
  const totalReturn = annualSavings + annualDividend;
  const roiPercent = Math.round((totalReturn / 20000) * 100);

  return (
    <div id="top" className="relative min-h-screen bg-white text-slate-900">
      <Navbar brand={brand} />

      {/* Section 1: App Hero Banner & Live FOMO Funding Progress Card */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#022c22] via-[#064e3b] to-slate-50 px-4 pt-5 pb-8 sm:pt-10 sm:pb-12">
        <div className="mx-auto max-w-3xl space-y-4 sm:space-y-5">
          {/* Status Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-3 py-1 text-[11px] font-semibold text-emerald-50 backdrop-blur-sm sm:text-xs">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <span>{hero.badge}</span>
            </span>

            <span
              className={`rounded-full px-3 py-1 text-[11px] font-bold shadow-sm ${isBookingOpen
                ? 'bg-amber-400 text-slate-950'
                : 'bg-rose-500 text-white'
                }`}
            >
              {isBookingOpen ? 'স্লট উন্মুক্ত' : 'স্লট বন্ধ / পূর্ণ'}
            </span>
          </div>

          {/* Hero Headline & Subtitle */}
          <div className="text-white">
            <h1 className="font-serif text-2xl font-bold leading-snug sm:text-4xl">
              {hero.title}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-emerald-100/90 sm:text-sm">
              {hero.description}
            </p>
          </div>

          {/* Elevated White Live Funding Progress Card */}
          <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-xl shadow-slate-900/15 sm:p-6">
            <div className="mb-2.5 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  সংগৃহীত ফান্ড (Confirmed + Reserved)
                </span>
                <span className="whitespace-nowrap font-mono text-2xl font-bold text-emerald-700 sm:text-3xl">
                  {formatBdt(raisedAmount)}
                </span>
              </div>
              <div className="shrink-0 text-right">
                <span className="block text-[11px] text-slate-500">মোট লক্ষ্য</span>
                <span className="whitespace-nowrap font-mono text-sm font-bold text-slate-700 sm:text-base">
                  {formatBdt(targetAmount)}
                </span>
              </div>
            </div>

            {/* Animated Progress Bar */}
            <div className="mb-2.5 h-3.5 w-full overflow-hidden rounded-full border border-slate-200/70 bg-slate-100 p-0.5">
              <div
                className="h-2.5 rounded-full bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-400 transition-all duration-700"
                style={{ width: `${Math.max(pct, raisedAmount > 0 ? 4 : 0)}%` }}
              />
            </div>

            <div className="mb-4 flex items-center justify-between text-xs font-bold">
              <span className="font-mono text-emerald-700">
                {toBnDigits(pct)}% সম্পন্ন
              </span>
              <span className="rounded-md bg-rose-50 px-2.5 py-0.5 text-rose-600">
                {toBnDigits(available)}টি স্লট বাকি
              </span>
            </div>

            {/* 3-Column Metric Tiles */}
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-100 bg-slate-50 p-3 text-center">
              <div>
                <div className="font-mono text-lg font-bold text-emerald-700 sm:text-xl">
                  {toBnDigits(approved)}
                </div>
                <div className="text-[11px] font-medium text-slate-600 sm:text-xs">
                  ভেরিফায়েড পরিবার
                </div>
              </div>
              <div className="border-x border-slate-200">
                <div className="font-mono text-lg font-bold text-amber-600 sm:text-xl">
                  {toBnDigits(pendingApplicants)}
                </div>
                <div className="text-[11px] font-medium text-slate-600 sm:text-xs">
                  আবেদন করেছে
                </div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-slate-900 sm:text-xl">
                  {toBnDigits(available)}
                </div>
                <div className="text-[11px] font-medium text-slate-600 sm:text-xs">
                  খালি স্লট
                </div>
              </div>
            </div>

            {/* Primary App CTA Button */}
            <a
              href="#interest-form"
              className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 transition-all active:scale-[0.98] hover:bg-emerald-700 sm:text-base"
            >
              <span>{hero.primary_cta}</span>
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>

      {/* Section 2: Benefits Carousel, Interactive Calculator & Budget/Legal Accordions */}
      <section id="about" className="scroll-mt-20 border-b border-slate-200/80 bg-slate-50/70 py-6 sm:py-10">
        <div className="mx-auto max-w-5xl space-y-6 px-4 sm:px-6">
          {/* Horizontal Swipeable Feature Highlights */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                বিনিয়োগকারীদের বিশেষ সুবিধাসমূহ
              </h2>
              <span className="text-[11px] font-medium text-slate-400 md:hidden">
                ডানে স্লাইড করুন →
              </span>
            </div>

            <div className="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible md:pb-0">
              <div className="flex min-w-[250px] snap-start items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm md:min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <Percent className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">আজীবন ২% ডিসকাউন্ট</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    QR মেম্বারশিপ কার্ড স্ক্যান করে পরিবারের প্রতিটি বাজার বিলে ২% সরাসরি ছাড়।
                  </p>
                </div>
              </div>

              <div className="flex min-w-[250px] snap-start items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm md:min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">বাৎসরিক ০.৬% লভ্যাংশ</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    প্রতি বছর নিট লাভের ৬০% সরাসরি ১০০টি পরিবারের মাঝে সমানভাবে বণ্টন।
                  </p>
                </div>
              </div>

              <div className="flex min-w-[250px] snap-start items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm md:min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <FileCheck2 className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">৩০০/- স্ট্যাম্প আইনি চুক্তি</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    সাপ্লাইলিংক বাংলাদেশ লিমিটেডের সিল ও ডিজিটাল স্বাক্ষরযুক্ত পূর্ণাঙ্গ চুক্তিপত্র।
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive ROI & Savings Calculator */}
          <div id="calculator" className="scroll-mt-20 rounded-3xl border border-slate-800 bg-slate-900 p-5 text-white shadow-lg sm:p-7">
            <div className="mb-5 flex items-center gap-2.5">
              <div className="rounded-xl bg-emerald-500/20 p-2 text-emerald-400">
                <Calculator className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold sm:text-lg">লভ্যাংশ ও বাজার সাশ্রয় ক্যালকুলেটর</h2>
                <p className="text-[11px] text-slate-400">স্লাইডার সরিয়ে আপনার বাৎসরিক রিটার্ন দেখুন</p>
              </div>
            </div>

            <div className="grid items-center gap-6 md:grid-cols-12">
              {/* Touch Sliders */}
              <div className="space-y-5 md:col-span-7">
                <div className="rounded-2xl border border-slate-700/80 bg-slate-800/70 p-4">
                  <div className="mb-2 flex items-center justify-between text-xs font-medium sm:text-sm">
                    <span className="text-slate-300">মাসিক পারিবারিক বাজার:</span>
                    <span className="font-mono text-base font-bold text-amber-400">
                      ৳ {monthlyGrocery.toLocaleString('en-US')}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={3000}
                    max={40000}
                    step={1000}
                    value={monthlyGrocery}
                    onChange={(e) => setMonthlyGrocery(Number(e.target.value))}
                    aria-label="মাসিক পারিবারিক বাজার"
                    className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-700 accent-emerald-500"
                  />
                  <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-400">
                    <span>৳ ৩,০০০</span>
                    <span>৳ ৪০,০০০</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-700/80 bg-slate-800/70 p-4">
                  <div className="mb-2 flex items-center justify-between text-xs font-medium sm:text-sm">
                    <span className="text-slate-300">শপের সম্ভাব্য মাসিক নিট লাভ:</span>
                    <span className="font-mono text-base font-bold text-emerald-400">
                      ৳ {monthlyProfit.toLocaleString('en-US')}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={50000}
                    max={400000}
                    step={10000}
                    value={monthlyProfit}
                    onChange={(e) => setMonthlyProfit(Number(e.target.value))}
                    aria-label="শপের সম্ভাব্য মাসিক নিট লাভ"
                    className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-700 accent-emerald-500"
                  />
                  <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-400">
                    <span>৳ ৫০,০০০</span>
                    <span>৳ ৪,০০,০০০</span>
                  </div>
                </div>
              </div>

              {/* Summary Card */}
              <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-[#065f46] to-[#022c22] p-5 md:col-span-5">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5 text-xs">
                  <span className="text-slate-200">২% ছাড়ে বাৎসরিক সাশ্রয়:</span>
                  <span className="font-mono text-base font-bold text-amber-400">
                    ৳ {annualSavings.toLocaleString('en-US')}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5 text-xs">
                  <span className="text-slate-200">০.৬% শেয়ারে বাৎসরিক লভ্যাংশ:</span>
                  <span className="font-mono text-base font-bold text-emerald-300">
                    ৳ {annualDividend.toLocaleString('en-US')}
                  </span>
                </div>
                <div className="pt-1">
                  <span className="block text-[11px] text-slate-300">
                    মোট বাৎসরিক রিটার্ন (সাশ্রয় + লভ্যাংশ):
                  </span>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="font-mono text-2xl font-bold text-white sm:text-3xl">
                      ৳ {totalReturn.toLocaleString('en-US')}
                    </span>
                    <span className="shrink-0 rounded-full bg-emerald-500/30 px-2.5 py-1 font-mono text-xs font-bold text-emerald-100">
                      {roiPercent}% ROI
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Collapsible Accordions: Budget Allocation & Legal Terms */}
          <div className="space-y-3">
            <details className="group overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
              <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-bold text-slate-800 select-none sm:text-base [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <PieChart className="h-4 w-4" />
                  </span>
                  <span>২০ লক্ষ টাকার স্বচ্ছ বাজেট বণ্টন দেখুন</span>
                </span>
                <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
              </summary>
              <div className="space-y-3.5 border-t border-slate-100 px-4 pb-5 pt-3 text-xs sm:text-sm">
                <div>
                  <div className="mb-1 flex justify-between gap-2 font-semibold">
                    <span>১. প্রাথমিক পণ্য ক্রয় (গ্রোসারি ও নিত্যপণ্য)</span>
                    <span className="shrink-0 whitespace-nowrap font-mono text-emerald-700">৳ ৯,৫০,০০০ (৪৭.৫%)</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-emerald-600" style={{ width: '47.5%' }} />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between gap-2 font-semibold">
                    <span>২. দোকান অ্যাডভান্স, র‍্যাক ও ইন্টেরিয়র</span>
                    <span className="shrink-0 whitespace-nowrap font-mono text-teal-700">৳ ৬,০০,০০০ (৩০%)</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-teal-500" style={{ width: '30%' }} />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between gap-2 font-semibold">
                    <span>৩. POS সফটওয়্যার, লাইসেন্স ও ব্র্যান্ডিং</span>
                    <span className="shrink-0 whitespace-nowrap font-mono text-amber-700">৳ ১,৫০,০০০ (৭.৫%)</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-amber-500" style={{ width: '7.5%' }} />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between gap-2 font-semibold">
                    <span>৪. জরুরি রিজার্ভ ও চলতি মূলধন</span>
                    <span className="shrink-0 whitespace-nowrap font-mono text-indigo-700">৳ ৩,০০,০০০ (১৫%)</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-indigo-500" style={{ width: '15%' }} />
                  </div>
                </div>
              </div>
            </details>

            <details className="group overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
              <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-bold text-slate-800 select-none sm:text-base [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <span>চুক্তির মূল শর্ত ও আইনি সুরক্ষা নীতিমালা</span>
                </span>
                <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
              </summary>
              <div className="space-y-2.5 border-t border-slate-100 px-4 pb-5 pt-3 text-xs leading-relaxed text-slate-600 sm:text-sm">
                <p>• <strong>পরিচালনা পর্ষদ:</strong> সাপ্লাইলিংক বাংলাদেশ লিমিটেডের চেয়ারম্যান জনাব মো: শুকুর আলী ও এমডি জনাব শাহরিয়ার রুবেল-এর সরাসরি তত্ত্বাবধানে পরিচালিত।</p>
                <p>• <strong>লভ্যাংশ ও অডিট:</strong> বার্ষিক অডিট শেষে বণ্টনযোগ্য নিট মুনাফার ৬০% ১০০ পরিবারের মাঝে (০.৬% হারে) ৪৫ কার্যদিবসের মধ্যে প্রদান।</p>
                <p>• <strong>লক-ইন ও এক্সিট:</strong> প্রথম ২ বছর লক-ইন পিরিয়ড। এরপর ৬০ দিনের নোটিশে শেয়ার হস্তান্তর বা মূলধন প্রত্যাহারের সুযোগ।</p>
                <p>• <strong>নমিনি ও প্রতিনিধি অডিট:</strong> প্রতিটি স্লটে নমিনি যুক্ত করা বাধ্যতামূলক এবং প্রতি ৬ মাসে ৩ সদস্যের প্রতিনিধি দলের মাধ্যমে স্টক অডিট।</p>
              </div>
            </details>
          </div>
        </div>
      </section>

      {/* Section 3: 4-Step Process & Supplylink Authority Charter */}
      <section id="steps" className="scroll-mt-20 border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="max-w-2xl">
            <h2 className="font-serif text-2xl font-bold text-[#06241D] sm:text-4xl">
              {steps.title}
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              {steps.subtitle}
            </p>
          </div>

          <div className="relative mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(steps.items || []).map((step, idx) => (
              <div
                key={idx}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-5 transition-colors hover:border-emerald-300 hover:bg-white"
              >
                <div>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#06241D] font-mono text-sm font-bold text-brass-light">
                    {step.num}
                  </span>
                  <h3 className="mt-4 font-serif text-base font-bold text-[#06241D]">{step.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{step.description}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Institutional Authority Strip */}
          <div className="mt-8 rounded-3xl border border-emerald-900/15 bg-gradient-to-r from-[#06241D] to-[#0B3329] p-6 text-white shadow-lg sm:p-8">
            <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-[11px] font-semibold text-brass-light">
                  {authority.kicker}
                </p>
                <h3 className="mt-1 font-serif text-xl font-bold text-white">
                  {authority.company}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-emerald-100/80">
                  {authority.subtitle}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-7">
                <div className="flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brass/20 text-brass-light">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-brass-light">{authority.chairman_label}</p>
                    <p className="text-sm font-bold text-white">{authority.chairman_name}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-300">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-emerald-300">{authority.md_label}</p>
                    <p className="text-sm font-bold text-white">{authority.md_name}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Interest Form */}
      <LeadForm
        summary={summary}
        onSubmitted={loadSummary}
        content={leadForm}
        companyName={brand.navbar_company}
      />

      {/* Footer + Mobile App Bottom Nav */}
      <Footer withBottomNav brand={brand} />
      <MobileBottomNav mode="public" />
    </div>
  );
}
