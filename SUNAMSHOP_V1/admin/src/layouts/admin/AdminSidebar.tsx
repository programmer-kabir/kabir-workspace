import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight, ExternalLink, LayoutDashboard, X } from 'lucide-react';
import { NAV_SECTIONS, SIDEBAR_MENU, type NavItem } from '../navigation';
import { groupContainsActiveRoute, ICONS, isRouteActive } from './layoutNavHelpers';

interface AdminSidebarProps {
  t: (k: string) => string;
  isBn: boolean;
  businessName?: string;
  businessCode?: string;
  pathname: string;
  search: string;
  collapsed: boolean;
  mobileOpen: boolean;
  openGroupId: string | null;
  hoveredGroupId: string | null;
  hasPerm: (perm?: string) => boolean;
  onToggleSidebar: () => void;
  onCloseMobile: () => void;
  onSetOpenGroupId: React.Dispatch<React.SetStateAction<string | null>>;
  onSetHoveredGroupId: React.Dispatch<React.SetStateAction<string | null>>;
}

export function AdminSidebar({
  t,
  isBn,
  businessName,
  businessCode,
  pathname,
  search,
  collapsed,
  mobileOpen,
  openGroupId,
  hoveredGroupId,
  hasPerm,
  onToggleSidebar,
  onCloseMobile,
  onSetOpenGroupId,
  onSetHoveredGroupId,
}: AdminSidebarProps) {
  const sidebarWidthClass = collapsed ? 'w-16' : 'w-64';

  const renderGroupItems = (items: NavItem[], onNavigate?: () => void) => {
    let lastSubGroup: string | undefined;
    return items.map((item) => {
      const subGroupLabel = isBn ? item.subGroup : (item.subGroupEn ?? item.subGroup);
      const showSubHeader = subGroupLabel && subGroupLabel !== lastSubGroup;
      if (subGroupLabel) lastSubGroup = subGroupLabel;
      const active = item.to ? isRouteActive(item.to, pathname, search) : false;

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
              className={`relative flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[13px] transition-colors ${
                active ? 'font-semibold shadow-xs' : 'font-medium hover:bg-slate-500/10'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  active ? 'bg-current' : 'bg-current opacity-40'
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
    <aside
      style={{
        backgroundColor: 'var(--ss-sidebar-bg)',
        color: 'var(--ss-sidebar-text)',
      }}
      className={`no-print fixed lg:sticky top-0 left-0 h-screen z-50 border-r border-slate-500/15 flex flex-col transition-all duration-200 shrink-0 ${sidebarWidthClass} ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}
    >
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
            <img
              src="/favicon.png"
              alt={businessName ?? 'SunamShop'}
              className="h-full w-full object-contain"
            />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-[15px] font-bold truncate leading-tight">
                {businessName ?? 'সুনামশপ'}
              </div>
              <div className="text-[11px] opacity-65 font-medium tracking-wide">
                {t('app.bs_code')}: {businessCode ?? 'S066'}
              </div>
            </div>
          )}
        </Link>

        <button
          type="button"
          onClick={onToggleSidebar}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label="Toggle sidebar width"
          className="hidden lg:inline-flex shrink-0 p-1 rounded-lg opacity-70 hover:opacity-100 hover:bg-slate-500/10 transition-colors"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close menu"
          className="lg:hidden p-1.5 rounded-lg opacity-75 hover:opacity-100 hover:bg-slate-500/10"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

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
                  {isBn ? sec.labelBn : sec.labelEn}
                </div>
              )}

              {sectionGroups.map((group) => {
                const visibleItems = group.items?.filter((it) => hasPerm(it.permission)) ?? [];
                const Icon = ICONS[group.icon] ?? LayoutDashboard;
                const isOpen = openGroupId === group.id;
                const isGroupActive = groupContainsActiveRoute(group, pathname, search);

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
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] transition-colors ${
                        collapsed ? 'justify-center px-2' : ''
                      } ${isGroupActive ? 'font-semibold shadow-xs' : 'font-medium hover:bg-slate-500/10'}`}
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
                    onMouseEnter={() => collapsed && onSetHoveredGroupId(group.id)}
                    onMouseLeave={() => collapsed && onSetHoveredGroupId(null)}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (collapsed) {
                          onSetHoveredGroupId((p) => (p === group.id ? null : group.id));
                        } else {
                          onSetOpenGroupId((prev) => (prev === group.id ? null : group.id));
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
                      className={`w-full flex items-center ${
                        collapsed ? 'justify-center px-2' : 'justify-between px-3'
                      } gap-2.5 py-2 rounded-xl text-[13.5px] transition-colors ${
                        isGroupActive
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

                    {!collapsed && isOpen && visibleItems.length > 0 && (
                      <div className="mt-1 ml-4 pl-2.5 border-l border-slate-500/20 space-y-0.5">
                        {renderGroupItems(visibleItems)}
                      </div>
                    )}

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
                          {renderGroupItems(visibleItems, () => onSetHoveredGroupId(null))}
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
  );
}
