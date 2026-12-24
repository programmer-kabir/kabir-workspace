import { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth-context';
import { useTheme } from '../lib/theme-context';
import { SIDEBAR_MENU } from './navigation';
import {
  buildSearchEntries,
  computeBreadcrumb,
  FONT_SCALES,
  groupContainsActiveRoute,
} from './admin/layoutNavHelpers';
import { AdminSidebar } from './admin/AdminSidebar';
import { AdminTopbar } from './admin/AdminTopbar';
import { AdminBreadcrumb } from './admin/AdminBreadcrumb';

export function AdminLayout() {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { user, business, permissions, logout, switchLanguage } = useAuth();
  const { theme, patchTheme, applyPreset, resetTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState<boolean>(
    () => localStorage.getItem('upos_sidebar_collapse') === 'true'
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const [hoveredGroupId, setHoveredGroupId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const [fontScale, setFontScale] = useState<string>(
    () => localStorage.getItem('sunamshop_font_scale') ?? 'fs-md'
  );

  useEffect(() => {
    const html = document.documentElement;
    FONT_SCALES.forEach((s) => html.classList.remove(s.id));
    html.classList.add(fontScale);
    localStorage.setItem('sunamshop_font_scale', fontScale);
  }, [fontScale]);

  const hasPerm = (perm?: string) =>
    !perm || permissions.includes('*') || permissions.includes(perm);

  useEffect(() => {
    const activeGrp = SIDEBAR_MENU.find((g) =>
      groupContainsActiveRoute(g, location.pathname, location.search)
    );
    if (activeGrp?.items) {
      setOpenGroupId(activeGrp.id);
    }
    setMobileOpen(false);
    setHoveredGroupId(null);
  }, [location.pathname, location.search]);

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('upos_sidebar_collapse', String(next));
      return next;
    });
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const breadcrumb = useMemo(
    () => computeBreadcrumb(location.pathname, location.search, t, hasPerm),
    [location.pathname, location.search, permissions, t]
  );

  const searchEntries = useMemo(
    () => buildSearchEntries(t, isBn, hasPerm),
    [permissions, t, isBn]
  );

  const nextLang = isBn ? 'en' : 'bn';

  return (
    <div className="min-h-screen flex ss-themed-shell">
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px] z-40 lg:hidden no-print"
        />
      )}

      <AdminSidebar
        t={t}
        isBn={isBn}
        businessName={business?.name}
        businessCode={business?.business_code}
        pathname={location.pathname}
        search={location.search}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        openGroupId={openGroupId}
        hoveredGroupId={hoveredGroupId}
        hasPerm={hasPerm}
        onToggleSidebar={toggleSidebar}
        onCloseMobile={() => setMobileOpen(false)}
        onSetOpenGroupId={setOpenGroupId}
        onSetHoveredGroupId={setHoveredGroupId}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <AdminTopbar
          t={t}
          isBn={isBn}
          pathname={location.pathname}
          hasPerm={hasPerm}
          searchEntries={searchEntries}
          onOpenMobileMenu={() => setMobileOpen(true)}
          nextLang={nextLang}
          onSwitchLanguage={(lang) => void switchLanguage(lang)}
          shortcutsOpen={shortcutsOpen}
          setShortcutsOpen={setShortcutsOpen}
          paletteOpen={paletteOpen}
          setPaletteOpen={setPaletteOpen}
          theme={theme}
          applyPreset={applyPreset}
          patchTheme={patchTheme}
          resetTheme={resetTheme}
          onOpenThemeSettings={() => {
            setPaletteOpen(false);
            navigate('/business/settings?tab=system');
          }}
          userFirstName={user?.first_name}
          userPhoto={user?.profile_photo}
          onLogout={() => void handleLogout()}
        />

        <main className="flex-1 p-4 sm:p-6 ss-themed-main">
          <AdminBreadcrumb isBn={isBn} breadcrumb={breadcrumb} />
          <Outlet />
        </main>

        <footer className="no-print bg-white border-t border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>{t('app.footer')}</span>
          <div className="flex items-center gap-1">
            {FONT_SCALES.map((scale) => (
              <button
                key={scale.id}
                type="button"
                onClick={() => setFontScale(scale.id)}
                className={`px-2 py-0.5 rounded border text-[11px] font-semibold text-white transition-colors ${
                  fontScale === scale.id
                    ? 'bg-emerald-700 border-emerald-700 ring-2 ring-emerald-200'
                    : 'bg-emerald-600 border-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {scale.label}
              </button>
            ))}
          </div>
        </footer>
      </div>
    </div>
  );
}
