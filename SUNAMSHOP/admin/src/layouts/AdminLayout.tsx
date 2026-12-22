import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Command,
  ExternalLink,
  FileText,
  Globe,
  Home,
  Landmark,
  LayoutDashboard,
  List,
  LogOut,
  Keyboard,
  Menu,
  MonitorSmartphone,
  Package,
  Palette,
  Pencil,
  Plus,
  PlusCircle,
  Receipt,
  RotateCcw,
  Search,
  Settings,
  ShoppingBag,
  ShoppingCart,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { apiRequest, getDevApiTarget, isDevMode, setDevApiTarget } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { formatBDT, formatHeaderDate } from '../lib/formatters';
import { THEME_PRESETS, useTheme, type ThemeConfig } from '../lib/theme-context';
import { ShortcutSettingsModal } from '../components/ShortcutSettingsModal';
import {
  NAV_SECTIONS,
  SETTINGS_TAB_SHORTCUTS,
  SIDEBAR_MENU,
  type NavGroup,
  type NavItem,
} from './navigation';

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  MonitorSmartphone,
  Users,
  Package,
  ShoppingBag,
  ShoppingCart,
  ArrowLeftRight,
  Wallet,
  BarChart3,
  Receipt,
  Settings,
  Landmark,
  Bell,
  BookOpen,
};

const FONT_SCALES = [
  { id: 'fs-sm', label: 'A-' },
  { id: 'fs-md', label: 'A' },
  { id: 'fs-lg', label: 'A+' },
  { id: 'fs-xl', label: 'A++' },
] as const;

const ALL_MENU_PATHS = new Set<string>();
for (const g of SIDEBAR_MENU) {
  if (g.to) ALL_MENU_PATHS.add(g.to.split('?')[0]);
  for (const it of g.items ?? []) {
    if (it.to) ALL_MENU_PATHS.add(it.to.split('?')[0]);
  }
}

function isRouteActive(targetTo: string, pathname: string, search: string): boolean {
  const [tPath, tQuery] = targetTo.split('?');
  if (tQuery) {
    if (tPath === '/contacts' && tQuery === 'type=customer') {
      return (
        (pathname === tPath && search === `?${tQuery}`) ||
        pathname === '/contacts/customers' ||
        pathname === '/contact/customers' ||
        pathname.startsWith('/customers/') ||
        (/^\/contacts\/\d+$/.test(pathname) && !search.includes('type=supplier'))
      );
    }
    if (tPath === '/contacts' && tQuery === 'type=supplier') {
      return (
        (pathname === tPath && search === `?${tQuery}`) ||
        pathname === '/contacts/suppliers' ||
        pathname === '/contact/suppliers' ||
        pathname.startsWith('/suppliers/') ||
        (/^\/contacts\/\d+$/.test(pathname) && search.includes('type=supplier'))
      );
    }
    return pathname === tPath && search === `?${tQuery}`;
  }
  if (pathname === tPath) {
    // Prevent /sells/create from highlighting when ?status=draft or ?status=quotation
    if (tPath === '/sells/create' && (search.includes('status=draft') || search.includes('status=quotation'))) {
      return false;
    }
    return true;
  }
  // Only fall back to prefix matching for dynamic detail/edit routes (e.g. /sells/12/edit),
  // never when pathname itself is an explicit sibling route in the sidebar menu.
  if (ALL_MENU_PATHS.has(pathname)) {
    return false;
  }
  return tPath !== '/home' && pathname.startsWith(`${tPath}/`);
}

