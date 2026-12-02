import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, ArrowDown, CheckCircle2, TrendingUp, Percent, CalendarClock, FileCheck2 } from 'lucide-react';
import Navbar from '../components/Navbar';
import MembershipCardPreview from '../components/MembershipCardPreview';
import LeadForm from '../components/LeadForm';
import { apiFetch } from '../utils/api';
import { formatBdt, toBnDigits } from '../utils/formatters';

export default function LandingPage() {
  const [summary, setSummary] = useState(null);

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

  const totalSlots = summary?.total_slots ?? 100;
  const approved = summary?.approved_slots ?? 0;
  const available = summary?.available_slots ?? totalSlots;
  const confirmedAmount = summary?.confirmed_amount ?? 0;
  const targetAmount = summary?.target_amount ?? 2000000;
  const pct = Math.min(100, Math.round((approved / totalSlots) * 100));

  return (
    <div id="top" className="min-h-screen bg-canvas text-[#0B1915]">
      <Navbar summary={summary} />

      {/* Clean Hero Section: Clear Goal + Founder QR Card Preview */}
      <section className="relative overflow-hidden bg-obsidian text-white border-b border-obsidian-border">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.14),transparent_48%),radial-gradient(circle_at_bottom_left,rgba(201,154,59,0.12),transparent_42%)]" />

        <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-brass/40 bg-brass/10 px-3.5 py-1.5 text-xs font-semibold text-brass-light">
                <ShieldCheck className="h-4 w-4" />
                <span>সাপ্লাইলিংক বাংলাদেশ লিমিটেড — Sunamshop.com</span>
              </div>

              <h1 className="mt-4 font-serif text-3xl font-bold leading-[1.3] text-white sm:text-5xl">
                সুনামগঞ্জের ১০০ পরিবারের নিজস্ব সুপার শপ উদ্যোগ
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-emerald-100/85 sm:text-lg">
                আমাদের লক্ষ্য ১০০টি পরিবারের কাছ থেকে ৳ ২০,০০০ করে মোট <strong>{formatBdt(targetAmount)}</strong> প্রজেক্ট
                ফান্ড গড়ে তোলা। আগ্রহী হলে শুধু নাম ও নম্বর দিন—আমাদের টিম কথা বলে কনফার্ম করার পর পাবেন অফিসিয়াল QR কার্ড ও চুক্তিপত্র।
              </p>

              {/* Simple 3-stat strip */}
              <div className="mt-6 grid grid-cols-3 divide-x divide-obsidian-border rounded-2xl border border-obsidian-border bg-obsidian-soft/80">
                <div className="p-3.5 sm:p-4">
                  <p className="text-[11px] text-emerald-200/70">প্রতি স্লট</p>
                  <p className="mt-0.5 font-mono text-base font-bold text-white sm:text-xl">
                    ৳ ২০,০০০
                  </p>
                </div>
                <div className="p-3.5 sm:p-4">
                  <p className="text-[11px] text-emerald-200/70">মুনাফা শেয়ার</p>
                  <p className="mt-0.5 font-mono text-base font-bold text-brass-light sm:text-xl">
                    ০.৬% নিট
                  </p>
                </div>
                <div className="p-3.5 sm:p-4">
                  <p className="text-[11px] text-emerald-200/70">বাজার সুবিধা</p>
                  <p className="mt-0.5 font-mono text-base font-bold text-emerald-300 sm:text-xl">
                    ৫% আজীবন
                  </p>
                </div>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <a
                  href="#interest-form"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-brass px-6 py-3 text-sm font-bold text-obsidian shadow-lg hover:bg-brass-light transition-colors"
                >
                  <span>আগ্রহী হিসেবে নাম লেখান</span>
                  <ArrowDown className="h-4 w-4" />
                </a>
                <a
                  href="#about"
                  className="inline-flex min-h-[48px] items-center rounded-xl border border-emerald-400/30 bg-white/5 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
                >
                  বিস্তারিত জানুন
                </a>
              </div>
            </div>

            {/* Right: QR Card Preview + Simple Live Progress */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-obsidian-border bg-obsidian-soft/60 p-4 sm:p-5 backdrop-blur space-y-4">
                <MembershipCardPreview
                  slotCode="SSM-001"
                  fullName="কনফার্মড মেম্বার কার্ড"
                  phone="017XX-XXXXXX"
                  isSample
                />

                <div className="rounded-2xl bg-obsidian/70 border border-obsidian-border p-4">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-emerald-100/80">
                      কনফার্ম হয়েছে: <strong className="text-white">{toBnDigits(approved)} / {toBnDigits(totalSlots)} পরিবার</strong>
                    </span>
                    <span className="font-semibold text-brass-light">
                      {toBnDigits(available)} স্লট বাকি
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-obsidian-border">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-emerald-200/70">
                    সংগৃহীত: {formatBdt(confirmedAmount)} • অ্যাডমিন কনফার্মের পর QR কার্ড সক্রিয় হয়
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Our Goal, Benefits & Simple 4-Step Flow */}
      <section id="about" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
          {/* Benefits Ledger */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <p className="text-xs font-semibold text-emerald-800">আমাদের লক্ষ্য ও মূল শর্তাবলি</p>
              <h2 className="mt-1 font-serif text-2xl font-bold text-[#0B1915] sm:text-3xl">
                কেন যুক্ত হবেন এবং কী কী সুবিধা পাবেন
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#4B5E58]">
                ১০০টি পরিবারের সম্মিলিত ৳ ২০,০০,০০০ মূলধনে (পণ্য ক্রয় ৬০%, শপ ডেকোরেশন ২৫%, রিজার্ভ ফান্ড ১৫%) পরিচালিত হবে Sunamshop.com সুপার শপ।
              </p>
            </div>

            <div className="divide-y divide-[#DFDBD0] rounded-3xl border border-[#DFDBD0] bg-white px-6 shadow-sm">
              <div className="flex items-start gap-4 py-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-900/10 text-emerald-800">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0B1915]">
                    নিট মুনাফার ৬০% বণ্টন (০.৬% প্রতি পরিবার)
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#4B5E58]">
                    সুপার শপের অর্জিত নিট মুনাফার ৬০% সমানভাবে ১০০ পরিবারের মধ্যে বণ্টন করা হবে।
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 py-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brass/15 text-brass-dark">
                  <Percent className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0B1915]">
                    আজীবন ৫% ফ্ল্যাট ডিসকাউন্ট (QR কার্ড)
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#4B5E58]">
                    আপনার ডিজিটাল মেম্বারশিপ কার্ডের QR কোড স্ক্যান করে দোকানে প্রতিদিনের বাজারে ৫% ছাড় পাবেন।
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 py-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900/5 text-slate-800">
                  <CalendarClock className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0B1915]">
                    ২ বছর লক-ইন পিরিয়ড ও আইনি চুক্তিপত্র
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#4B5E58]">
                    কনফার্ম হওয়ার পর ৩০০ টাকার স্ট্যাম্প ফরম্যাটে চুক্তিপত্র এবং অফিশিয়াল সার্টিফিকেট পাবেন।
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* How It Works Steps */}
          <div id="steps" className="lg:col-span-5 rounded-3xl border border-[#DFDBD0] bg-white p-6 shadow-sm sm:p-7">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
              <FileCheck2 className="h-4 w-4" />
              <span>যুক্ত হওয়ার সহজ ধাপসমূহ</span>
            </div>
            <h3 className="mt-1 font-serif text-xl font-bold text-[#0B1915]">
              কীভাবে আপনার QR কার্ড চালু হবে?
            </h3>

            <ol className="mt-5 space-y-4 text-sm">
              {[
                { n: '১', t: 'আগ্রহী ফর্ম পূরণ করুন', d: 'নিচের ফর্মে শুধু আপনার নাম, মোবাইল নম্বর ও ঠিকানা দিন।' },
                { n: '২', t: 'আমাদের টিম যোগাযোগ করবে', d: 'অ্যাডমিন টিম ফোনে বা সরাসরি কথা বলে সবকিছু বুঝিয়ে দেবেন।' },
                { n: '৩', t: 'অ্যাডমিন কনফার্মেশন', d: '৳ ২০,০০০ বিনিয়োগ সম্পন্ন হলে সুপার অ্যাডমিন আপনার স্লট কনফার্ম করবেন।' },
                { n: '৪', t: 'ওয়েবসাইটে QR ও ডকুমেন্টস', d: 'লগইন করে আপনার স্থায়ী SSM আইডি, QR কার্ড ও চুক্তিপত্র ডাউনলোড করুন।' },
              ].map((step) => (
                <li key={step.n} className="flex items-start gap-3.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-obsidian text-xs font-bold text-brass-light">
                    {step.n}
                  </span>
                  <div>
                    <p className="font-bold text-[#0B1915]">{step.t}</p>
                    <p className="mt-0.5 text-xs text-[#4B5E58] leading-relaxed">{step.d}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-6 rounded-2xl bg-[#FAF9F6] border border-[#ECE9E0] p-4 text-xs text-[#354842]">
              <div className="flex items-center gap-1.5 font-bold text-[#0B1915]">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                <span>পরিচালনা পর্ষদ</span>
              </div>
              <p className="mt-1">
                চেয়ারম্যান: জনাব মো: শুকুর আলী • ব্যবস্থাপনা পরিচালক: জনাব শাহরিয়ার রুবেল
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Simple 3-Field Interest Form */}
      <LeadForm summary={summary} onSubmitted={loadSummary} />

      <footer className="border-t border-[#DFDBD0] bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-center sm:flex-row sm:px-6 sm:text-left">
          <div>
            <p className="text-sm font-bold text-[#0B1915]">
              সাপ্লাইলিংক বাংলাদেশ লিমিটেড (Supplylink Bangladesh Ltd.)
            </p>
            <p className="mt-0.5 text-xs text-[#4B5E58]">
              Sunamshop.com — ১০০ পরিবারের ফাউন্ডার ইনভেস্টমেন্ট পোর্টাল
            </p>
          </div>
          <p className="text-xs text-[#6C7C76]">
            © {new Date().getFullYear()} Sunamshop.com — সর্বস্বত্ব সংরক্ষিত
          </p>
        </div>
      </footer>
    </div>
  );
}
