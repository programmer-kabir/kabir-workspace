import { Link } from 'react-router-dom';
import { LogIn, ArrowUpRight, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { toBnDigits } from '../utils/formatters';

export default function Navbar({ summary }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const availableSlots = summary?.available_slots;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 text-slate-900 backdrop-blur-xl">
      <div className="w-full flex items-center justify-between gap-4 px-4 py-3 sm:px-8 lg:px-14">
        <Link to="/#top" className="group flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 font-serif text-lg font-bold text-brass-light shadow-sm ring-1 ring-brass/40 transition-transform duration-200 group-hover:scale-105">
            S
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-base font-bold tracking-tight leading-none text-slate-900">
                Sunamshop.com
              </p>
              {typeof availableSlots === 'number' && (
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-600" />
                  {toBnDigits(availableSlots)} স্লট বাকি
                </span>
              )}
            </div>
            <p className="mt-1 text-[11px] font-medium text-slate-500">
              Powered by <span className="font-semibold text-slate-800">Supplylink Bangladesh Ltd.</span>
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-slate-200 bg-slate-100/80 p-1 text-xs font-semibold text-slate-600 md:flex">
          <Link
            to="/#about"
            className="rounded-full px-3.5 py-1.5 transition-colors hover:bg-white hover:text-slate-900 hover:shadow-sm"
          >
            লক্ষ্য ও সুবিধা
          </Link>
          <Link
            to="/#steps"
            className="rounded-full px-3.5 py-1.5 transition-colors hover:bg-white hover:text-slate-900 hover:shadow-sm"
          >
            কীভাবে যুক্ত হবেন
          </Link>
          <Link
            to="/#interest-form"
            className="rounded-full px-3.5 py-1.5 transition-colors hover:bg-white hover:text-slate-900 hover:shadow-sm"
          >
            আগ্রহী ফর্ম
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to="/login"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-sm transition-all hover:border-slate-400 hover:bg-slate-50 sm:text-sm"
          >
            <LogIn className="h-4 w-4 text-slate-700" />
            <span>ইনভেস্টর লগইন</span>
          </Link>

          <Link
            to="/#interest-form"
            className="hidden min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-slate-800 sm:inline-flex"
          >
            <span>ফর্ম পূরণ করুন</span>
            <ArrowUpRight className="h-4 w-4 text-brass-light" />
          </Link>

          <button
            type="button"
            aria-label="Toggle Menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-900 md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 space-y-1.5 md:hidden">
          <Link
            to="/#about"
            onClick={() => setMobileOpen(false)}
            className="block rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            আমাদের লক্ষ্য ও সুবিধা
          </Link>
          <Link
            to="/#steps"
            onClick={() => setMobileOpen(false)}
            className="block rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            কীভাবে যুক্ত হবেন
          </Link>
          <Link
            to="/#interest-form"
            onClick={() => setMobileOpen(false)}
            className="mt-2 block rounded-xl bg-slate-900 px-4 py-2.5 text-center text-sm font-semibold text-white"
          >
            আগ্রহী ফর্ম পূরণ করুন
          </Link>
        </div>
      )}
    </header>
  );
}
