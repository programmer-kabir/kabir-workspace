import { Link } from 'react-router-dom';
import { getInitialSiteContent } from '../utils/siteContent';

export default function Footer({ withBottomNav = false, brand: brandProp }) {
  const brand = brandProp || getInitialSiteContent().brand;
  return (
    <footer
      className={`border-t border-slate-200 bg-slate-50 text-slate-900 ${
        withBottomNav ? 'pb-24 md:pb-0' : ''
      }`}
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center justify-between gap-6 px-4 py-10 text-center sm:flex-row sm:px-6 sm:text-left">
        <div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
            <p className="text-base font-bold text-slate-900">{brand.footer_brand}</p>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-[11px] font-semibold text-amber-900">
              {brand.footer_badge}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600">{brand.footer_tagline}</p>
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
        © {new Date().getFullYear()} {brand.copyright}
      </div>
    </footer>
  );
}
