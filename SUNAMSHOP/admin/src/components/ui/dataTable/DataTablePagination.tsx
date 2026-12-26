import { useTranslation } from 'react-i18next';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';

function buildPageItems(
  current: number,
  total: number
): Array<number | 'ellipsis-left' | 'ellipsis-right'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages: Array<number | 'ellipsis-left' | 'ellipsis-right'> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push('ellipsis-left');
  for (let p = left; p <= right; p += 1) {
    pages.push(p);
  }
  if (right < total - 1) pages.push('ellipsis-right');
  pages.push(total);
  return pages;
}

export function DataTablePagination({
  total,
  page,
  pageSize,
  onPageChange,
}: {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
}) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const totalPages = pageSize <= 0 ? 1 : Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const from = total === 0 ? 0 : pageSize <= 0 ? 1 : (safePage - 1) * pageSize + 1;
  const to = total === 0 ? 0 : pageSize <= 0 ? total : Math.min(total, safePage * pageSize);
  const pageItems = buildPageItems(safePage, totalPages);

  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-3 pt-3 text-xs">
      <div className="flex items-center gap-2 opacity-75 ss-num">
        <span>
          {isBn
            ? `মোট ${total}টির মধ্যে ${from}–${to} দেখানো হচ্ছে`
            : `Showing ${from} to ${to} of ${total} entries`}
        </span>
        {totalPages > 1 && (
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-slate-500/10 text-[11px] font-semibold">
            {isBn ? `পৃষ্ঠা ${safePage} / ${totalPages}` : `Page ${safePage} / ${totalPages}`}
          </span>
        )}
      </div>

      {totalPages > 1 && (
      <nav
        aria-label={isBn ? 'টেবিল পেজিনেশন' : 'Table pagination'}
        className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-500/8 border border-slate-500/15"
      >
        <button
          type="button"
          title={isBn ? 'প্রথম পৃষ্ঠা' : 'First page'}
          aria-label={isBn ? 'প্রথম পৃষ্ঠা' : 'First page'}
          disabled={safePage <= 1}
          onClick={() => onPageChange(1)}
          className="inline-flex items-center justify-center w-7 h-7 rounded-md hover:bg-slate-500/12 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <ChevronsLeft className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          title={isBn ? 'আগের পৃষ্ঠা' : 'Previous page'}
          aria-label={isBn ? 'আগের পৃষ্ঠা' : 'Previous page'}
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="inline-flex items-center gap-1 h-7 px-2 rounded-md hover:bg-slate-500/12 disabled:opacity-35 disabled:pointer-events-none font-medium transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{isBn ? 'আগের' : 'Prev'}</span>
        </button>

        <div className="flex items-center gap-1 px-0.5">
          {pageItems.map((item) => {
            if (typeof item !== 'number') {
              return (
                <span
                  key={item}
                  className="inline-flex items-center justify-center w-7 h-8 text-xs opacity-45 select-none"
                >
                  ...
                </span>
              );
            }
            const isActive = item === safePage;
            return (
              <button
                key={item}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onPageChange(item)}
                style={
                  isActive
                    ? {
                        backgroundColor: 'var(--ss-accent)',
                        color: 'var(--ss-sidebar-active-text)',
                      }
                    : undefined
                }
                className={`inline-flex items-center justify-center min-w-8 h-8 px-2 rounded-lg text-xs font-semibold ss-num transition-all cursor-pointer ${
                  isActive
                    ? 'shadow-sm'
                    : 'hover:bg-slate-500/12 opacity-80 hover:opacity-100'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          title={isBn ? 'পরের পৃষ্ঠা' : 'Next page'}
          aria-label={isBn ? 'পরের পৃষ্ঠা' : 'Next page'}
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg hover:bg-slate-500/12 disabled:opacity-35 disabled:pointer-events-none font-medium transition-colors cursor-pointer"
        >
          <span className="hidden sm:inline">{isBn ? 'পরের' : 'Next'}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          title={isBn ? 'শেষ পৃষ্ঠা' : 'Last page'}
          aria-label={isBn ? 'শেষ পৃষ্ঠা' : 'Last page'}
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(totalPages)}
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg hover:bg-slate-500/12 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <ChevronsRight className="w-3.5 h-3.5" />
        </button>
      </nav>
      )}
    </div>
  );
}
