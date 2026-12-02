import { Scale, TrendingUp, Percent, CalendarClock, Award } from 'lucide-react';

const BUDGET_SLICES = [
  { label: 'পণ্য ক্রয় ও সুপার শপ ইনভেন্টরি', percent: 60, amount: '৳ ১২,০০,০০০', color: '#047857', dot: 'bg-emerald-700' },
  { label: 'শপ ডেকোরেশন, র‍্যাক ও POS সেটআপ', percent: 25, amount: '৳ ৫,০০,০০০', color: '#C99A3B', dot: 'bg-brass' },
  { label: 'অপারেশনাল ও ইমার্জেন্সি রিজার্ভ ফান্ড', percent: 15, amount: '৳ ৩,০০,০০০', color: '#0F766E', dot: 'bg-teal-700' },
];

export default function ProjectProfile() {
  // SVG donut circumference = 2 * pi * 54 ≈ 339.29
  const r = 54;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <section id="profile" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Left: Legal Structure & Core Terms Ledger */}
        <div className="lg:col-span-7 space-y-6">
          <div>
            <p className="text-xs font-semibold text-emerald-800">
              উদ্যোক্তা প্রতিষ্ঠান ও আইনি সুরক্ষা
            </p>
            <h2 className="mt-1 font-serif text-2xl font-bold text-[#0B1915] sm:text-3xl">
              সাপ্লাইলিংক বাংলাদেশ লিমিটেডের তত্ত্বাবধানে স্বচ্ছ অংশীদারিত্ব
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#4B5E58]">
              ট্রেড লাইসেন্স ও কোম্পানি ইনকর্পোরেশন নীতিমালার অধীনে সুনামগঞ্জের ১০০টি পরিবারের
              সম্মিলিত মূলধনে গড়ে উঠছে আধুনিক সুপার শপ <strong>Sunamshop.com</strong>। প্রতিটি অনুমোদিত
              পরিবার পাবেন ৩০০ টাকার স্ট্যাম্প ফরম্যাটে দ্বিভাষিক ডিজিটাল চুক্তিপত্র, ইনভেস্টমেন্ট সার্টিফিকেট এবং QR কোডযুক্ত মেম্বারশিপ কার্ড।
            </p>
          </div>

          {/* Structured Horizontal Ledger Rows (avoids repetitive generic card grid) */}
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
                  সুপার শপের অর্জিত নিট লাভের ৬০ শতাংশ ১০০ পরিবারের মধ্যে সমানভাবে বণ্টিত হবে। অর্থাৎ প্রতিটি স্লট নিট মুনাফার ০.৬% অংশীদার।
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 py-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brass/15 text-brass-dark">
                <Percent className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0B1915]">
                  আজীবন ৫% ফ্ল্যাট বাজার ডিসকাউন্ট
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4B5E58]">
                  দোকানের কাউন্টারে আপনার QR মেম্বারশিপ কার্ড স্ক্যান করলেই প্রতিদিনের নিত্যপণ্য কেনাকাটায় তাৎক্ষণিক ৫% ছাড় পাবেন।
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 py-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900/5 text-slate-800">
                <CalendarClock className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0B1915]">
                  ২ বছর লক-ইন পিরিয়ড ও নমিনি সুরক্ষা
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4B5E58]">
                  শপের স্থিতিশীলতার জন্য মূলধন ন্যূনতম ২৪ মাস বিনিয়োগ থাকবে। প্রতিটি চুক্তিতে আইনগত নমিনির তথ্য ও ডিজিটাল স্বাক্ষর সংরক্ষিত থাকে।
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: SVG Budget Donut Chart & Leadership Plaque */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl border border-[#DFDBD0] bg-white p-6 shadow-sm sm:p-7">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#4B5E58]">
              <Scale className="h-4 w-4 text-emerald-700" />
              <span>৳ ২০,০০,০০০ মূলধন বণ্টন পরিকল্পনা</span>
            </div>

            <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row lg:flex-col xl:flex-row">
              <div className="relative h-36 w-36 shrink-0">
                <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                  <circle
                    cx="70"
                    cy="70"
                    r={r}
                    fill="none"
                    stroke="#ECE9E0"
                    strokeWidth="16"
                  />
                  {BUDGET_SLICES.map((slice) => {
                    const dash = (slice.percent / 100) * circ;
                    const curOffset = offset;
                    offset += dash;
                    return (
                      <circle
                        key={slice.label}
                        cx="70"
                        cy="70"
                        r={r}
                        fill="none"
                        stroke={slice.color}
                        strokeWidth="16"
                        strokeDasharray={`${dash} ${circ - dash}`}
                        strokeDashoffset={-curOffset}
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-semibold text-[#4B5E58]">মোট ফান্ড</span>
                  <span className="font-mono text-sm font-bold text-[#0B1915]">২০ লক্ষ</span>
                </div>
              </div>

              <div className="w-full space-y-3">
                {BUDGET_SLICES.map((slice) => (
                  <div key={slice.label} className="flex items-start justify-between gap-2 text-xs">
                    <div className="flex items-start gap-2">
                      <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${slice.dot}`} />
                      <span className="text-[#354842] font-medium">{slice.label}</span>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono font-bold text-[#0B1915]">{slice.amount}</p>
                      <p className="text-[10px] text-[#4B5E58]">{slice.percent}%</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-obsidian p-6 text-white border border-obsidian-border">
            <div className="flex items-center gap-2 text-xs font-semibold text-brass-light">
              <Award className="h-4 w-4" />
              <span>পরিচালনা ও অনুমোদন কর্তৃপক্ষ</span>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-obsidian-soft/80 border border-obsidian-border p-3.5">
                <p className="text-[11px] text-emerald-200/70">চেয়ারম্যান</p>
                <p className="mt-0.5 text-sm font-bold text-white">জনাব মো: শুকুর আলী</p>
              </div>
              <div className="rounded-xl bg-obsidian-soft/80 border border-obsidian-border p-3.5">
                <p className="text-[11px] text-emerald-200/70">ব্যবস্থাপনা পরিচালক</p>
                <p className="mt-0.5 text-sm font-bold text-white">জনাব শাহরিয়ার রুবেল</p>
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-emerald-100/75">
              প্রতিটি পেমেন্ট স্লিপ চেয়ারম্যান ও এমডি কর্তৃক যাচাইয়ের পর ডিজিটাল চুক্তিপত্র ইস্যু হয়।
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
