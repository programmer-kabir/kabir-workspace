import React from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  BookOpen,
  Coins,
  FileText,
  Landmark,
  LayoutDashboard,
  List,
  MonitorSmartphone,
  Package,
  Pencil,
  PlusCircle,
  Receipt,
  Settings,
  ShoppingBag,
  ShoppingCart,
  User,
  Users,
  Wallet,
  ExternalLink,
} from 'lucide-react';
import { SETTINGS_TAB_SHORTCUTS, SIDEBAR_MENU, type NavGroup } from '../navigation';

export const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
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
  Coins,
};

export const FONT_SCALES = [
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

export function isRouteActive(targetTo: string, pathname: string, search: string): boolean {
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
    if (
      tPath === '/sells/create' &&
      (search.includes('status=draft') || search.includes('status=quotation'))
    ) {
      return false;
    }
    return true;
  }
  if (ALL_MENU_PATHS.has(pathname)) {
    return false;
  }
  return tPath !== '/home' && pathname.startsWith(`${tPath}/`);
}

export function groupContainsActiveRoute(
  group: NavGroup,
  pathname: string,
  search: string
): boolean {
  if (group.to && isRouteActive(group.to, pathname, search)) return true;
  if (group.id === 'sales' && pathname === '/pos/create') return false;
  return Boolean(group.items?.some((it) => it.to && isRouteActive(it.to, pathname, search)));
}

export function computeBreadcrumb(
  path: string,
  search: string,
  t: (k: string) => string,
  hasPerm: (p?: string) => boolean
) {
  const hasDetails = new URLSearchParams(search).has('details');
  const isContactDetail =
    hasDetails ||
    path.startsWith('/customers/') ||
    path.startsWith('/suppliers/') ||
    /^\/contacts\/\d+$/.test(path);

  const pickLeafIcon = (
    target: string,
    fallback: React.ComponentType<{ className?: string }>
  ) => {
    if (isContactDetail) return Users;
    if (path.endsWith('/edit') || /\/\d+$/.test(path)) return Pencil;
    if (target.includes('create') || path.includes('/create')) return PlusCircle;
    if (target.startsWith('/reports/')) return BarChart3;
    if (
      target.startsWith('/sells') ||
      target.startsWith('/purchases') ||
      target === '/products' ||
      target === '/expenses' ||
      target === '/pos'
    ) {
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
    if (g.to && isRouteActive(g.to, path, search)) {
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
      const match = g.items.find((it) => it.to && isRouteActive(it.to, path, search));
      if (match) {
        const firstPermitted =
          g.items.find((it) => it.to && hasPerm(it.permission))?.to ?? match.to ?? null;
        return {
          isDashboard: false,
          groupLabel: t(g.labelKey),
          groupTo: firstPermitted,
          GroupIcon,
          itemLabel: t(match.labelKey),
          itemTo: isContactDetail && match.to ? match.to : null,
          LeafIcon: pickLeafIcon(match.to ?? path, FileText),
        };
      }
    }
  }

  const extraRoutes: {
    prefix: string;
    groupKey: string;
    icon: React.ComponentType<{ className?: string }>;
    itemLabel: string;
    groupTo: string;
  }[] = [
    {
      prefix: '/invoice-layouts',
      groupKey: 'menu.settings',
      icon: Settings,
      itemLabel: t('menu.invoice_settings'),
      groupTo: '/invoice-schemes',
    },
    {
      prefix: '/business-location',
      groupKey: 'menu.settings',
      icon: Settings,
      itemLabel: t('menu.business_locations'),
      groupTo: '/business-location',
    },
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
}

export function buildSearchEntries(
  t: (k: string) => string,
  isBn: boolean,
  hasPerm: (p?: string) => boolean
) {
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
}
