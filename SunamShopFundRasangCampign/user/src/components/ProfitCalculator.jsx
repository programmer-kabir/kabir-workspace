import { useState } from 'react';
import { Calculator, ArrowUpRight } from 'lucide-react';
import { formatBdt, toBnDigits } from '../utils/formatters';

export default function ProfitCalculator() {
  const [monthlyGrocery, setMonthlyGrocery] = useState(15000);
  const [shopMonthlyNetProfit, setShopMonthlyNetProfit] = useState(250000);

  const investment = 20000;
  const annualDiscountSavings = monthlyGrocery * 0.02 * 12;
  const annualProfitShare = shopMonthlyNetProfit * 0.006 * 12;
  const totalAnnualBenefit = annualDiscountSavings + annualProfitShare;
  const annualRoiPercent = Math.round((totalAnnualBenefit / investment) * 100);

  const savingsRatio = totalAnnualBenefit > 0 ? Math.round((annualDiscountSavings / totalAnnualBenefit) * 100) : 50;
  const profitRatio = 100 - savingsRatio;

  return (
    <section id="calculator" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="overflow-hidden rounded-3xl border border-obsidian-border bg-obsidian text-white shadow-xl">
        <div className="border-b border-obsidian-border px-6 py-6 sm:px-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-brass-light">
                <Calculator className="h-4 w-4" />
                ইন্টার‍্যাক্টিভ লভ্যাংশ ও বাজার সাশ্রয় ক্যালকুলেটর
              </p>
              <h2 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">
                ৳ ২০,০০০ মূলধনে সম্ভাব্য বাৎসরিক রিটার্ন হিসাব করুন
              </h2>
            </div>

            <a
              href="#book-slot"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brass px-4 py-2.5 text-xs font-bold text-obsidian hover:bg-brass-light transition-colors"
            >
              <span>স্লট বুকিংয়ে যান</span>
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-12">
          {/* Sliders */}
          <div className="lg:col-span-6 space-y-6">
            <div className="rounded-2xl border border-obsidian-border bg-obsidian-soft/70 p-5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="grocery-range" className="text-sm font-semibold text-emerald-50">
                  আপনার পরিবারের মাসিক বাজার খরচ
                </label>
                <span className="font-mono text-xl font-bold text-emerald-300">
                  {formatBdt(monthlyGrocery)}
                </span>
              </div>
              <input
                id="grocery-range"
                type="range"
                min={3000}
                max={50000}
                step={1000}
                value={monthlyGrocery}
                onChange={(e) => setMonthlyGrocery(Number(e.target.value))}
                className="sunam-slider mt-4 w-full"
              />
              <div className="mt-2 flex justify-between font-mono text-[11px] text-emerald-200/60">
                <span>৳ ৩,০০০</span>
                <span>৳ ২৫,০০০</span>
                <span>৳ ৫০,০০০</span>
              </div>
            </div>

            <div className="rounded-2xl border border-obsidian-border bg-obsidian-soft/70 p-5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="profit-range" className="text-sm font-semibold text-emerald-50">
                  সুপার শপের সম্ভাব্য মাসিক নিট মুনাফা
                </label>
                <span className="font-mono text-xl font-bold text-brass-light">
                  {formatBdt(shopMonthlyNetProfit)}
                </span>
              </div>
              <input
                id="profit-range"
                type="range"
                min={50000}
                max={1000000}
                step={25000}
                value={shopMonthlyNetProfit}
                onChange={(e) => setShopMonthlyNetProfit(Number(e.target.value))}
                className="sunam-slider mt-4 w-full"
              />
              <div className="mt-2 flex justify-between font-mono text-[11px] text-emerald-200/60">
                <span>৳ ৫০,০০০</span>
                <span>৳ ৫,০০,০০০</span>
                <span>৳ ১০,০০,০০০</span>
              </div>
            </div>
          </div>

          {/* Results Console */}
          <div className="lg:col-span-6 flex flex-col justify-between space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-obsidian-border bg-obsidian-soft/50 p-5">
                <p className="text-xs text-emerald-200/75">২% ডিসকাউন্টে বাৎসরিক সাশ্রয়</p>
                <p className="mt-2 font-mono text-2xl font-bold text-emerald-300">
                  {formatBdt(annualDiscountSavings)}
                </p>
                <p className="mt-1 text-[11px] text-emerald-100/60">
                  মাসিক সাশ্রয় {formatBdt(monthlyGrocery * 0.02)}
                </p>
              </div>

              <div className="rounded-2xl border border-obsidian-border bg-obsidian-soft/50 p-5">
                <p className="text-xs text-emerald-200/75">০.৬% শেয়ারে বাৎসরিক লভ্যাংশ</p>
                <p className="mt-2 font-mono text-2xl font-bold text-brass-light">
                  {formatBdt(annualProfitShare)}
                </p>
                <p className="mt-1 text-[11px] text-emerald-100/60">
                  মাসিক শেয়ার {formatBdt(shopMonthlyNetProfit * 0.006)}
                </p>
              </div>
            </div>

            {/* Split Bar */}
            <div className="rounded-2xl border border-obsidian-border bg-obsidian-soft/50 p-5">
              <div className="flex justify-between text-[11px] text-emerald-100/75 mb-2">
                <span>বাজার সাশ্রয় ({toBnDigits(savingsRatio)}%)</span>
                <span>নিট লভ্যাংশ ({toBnDigits(profitRatio)}%)</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-obsidian flex">
                <div className="bg-emerald-400 transition-all duration-300" style={{ width: `${savingsRatio}%` }} />
                <div className="bg-brass-light transition-all duration-300" style={{ width: `${profitRatio}%` }} />
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-obsidian-border pt-4">
                <div>
                  <p className="text-xs text-emerald-200/80">মোট সম্ভাব্য বাৎসরিক লাভ ও সাশ্রয়</p>
                  <p className="mt-0.5 font-mono text-3xl font-extrabold text-white">
                    {formatBdt(totalAnnualBenefit)}
                  </p>
                </div>
                <div className="rounded-2xl border border-brass/40 bg-brass/15 px-5 py-2.5 text-center">
                  <p className="text-[11px] font-semibold text-brass-light">সম্ভাব্য বাৎসরিক রিটার্ন</p>
                  <p className="font-mono text-2xl font-extrabold text-white">
                    {toBnDigits(annualRoiPercent)}%
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
