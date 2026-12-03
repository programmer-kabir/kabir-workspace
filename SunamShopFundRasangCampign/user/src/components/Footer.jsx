import { Link } from 'react-router-dom';

export default function Footer({ withBottomNav = false }) {
  return (
    <footer
      className={`border-t border-slate-200 bg-slate-50 text-slate-900 ${
        withBottomNav ? 'pb-20 md:pb-0' : ''
      }`}
    >
      <div className="w-full flex flex-col items-center justify-between gap-6 px-4 py-10 text-center sm:flex-row sm:px-8 sm:text-left lg:px-14">
        <div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
            <p className="text-base font-bold text-slate-900">Sunamshop.com</p>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-[11px] font-semibold text-amber-900">
              Powered by Supplylink Bangladesh Ltd.
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            সাপ্লাইলিংক বাংলাদেশ লিমিটেড (Supplylink Bangladesh Ltd.) — ১০০ পরিবারের ফাউন্ডার ইনভেস্টমেন্ট পোর্টাল
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-slate-600">
          <Link to="/#about" className="hover:text-slate-900 transition-colors">
            লক্ষ্য ও সুবিধা
          </Link>
          <Link to="/#steps" className="hover:text-slate-900 transition-colors">
            যুক্ত হওয়ার ধাপ
          </Link>
          <Link to="/#interest-form" className="hover:text-slate-900 transition-colors">
            আগ্রহী ফর্ম
          </Link>
          <Link to="/login" className="font-semibold text-slate-900 hover:underline">
            ইনভেস্টর লগইন
          </Link>
        </div>
      </div>

      <div className="border-t border-slate-200 px-4 py-4 text-center text-xs leading-relaxed text-slate-500">
        © {new Date().getFullYear()} Sunamshop.com • Powered by Supplylink Bangladesh Ltd. — সর্বস্বত্ব সংরক্ষিত
      </div>
    </footer>
  );
}
