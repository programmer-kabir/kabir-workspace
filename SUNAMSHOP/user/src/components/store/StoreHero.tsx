import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Package, Search, ShoppingBag, X } from 'lucide-react';
import {
  buildProductPath,
  fmtBDT,
  resolveStoreImg,
  type StoreDeliveryOffer,
  type StoreProd,
  type StoreRewardCredit,
} from './storeTypes';

interface StoreHeroProps {
  bn: boolean;
  deliveryOffer: StoreDeliveryOffer;
  rewardCredit: StoreRewardCredit;
  featuredProducts: StoreProd[];
  search: string;
  onSearchChange: (val: string) => void;
  onSearchSubmit: () => void;
  onOrderClick: () => void;
  onOpenProduct?: (path: string) => void;
}

interface HeroSlide {
  id: string;
  image: string;
  dark?: boolean;
  eyebrow: string;
  title: string;
  sub: string;
  primaryLabel: string;
  secondaryLabel: string;
  secondaryTarget: string;
}

export function StoreHero({
  bn,
  deliveryOffer,
  rewardCredit,
  featuredProducts,
  search,
  onSearchChange,
  onSearchSubmit,
  onOrderClick,
  onOpenProduct,
}: StoreHeroProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const suggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return featuredProducts
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.name_en || '').toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q),
      )
      .slice(0, 5);
  }, [featuredProducts, search]);

  const slides: HeroSlide[] = useMemo(
    () => [
      {
        id: 'groceries',
        image: '/banners/hero-1-groceries.jpg',
        eyebrow: bn ? 'সুনামগঞ্জ • বিশ্বস্ত গ্রোসারি স্টোর' : 'SUNAMGANJ • TRUSTED GROCERY STORE',
        title: bn ? 'প্রতিদিনের খাঁটি বাজার,\nসরাসরি আপনার ঘরে।' : 'Fresh Daily Groceries,\nDelivered to Your Door.',
        sub: deliveryOffer.free_delivery_enabled
          ? bn
            ? `${fmtBDT(deliveryOffer.free_delivery_min_amount)}+ অর্ডারে সম্পূর্ণ ফ্রি হোম ডেলিভারি। ন্যায্য দামে ১০০% আসল পণ্য।`
            : `Free home delivery on orders of ${fmtBDT(deliveryOffer.free_delivery_min_amount)}+. 100% authentic essentials.`
          : bn
            ? 'ন্যায্য দাম ও শতভাগ আসল পণ্যের নিশ্চয়তায় ঘরে বসেই অর্ডার করুন।'
            : 'Order fresh authentic groceries from home at fair daily prices.',
        primaryLabel: bn ? 'এখনই অর্ডার করুন' : 'ORDER NOW',
        secondaryLabel: bn ? 'সব পণ্য দেখুন' : 'BROWSE ALL',
        secondaryTarget: 'catalog',
      },
      {
        id: 'delivery',
        image: '/banners/hero-2-delivery.jpg',
        eyebrow: bn ? 'দ্রুত ও নিরাপদ হোম ডেলিভারি' : 'FAST & SAFE HOME DELIVERY',
        title: bn ? 'এক ক্লিকে অর্ডার,\nদ্রুত পৌঁছাবে দরজায়।' : 'Order in One Click,\nFast Doorstep Delivery.',
        sub: bn
          ? 'Cash on Delivery, bKash, Nagad ও Bank পেমেন্টের সুবিধায় নিশ্চিন্তে কেনাকাটা করুন।'
          : 'Shop worry-free with Cash on Delivery, bKash, Nagad, and Bank payments.',
        primaryLabel: bn ? 'অর্ডার করুন' : 'SHOP NOW',
        secondaryLabel: bn ? 'ক্যাটাগরি দেখুন' : 'CATEGORIES',
        secondaryTarget: 'catalog',
      },
      {
        id: 'rewards',
        image: '/banners/hero-3-rewards.jpg',
        eyebrow: bn ? 'প্রতি অর্ডারেই বাড়তি সাশ্রয়' : 'REWARDS ON EVERY ORDER',
        title: bn ? 'কেনাকাটায় জিতুন\nReward Credit ও ছাড়।' : 'Earn Reward Credits\nOn Every Grocery Order.',
        sub: rewardCredit.enabled
          ? bn
            ? `প্রতি ${fmtBDT(rewardCredit.earn_per_amount)} কেনাকাটায় ${rewardCredit.earn_credits} ক্রেডিট — পরের অর্ডারেই নগদ ছাড়!`
            : `Earn ${rewardCredit.earn_credits} credit per ${fmtBDT(rewardCredit.earn_per_amount)} spent — redeem anytime!`
          : bn
            ? 'নিয়মিত ক্রেতাদের জন্য থাকছে আকর্ষণীয় ছাড় ও বিশেষ সুবিধা।'
            : 'Special savings and exclusive perks for returning shoppers.',
        primaryLabel: bn ? 'ক্রেডিট জিতুন' : 'START SAVING',
        secondaryLabel: bn ? 'অফার দেখুন' : 'VIEW OFFERS',
        secondaryTarget: 'offers',
      },
      {
        id: 'offers',
        image: '/banners/hero-4-offers.jpg',
        eyebrow: bn ? 'স্পেশাল কম্বো ও অফার' : 'SPECIAL COMBOS & DEALS',
        title: bn ? 'নিত্যপ্রয়োজনীয় পণ্যে\nসেরা সাশ্রয়ের সুযোগ।' : 'Best Everyday Value\nOn Family Essentials.',
        sub: bn
          ? 'তেল, ঘি, চা, কফি ও বিস্কুটের জনপ্রিয় কম্বো প্যাক এখন এক জায়গায় সেরা দামে।'
          : 'Find cooking oils, ghee, tea, coffee, and family snacks at fair prices.',
        primaryLabel: bn ? 'অর্ডার করুন' : 'ORDER NOW',
        secondaryLabel: bn ? 'সব অফার' : 'ALL OFFERS',
        secondaryTarget: 'offers',
      },
      {
        id: 'investor',
        image: '/banners/hero-5-investor.jpg',
        dark: true,
        eyebrow: bn ? '১০০-ফ্যামিলি কমিউনিটি স্টোর' : '100-FAMILY COMMUNITY STORE',
        title: bn ? 'সুনামগঞ্জের মানুষের\nনিজেদের সুপারশপ।' : 'Built Together by\n100 Local Families.',
        sub: bn
          ? 'স্বচ্ছ হিসাব, ন্যায্য বাজারদর এবং আধুনিক ডিজিটাল ইনভয়েসিং-এর নির্ভরযোগ্য ঠিকানা।'
          : 'Transparent accounts, fair daily pricing, and modern digital retail for our community.',
        primaryLabel: bn ? 'কেনাকাটা শুরু করুন' : 'SHOP NOW',
        secondaryLabel: bn ? 'আমাদের সম্পর্কে' : 'LEARN MORE',
        secondaryTarget: 'community',
      },
      {
        id: 'staples',
        image: '/banners/hero-6-staples.jpg',
        eyebrow: bn ? 'খাঁটি চাল, ডাল ও তেল' : 'PURE RICE, LENTILS & OILS',
        title: bn ? 'রান্নাঘরের সব দরকারি\nএকসাথে, একদম খাঁটি।' : 'Kitchen Staples &\nPure Cooking Oils.',
        sub: bn
          ? 'নাজিরশাইল চাল, চিনিগুড়া, দেশি মসুর ডাল, সয়াবিন ও সরিষার তেল সরাসরি বাছাইকৃত সাপ্লায়ার থেকে।'
          : 'Premium rice, red lentils, soybean & mustard oils sourced from trusted suppliers.',
        primaryLabel: bn ? 'বাজার করুন' : 'BUY STAPLES',
        secondaryLabel: bn ? 'সব পণ্য দেখুন' : 'BROWSE ALL',
        secondaryTarget: 'catalog',
      },
      {
        id: 'morning',
        image: '/banners/hero-7-morning.jpg',
        eyebrow: bn ? 'সকালের নাস্তা ও দুগ্ধজাত পণ্য' : 'DAIRY, TEA & BREAKFAST',
        title: bn ? 'সতেজ সকালের শুরু\nখাঁটি দুধ, চা ও ঘি।' : 'Start Fresh with\nDairy, Tea & Ghee.',
        sub: bn
          ? 'গুঁড়া দুধ, তরল দুধ, খাঁটি ঘি, চা, কফি ও বিস্কুট — প্রতিদিনের নাস্তার সব পছন্দ।'
          : 'Milk, pure ghee, tea, coffee, and crispy biscuits for every morning table.',
        primaryLabel: bn ? 'এখনই অর্ডার করুন' : 'ORDER NOW',
        secondaryLabel: bn ? 'সব পণ্য দেখুন' : 'BROWSE ALL',
        secondaryTarget: 'catalog',
      },
    ],
    [bn, deliveryOffer, rewardCredit],
  );

  useEffect(() => {
    if (paused || searchFocused) return;
    const id = setInterval(() => setSlideIdx((p) => (p + 1) % slides.length), 6000);
    return () => clearInterval(id);
  }, [slides.length, paused, searchFocused]);

  const cur = slides[slideIdx];
  const isDark = Boolean(cur.dark);

  const goPrev = () => setSlideIdx((p) => (p - 1 + slides.length) % slides.length);
  const goNext = () => setSlideIdx((p) => (p + 1) % slides.length);

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="group relative min-h-[470px] sm:min-h-[540px] lg:min-h-[560px] flex items-center bg-[#FAF9F5]"
    >
      {/* Full-bleed crossfading banner background layer (clipped so search dropdown overflows cleanly) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {slides.map((s, i) => {
          const active = i === slideIdx;
          return (
            <img
              key={s.id}
              src={s.image}
              alt={s.title.replace('\n', ' ')}
              loading={i === 0 ? 'eager' : 'lazy'}
              className={`absolute inset-0 h-full w-full object-cover object-right sm:object-center transition-all duration-1000 ease-out ${
                active ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
              }`}
            />
          );
        })}

        {/* Smart readability scrim — adapts cleanly for light & dark slides */}
        <div
          className={`absolute inset-0 transition-opacity duration-700 ${
            isDark
              ? 'bg-gradient-to-r from-[#081f12]/92 via-[#0b381e]/78 to-[#0b381e]/20'
              : 'bg-gradient-to-r from-[#FAF9F5]/95 via-[#FAF9F5]/82 to-transparent'
          }`}
        />
        {/* Extra soft mobile scrim so text is always crisp on narrow phones */}
        <div
          className={`absolute inset-0 sm:hidden ${
            isDark ? 'bg-[#081f12]/45' : 'bg-[#FAF9F5]/45'
          }`}
        />
      </div>

      {/* Foreground Copy + Search Bar */}
      <div className="relative w-full px-5 pt-12 pb-20 sm:px-10 lg:px-14 xl:px-20">
        <div className="max-w-2xl space-y-5">
          {/* Eyebrow + Slide Counter */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] shadow-xs backdrop-blur-sm transition-colors ${
                isDark
                  ? 'border-white/20 bg-white/12 text-amber-200'
                  : 'border-[#106030]/15 bg-white/90 text-[#106030]'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-[#F89810]" />
              <span>{cur.eyebrow}</span>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[10.5px] font-black tabular-nums tracking-wider backdrop-blur-sm ${
                isDark
                  ? 'bg-white/12 text-white/90 border border-white/15'
                  : 'bg-[#106030]/10 text-[#106030]'
              }`}
            >
              {String(slideIdx + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
            </span>
          </div>

          <h1
            className={`text-3xl sm:text-5xl xl:text-[54px] font-black leading-[1.12] whitespace-pre-line tracking-tight transition-colors ${
              isDark ? 'text-white drop-shadow-sm' : 'text-[#18201C]'
            }`}
          >
            {cur.title}
          </h1>

          <p
            className={`text-sm sm:text-base max-w-xl leading-relaxed transition-colors ${
              isDark ? 'text-emerald-50/90' : 'text-[#4A5750]'
            }`}
          >
            {cur.sub}
          </p>

          {/* Prominent Search Bar with Live Suggestions (z-50 floats above Trust Strip) */}
          <div className="relative max-w-xl z-50">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearchFocused(false);
                onSearchSubmit();
              }}
              className="flex items-center gap-2 rounded-2xl border border-[#E5EBE7] bg-white p-2 shadow-[0_18px_40px_-14px_rgba(16,96,48,0.28),0_4px_10px_-4px_rgba(0,0,0,0.08)] focus-within:border-[#106030] focus-within:ring-4 focus-within:ring-[#106030]/15 transition"
            >
              <Search className="h-5 w-5 text-[#106030] ml-3 shrink-0" />
              <input
                value={search}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={bn ? 'চাল, ডাল, তেল, দুধ, সাবান বা SKU লিখে খুঁজুন...' : 'Search rice, oil, lentils, milk, or SKU...'}
                className="w-full bg-transparent py-2.5 text-sm sm:text-[15px] font-medium text-[#18201C] placeholder:text-[#5E6B64]/65 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="p-1.5 text-[#9AA69F] hover:text-[#18201C] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="submit"
                className="shrink-0 rounded-xl bg-[#106030] px-6 sm:px-7 py-3 text-xs sm:text-[13px] font-extrabold uppercase tracking-[0.08em] text-white hover:bg-[#0B4823] cursor-pointer transition shadow-md"
              >
                {bn ? 'খুঁজুন' : 'SEARCH'}
              </button>
            </form>

            {searchFocused && search.trim() !== '' && (
              <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-[#E5EBE7] bg-white shadow-[0_24px_50px_-16px_rgba(11,72,35,0.3)] ss-menu-drop">
                {suggestions.length === 0 ? (
                  <div className="px-4 py-3 text-xs font-semibold text-[#5E6B64]">
                    {bn ? 'কোনো পণ্য পাওয়া যায়নি' : 'No matching products found'}
                  </div>
                ) : (
                  <div className="divide-y divide-[#F2F6F3]">
                    {suggestions.map((p) => {
                      const thumb = resolveStoreImg(p.image);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onMouseDown={() => {
                            if (onOpenProduct) onOpenProduct(buildProductPath(p));
                          }}
                          className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-[#F2F6F3] cursor-pointer transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-10 w-10 shrink-0 rounded-lg bg-[#FAF9F5] border border-[#E5EBE7] overflow-hidden flex items-center justify-center p-1">
                              {thumb ? (
                                <img src={thumb} alt={p.name} className="h-full w-full object-contain" />
                              ) : (
                                <Package className="h-4 w-4 text-[#CBD5CE]" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-[13px] font-bold text-[#18201C] truncate">
                                {bn ? p.name : p.name_en || p.name}
                              </div>
                              <div className="text-[10.5px] text-[#5E6B64] truncate">
                                {p.category_name} · SKU {p.sku}
                              </div>
                            </div>
                          </div>
                          <div className="text-[13px] font-black text-[#106030] tabular-nums shrink-0">
                            {fmtBDT(p.sell_price)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Dual CTAs */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOrderClick}
              className={`inline-flex items-center gap-2 rounded-xl px-7 py-3.5 text-xs font-extrabold uppercase tracking-[0.1em] shadow-[0_14px_26px_-10px_rgba(16,96,48,0.55)] cursor-pointer transition ${
                isDark
                  ? 'bg-[#F89810] text-white hover:bg-[#e0870b]'
                  : 'bg-[#106030] text-white hover:bg-[#0B4823]'
              }`}
            >
              <ShoppingBag className={`h-4 w-4 ${isDark ? 'text-white' : 'text-[#F89810]'}`} />
              {cur.primaryLabel}
            </button>
            <button
              type="button"
              onClick={() => document.getElementById(cur.secondaryTarget)?.scrollIntoView({ behavior: 'smooth' })}
              className={`inline-flex items-center rounded-xl border-2 px-6 py-3 text-xs font-extrabold uppercase tracking-[0.1em] cursor-pointer transition backdrop-blur-xs ${
                isDark
                  ? 'border-white/35 bg-white/10 text-white hover:bg-white/20 hover:border-white/60'
                  : 'border-[#106030]/25 bg-white/85 text-[#106030] hover:border-[#106030] hover:bg-white'
              }`}
            >
              {cur.secondaryLabel}
            </button>
          </div>
        </div>
      </div>

      {/* Slider Arrows */}
      <button
        type="button"
        onClick={goPrev}
        aria-label="Previous slide"
        className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#106030] shadow-lg hover:bg-[#106030] hover:text-white opacity-0 group-hover:opacity-100 cursor-pointer transition"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={goNext}
        aria-label="Next slide"
        className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#106030] shadow-lg hover:bg-[#106030] hover:text-white opacity-0 group-hover:opacity-100 cursor-pointer transition"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      {/* Pill Progress Dots (above floating Trust Strip) */}
      <div className="absolute bottom-13 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-white/75 backdrop-blur-md px-3 py-1.5 shadow-sm border border-white/60">
        {slides.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSlideIdx(i)}
            aria-label={`Slide ${i + 1}`}
            className={`h-1.5 rounded-full cursor-pointer transition-all duration-300 ${
              i === slideIdx ? 'w-7 bg-[#F89810]' : 'w-2 bg-[#106030]/30 hover:bg-[#106030]/60'
            }`}
          />
        ))}
      </div>
    </section>
  );
}
