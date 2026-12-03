import { Link, useLocation } from 'react-router-dom';
import {
  Home,
  Sparkles,
  FilePlus2,
  LogIn,
  LayoutDashboard,
  QrCode,
  FileText,
  User,
} from 'lucide-react';

/**
 * Sticky mobile-only bottom navigation bar (hidden on md+ screens).
 * Mode 'public' covers Landing/Login; mode 'dashboard' navigates Dashboard sections.
 */
export default function MobileBottomNav({ mode = 'public', isApproved = false }) {
  const { pathname, hash } = useLocation();

  if (mode === 'dashboard') {
    const items = [
      { href: '#status-top', label: 'স্ট্যাটাস', icon: LayoutDashboard, show: true },
      { href: '#qr-card', label: 'QR কার্ড', icon: QrCode, show: isApproved },
      { href: '#doc-vault', label: 'ডকুমেন্টস', icon: FileText, show: isApproved },
      { href: '#ledger-section', label: 'হিসাব', icon: User, show: true },
    ].filter((item) => item.show);

    return (
      <nav
        aria-label="Mobile Dashboard Navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-xl shadow-[0_-8px_30px_rgba(15,23,42,0.08)] safe-pb md:hidden"
      >
        <div className="flex items-stretch justify-around px-2 py-1.5">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.href}
                href={item.href}
                className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold text-slate-600 transition-transform active:scale-95 hover:text-slate-900"
              >
                <Icon className="h-5 w-5 text-slate-700" />
                <span>{item.label}</span>
              </a>
            );
          })}
        </div>
      </nav>
    );
  }

  const isLogin = pathname === '/login';
  const publicItems = [
    {
      to: '/#top',
      label: 'হোম',
      icon: Home,
      active: !isLogin && (!hash || hash === '#top'),
    },
    {
      to: '/#about',
      label: 'সুবিধা',
      icon: Sparkles,
      active: !isLogin && hash === '#about',
    },
    {
      to: '/#interest-form',
      label: 'আবেদন',
      icon: FilePlus2,
      active: !isLogin && hash === '#interest-form',
      accent: true,
    },
    {
      to: '/login',
      label: 'লগইন',
      icon: LogIn,
      active: isLogin,
    },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-xl shadow-[0_-8px_30px_rgba(15,23,42,0.08)] safe-pb md:hidden"
    >
      <div className="flex items-stretch justify-around px-2 py-1.5">
        {publicItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-all active:scale-95 ${
                item.accent
                  ? 'mx-1 bg-[#06241D] text-white shadow-sm hover:bg-[#0B3329]'
                  : item.active
                  ? 'bg-emerald-50/90 font-bold text-[#06241D]'
                  : 'text-slate-600 hover:text-[#06241D]'
              }`}
            >
              <Icon
                className={`h-[18px] w-[18px] ${
                  item.accent ? 'text-brass-light' : item.active ? 'text-slate-900' : 'text-slate-500'
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
