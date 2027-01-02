import { Link } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  Globe,
  Keyboard,
  LogOut,
  Menu,
  MonitorSmartphone,
  Palette,
  Plus,
  User,
} from 'lucide-react';
import { getDevApiTarget, isDevMode, setDevApiTarget } from '../../lib/api';
import { formatHeaderDate } from '../../lib/formatters';
import { type ThemeConfig } from '../../lib/theme-context';
import { ShortcutSettingsModal } from '../../components/ShortcutSettingsModal';
import { resolveUploadUrl } from '../../components/print/receiptTypes';
import { AdminGlobalSearch } from './AdminGlobalSearch';
import { AdminNotificationsMenu } from './AdminNotificationsMenu';
import { ThemeQuickPopover } from './ThemeQuickPopover';

interface AdminTopbarProps {
  t: (k: string) => string;
  isBn: boolean;
  pathname: string;
  hasPerm: (p?: string) => boolean;
  searchEntries: { title: string; subtitle: string; to?: string; href?: string }[];
  onOpenMobileMenu: () => void;
  nextLang: 'bn' | 'en';
  onSwitchLanguage: (lang: 'bn' | 'en') => void;
  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;
  paletteOpen: boolean;
  setPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  theme: ThemeConfig;
  applyPreset: (k: string) => void;
  patchTheme: (p: Partial<ThemeConfig>) => void;
  resetTheme: () => void;
  onOpenThemeSettings: () => void;
  userFirstName?: string;
  userPhoto?: string | null;
  onLogout: () => void;
}

