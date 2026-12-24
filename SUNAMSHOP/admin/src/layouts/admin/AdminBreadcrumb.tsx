import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import type { computeBreadcrumb } from './layoutNavHelpers';

type BreadcrumbData = ReturnType<typeof computeBreadcrumb>;

export function AdminBreadcrumb({
  isBn,
  breadcrumb,
}: {
  isBn: boolean;
  breadcrumb: BreadcrumbData;
}) {
  return (
    <nav aria-label="Breadcrumb" className="no-print mb-3.5 flex items-center flex-wrap text-[13px]">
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
  );
}
