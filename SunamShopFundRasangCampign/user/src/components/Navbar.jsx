import { Link } from 'react-router-dom';
import { LogIn, ArrowUpRight, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { toBnDigits } from '../utils/formatters';

export default function Navbar({ summary }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const availableSlots = summary?.available_slots;

  return (
    <header className="sticky top-0 z-40 border-b border-[#E4E1D8] bg-[#F7F6F2]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <a href="#top" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-obsidian text-brass-light font-serif text-lg font-bold shadow-sm border border-brass/40">
            S
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-base font-bold leading-none text-[#0B1915]">
                Sunamshop.com
              </p>
              {typeof availableSlots === 'number' && (
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-900/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  {toBnDigits(availableSlots)} স্লট বাকি
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] font-medium text-[#4B5E58]">
              সাপ্লাইলিংক বাংলাদেশ লিমিটেড
            </p>
          </div>
        </a>

        <nav className="hidden items-center gap-7 text-sm font-medium text-[#354842] md:flex">
          <a href="#about" className="hover:text-emerald-800 transition-colors">
            লক্ষ্য ও সুবিধা
          </a>
          <a href="#steps" className="hover:text-emerald-800 transition-colors">
            কীভাবে যুক্ত হবেন
          </a>
          <a href="#interest-form" className="hover:text-emerald-800 transition-colors">
            আগ্রহী ফর্ম
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            to="/login"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4CFC3] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1915] hover:border-emerald-700 hover:bg-emerald-50/40 transition-colors sm:text-sm"
          >
            <LogIn className="h-4 w-4 text-emerald-700" />
            <span>ইনভেস্টর লগইন</span>
          </Link>

          <a
            href="#interest-form"
            className="hidden min-h-[40px] items-center gap-1 rounded-xl bg-obsidian px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-obsidian-soft transition-colors sm:inline-flex"
          >
            <span>ফর্ম পূরণ করুন</span>
            <ArrowUpRight className="h-4 w-4 text-brass-light" />
          </a>

          <button
            type="button"
            aria-label="Toggle Menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4CFC3] bg-white text-[#0B1915] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#E4E1D8] bg-white px-4 py-3 space-y-2 md:hidden">
          <a
            href="#about"
            onClick={() => setMobileOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm font-medium text-[#0B1915] hover:bg-[#F7F6F2]"
          >
            আমাদের লক্ষ্য ও সুবিধা
          </a>
          <a
            href="#steps"
            onClick={() => setMobileOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm font-medium text-[#0B1915] hover:bg-[#F7F6F2]"
          >
            কীভাবে যুক্ত হবেন
          </a>
          <a
            href="#interest-form"
            onClick={() => setMobileOpen(false)}
            className="block rounded-xl bg-obsidian px-4 py-2.5 text-center text-sm font-semibold text-white"
          >
            আগ্রহী ফর্ম পূরণ করুন
          </a>
        </div>
      )}
    </header>
  );
}
