import { Link } from 'react-router-dom';
import type { TFunction } from 'i18next';
import { FileText, Layers } from 'lucide-react';
import { useAuth } from '../../../lib/auth-context';
import { QUICK_LINKS } from '../../../layouts/navigation';
import { QUICK_LINK_ICONS } from './dashboardTypes';

interface DashboardQuickLinksCardProps {
  isBn: boolean;
  t: TFunction;
}

export function DashboardQuickLinksCard({ isBn, t }: DashboardQuickLinksCardProps) {
  const { permissions } = useAuth();
  const visibleLinks = QUICK_LINKS.filter((item) => {
    if (!item.permission || permissions.includes('*')) return true;
    const req = Array.isArray(item.permission) ? item.permission : [item.permission];
    return req.some((p) => permissions.includes(p));
  });

  if (visibleLinks.length === 0) {
    return null;
  }

  return (
    <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3.5">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Layers className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
          <span>{t('dashboard.quick_links')}</span>
        </h2>
        <span className="text-[11px] opacity-55 font-medium">{visibleLinks.length} shortcuts</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {visibleLinks.map((item) => {
          const Icon = QUICK_LINK_ICONS[item.icon] ?? FileText;
          return (
            <Link
              key={item.to + item.labelBn}
              to={item.to}
              className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-500/15 bg-slate-500/5 hover:bg-slate-500/10 hover:border-slate-500/30 transition-all group"
            >
              <span
                className={`w-8 h-8 rounded-lg ${item.badgeClass} flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <span className="text-xs font-medium leading-tight truncate">
                {isBn ? item.labelBn : item.labelEn}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
