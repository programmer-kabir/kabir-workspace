import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Folder,
  Gift,
  Home,
  Mail,
  MapPin,
  MessageCircle,
  MousePointerClick,
  Phone,
  ShieldCheck,
  ShoppingCart,
  Tag,
  Truck,
  Users,
} from 'lucide-react';
import {
  fmtBDT,
  resolveStoreImg,
  type StoreCat,
  type StoreCoupon,
  type StoreDeliveryOffer,
  type StoreProd,
  type StoreRewardCredit,
  type StoreSlotSummary,
} from './storeTypes';

/* ---------------- 1. 3D Overlapping Trust Strip ---------------- */
export function StoreTrustStrip({
  bn,
  deliveryOffer,
  rewardCredit,
}: {
  bn: boolean;
  deliveryOffer: StoreDeliveryOffer;
  rewardCredit: StoreRewardCredit;
}) {
  const items = [
    {
      icon: ShieldCheck,
      tint: 'bg-[#106030]/10 text-[#106030]',
      title: bn ? '১০০% খাঁটি ও আসল পণ্য' : '100% Authentic Goods',
      desc: bn ? 'সরাসরি বিশ্বস্ত সাপ্লায়ার থেকে' : 'Direct from trusted suppliers',
    },
    {
      icon: Truck,
      tint: 'bg-[#F89810]/12 text-[#D97706]',
      title: bn ? 'দ্রুত হোম ডেলিভারি' : 'Fast Home Delivery',
      desc: deliveryOffer.free_delivery_enabled
        ? bn
          ? `${fmtBDT(deliveryOffer.free_delivery_min_amount)}+ অর্ডারে ফ্রি`
          : `Free on ${fmtBDT(deliveryOffer.free_delivery_min_amount)}+`
        : bn
          ? `চার্জ মাত্র ${fmtBDT(deliveryOffer.default_delivery_charge)}`
          : `Flat ${fmtBDT(deliveryOffer.default_delivery_charge)}`,
    },
    {
      icon: Gift,
      tint: 'bg-[#2E9A46]/12 text-[#2E9A46]',
      title: bn ? 'Reward Credit সুবিধা' : 'Reward Credits',
      desc: rewardCredit.enabled
        ? bn
          ? `প্রতি ${fmtBDT(rewardCredit.earn_per_amount)} = ${rewardCredit.earn_credits} ক্রেডিট`
          : `${rewardCredit.earn_credits} cr per ${fmtBDT(rewardCredit.earn_per_amount)}`
        : bn
          ? 'নিয়মিত ক্রেতাদের বিশেষ ছাড়'
          : 'Special perks for shoppers',
    },
    {
      icon: CreditCard,
      tint: 'bg-[#106030]/10 text-[#106030]',
      title: bn ? 'নিরাপদ পেমেন্ট ও রিটার্ন' : 'Safe Pay & Returns',
      desc: bn ? 'Cash, bKash, Nagad ও Bank' : 'Cash, bKash, Nagad & Bank',
    },
  ];

  return (
    <section className="relative z-20 -mt-9 w-full px-4 sm:px-8 lg:px-12 xl:px-16">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {items.map((it) => {
          const Icon = it.icon;
          return (
            <div
              key={it.title}
              className="flex items-center gap-3.5 rounded-2xl border border-[#E5EBE7] bg-white p-4 shadow-[0_14px_30px_-16px_rgba(11,72,35,0.2)] hover:-translate-y-0.5 transition"
            >
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${it.tint}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[13.5px] font-extrabold text-[#18201C] truncate">{it.title}</div>
                <div className="text-[11.5px] text-[#5E6B64] truncate">{it.desc}</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ---------------- 2. Visual Category Banners Slider + Chip Strip ---------------- */
export function StoreCategoryBanners({
  bn,
  categories,
  products,
  onPickCategory,
}: {
  bn: boolean;
  categories: StoreCat[];
  products: StoreProd[];
  onPickCategory: (id: number) => void;
}) {
  const mains = categories.filter((c) => c.parent_id === 0);
  const pool = mains.length > 0 ? mains : categories;
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  if (pool.length === 0) return null;

  const scrollByCards = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(320, el.clientWidth * 0.78);
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  return (
    <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 pt-12 pb-6 space-y-6">
      {/* Header row with slider controls */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#F89810]">
            {bn ? 'সবগুলো বিভাগ' : 'SHOP BY CATEGORY'}
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[#18201C]">
            {bn ? 'জনপ্রিয় ক্যাটাগরি' : 'Browse Categories'}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollByCards(-1)}
            aria-label="Previous categories"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5EBE7] bg-white text-[#106030] shadow-xs hover:bg-[#106030] hover:border-[#106030] hover:text-white cursor-pointer transition"
          >
            <ChevronLeft className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCards(1)}
            aria-label="Next categories"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5EBE7] bg-white text-[#106030] shadow-xs hover:bg-[#106030] hover:border-[#106030] hover:text-white cursor-pointer transition"
          >
            <ChevronRight className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>

      {/* Smooth 3-Up Horizontal Slider showing ALL 13 Categories */}
      <div className="relative group/cat">
        <div
          ref={scrollerRef}
          className="flex gap-5 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {pool.map((cat) => {
            const imgUrl =
              resolveStoreImg(cat.image) ||
              resolveStoreImg(products.find((p) => p.category_id === cat.id && p.image)?.image ?? null);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onPickCategory(cat.id);
                  document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="group relative snap-start shrink-0 w-[86%] sm:w-[47%] lg:w-[calc((100%-40px)/3)] overflow-hidden rounded-2xl aspect-[16/10] bg-[#F2F6F3] shadow-[0_16px_34px_-20px_rgba(11,72,35,0.22)] cursor-pointer text-left"
              >
                {imgUrl ? (
                  <img
                    src={imgUrl}
                    alt={cat.name}
                    loading="lazy"
                    className="h-full w-full object-cover group-hover:scale-105 transition duration-500"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[#106030]/20">
                    <Folder className="h-12 w-12" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0E2216]/25 via-transparent to-transparent group-hover:from-[#0E2216]/45 transition" />
                <div className="absolute inset-0 flex items-center justify-center p-4">
                  <div className="rounded-xl bg-white/95 backdrop-blur-sm px-7 py-3.5 text-center shadow-md group-hover:bg-[#106030] group-hover:text-white transition">
                    <div className="text-[13px] font-black uppercase tracking-[0.06em]">
                      {cat.name.split('(')[0].trim()}
                    </div>
                    <div className="text-[10.5px] font-bold opacity-75 mt-0.5">
                      {cat.product_count} {bn ? 'টি পণ্য' : 'PRODUCTS'}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Floating Side Arrows on Desktop Hover */}
        <button
          type="button"
          onClick={() => scrollByCards(-1)}
          aria-label="Slide left"
          className="hidden md:flex absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full bg-white/92 text-[#106030] shadow-lg hover:bg-[#106030] hover:text-white opacity-0 group-hover/cat:opacity-100 cursor-pointer transition"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => scrollByCards(1)}
          aria-label="Slide right"
          className="hidden md:flex absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full bg-white/92 text-[#106030] shadow-lg hover:bg-[#106030] hover:text-white opacity-0 group-hover/cat:opacity-100 cursor-pointer transition"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Scrollable Rounded Category Thumbnail Strip */}
      {pool.length > 3 && (
        <div className="flex items-center gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {pool.map((cat) => {
            const thumb = resolveStoreImg(cat.image);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onPickCategory(cat.id);
                  document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="shrink-0 flex items-center gap-2.5 rounded-full border border-[#E5EBE7] bg-[#FAF9F5] pr-4 pl-1.5 py-1.5 hover:border-[#106030] hover:bg-[#F2F6F3] cursor-pointer transition"
              >
                <span className="h-8 w-8 overflow-hidden rounded-full bg-white border border-[#E5EBE7] flex items-center justify-center shrink-0">
                  {thumb ? (
                    <img src={thumb} alt={cat.name} className="h-full w-full object-cover" />
                  ) : (
                    <Folder className="h-3.5 w-3.5 text-[#106030]/60" />
                  )}
                </span>
                <span className="text-[12px] font-bold text-[#18201C] whitespace-nowrap">
                  {cat.name.split('(')[0].trim()}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ---------------- 3. Editorial Offers & Coupons Split Banner ---------------- */
export function StoreOffersBanner({
  bn,
  deliveryOffer,
  rewardCredit,
  coupons,
  sampleProduct,
  onOrderClick,
}: {
  bn: boolean;
  deliveryOffer: StoreDeliveryOffer;
  rewardCredit: StoreRewardCredit;
  coupons: StoreCoupon[];
  sampleProduct?: StoreProd;
  onOrderClick: () => void;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const imgUrl = sampleProduct ? resolveStoreImg(sampleProduct.image) : null;

  return (
    <section id="offers" className="relative overflow-hidden bg-[#FAF9F5] border-y border-[#E5EBE7] py-16 sm:py-20">
      <div className="pointer-events-none select-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[120px] sm:text-[210px] font-black uppercase tracking-[0.06em] text-[#106030]/[0.035] whitespace-nowrap">
        {bn ? 'অফার' : 'OFFERS'}
      </div>

      <div className="relative z-10 w-full px-5 sm:px-10 lg:px-14 xl:px-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#F89810]">
            {bn ? 'বিশেষ সাশ্রয় ও কুপন' : 'EXCLUSIVE OFFERS & REWARDS'}
          </div>
          <h2 className="text-3xl sm:text-[38px] font-black text-[#18201C] leading-[1.16]">
            {deliveryOffer.free_delivery_enabled
              ? bn
                ? `${fmtBDT(deliveryOffer.free_delivery_min_amount)}+ অর্ডারে সম্পূর্ণ ফ্রি ডেলিভারি!`
                : `Free Delivery on Orders of ${fmtBDT(deliveryOffer.free_delivery_min_amount)}+`
              : bn
                ? 'প্রতিটি অর্ডারেই বাড়তি সাশ্রয়'
                : 'Save More on Every Grocery Order'}
          </h2>
          <p className="text-sm sm:text-[15px] text-[#5E6B64] max-w-xl leading-relaxed">
            {rewardCredit.enabled
              ? bn
                ? `প্রতি ${fmtBDT(rewardCredit.earn_per_amount)} কেনাকাটায় পাবেন ${rewardCredit.earn_credits} Reward Credit (${fmtBDT(rewardCredit.credit_value_taka)}) — যা পরবর্তী অর্ডারে নগদ ছাড় হিসেবে ব্যবহার করা যাবে।`
                : `Earn ${rewardCredit.earn_credits} Reward Credit per ${fmtBDT(rewardCredit.earn_per_amount)} spent, redeemable on future orders!`
              : bn
                ? 'সক্রিয় কুপন কোড ব্যবহার করে নিন তাৎক্ষণিক ডিসকাউন্ট।'
                : 'Use active promo codes at checkout for instant savings.'}
          </p>

          {coupons.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {coupons.map((cp) => (
                <button
                  key={cp.code}
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(cp.code);
                    setCopied(cp.code);
                    setTimeout(() => setCopied(null), 1600);
                  }}
                  className="inline-flex items-center gap-3 rounded-xl border-2 border-dashed border-[#F89810] bg-white px-4 py-2.5 shadow-sm hover:bg-[#FFF9F0] cursor-pointer transition"
                >
                  <Tag className="h-4 w-4 text-[#F89810] shrink-0" />
                  <div className="text-left">
                    <div className="font-mono text-sm font-black text-[#18201C]">{cp.code}</div>
                    <div className="text-[10.5px] text-[#5E6B64]">
                      {cp.discount_type === 'percentage' ? `${cp.discount_value}% OFF` : `${fmtBDT(cp.discount_value)} OFF`} ·{' '}
                      {bn ? `ন্যূনতম ${fmtBDT(cp.min_order_amount)}` : `Min ${fmtBDT(cp.min_order_amount)}`}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#F89810] px-2.5 py-1 text-[10px] font-black uppercase text-white">
                    {copied === cp.code ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copied === cp.code ? (bn ? 'কপিড' : 'COPIED') : bn ? 'কপি' : 'COPY'}
                  </span>
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onOrderClick}
            className="inline-flex items-center rounded-xl bg-[#106030] px-8 py-3.5 text-xs font-extrabold uppercase tracking-[0.1em] text-white shadow-[0_14px_26px_-10px_rgba(16,96,48,0.5)] hover:bg-[#0B4823] cursor-pointer transition"
          >
            {bn ? 'এখনই অর্ডার করুন →' : 'SHOP NOW →'}
          </button>
        </div>

        <div className="lg:col-span-5 flex justify-center lg:justify-end">
          <div className="relative w-72 sm:w-80 aspect-[4/4.6] rounded-2xl bg-white p-3.5 shadow-[0_30px_60px_-24px_rgba(11,72,35,0.25)]">
            {imgUrl ? (
              <img src={imgUrl} alt="Offer" className="h-full w-full rounded-xl object-cover bg-[#F4F6F5]" />
            ) : (
              <div className="flex h-full w-full items-center justify-center rounded-xl bg-[#F2F6F3] font-black text-2xl text-[#106030]/30">
                SUNAMSHOP
              </div>
            )}
            <div className="absolute -bottom-4 -left-4 rounded-xl bg-[#0E2216] text-white px-5 py-3 shadow-xl">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#F89810]">
                {bn ? 'ফ্রি ডেলিভারি' : 'FREE DELIVERY'}
              </div>
              <div className="text-lg font-black tabular-nums">
                {fmtBDT(deliveryOffer.free_delivery_min_amount)}+
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- 4. Easy 3 Steps ---------------- */
export function StoreHowToOrder({ bn }: { bn: boolean }) {
  const steps = [
    {
      num: '01',
      icon: MousePointerClick,
      title: bn ? 'পণ্য বাছাই করুন' : 'PICK YOUR ESSENTIALS',
      desc: bn
        ? 'হোম বা ক্যাটাগরি থেকে আপনার প্রয়োজনীয় চাল, ডাল, তেল কার্টে যোগ করুন।'
        : 'Browse our live catalog and add rice, oil, dairy & daily essentials to cart.',
    },
    {
      num: '02',
      icon: ShoppingCart,
      title: bn ? 'লগইন ও পেমেন্ট' : 'CHECKOUT & PAY',
      desc: bn
        ? 'কুপন বা Reward Credit ব্যবহার করে Cash, bKash, Nagad বা Bank-এ কনফার্ম করুন।'
        : 'Apply coupons or Reward Credits and confirm via Cash, bKash, Nagad or Bank.',
    },
    {
      num: '03',
      icon: Home,
      title: bn ? 'ঘরে বসে গ্রহণ করুন' : 'RECEIVE AT YOUR DOOR',
      desc: bn
        ? 'দ্রুত ডেলিভারিতে পণ্য পৌঁছে যাবে ও ডিজিটাল ইনভয়েস ড্যাশবোর্ডে পাবেন।'
        : 'Fast delivery right to your doorstep with a digital invoice in your dashboard.',
    },
  ];

  return (
    <section id="how" className="bg-white py-16 sm:py-20 w-full px-5 sm:px-10 lg:px-14 xl:px-20 space-y-10">
      <div className="text-center space-y-1.5">
        <div className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#5E6B64]">
          {bn ? 'সহজ ৩ ধাপ' : 'SIMPLE 3 STEPS'}
        </div>
        <h2 className="text-2xl sm:text-[28px] font-black uppercase tracking-[0.04em] text-[#18201C]">
          {bn ? 'কীভাবে অর্ডার করবেন?' : 'HOW IT WORKS'}
        </h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.num}
              className="relative rounded-2xl border border-[#E5EBE7] bg-white p-7 text-center space-y-3 shadow-[0_14px_30px_-20px_rgba(11,72,35,0.16)] hover:border-[#106030]/40 transition"
            >
              <span className="absolute top-3.5 right-4 text-[11px] font-black text-[#F89810]">{s.num}</span>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F2F6F3] text-[#106030]">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-[15px] font-black text-[#18201C]">{s.title}</h3>
              <p className="text-[13px] text-[#5E6B64] leading-relaxed">{s.desc}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ---------------- 5. 100-Family Dark Forest Community Band ---------------- */
export function StoreCommunityBand({
  bn,
  summary,
  onNavigate,
}: {
  bn: boolean;
  summary: StoreSlotSummary | null;
  onNavigate: (path: string) => void;
}) {
  const total = summary?.total_slots ?? 100;
  const filled = summary?.approved_slots ?? 0;
  const avail = summary?.available_slots ?? Math.max(0, total - filled);
  const pct = total > 0 ? Math.min(100, Math.round((filled / total) * 100)) : 0;

  return (
    <section id="community" className="relative overflow-hidden bg-[#0E2216] py-20 text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(248,152,16,0.14),transparent_55%)]" />
      <div className="relative z-10 mx-auto max-w-4xl px-5 text-center space-y-6">
        <div className="text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#F89810]">
          {bn ? 'আমাদের কমিউনিটি উদ্যোগ' : 'OUR COMMUNITY'}
        </div>
        <h2 className="text-2xl sm:text-[34px] font-black tracking-tight">
          {bn ? 'সুনামগঞ্জের ১০০ পরিবারের স্বচ্ছ সুপারশপ' : 'Trusted by 100 Local Families'}
        </h2>
        <p className="text-sm sm:text-base text-white/75 leading-relaxed max-w-2xl mx-auto">
          {bn
            ? 'আমাদের লক্ষ্য শুধু পণ্য বিক্রি নয় — এলাকার প্রতিটি পরিবারের জন্য ন্যায্য দামে খাঁটি পণ্য নিশ্চিত করা এবং শতভাগ ডিজিটাল ও স্বচ্ছ হিসাব গড়ে তোলা।'
            : 'Built on trust, fair pricing, and 100% digital transparency — serving Sunamganj households every day.'}
        </p>

        <div className="max-w-md mx-auto space-y-2 pt-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.1em]">
            <span className="inline-flex items-center gap-1.5 text-white/75">
              <Users className="h-3.5 w-3.5 text-[#F89810]" />
              {bn ? 'নিশ্চিত পরিবার' : 'CONFIRMED FAMILIES'}
            </span>
            <span className="text-[#F89810] tabular-nums">
              {filled} / {total} ({avail === 0 ? (bn ? 'পূর্ণ' : 'FULL') : `${avail} ${bn ? 'খালি' : 'OPEN'}`})
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-[#2E9A46] to-[#F89810] transition-all duration-700" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('/register')}
            className="rounded-xl bg-[#F89810] px-7 py-3 text-xs font-extrabold uppercase tracking-[0.1em] text-white hover:bg-[#e0860b] cursor-pointer transition shadow-lg"
          >
            {bn ? 'ফ্রি অ্যাকাউন্ট খুলুন' : 'CREATE ACCOUNT'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="rounded-xl border border-white/30 px-7 py-3 text-xs font-extrabold uppercase tracking-[0.1em] text-white hover:border-[#F89810] hover:text-[#F89810] cursor-pointer transition"
          >
            {bn ? 'মেম্বার ড্যাশবোর্ড' : 'MEMBER DASHBOARD'}
          </button>
        </div>
      </div>
    </section>
  );
}

/* ---------------- 6. FAQ + Dark Forest Footer ---------------- */
export function StoreFaqAndFooter({
  bn,
  business,
  onNavigate,
}: {
  bn: boolean;
  business: { name: string; address: string; mobile: string; email: string };
  onNavigate: (path: string) => void;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const waNum = (business.mobile || '01700000000').replace(/\D/g, '');
  const waHref = `https://wa.me/88${waNum.startsWith('0') ? waNum : `0${waNum}`}`;

  const faqs = [
    {
      q: bn ? 'ডেলিভারি চার্জ কত এবং ফ্রি ডেলিভারি কীভাবে পাব?' : 'How much is delivery and when is it free?',
      a: bn
        ? 'সাধারণত ডেলিভারি চার্জ ৳ ৫০। তবে অ্যাডমিনের নির্ধারিত ফ্রি ডেলিভারি সীমা (যেমন ৳ ১,০০০+) পূরণ করলেই সম্পূর্ণ ফ্রি!'
        : 'Standard delivery is ৳ 50. Orders meeting the active free delivery threshold unlock FREE shipping automatically!',
    },
    {
      q: bn ? 'কোন কোন মাধ্যমে পেমেন্ট করা যায়?' : 'Which payment methods do you accept?',
      a: bn
        ? 'ক্যাশ অন ডেলিভারি (Cash), bKash, Nagad এবং ব্যাংক ট্রান্সফার — সব মাধ্যমেই নিরাপদে পেমেন্ট করা যাবে।'
        : 'Pay safely via Cash on Delivery, bKash, Nagad, or Bank Transfer.',
    },
    {
      q: bn ? 'Reward Credit কীভাবে পাব ও ব্যবহার করব?' : 'How do Reward Credits work?',
      a: bn
        ? 'সকল সাধারণ ক্রেতা প্রতিটি কেনাকাটায় Reward Credit পান এবং পরের অর্ডারে চেকআউটে সরাসরি ছাড় হিসেবে ব্যবহার করতে পারেন।'
        : 'Regular customers earn Reward Credits on eligible purchases and redeem them as discounts on future orders.',
    },
  ];

  return (
    <>
      <section id="faq" className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-5 space-y-8">
          <div className="text-center space-y-1.5">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#5E6B64]">
              {bn ? 'সাধারণ প্রশ্ন' : 'HELP & FAQ'}
            </div>
            <h2 className="text-2xl sm:text-[26px] font-black uppercase tracking-[0.04em] text-[#18201C]">
              {bn ? 'সচরাচর জিজ্ঞাসিত প্রশ্নোত্তর' : 'FREQUENTLY ASKED QUESTIONS'}
            </h2>
          </div>
          <div className="border-t border-[#E5EBE7]">
            {faqs.map((f, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={f.q} className="border-b border-[#E5EBE7]">
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 py-4.5 text-left text-sm font-bold text-[#18201C] hover:text-[#106030] cursor-pointer"
                  >
                    <span>{f.q}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 transition ${isOpen ? 'rotate-180 text-[#F89810]' : 'text-[#5E6B64]'}`} />
                  </button>
                  {isOpen && <div className="pb-4.5 text-[13.5px] text-[#5E6B64] leading-relaxed">{f.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="bg-[#0E2216] text-white/75 pt-14 pb-8 px-5 sm:px-10 lg:px-14 xl:px-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-10 border-b border-white/10">
          <div className="space-y-4">
            <div className="inline-flex rounded-xl bg-white p-2 shadow-sm">
              <img src="/favicon.png" alt="SunamShop" className="h-10 w-auto object-contain" />
            </div>
            <p className="text-[12.5px] text-white/65 leading-relaxed max-w-xs">
              {bn
                ? 'সুনামগঞ্জের ১০০টি পরিবারের যৌথ উদ্যোগে পরিচালিত খাঁটি নিত্যপণ্য ও আধুনিক সুপারশপ।'
                : 'A trusted community grocery store serving families across Sunamganj with quality and transparency.'}
            </p>
          </div>

          <div className="space-y-2.5 text-[12.5px]">
            <div className="font-black uppercase tracking-[0.12em] text-[#F89810] text-xs">
              {bn ? 'দ্রুত লিংক' : 'QUICK LINKS'}
            </div>
            <ul className="space-y-2">
              <li><button type="button" onClick={() => onNavigate('/shop')} className="hover:text-[#F89810] cursor-pointer">{bn ? 'সব পণ্য' : 'Products'}</button></li>
              <li>
                <a
                  href="/#offers"
                  onClick={(e) => {
                    if (window.location.pathname !== '/') {
                      e.preventDefault();
                      onNavigate('/');
                      setTimeout(() => document.getElementById('offers')?.scrollIntoView({ behavior: 'smooth' }), 120);
                    }
                  }}
                  className="hover:text-[#F89810]"
                >
                  {bn ? 'অফার ও কুপন' : 'Offers & Coupons'}
                </a>
              </li>
              <li><button type="button" onClick={() => onNavigate('/login')} className="hover:text-[#F89810] cursor-pointer">{bn ? 'লগইন / রেজিস্টার' : 'Login / Register'}</button></li>
              <li><button type="button" onClick={() => onNavigate('/dashboard')} className="hover:text-[#F89810] cursor-pointer">{bn ? 'ড্যাশবোর্ড' : 'Dashboard'}</button></li>
            </ul>
          </div>

          <div className="space-y-2.5 text-[12.5px]">
            <div className="font-black uppercase tracking-[0.12em] text-[#F89810] text-xs">
              {bn ? 'যোগাযোগ' : 'CONTACT'}
            </div>
            <ul className="space-y-2">
              <li className="flex items-start gap-2"><MapPin className="h-4 w-4 text-[#2E9A46] shrink-0 mt-0.5" /><span>{business.address || 'Sunamganj, Bangladesh'}</span></li>
              {business.mobile && <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-[#2E9A46] shrink-0" /><span>{business.mobile}</span></li>}
              {business.email && <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-[#2E9A46] shrink-0" /><span>{business.email}</span></li>}
            </ul>
          </div>

          <div className="space-y-3 text-[12.5px]">
            <div className="font-black uppercase tracking-[0.12em] text-[#F89810] text-xs">
              {bn ? 'খোলার সময়' : 'OPENING HOURS'}
            </div>
            <div className="flex items-start gap-2">
              <Clock className="h-4 w-4 text-[#2E9A46] shrink-0 mt-0.5" />
              <span>{bn ? 'প্রতিদিন: সকাল ৯:০০ – রাত ১০:০০' : 'Daily: 9:00 AM – 10:00 PM'}</span>
            </div>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#2E9A46] px-4 py-2 text-xs font-bold text-white hover:bg-[#24823a] transition"
            >
              <MessageCircle className="h-4 w-4" />
              {bn ? 'হোয়াটসঅ্যাপ সাপোর্ট' : 'WhatsApp Support'}
            </a>
          </div>
        </div>

        <div className="pt-6 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/50">
          <span>© 2026 {business.name || 'SunamShop'}. {bn ? 'সর্বস্বত্ব সংরক্ষিত।' : 'All rights reserved.'}</span>
          <span>{bn ? 'সুনামগঞ্জ, বাংলাদেশ' : 'Sunamganj, Bangladesh'}</span>
        </div>
      </footer>

      {showTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top"
          className="fixed bottom-20 right-5 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-[#E5EBE7] bg-white text-[#106030] shadow-lg hover:bg-[#106030] hover:text-white cursor-pointer transition ss-menu-drop"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp"
        className="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#2E9A46] text-white shadow-xl hover:bg-[#24823a] hover:scale-105 transition"
      >
        <MessageCircle className="h-5 w-5" />
      </a>
    </>
  );
}