function groupContainsActiveRoute(group: NavGroup, pathname: string, search: string): boolean {
  if (group.to && isRouteActive(group.to, pathname, search)) return true;
  // /pos/create has its own top-level MAIN > POS Mode entry; avoid double-highlighting Sales group header
  if (group.id === 'sales' && pathname === '/pos/create') return false;
  return Boolean(group.items?.some((it) => it.to && isRouteActive(it.to, pathname, search)));
}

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
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const notifQuery = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: () =>
      apiRequest<{
        notifications: Array<{
          id: number;
          type: string;
          title_bn: string;
          title_en: string;
          message_bn: string;
          message_en: string;
          link: string | null;
          is_read: number;
          created_at: string;
        }>;
        unread_count: number;
      }>('/notifications.php'),
    refetchInterval: 30_000,
  });

  const markNotifRead = async (id?: number) => {
    try {
      await apiRequest('/notifications.php', {
        method: 'POST',
        body: JSON.stringify(id ? { action: 'mark_read', id } : { action: 'mark_all_read' }),
      });
      await notifQuery.refetch();
    } catch {
      // ignore
    }
  };

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [liveResults, setLiveResults] = useState<
    { title: string; subtitle: string; badge: string; to: string }[]
  >([]);
  const [searchingLive, setSearchingLive] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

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

  // Auto-open the sidebar group matching the active route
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

  // Global Ctrl+K / Cmd+K focuses Navbar Search Bar; click outside or Escape closes dropdown
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        setSearchOpen(true);
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (ev.key === 'Escape') {
        setSearchOpen(false);
        setPaletteOpen(false);
        searchInputRef.current?.blur();
      }
    };
    const onClickOutside = (ev: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(ev.target as Node)) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  // Debounced live data search across products, contacts, and sales invoices
  useEffect(() => {
    const q = searchQuery.trim();
    if (!searchOpen || q.length < 2) {
      setLiveResults([]);
      setSearchingLive(false);
      return;
    }

    let cancelled = false;
    setSearchingLive(true);
    const timer = window.setTimeout(async () => {
      const hits: { title: string; subtitle: string; badge: string; to: string }[] = [];
      const tasks: Promise<void>[] = [];

      if (hasPerm('product.view') || hasPerm('pos.create') || hasPerm('sell.create')) {
        tasks.push(
          apiRequest<{ items: { product_id: number; product_name: string; sub_sku: string; sell_price_inc_tax: string }[] }>(
            `/products/search?limit=5&q=${encodeURIComponent(q)}`
          )
            .then((res) => {
              for (const p of res.items ?? []) {
                hits.push({
                  title: p.product_name,
                  subtitle: `SKU: ${p.sub_sku} · ${formatBDT(Number(p.sell_price_inc_tax || 0))}`,
                  badge: i18n.language === 'bn' ? 'পণ্য' : 'Product',
                  to: hasPerm('product.update') ? `/products/${p.product_id}/edit` : '/products',
                });
              }
            })
            .catch(() => { })
        );
      }

      if (hasPerm('customer.view') || hasPerm('pos.create') || hasPerm('sell.view')) {
        tasks.push(
          apiRequest<{ contacts: { id: number; name: string; mobile: string | null; contact_id: string }[] }>(
            `/contacts/list?type=customer&search=${encodeURIComponent(q)}`
          )
            .then((res) => {
              for (const c of (res.contacts ?? []).slice(0, 4)) {
                hits.push({
                  title: c.name,
                  subtitle: `${c.contact_id}${c.mobile ? ` · ${c.mobile}` : ''}`,
                  badge: i18n.language === 'bn' ? 'কাস্টমার' : 'Customer',
                  to: `/contacts/customers?details=${c.id}`,
                });
              }
            })
            .catch(() => { })
        );
      }

      if (hasPerm('supplier.view') || hasPerm('purchase.view')) {
        tasks.push(
          apiRequest<{ contacts: { id: number; name: string; mobile: string | null; contact_id: string }[] }>(
            `/contacts/list?type=supplier&search=${encodeURIComponent(q)}`
          )
            .then((res) => {
              for (const s of (res.contacts ?? []).slice(0, 3)) {
                hits.push({
                  title: s.name,
                  subtitle: `${s.contact_id}${s.mobile ? ` · ${s.mobile}` : ''}`,
                  badge: i18n.language === 'bn' ? 'সাপ্লায়ার' : 'Supplier',
                  to: `/contacts/suppliers?details=${s.id}`,
                });
              }
            })
            .catch(() => { })
        );
      }

      if (hasPerm('sell.view') || hasPerm('pos.view')) {
        tasks.push(
          apiRequest<{ sales: { id: number; invoice_no: string; customer_name: string; final_total: string }[] }>(
            `/sales/list?search=${encodeURIComponent(q)}`
          )
            .then((res) => {
              for (const inv of (res.sales ?? []).slice(0, 4)) {
                hits.push({
                  title: inv.invoice_no || `Sale #${inv.id}`,
                  subtitle: `${inv.customer_name} · ${formatBDT(Number(inv.final_total || 0))}`,
                  badge: i18n.language === 'bn' ? 'ইনভয়েস' : 'Invoice',
                  to: hasPerm('sell.update') ? `/sells/${inv.id}/edit` : '/sells',
                });
              }
            })
            .catch(() => { })
        );
      }

      await Promise.all(tasks);
      if (!cancelled) {
        setLiveResults(hits);
        setSearchingLive(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, searchOpen, permissions, i18n.language]);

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

  // Breadcrumb data with icons for page-level header
  const breadcrumb = useMemo(() => {
    const path = location.pathname;
    const hasDetails = new URLSearchParams(location.search).has('details');
    const isContactDetail =
      hasDetails ||
      path.startsWith('/customers/') ||
      path.startsWith('/suppliers/') ||
      /^\/contacts\/\d+$/.test(path);
    const pickLeafIcon = (target: string, fallback: React.ComponentType<{ className?: string }>) => {
      if (isContactDetail) {
        return Users;
      }
      if (path.endsWith('/edit') || /\/\d+$/.test(path)) return Pencil;
      if (target.includes('create') || path.includes('/create')) return PlusCircle;
      if (target.startsWith('/reports/')) return BarChart3;
      if (target.startsWith('/sells') || target.startsWith('/purchases') || target === '/products' || target === '/expenses' || target === '/pos') {
        return List;
      }
      return fallback;
    };

    if (path === '/home' || path === '/') {
      return {
        isDashboard: true,
        groupLabel: t('menu.dashboard'),
        groupTo: '/home',
        GroupIcon: LayoutDashboard,
        itemLabel: null as string | null,
        LeafIcon: LayoutDashboard,
      };
    }

    if (path === '/user/profile') {
      return {
        isDashboard: false,
        groupLabel: t('nav.profile'),
        groupTo: '/user/profile',
        GroupIcon: User,
        itemLabel: null as string | null,
        LeafIcon: User,
      };
    }

    if (path === '/download-app') {
      return {
        isDashboard: false,
        groupLabel: 'App',
        groupTo: null,
        GroupIcon: ExternalLink,
        itemLabel: t('menu.download_app'),
        LeafIcon: ExternalLink,
      };
    }

    for (const g of SIDEBAR_MENU) {
      const GroupIcon = ICONS[g.icon] ?? FileText;
      if (g.to && isRouteActive(g.to, path, location.search)) {
        return {
          isDashboard: g.id === 'dashboard',
          groupLabel: t(g.labelKey),
          groupTo: g.to,
          GroupIcon,
          itemLabel: null as string | null,
          LeafIcon: GroupIcon,
        };
      }
      if (g.items) {
        const match = g.items.find((it) => it.to && isRouteActive(it.to, path, location.search));
        if (match) {
          const firstPermitted = g.items.find((it) => it.to && hasPerm(it.permission))?.to ?? match.to ?? null;
          const isSubDetail = isContactDetail;
          return {
            isDashboard: false,
            groupLabel: t(g.labelKey),
            groupTo: firstPermitted,
            GroupIcon,
            itemLabel: t(match.labelKey),
            itemTo: isSubDetail && match.to ? match.to : null,
            LeafIcon: pickLeafIcon(match.to ?? path, FileText),
          };
        }
      }
    }

    // Fallback for nested setting/layout sub-routes
    const extraRoutes: { prefix: string; groupKey: string; icon: React.ComponentType<{ className?: string }>; itemLabel: string; groupTo: string }[] = [
      { prefix: '/invoice-layouts', groupKey: 'menu.settings', icon: Settings, itemLabel: t('menu.invoice_settings'), groupTo: '/invoice-schemes' },
      { prefix: '/business-location', groupKey: 'menu.settings', icon: Settings, itemLabel: t('menu.business_locations'), groupTo: '/business-location' },
    ];
    const extra = extraRoutes.find((r) => path.startsWith(r.prefix));
    if (extra) {
      return {
        isDashboard: false,
        groupLabel: t(extra.groupKey),
        groupTo: extra.groupTo,
        GroupIcon: extra.icon,
        itemLabel: extra.itemLabel,
        LeafIcon: pickLeafIcon(path, FileText),
      };
    }

    return {
      isDashboard: false,
      groupLabel: t('menu.dashboard'),
      groupTo: '/home',
      GroupIcon: LayoutDashboard,
      itemLabel: null as string | null,
      LeafIcon: FileText,
    };
  }, [location.pathname, location.search, permissions, t]);

  // Flat searchable entries for Ctrl+K Command Palette
  const searchEntries = useMemo(() => {
    const list: { title: string; subtitle: string; to?: string; href?: string }[] = [];
    for (const g of SIDEBAR_MENU) {
      if (!hasPerm(g.permission)) continue;
      if (g.to) {
        list.push({ title: t(g.labelKey), subtitle: g.to, to: g.to });
      }
      for (const it of g.items ?? []) {
        if (!hasPerm(it.permission)) continue;
        const subGroupText = isBn ? it.subGroup : (it.subGroupEn ?? it.subGroup);
        list.push({
          title: t(it.labelKey),
          subtitle: `${t(g.labelKey)}${subGroupText ? ` · ${subGroupText}` : ''}`,
          to: it.to,
          href: it.href,
        });
      }
    }
    if (hasPerm('settings.manage')) {
      for (const st of SETTINGS_TAB_SHORTCUTS) {
        list.push({
          title: st.label,
          subtitle: `ব্যবসার সেটিংস · ${st.keywords}`,
          to: `/business/settings?tab=${st.tab}`,
        });
      }
    }
    return list;
  }, [permissions, t, isBn]);

  const filteredSearchEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return searchEntries.slice(0, 10);
    return searchEntries
      .filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.subtitle.toLowerCase().includes(q) ||
          (e.to ?? '').toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [searchQuery, searchEntries]);

  const nextLang = isBn ? 'en' : 'bn';
  const sidebarWidthClass = collapsed ? 'w-16' : 'w-64';

  const renderGroupItems = (items: NavItem[], onNavigate?: () => void) => {
    let lastSubGroup: string | undefined;
    return items.map((item) => {
      const subGroupLabel = isBn ? item.subGroup : (item.subGroupEn ?? item.subGroup);
      const showSubHeader = subGroupLabel && subGroupLabel !== lastSubGroup;
      if (subGroupLabel) lastSubGroup = subGroupLabel;
      const active = item.to ? isRouteActive(item.to, location.pathname, location.search) : false;

      return (
        <React.Fragment key={(item.to ?? item.href) + item.labelKey}>
          {showSubHeader && (
            <div className="px-3 pt-2.5 pb-1 text-[10.5px] font-bold uppercase tracking-wider opacity-55">
              {subGroupLabel}
            </div>
          )}
          {item.href ? (
            <a
              href={item.href}
              target="_blank"
              rel="noreferrer"
              onClick={onNavigate}
              className="flex items-center justify-between px-3 py-1.5 rounded-lg text-[13px] font-medium hover:bg-slate-500/10 transition-colors"
            >
              <span className="truncate">{t(item.labelKey)}</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-60 shrink-0" />
            </a>
          ) : (
            <Link
              to={item.to!}
              onClick={onNavigate}
              style={
                active
                  ? {
                    backgroundColor: 'var(--ss-sidebar-active-bg)',
                    color: 'var(--ss-sidebar-active-text)',
                  }
                  : undefined
              }
              className={`relative flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[13px] transition-colors ${active
                ? 'font-semibold shadow-xs'
                : 'font-medium hover:bg-slate-500/10'
                }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${active ? 'bg-current' : 'bg-current opacity-40'
                  }`}
              />
              <span className="truncate">{t(item.labelKey)}</span>
            </Link>
          )}
        </React.Fragment>
      );
    });
  };

  return (
    <div className="min-h-screen flex ss-themed-shell">
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px] z-40 lg:hidden no-print"
        />
      )}

      {/* Left Sidebar (Modern Categorized SaaS — Option B) */}
      <aside
        style={{
          backgroundColor: 'var(--ss-sidebar-bg)',
          color: 'var(--ss-sidebar-text)',
        }}
        className={`no-print fixed lg:sticky top-0 left-0 h-screen z-50 border-r border-slate-500/15 flex flex-col transition-all duration-200 shrink-0 ${sidebarWidthClass} ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
      >
        {/* Brand Header */}
        <div
          className={`h-16 flex items-center justify-between border-b border-slate-500/15 shrink-0 ${
            collapsed ? 'px-1.5 gap-0.5' : 'px-3.5 gap-2'
          }`}
        >
          <Link to="/home" className="flex items-center gap-2.5 min-w-0">
            <div
              className={`rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-xs ring-1 ring-black/10 overflow-hidden ${
                collapsed ? 'h-7 w-7' : 'h-9 w-9'
              }`}
            >
              <img src="/favicon.png" alt={business?.name ?? 'SunamShop'} className="h-full w-full object-contain" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-[15px] font-bold truncate leading-tight">
                  {business?.name ?? 'সুনামশপ'}
                </div>
                <div className="text-[11px] opacity-65 font-medium tracking-wide">
                  {t('app.bs_code')}: {business?.business_code ?? 'S066'}
                </div>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={toggleSidebar}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label="Toggle sidebar width"
            className="hidden lg:inline-flex shrink-0 p-1 rounded-lg opacity-70 hover:opacity-100 hover:bg-slate-500/10 transition-colors"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
            className="lg:hidden p-1.5 rounded-lg opacity-75 hover:opacity-100 hover:bg-slate-500/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Categorized Navigation */}
        <nav className="flex-1 overflow-y-auto ss-sidebar-scroll py-3 px-2.5 space-y-4">
          {NAV_SECTIONS.map((sec) => {
            const sectionGroups = SIDEBAR_MENU.filter((g) => {
              if (g.section !== sec.id) return false;
              if (!hasPerm(g.permission)) return false;
              if (g.items) {
                return g.items.some((it) => hasPerm(it.permission));
              }
              return true;
            });

            if (sectionGroups.length === 0) return null;

            return (
              <div key={sec.id} className="space-y-1">
                {!collapsed && (
                  <div className="px-3 pb-1 text-[10.5px] font-bold uppercase tracking-widest opacity-55">
                    {i18n.language === 'bn' ? sec.labelBn : sec.labelEn}
                  </div>
                )}

                {sectionGroups.map((group) => {
                  const visibleItems = group.items?.filter((it) => hasPerm(it.permission)) ?? [];
                  const Icon = ICONS[group.icon] ?? LayoutDashboard;
                  const isOpen = openGroupId === group.id;
                  const isGroupActive = groupContainsActiveRoute(group, location.pathname, location.search);

                  if (group.to && !group.items) {
                    return (
                      <Link
                        key={group.id}
                        to={group.to}
                        title={collapsed ? t(group.labelKey) : undefined}
                        style={
                          isGroupActive
                            ? {
                              backgroundColor: 'var(--ss-sidebar-active-bg)',
                              color: 'var(--ss-sidebar-active-text)',
                            }
                            : undefined
                        }
                        className={`flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] transition-colors ${collapsed ? 'justify-center px-2' : ''
                          } ${isGroupActive
                            ? 'font-semibold shadow-xs'
                            : 'font-medium hover:bg-slate-500/10'
                          }`}
                      >
                        <Icon className="w-[18px] h-[18px] shrink-0" />
                        {!collapsed && <span className="truncate">{t(group.labelKey)}</span>}
                      </Link>
                    );
                  }

                  return (
                    <div
                      key={group.id}
                      className="relative"
                      onMouseEnter={() => collapsed && setHoveredGroupId(group.id)}
                      onMouseLeave={() => collapsed && setHoveredGroupId(null)}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (collapsed) {
                            setHoveredGroupId((p) => (p === group.id ? null : group.id));
                          } else {
                            setOpenGroupId((prev) => (prev === group.id ? null : group.id));
                          }
                        }}
                        title={collapsed ? t(group.labelKey) : undefined}
                        style={
                          isGroupActive && (collapsed || !isOpen)
                            ? {
                              backgroundColor: 'var(--ss-sidebar-active-bg)',
                              color: 'var(--ss-sidebar-active-text)',
                            }
                            : undefined
                        }
                        className={`w-full flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-3'
                          } gap-2.5 py-2 rounded-xl text-[13.5px] transition-colors ${isGroupActive
                            ? 'font-semibold bg-slate-500/10'
                            : 'font-medium hover:bg-slate-500/10'
                          }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon className="w-[18px] h-[18px] shrink-0" />
                          {!collapsed && <span className="truncate">{t(group.labelKey)}</span>}
                        </span>
                        {!collapsed &&
                          (isOpen ? (
                            <ChevronDown className="w-4 h-4 opacity-60 shrink-0" />
                          ) : (
                            <ChevronRight className="w-4 h-4 opacity-60 shrink-0" />
                          ))}
                      </button>

                      {/* Expanded inline submenu */}
                      {!collapsed && isOpen && visibleItems.length > 0 && (
                        <div className="mt-1 ml-4 pl-2.5 border-l border-slate-500/20 space-y-0.5">
                          {renderGroupItems(visibleItems)}
                        </div>
                      )}

                      {/* Collapsed Mini-Sidebar Hover Flyout Card */}
                      {collapsed && hoveredGroupId === group.id && visibleItems.length > 0 && (
                        <div
                          style={{
                            backgroundColor: 'var(--ss-sidebar-bg)',
                            color: 'var(--ss-sidebar-text)',
                          }}
                          className="hidden lg:block absolute left-full top-0 ml-1.5 w-60 max-h-96 overflow-y-auto ss-sidebar-scroll rounded-xl border border-slate-500/20 shadow-xl p-2 z-50"
                        >
                          <div className="px-3 py-1.5 text-[13px] font-bold border-b border-slate-500/15 mb-1">
                            {t(group.labelKey)}
                          </div>
                          <div className="space-y-0.5">
                            {renderGroupItems(visibleItems, () => setHoveredGroupId(null))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Modern Topbar */}
        <header
          style={{
            backgroundColor: 'var(--ss-topbar-bg)',
            color: 'var(--ss-topbar-text)',
          }}
          className="no-print h-16 border-b border-slate-500/15 px-4 sm:px-6 flex items-center justify-between gap-4 shadow-2xs sticky top-0 z-30"
        >
          {/* Left: Mobile trigger + Prominent Global Search */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-xl hover:bg-slate-500/10"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global Navbar Search Bar */}
            <div ref={searchBoxRef} className="relative flex-1 max-w-lg">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                name="global_navbar_search"
                aria-label={isBn ? 'যেকোনো কিছু খুঁজুন' : 'Search anything'}
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (liveResults[0]) {
                      setSearchOpen(false);
                      navigate(liveResults[0].to);
                    } else if (filteredSearchEntries[0]) {
                      const hit = filteredSearchEntries[0];
                      setSearchOpen(false);
                      if (hit.to) navigate(hit.to);
                      else if (hit.href) window.open(hit.href, '_blank', 'noreferrer');
                    }
                  }
                }}
                placeholder={
                  isBn
                    ? 'খুঁজুন — পণ্য, কাস্টমার, ইনভয়েস, বা মেনু...'
                    : 'Search products, customers, invoices, or menus...'
                }
                className="w-full pl-9 pr-14 py-2 text-[13px] border border-slate-200 rounded-xl bg-slate-50/90 focus:bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-medium text-slate-400 absolute right-2.5 top-2 pointer-events-none">
                  <Command className="w-2.5 h-2.5" />K
                </kbd>
              )}

              {searchOpen && (
                <div className="absolute left-0 right-0 sm:w-[26rem] mt-2 bg-white text-slate-800 rounded-xl border border-slate-200 shadow-2xl max-h-96 overflow-y-auto z-50 divide-y divide-slate-100">
                  {searchingLive && (
                    <div className="px-3.5 py-2.5 text-xs text-slate-400">
                      {isBn
                        ? 'পণ্য, কাস্টমার ও ইনভয়েস খোঁজা হচ্ছে...'
                        : 'Searching products, customers & invoices...'}
                    </div>
                  )}

                  {liveResults.length > 0 && (
                    <div>
                      <div className="px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50">
                        {isBn
                          ? 'ডাটাবেস ফলাফল (পণ্য / কন্টাক্ট / ইনভয়েস)'
                          : 'Database Results (Products / Contacts / Invoices)'}
                      </div>
                      {liveResults.map((r, i) => (
                        <button
                          key={`live-${i}`}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(r.to);
                          }}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-sky-50 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-800 truncate">{r.title}</div>
                            <div className="text-[11px] text-slate-500 truncate">{r.subtitle}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-semibold shrink-0">
                            {r.badge}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div>
                    <div className="px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50">
                      {isBn ? 'মেনু, রিপোর্ট ও সেটিংস' : 'Menus, Reports & Settings'}
                    </div>
                    {filteredSearchEntries.length === 0 && liveResults.length === 0 && !searchingLive ? (
                      <div className="py-6 text-center text-xs text-slate-400">
                        {isBn ? 'কোনো মিল পাওয়া যায়নি।' : 'No matching results found.'}
                      </div>
                    ) : (
                      filteredSearchEntries.map((item, idx) => (
                        <button
                          key={`nav-${idx}`}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            if (item.to) navigate(item.to);
                            else if (item.href) window.open(item.href, '_blank', 'noreferrer');
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-sky-50 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-800 truncate">{item.title}</div>
                            <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Refined Action Pills + Divider + Utility Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:flex items-center gap-1.5">
              {hasPerm('expense.manage') && (
                <Link
                  to="/expenses/create"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('nav.expenses')}</span>
                </Link>
              )}
              {hasPerm('purchase.create') && (
                <Link
                  to="/purchases/create"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('nav.purchases')}</span>
                </Link>
              )}
              {hasPerm('pos.create') && (
                <Link
                  to="/pos/create"
                  style={{
                    backgroundColor: 'var(--ss-accent)',
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg hover:brightness-110 text-white text-xs font-semibold shadow-xs transition-all"
                >
                  <MonitorSmartphone className="w-3.5 h-3.5" />
                  <span>{t('nav.create_invoice')}</span>
                </Link>
              )}
              {location.pathname.startsWith('/pos') && (
                <Link
                  to="/pos/create?close_register=1"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs"
                >
                  {t('nav.close_register')}
                </Link>
              )}
            </div>

            <div className="hidden md:block h-5 w-px bg-slate-200 mx-0.5" />

            <span className="hidden 2xl:inline-flex items-center gap-1.5 text-xs bg-slate-100/90 text-slate-700 border border-slate-200/80 px-2.5 py-1.5 rounded-lg font-medium">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              {formatHeaderDate()}
            </span>

            {isDevMode && (
              <div
                title="Switch API Server (Dev Only)"
                className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/90 p-0.5 text-[11px] font-bold"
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
              onClick={() => void switchLanguage(nextLang)}
              title="Switch Language"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/90 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-slate-500" />
              <span>{t('app.switch_lang')}</span>
            </button>

            {/* Notifications Bell */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((p) => !p)}
                title={isBn ? 'নোটিফিকেশন' : 'Notifications'}
                aria-label={isBn ? 'নোটিফিকেশন' : 'Notifications'}
                className="relative p-2 rounded-lg border border-slate-200 bg-slate-50/90 hover:bg-slate-100 text-slate-600 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {(notifQuery.data?.unread_count ?? 0) > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
                    {notifQuery.data?.unread_count}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                    <span className="text-xs font-extrabold text-slate-800">
                      {isBn ? 'নোটিফিকেশন' : 'Notifications'}
                    </span>
                    {(notifQuery.data?.unread_count ?? 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => void markNotifRead()}
                        className="text-[11px] font-bold text-indigo-600 hover:underline"
                      >
                        {isBn ? 'সব পঠিত করুন' : 'Mark all read'}
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {(notifQuery.data?.notifications ?? []).length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        {isBn ? 'কোনো নোটিফিকেশন নেই' : 'No notifications'}
                      </div>
                    ) : (
                      (notifQuery.data?.notifications ?? []).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.is_read) void markNotifRead(n.id);
                            setNotifOpen(false);
                            if (n.link) navigate(n.link);
                          }}
                          className={`w-full px-4 py-3 text-left transition hover:bg-slate-50 ${
                            n.is_read === 0 ? 'bg-indigo-50/40' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              {isBn ? n.title_bn : n.title_en}
                            </span>
                            {n.is_read === 0 && (
                              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-indigo-600" />
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {isBn ? n.message_bn : n.message_en}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Guides Quick Link */}
            <Link
              to="/user-guides"
              title={isBn ? 'ইউজার গাইড' : 'User Guides'}
              aria-label={isBn ? 'ইউজার গাইড' : 'User Guides'}
              className="p-2 rounded-lg border border-indigo-200 bg-indigo-50/90 hover:bg-indigo-100 text-indigo-700 transition-colors"
            >
              <BookOpen className="w-4 h-4" />
            </Link>

            {/* Keyboard Shortcuts Button */}
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              title="Keyboard Shortcuts"
              aria-label="Keyboard Shortcuts"
              className="p-2 rounded-lg border border-slate-200 bg-slate-50/90 hover:bg-slate-100 text-slate-700 transition-colors"
            >
              <Keyboard className="w-4 h-4" />
            </button>

            <ShortcutSettingsModal
              open={shortcutsOpen}
              onClose={() => setShortcutsOpen(false)}
            />

            {/* Live Theme Customizer Button */}
            <div className="relative">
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
                  onOpenSettings={() => {
                    setPaletteOpen(false);
                    navigate('/business/settings?tab=system');
                  }}
                />
              )}
            </div>

            <Link
              to="/user/profile"
              title={`${user?.first_name ?? 'Admin'} (${t('nav.profile')})`}
              aria-label={t('nav.profile')}
              className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50/90 hover:bg-slate-100 text-slate-700 text-xs font-medium transition-colors"
            >
              {user?.profile_photo ? (
                <img
                  src={`/${user.profile_photo}`}
                  alt={user.first_name}
                  className="w-5 h-5 rounded-full object-cover"
                />
              ) : (
                <User className="w-4 h-4" />
              )}
              <span className="hidden xl:inline max-w-[90px] truncate font-semibold">
                {user?.first_name ?? 'Admin'}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => void handleLogout()}
              title={t('nav.sign_out')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50/80 hover:bg-rose-100 text-rose-600 text-xs font-semibold transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('nav.sign_out')}</span>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 ss-themed-main">
          {/* Page-Start Breadcrumb with Icons (borderless) */}
          <nav
            aria-label="Breadcrumb"
            className="no-print mb-3.5 flex items-center flex-wrap text-[13px]"
          >
            <Link
              to="/home"
              className="inline-flex items-center gap-1 px-1 py-0.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-500/10 font-medium transition-colors"
            >
              <Home className="w-3.5 h-3.5" style={{ color: 'var(--ss-accent)' }} />
              <span>{isBn ? 'হোম' : 'Home'}</span>
            </Link>

            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />

            {breadcrumb.itemLabel ? (
              <>
                {breadcrumb.groupTo ? (
                  <Link
                    to={breadcrumb.groupTo}
                    className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-500/10 font-medium transition-colors"
                  >
                    <breadcrumb.GroupIcon className="w-3.5 h-3.5 opacity-80" />
                    <span>{breadcrumb.groupLabel}</span>
                  </Link>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 text-slate-500 font-medium">
                    <breadcrumb.GroupIcon className="w-3.5 h-3.5 opacity-80" />
                    <span>{breadcrumb.groupLabel}</span>
                  </span>
                )}

                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />

                {'itemTo' in breadcrumb && breadcrumb.itemTo ? (
                  <Link
                    to={breadcrumb.itemTo}
                    style={{ color: 'var(--ss-text-primary)' }}
                    className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-md hover:bg-slate-500/10 font-semibold transition-colors"
                  >
                    <breadcrumb.LeafIcon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ss-accent)' }} />
                    <span>{breadcrumb.itemLabel}</span>
                  </Link>
                ) : (
                  <span
                    style={{ color: 'var(--ss-text-primary)' }}
                    className="inline-flex items-center gap-1.5 px-1.5 py-0.5 font-semibold"
                  >
                    <breadcrumb.LeafIcon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ss-accent)' }} />
                    <span>{breadcrumb.itemLabel}</span>
                  </span>
                )}
              </>
            ) : (
              <span
                style={{ color: 'var(--ss-text-primary)' }}
                className="inline-flex items-center gap-1.5 px-1.5 py-0.5 font-semibold"
              >
                <breadcrumb.GroupIcon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ss-accent)' }} />
                <span>{breadcrumb.groupLabel}</span>
              </span>
            )}
          </nav>

          <Outlet />
        </main>

        {/* Footer with 4 Font-Size Controls */}
        <footer className="no-print bg-white border-t border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>{t('app.footer')}</span>
          <div className="flex items-center gap-1">
            {FONT_SCALES.map((scale) => (
              <button
                key={scale.id}
                type="button"
                onClick={() => setFontScale(scale.id)}
                className={`px-2 py-0.5 rounded border text-[11px] font-semibold text-white transition-colors ${fontScale === scale.id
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

function ThemeQuickPopover({
  theme,
  applyPreset,
  patchTheme,
  resetTheme,
  onClose,
  onOpenSettings,
}: {
  theme: ThemeConfig;
  applyPreset: (k: string) => void;
  patchTheme: (p: Partial<ThemeConfig>) => void;
  resetTheme: () => void;
  onClose: () => void;
  onOpenSettings: () => void;
}) {
  const colorFields: [keyof ThemeConfig, string][] = [
    ['sidebarBg', 'Sidebar ব্যাকগ্রাউন্ড'],
    ['sidebarText', 'Sidebar টেক্সট'],
    ['sidebarActiveBg', 'Sidebar অ্যাক্টিভ'],
    ['topbarBg', 'Topbar ব্যাকগ্রাউন্ড'],
    ['layoutBg', 'লেআউট ব্যাকগ্রাউন্ড'],
    ['cardBg', 'কার্ড ব্যাকগ্রাউন্ড'],
    ['textPrimary', 'মূল টেক্সট কালার'],
  ];

  return (
    <div className="absolute right-0 mt-2 w-72 bg-white text-slate-800 rounded-xl border border-slate-200 shadow-2xl p-3.5 z-50 space-y-3 text-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <span className="font-bold text-slate-800">লাইভ থিম প্রিভিউ</span>
        <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {Object.entries(THEME_PRESETS).map(([key, p]) => (
          <button
            key={key}
            type="button"
            onClick={() => applyPreset(key)}
            className={`px-2 py-1.5 rounded-lg border text-left font-medium flex items-center gap-1.5 ${theme.preset === key
              ? 'border-blue-600 bg-blue-50 text-blue-700'
              : 'border-slate-200 hover:bg-slate-50'
              }`}
          >
            <span
              style={{ backgroundColor: p.config.sidebarBg }}
              className="w-3 h-3 rounded-full border border-slate-300 shrink-0"
            />
            <span className="truncate text-[11px]">{p.label}</span>
          </button>
        ))}
      </div>

      <div className="space-y-1.5 border-t border-slate-100 pt-2">
        {colorFields.map(([field, label]) => (
          <label key={field} className="flex items-center justify-between gap-2">
            <span className="text-slate-600">{label}</span>
            <input
              type="color"
              value={String(theme[field])}
              onChange={(e) => patchTheme({ [field]: e.target.value })}
              className="w-7 h-5 p-0 border border-slate-300 rounded cursor-pointer"
            />
          </label>
        ))}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={resetTheme}
          className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"
        >
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold"
        >
          Settings-এ সেভ করুন
        </button>
      </div>
    </div>
  );
}
