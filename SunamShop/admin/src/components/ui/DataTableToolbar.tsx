import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
} from 'lucide-react';
import { usePermission } from '../../lib/permissions';
import { SelectField } from './SelectField';

export interface TableColumnDef {
  key: string;
  label: string;
}

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportRowsToExcel(filename: string, headers: string[], rows: (string | number)[][]) {
  const escHtml = (v: string | number) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const headHtml = `<tr>${headers.map((h) => `<th>${escHtml(h)}</th>`).join('')}</tr>`;
  const bodyHtml = rows
    .map((r) => `<tr>${r.map((c) => `<td>${escHtml(c)}</td>`).join('')}</tr>`)
    .join('');
  const html = `\uFEFF<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8" /></head><body><table border="1">${headHtml}${bodyHtml}</table></body></html>`;
  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xls') ? filename : filename.replace(/\.csv$/i, '') + '.xls';
  a.click();
  URL.revokeObjectURL(url);
}

export function exportRowsToPdf(title: string, headers: string[], rows: (string | number)[][]) {
  const escHtml = (v: string | number) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const win = window.open('', '_blank', 'width=1024,height=720');
  if (!win) {
    window.print();
    return;
  }
  const headHtml = `<tr>${headers.map((h) => `<th>${escHtml(h)}</th>`).join('')}</tr>`;
  const bodyHtml = rows
    .map((r) => `<tr>${r.map((c) => `<td>${escHtml(c)}</td>`).join('')}</tr>`)
    .join('');
  win.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>${escHtml(title)}</title>
    <style>body{font-family:system-ui,sans-serif;padding:16px;font-size:11px}h2{margin:0 0 12px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd5e1;padding:5px 7px;text-align:left}th{background:#f1f5f9}@media print{@page{size:landscape}}</style>
    </head><body><h2>${escHtml(title)}</h2><table><thead>${headHtml}</thead><tbody>${bodyHtml}</tbody></table></body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 150);
}

