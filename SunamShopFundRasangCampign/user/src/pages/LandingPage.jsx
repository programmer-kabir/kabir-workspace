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
import {
  cacheSiteContent,
  getInitialSiteContent,
  mergeSiteContent,
} from '../utils/siteContent';

const HIGHLIGHT_VALUE_COLORS = [
  'text-[#06241D]',
  'text-emerald-700',
  'text-amber-700',
  'text-slate-900',
];

const BENEFIT_META = [
  { Icon: TrendingUp, boxCls: 'bg-emerald-50 text-emerald-700' },
  { Icon: Percent, boxCls: 'bg-amber-50 text-amber-700' },
  { Icon: CalendarClock, boxCls: 'bg-slate-100 text-[#06241D]' },
];

const CAPITAL_META = [
  { Icon: ShoppingBag, boxCls: 'bg-[#06241D] text-white', barCls: 'bg-[#06241D]', amountCls: 'text-[#06241D]' },
  { Icon: Store, boxCls: 'bg-amber-100 text-amber-800', barCls: 'bg-brass', amountCls: 'text-amber-700' },
  { Icon: Landmark, boxCls: 'bg-emerald-100 text-emerald-800', barCls: 'bg-emerald-600', amountCls: 'text-emerald-700' },
];

export default function LandingPage() {
  const [summary, setSummary] = useState(null);
  const [siteContent, setSiteContent] = useState(() => getInitialSiteContent());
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
  const available = summary?.available_slots ?? totalSlots;
  const confirmedAmount = summary?.confirmed_amount ?? 0;
  const pct = Math.min(100, Math.round((approved / totalSlots) * 100));

  const { brand, hero, demo_card: demoCard, about, capital, steps, authority, lead_form: leadForm } = siteContent;

  return (
    <div id="top" className="relative min-h-screen bg-white text-slate-900">
      <Navbar brand={brand} />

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
                <span>{hero.badge}</span>
              </div>

              <h1 className="mt-4 font-serif text-[28px] font-bold leading-[1.24] tracking-tight text-[#06241D] sm:mt-5 sm:text-5xl lg:text-[52px]">
                {hero.title}
              </h1>

              <p className="mt-3.5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:mt-5 sm:text-lg">
                {hero.description}
              </p>

              {/* CTA Buttons */}
              <div className="mt-6 grid grid-cols-1 gap-2.5 sm:mt-8 sm:flex sm:flex-wrap sm:items-center sm:gap-3.5">
                <a
                  href="#interest-form"
                  className="inline-flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#06241D] px-7 py-3 text-sm font-bold text-white shadow-[0_14px_28px_-10px_rgba(6,36,29,0.45)] transition-all active:scale-[0.98] hover:-translate-y-0.5 hover:bg-[#0B3329] sm:w-auto"
                >
                  <span>{hero.primary_cta}</span>
                  <ArrowDown className="h-4 w-4 text-brass-light" />
                </a>
                <a
                  href="#about"
                  className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition-all active:scale-[0.98] hover:border-slate-400 hover:bg-slate-50 sm:w-auto"
                >
                  {hero.secondary_cta}
                </a>
              </div>

              {/* Clean Architectural Key Figures Strip */}
              <div className="mt-7 grid grid-cols-2 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white/95 shadow-sm sm:mt-9 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                {(hero.highlights || []).map((item, idx) => (
                  <div
                    key={idx}
                    className={`p-3.5 sm:p-4 ${idx % 2 === 1 ? 'border-l border-slate-200 sm:border-l-0' : ''}`}
                  >
                    <p className="text-xs font-medium text-slate-600">{item.label}</p>
                    <p className={`mt-1 font-mono text-base font-bold sm:text-lg ${HIGHLIGHT_VALUE_COLORS[idx % HIGHLIGHT_VALUE_COLORS.length]}`}>
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Centerpiece: Executive Founder Card + Live Funding Ledger */}
            <div className="lg:col-span-5">
              <div className="rounded-[1.75rem] border border-slate-200/90 bg-white p-4 shadow-[0_28px_65px_-20px_rgba(6,36,29,0.16)] sm:p-5 space-y-4">
                <MembershipCardPreview
                  slotCode={demoCard.slot_code}
                  fullName={demoCard.full_name}
                  phone={demoCard.phone}
                  brandTitle={demoCard.brand}
                  companyName={demoCard.company}
                  discountBadge={demoCard.badge}
                  shareLabel={demoCard.share_label}
                  qrLabel={demoCard.qr_label}
                  isSample
                />

                {/* Live Ledger Box */}
                <div className="rounded-2xl border border-slate-200/90 bg-slate-50/90 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-600">
                      {demoCard.ledger_title}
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
                    <span>{demoCard.ledger_note}</span>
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
                  {about.title}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
                  {about.subtitle}
                </p>
              </div>

              <div className="space-y-4">
                {(about.benefits || []).map((benefit, idx) => {
                  const { Icon, boxCls } = BENEFIT_META[idx % BENEFIT_META.length];
                  return (
                    <div
                      key={idx}
                      className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                    >
                      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${boxCls}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-serif text-base font-bold text-[#06241D] sm:text-lg">
                          {benefit.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                          {benefit.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Visual Capital Allocation Charter Card */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs font-semibold text-emerald-700">{capital.kicker}</p>
                    <h3 className="mt-1 font-serif text-xl font-bold text-[#06241D]">
                      {capital.title}
                    </h3>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                    <Lock className="h-3 w-3 text-emerald-700" />
                    {capital.badge}
                  </span>
                </div>

                {/* Segmented Allocation Bar */}
                <div>
                  <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
                    {(capital.items || []).map((item, idx) => {
                      const meta = CAPITAL_META[idx % CAPITAL_META.length];
                      return (
                        <div
                          key={idx}
                          className={`h-full ${meta.barCls}`}
                          style={{ width: `${Math.max(0, Math.min(100, Number(item.percent) || 0))}%` }}
                          title={`${item.title} ${item.percent}%`}
                        />
                      );
                    })}
                  </div>
                  <div className="mt-2.5 flex w-full text-xs font-mono font-semibold text-slate-600">
                    {(capital.items || []).map((item, idx) => {
                      const meta = CAPITAL_META[idx % CAPITAL_META.length];
                      const pctVal = Math.max(0, Math.min(100, Number(item.percent) || 0));
                      return (
                        <span
                          key={idx}
                          style={{ width: `${pctVal}%` }}
                          className={`flex items-center gap-1.5 ${
                            idx === (capital.items || []).length - 1 ? 'justify-end gap-1' : ''
                          }`}
                        >
                          <span className={`h-2 w-2 shrink-0 rounded-full ${meta.barCls}`} />
                          <span className="truncate">{item.short_label}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Exact Taka Breakdown Rows */}
                <div className="divide-y divide-slate-100">
                  {(capital.items || []).map((item, idx) => {
                    const meta = CAPITAL_META[idx % CAPITAL_META.length];
                    const Icon = meta.Icon;
                    return (
                      <div key={idx} className="flex items-center justify-between gap-3 py-3.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.boxCls}`}>
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900">{item.title}</p>
                            <p className="text-xs text-slate-600">{item.subtitle}</p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className={`whitespace-nowrap font-mono text-sm font-bold ${meta.amountCls}`}>
                            {item.amount}
                          </p>
                          <p className="text-xs font-semibold text-slate-600">
                            {toBnDigits(item.percent)}%
                          </p>
                        </div>
                      </div>
                    );
                  })}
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
