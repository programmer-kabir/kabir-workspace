import { getInitialSiteContent } from '../utils/siteContent';

export default function Footer({ withBottomNav = false, brand: brandProp }) {
  const brand = brandProp || getInitialSiteContent().brand;
  const poweredBy = brand?.footer_badge || 'Powered by Supplylink Bangladesh Ltd.';
  return (
    <footer
      className={`border-t border-slate-100 bg-white ${
        withBottomNav ? 'pb-24 md:pb-0' : ''
      }`}
    >
      <div className="mx-auto max-w-5xl px-4 py-4 text-center text-[11px] font-medium text-slate-500 sm:px-6">
        {poweredBy}
      </div>
    </footer>
  );
}
