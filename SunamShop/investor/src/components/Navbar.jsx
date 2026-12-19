import { Link, useLocation } from 'react-router-dom';
import { LogIn, ArrowDown, ShieldCheck } from 'lucide-react';
import { getInitialSiteContent } from '../utils/siteContent';

const NAV_LINKS = [
  { to: '/#about', hash: '#about', label: 'লক্ষ্য ও সুবিধা' },
  { to: '/#steps', hash: '#steps', label: 'কীভাবে যুক্ত হবেন' },
  { to: '/#interest-form', hash: '#interest-form', label: 'আগ্রহী ফর্ম' },
];

export function BrandLogo({ siteName = 'SUNAM.SHOP', subtitle = 'Powered by SupplyLink' }) {
  const isDefaultSunam = /^sunam\.?shop$/i.test(String(siteName || '').trim());

  return (
    <Link to="/#top" className="group flex min-w-0 items-center gap-2.5">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 text-slate-950 shadow-lg shadow-emerald-500/25 ring-1 ring-white/25 transition-transform duration-200 group-hover:scale-105">
        <svg
          className="h-5 w-5 text-slate-950"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
          <path d="M3 6h18" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-[#022c22]" />
      </div>

      <div className="min-w-0 leading-none">
        <p className="text-[17px] font-extrabold tracking-tight text-white">
          {isDefaultSunam ? (
            <>
              SUNAM<span className="text-amber-400">.</span>
              <span className="text-emerald-400">SHOP</span>
            </>
          ) : (
            siteName
          )}
        </p>
        <p className="mt-1 truncate text-[10px] font-medium tracking-wide text-slate-300/90">
          {subtitle}
        </p>
      </div>
    </Link>
  );
}

export default function Navbar({ brand: brandProp }) {
  const brand = brandProp || getInitialSiteContent().brand;
  const { pathname, hash } = useLocation();

  const isLogin = pathname === '/login';
  const companySub = /^supplylink(\s+bangladesh\s+ltd\.?)?$/i.test(String(brand.navbar_company || '').trim())
    ? 'SupplyLink'
    : brand.navbar_company;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#022c22] text-white shadow-md safe-pt">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Gradient Bag Icon + SUNAM.SHOP Brand */}
        <BrandLogo
          siteName={brand.site_name}
          subtitle={`Powered by ${companySub}`}
        />

        {/* Center: Clean Desktop Nav Links (Hidden on Mobile) */}
        <nav className="hidden items-center gap-5 text-xs font-semibold text-slate-300 md:flex">
          {NAV_LINKS.map((item) => {
            const active = !isLogin && hash === item.hash;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`transition-colors ${
                  active ? 'font-bold text-white' : 'hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Mobile Trust Pill (No Login on Mobile) + Desktop Action Pills */}
        <div className="flex shrink-0 items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 md:hidden">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
            <span>{brand.navbar_mobile_trust}</span>
          </span>

          <Link
            to="/login"
            className={`hidden items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-white transition-all active:scale-95 md:inline-flex ${
              isLogin
                ? 'bg-emerald-500 shadow-sm'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>ইনভেস্টর লগইন</span>
          </Link>

          <Link
            to="/#interest-form"
            className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-amber-400 transition-all active:scale-95 hover:bg-white/20 md:inline-flex"
          >
            <span>ফর্ম পূরণ করুন</span>
            <ArrowDown className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </header>
  );
}