export function useDataTableState(defaultPageSize = 25) {
  const [pageSize, setPageSize] = useState<number>(defaultPageSize);
  const [page, setPage] = useState<number>(1);
  const [hiddenCols, setHiddenCols] = useState<string[]>([]);

  const updatePageSize = (nextSize: number) => {
    setPageSize(nextSize);
    setPage(1);
  };

  const toggleColumn = (key: string) => {
    setHiddenCols((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const isColVisible = (key: string) => !hiddenCols.includes(key);

  const paginateRows = <T,>(allRows: T[]): T[] => {
    if (pageSize <= 0) return allRows;
    const totalPages = Math.max(1, Math.ceil(allRows.length / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    return allRows.slice(start, start + pageSize);
  };

  return {
    pageSize,
    setPageSize: updatePageSize,
    page,
    setPage,
    hiddenCols,
    toggleColumn,
    isColVisible,
    paginateRows,
  };
}

function buildPageItems(current: number, total: number): Array<number | 'ellipsis-left' | 'ellipsis-right'> {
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

      <nav
        aria-label={isBn ? 'টেবিল পেজিনেশন' : 'Table pagination'}
        className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/15"
      >
        <button
          type="button"
          title={isBn ? 'প্রথম পৃষ্ঠা' : 'First page'}
          aria-label={isBn ? 'প্রথম পৃষ্ঠা' : 'First page'}
          disabled={safePage <= 1}
          onClick={() => onPageChange(1)}
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg hover:bg-slate-500/12 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <ChevronsLeft className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          title={isBn ? 'আগের পৃষ্ঠা' : 'Previous page'}
          aria-label={isBn ? 'আগের পৃষ্ঠা' : 'Previous page'}
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg hover:bg-slate-500/12 disabled:opacity-35 disabled:pointer-events-none font-medium transition-colors cursor-pointer"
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
    </div>
  );
}

export function DataTableToolbar({
  search,
  onSearchChange,
  onExportCsv,
  onExportExcel,
  onExportPdf,
  exportConfig,
  pageSize,
  onPageSizeChange,
  columns,
  hiddenColumns = [],
  onToggleColumn,
  searchPlaceholder,
}: {
  search: string;
  onSearchChange: (val: string) => void;
  onExportCsv?: () => void;
  onExportExcel?: () => void;
  onExportPdf?: () => void;
  exportConfig?: {
    filename: string;
    title?: string;
    headers: string[];
    rows: (string | number)[][];
  };
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  columns?: TableColumnDef[];
  hiddenColumns?: string[];
  onToggleColumn?: (key: string) => void;
  searchPlaceholder?: string;
}) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const resolvedPlaceholder = searchPlaceholder ?? (isBn ? 'খুঁজুন...' : 'Search table...');
  const canExport = usePermission('export.buttons');
  const [colsOpen, setColsOpen] = useState(false);

  const handleCsv = onExportCsv ?? (exportConfig ? () => exportRowsToCsv(`${exportConfig.filename}.csv`, exportConfig.headers, exportConfig.rows) : undefined);
  const handleExcel = onExportExcel ?? (exportConfig ? () => exportRowsToExcel(`${exportConfig.filename}.xls`, exportConfig.headers, exportConfig.rows) : undefined);
  const handlePdf = onExportPdf ?? (exportConfig ? () => exportRowsToPdf(exportConfig.title ?? exportConfig.filename, exportConfig.headers, exportConfig.rows) : undefined);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 no-print">
      <div className="flex flex-wrap items-center gap-2">
        {onPageSizeChange && pageSize !== undefined && (
          <div className="inline-flex items-center gap-1.5 text-xs opacity-90">
            <span className="opacity-75">{isBn ? 'দেখান' : 'Show'}</span>
            <div className="w-20">
              <SelectField
                ariaLabel="Show entries"
                size="sm"
                searchable={false}
                value={pageSize}
                onChange={(val) => onPageSizeChange(Number(val))}
                options={[
                  { value: 25, label: '25' },
                  { value: 50, label: '50' },
                  { value: 100, label: '100' },
                  { value: 500, label: '500' },
                  { value: 1000, label: '1000' },
                  { value: -1, label: isBn ? 'সব' : 'All' },
                ]}
              />
            </div>
            <span className="opacity-75">{isBn ? 'এন্ট্রি' : 'entries'}</span>
          </div>
        )}

        {canExport && (
          <div className="flex flex-wrap items-center gap-1.5">
            {handleCsv && (
              <button
                type="button"
                onClick={handleCsv}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/12 text-xs font-medium transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 opacity-75" />
                <span>CSV</span>
              </button>
            )}
            {handleExcel && (
              <button
                type="button"
                onClick={handleExcel}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/12 text-xs font-medium transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Excel</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/12 text-xs font-medium transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 opacity-75" />
              <span>Print</span>
            </button>
            {columns && columns.length > 0 && onToggleColumn && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setColsOpen((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/12 text-xs font-medium transition-colors cursor-pointer"
                >
                  <Columns className="w-3.5 h-3.5 opacity-75" />
                  <span>{isBn ? 'কলাম' : 'Columns'}</span>
                </button>
                {colsOpen && (
                  <div
                    onMouseLeave={() => setColsOpen(false)}
                    style={{ backgroundColor: 'var(--ss-card-bg)' }}
                    className="absolute left-0 mt-1.5 w-56 max-h-64 overflow-y-auto ss-thin-scroll border border-slate-500/20 rounded-xl shadow-xl p-2 z-40 space-y-0.5 text-xs"
                  >
                    {columns.map((c) => (
                      <label
                        key={c.key}
                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-500/10 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={!hiddenColumns.includes(c.key)}
                          onChange={() => onToggleColumn(c.key)}
                        />
                        <span className="truncate">{c.label}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}
            {handlePdf && (
              <button
                type="button"
                onClick={handlePdf}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/12 text-xs font-medium transition-colors cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-rose-600" />
                <span>PDF</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="relative ml-auto w-full sm:w-64">
        <Search className="w-3.5 h-3.5 opacity-45 absolute left-3 top-2.5 pointer-events-none" />
        <input
          type="text"
          name="table_search"
          aria-label={resolvedPlaceholder}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={resolvedPlaceholder}
          className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-500/20 rounded-xl bg-slate-500/5 focus:bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/35"
        />
      </div>
    </div>
  );
}