export function AdminTopbar({
  t,
  isBn,
  pathname,
  hasPerm,
  searchEntries,
  onOpenMobileMenu,
  nextLang,
  onSwitchLanguage,
  shortcutsOpen,
  setShortcutsOpen,
  paletteOpen,
  setPaletteOpen,
  theme,
  applyPreset,
  patchTheme,
  resetTheme,
  onOpenThemeSettings,
  userFirstName,
  userPhoto,
  onLogout,
}: AdminTopbarProps) {
  return (
    <header
      style={{
        backgroundColor: 'var(--ss-topbar-bg)',
        color: 'var(--ss-topbar-text)',
      }}
      className="no-print h-16 border-b border-slate-500/15 px-3 sm:px-4 xl:px-6 flex items-center justify-between gap-2 sm:gap-3 shadow-2xs sticky top-0 z-30 min-w-0 max-w-full"
    >
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
          className="lg:hidden p-2 rounded-xl hover:bg-slate-500/10 shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <AdminGlobalSearch
          isBn={isBn}
          hasPerm={hasPerm}
          searchEntries={searchEntries}
          onClosePalette={() => setPaletteOpen(false)}
        />
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div className="hidden lg:flex items-center gap-1.5">
          {hasPerm('expense.manage') && (
            <Link
              to="/expenses/create"
              className="inline-flex items-center gap-1 px-2.5 xl:px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">{t('nav.expenses')}</span>
              <span className="xl:hidden">{isBn ? 'খরচ' : 'Exp'}</span>
            </Link>
          )}
          {hasPerm('purchase.create') && (
            <Link
              to="/purchases/create"
              className="inline-flex items-center gap-1 px-2.5 xl:px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">{t('nav.purchases')}</span>
              <span className="xl:hidden">{isBn ? 'ক্রয়' : 'Pur'}</span>
            </Link>
          )}
          {hasPerm('pos.create') && (
            <Link
              to="/pos/create"
              style={{ backgroundColor: 'var(--ss-accent)' }}
              className="inline-flex items-center gap-1.5 px-2.5 xl:px-3.5 py-1.5 rounded-lg hover:brightness-110 text-white text-xs font-semibold whitespace-nowrap shadow-xs transition-all"
            >
              <MonitorSmartphone className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden 2xl:inline">{t('nav.create_invoice')}</span>
              <span className="2xl:hidden">POS</span>
            </Link>
          )}
          {pathname.startsWith('/pos') && (
            <Link
              to="/pos/create?close_register=1"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap shadow-xs"
            >
              {t('nav.close_register')}
            </Link>
          )}
        </div>

        <div className="hidden lg:block h-5 w-px bg-slate-200 mx-0.5" />

        <span className="hidden 2xl:inline-flex items-center gap-1.5 text-xs bg-slate-100/90 text-slate-700 border border-slate-200/80 px-2.5 py-1.5 rounded-lg font-medium">
          <Calendar className="w-3.5 h-3.5 text-slate-500" />
          {formatHeaderDate()}
        </span>

        {isDevMode && (
          <div
            title="Switch API Server (Dev Only)"
            className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/90 p-0.5 text-[11px] font-bold"
          >
            <button
              type="button"
              onClick={() => setDevApiTarget('local')}
              className={`rounded-md px-2 py-1 transition ${
                getDevApiTarget() === 'local'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Local
            </button>
            <button
              type="button"
              onClick={() => setDevApiTarget('live')}
              className={`rounded-md px-2 py-1 transition ${
                getDevApiTarget() === 'live'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Live
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => onSwitchLanguage(nextLang)}
          title="Switch Language"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/90 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
        >
          <Globe className="w-3.5 h-3.5 text-slate-500" />
          <span>{t('app.switch_lang')}</span>
        </button>

        <AdminNotificationsMenu isBn={isBn} />

        <Link
          to="/user-guides"
          title={isBn ? 'ইউজার গাইড' : 'User Guides'}
          aria-label={isBn ? 'ইউজার গাইড' : 'User Guides'}
          className="hidden sm:inline-flex p-2 rounded-lg border border-indigo-200 bg-indigo-50/90 hover:bg-indigo-100 text-indigo-700 transition-colors"
        >
          <BookOpen className="w-4 h-4" />
        </Link>

        <button
          type="button"
          onClick={() => setShortcutsOpen(true)}
          title="Keyboard Shortcuts"
          aria-label="Keyboard Shortcuts"
          className="hidden md:inline-flex p-2 rounded-lg border border-slate-200 bg-slate-50/90 hover:bg-slate-100 text-slate-700 transition-colors"
        >
          <Keyboard className="w-4 h-4" />
        </button>

        <ShortcutSettingsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

        <div className="relative hidden sm:block">
          <button
            type="button"
            onClick={() => setPaletteOpen((p) => !p)}
            title="Customize Theme & Colors"
            aria-label="Customize theme"
            className="p-2 rounded-lg border border-slate-200 bg-slate-50/90 hover:bg-slate-100 text-slate-700 transition-colors"
          >
            <Palette className="w-4 h-4" />
          </button>

          {paletteOpen && (
            <ThemeQuickPopover
              theme={theme}
              applyPreset={applyPreset}
              patchTheme={patchTheme}
              resetTheme={resetTheme}
              onClose={() => setPaletteOpen(false)}
              onOpenSettings={onOpenThemeSettings}
            />
          )}
        </div>

        <Link
          to="/user/profile"
          title={`${userFirstName ?? 'Admin'} (${t('nav.profile')})`}
          aria-label={t('nav.profile')}
          className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50/90 hover:bg-slate-100 text-slate-700 text-xs font-medium transition-colors"
        >
          {resolveUploadUrl(userPhoto) ? (
            <img
              src={resolveUploadUrl(userPhoto) ?? undefined}
              alt={userFirstName ?? 'Admin'}
              className="w-5 h-5 rounded-full object-cover"
            />
          ) : (
            <User className="w-4 h-4" />
          )}
          <span className="hidden 2xl:inline max-w-[90px] truncate font-semibold">
            {userFirstName ?? 'Admin'}
          </span>
        </Link>

        <button
          type="button"
          onClick={onLogout}
          title={t('nav.sign_out')}
          aria-label={t('nav.sign_out')}
          className="inline-flex items-center gap-1.5 px-2 xl:px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50/80 hover:bg-rose-100 text-rose-600 text-xs font-semibold whitespace-nowrap transition-colors"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xl:inline">{t('nav.sign_out')}</span>
        </button>
      </div>
    </header>
  );
}
