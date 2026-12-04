import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LogIn, ArrowDown, ShieldCheck } from 'lucide-react';
import { getInitialSiteContent } from '../utils/siteContent';

const NAV_LINKS = [
  { to: '/#about', hash: '#about', label: 'লক্ষ্য ও সুবিধা' },
  { to: '/#steps', hash: '#steps', label: 'কীভাবে যুক্ত হবেন' },
  { to: '/#interest-form', hash: '#interest-form', label: 'আগ্রহী ফর্ম' },
];

export default function Navbar({ brand: brandProp }) {
  const brand = brandProp || getInitialSiteContent().brand;
  const { pathname, hash } = useLocation();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isLogin = pathname === '/login';

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-200 safe-pt ${
        scrolled
          ? 'border-b border-slate-200/90 bg-white/90 backdrop-blur-xl shadow-[0_10px_35px_-15px_rgba(6,36,29,0.14)]'
          : 'border-b border-slate-200/70 bg-white/95 backdrop-blur-md'
      }`}
    >
      {/* Signature Emerald & Gold Top Accent Line */}
      <div className="h-[2px] w-full bg-gradient-to-r from-[#06241D] via-brass to-[#06241D]" />

      <div className="w-full flex items-center justify-between gap-3 px-4 py-2.5 sm:px-8 sm:py-3 lg:px-14">
        {/* Left: Bespoke Brand Emblem + Name */}
        <Link to="/#top" className="group flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#06241D] to-[#0B3329] shadow-[0_6px_16px_-6px_rgba(6,36,29,0.5)] ring-1 ring-brass/50 transition-transform duration-200 group-hover:scale-105">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path
                d="M12 2.75L19.5 6.5V12.5C19.5 16.95 16.25 20.65 12 21.75C7.75 20.65 4.5 16.95 4.5 12.5V6.5L12 2.75Z"
                stroke="#E9C97B"
                strokeWidth="1.6"
              />
              <path
                d="M14.75 9.25C14.75 8.15 13.55 7.5 12 7.5C10.35 7.5 9.25 8.25 9.25 9.35C9.25 10.55 10.45 11.05 12.1 11.45C13.75 11.85 14.9 12.35 14.9 13.65C14.9 14.85 13.65 15.75 11.95 15.75C10.25 15.75 9.05 14.95 8.95 13.8"
                stroke="#FFFFFF"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-base font-bold tracking-tight leading-none text-[#06241D] sm:text-lg">
                {brand.site_name}
              </p>
            </div>
            <p className="mt-1 text-[10.5px] font-medium text-slate-500 sm:text-[11px]">
              <span className="sm:hidden">{brand.navbar_company}</span>
              <span className="hidden sm:inline">
                Powered by <span className="font-semibold text-[#06241D]">{brand.navbar_company}</span>
              </span>
            </p>
          </div>
        </Link>

        {/* Center: Floating Glass Navigation Pill (Desktop) */}
        <nav className="hidden items-center gap-1 rounded-full border border-slate-200/90 bg-slate-100/75 p-1 text-xs font-semibold text-slate-600 md:flex">
          {NAV_LINKS.map((item) => {
            const active = !isLogin && hash === item.hash;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`rounded-full px-4 py-1.5 transition-all ${
                  active
                    ? 'bg-white text-[#06241D] font-bold shadow-sm ring-1 ring-slate-200/70'
                    : 'hover:bg-white/80 hover:text-[#06241D]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Clean Mobile Trust Pill + Desktop Auth & CTA */}
        <div className="flex shrink-0 items-center gap-2.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/90 bg-emerald-50/80 px-2.5 py-1 text-[10.5px] font-semibold text-[#06241D] md:hidden">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
            <span>{brand.navbar_mobile_trust}</span>
          </span>

          <Link
            to="/login"
            className={`hidden min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all active:scale-95 md:inline-flex ${
              isLogin
                ? 'border-[#06241D] bg-emerald-50/60 text-[#06241D]'
                : 'border-slate-200 bg-white text-slate-800 shadow-sm hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <LogIn className="h-3.5 w-3.5 text-emerald-700" />
            <span>ইনভেস্টর লগইন</span>
          </Link>

          <Link
            to="/#interest-form"
            className="hidden min-h-[40px] items-center gap-1.5 rounded-xl bg-[#06241D] px-4 py-2 text-xs font-bold text-white shadow-[0_8px_20px_-6px_rgba(6,36,29,0.45)] transition-all active:scale-95 hover:-translate-y-0.5 hover:bg-[#0B3329] md:inline-flex"
          >
            <span>ফর্ম পূরণ করুন</span>
            <ArrowDown className="h-3.5 w-3.5 text-brass-light" />
          </Link>
        </div>
      </div>
    </header>
  );
}
