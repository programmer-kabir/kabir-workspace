import {
  BookOpen,
  Eye,
  EyeOff,
  FileBarChart2,
  HandCoins,
  Landmark,
  LayoutDashboard,
  Lock,
  Moon,
  Plus,
  Settings,
  Sun,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { usePrivacy } from '../../context/PrivacyContext';
import { useTheme } from '../../context/ThemeContext';
import OfflineBanner from '../common/OfflineBanner';

export default function AppShell({ activeTab, onTabChange, onQuickAdd, children }) {
  const { user, lockApp } = useAuth();
  const { language, changeLanguage, t } = useLanguage();
  const { hideBalances, togglePrivacy } = usePrivacy();
  const { dark, toggleTheme } = useTheme();

  const desktopNav = [
    { id: 'monitor', label: t('monitor'), icon: LayoutDashboard },
    { id: 'transactions', label: t('cashbook'), icon: BookOpen },
    { id: 'loans', label: t('loansBaki'), icon: HandCoins },
    { id: 'vaults', label: 'ভল্ট, বিল ও বাজেট', icon: Landmark },
    { id: 'reports', label: 'রিপোর্ট ও অডিট', icon: FileBarChart2 },
    { id: 'settings', label: t('settings'), icon: Settings },
  ];

  const mobileNav = [
    { id: 'monitor', label: t('monitor'), icon: LayoutDashboard },
    { id: 'transactions', label: t('cashbook'), icon: BookOpen },
    { id: 'loans', label: t('loansBaki'), icon: HandCoins },
    { id: 'more', label: t('more'), icon: Settings },
  ];

  const activeDesktopLabel =
    desktopNav.find((n) => n.id === activeTab)?.label ||
    (activeTab === 'more' ? 'ভল্ট, রিপোর্ট ও সেটিংস' : t('monitor'));

  const initials = (user?.name || 'U').trim().slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0B0F14] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row transition-colors">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-[#131A22] border-r border-slate-200/90 dark:border-slate-800/90 p-5 justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-1">
            <div className="w-10 h-10 rounded-xl bg-[#064E3B] dark:bg-emerald-500 text-white dark:text-slate-950 flex items-center justify-center shadow-soft">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-none tracking-tight">{t('appName')}</h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{t('tagline')}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onQuickAdd}
            className="w-full h-11 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-soft transition"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            নতুন এন্ট্রি
          </button>

          <nav className="space-y-1">
            {desktopNav.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`w-full h-10 px-3 rounded-xl flex items-center gap-3 text-sm font-medium transition ${
                    active
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-[#064E3B] dark:text-emerald-400 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="rounded-2xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200/80 dark:border-slate-800 p-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#064E3B]/10 dark:bg-emerald-500/15 text-[#064E3B] dark:text-emerald-400 font-bold text-sm flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{user?.name}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user?.identifier}</div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        <OfflineBanner />

        {/* Clean Top Bar */}
        <header className="sticky top-0 z-30 bg-[#F4F6F9]/85 dark:bg-[#0B0F14]/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 px-4 sm:px-6 py-3">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 lg:hidden">
              <div className="w-9 h-9 rounded-xl bg-[#064E3B] dark:bg-emerald-500 text-white dark:text-slate-950 flex items-center justify-center shadow-soft">
                <Wallet className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight">{user?.name}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{t('appName')}</div>
              </div>
            </div>

            <div className="hidden lg:block">
              <h2 className="text-base font-bold tracking-tight">{activeDesktopLabel}</h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePrivacy}
                className="h-9 px-3 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 flex items-center gap-1.5 text-xs font-medium shadow-soft hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                title="ব্যালেন্স লুকান / দেখান"
              >
                {hideBalances ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                <span className="hidden sm:inline">{hideBalances ? 'দেখান' : 'লুকান'}</span>
              </button>

              <button
                type="button"
                onClick={() => changeLanguage(language === 'bn' ? 'en' : 'bn')}
                className="h-9 px-3 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold shadow-soft hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              >
                {language === 'bn' ? 'বাংলা' : 'EN'}
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="h-9 w-9 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shadow-soft hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                title="থিম পরিবর্তন"
              >
                {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
              </button>

              {user?.has_pin && (
                <button
                  type="button"
                  onClick={lockApp}
                  className="h-9 w-9 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-emerald-400 flex items-center justify-center shadow-soft hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                  title="অ্যাপ লক করুন"
                >
                  <Lock className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 px-4 sm:px-6 py-5 pb-28 lg:pb-10 max-w-6xl w-full mx-auto">{children}</main>
      </div>

      {/* Mobile Floating Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-3 inset-x-3 z-40">
        <div className="max-w-md mx-auto rounded-2xl bg-white/95 dark:bg-[#131A22]/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 shadow-elevated px-2 grid grid-cols-5 items-center h-16">
          {mobileNav.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 h-12 rounded-xl text-[11px] font-semibold transition ${
                  active ? 'text-[#064E3B] dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="flex justify-center">
            <button
              type="button"
              onClick={onQuickAdd}
              className="-mt-6 w-14 h-14 rounded-2xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 shadow-elevated flex items-center justify-center active:scale-95 transition ring-4 ring-[#F4F6F9] dark:ring-[#0B0F14]"
              aria-label="দ্রুত এন্ট্রি"
            >
              <Plus className="w-6 h-6 stroke-[2.5]" />
            </button>
          </div>

          {mobileNav.slice(2).map((item) => {
            const Icon = item.icon;
            const active =
              activeTab === item.id ||
              (item.id === 'more' && ['vaults', 'reports', 'settings'].includes(activeTab));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 h-12 rounded-xl text-[11px] font-semibold transition ${
                  active ? 'text-[#064E3B] dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
