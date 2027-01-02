import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Columns,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
} from 'lucide-react';
import { usePermission } from '../../lib/permissions';
import { SelectField } from './SelectField';
import {
  exportRowsToCsv,
  exportRowsToExcel,
  exportRowsToPdf,
  useDataTableState,
  type TableColumnDef,
} from './dataTable/tableExportUtils';
import { DataTablePagination } from './dataTable/DataTablePagination';

export {
  DataTablePagination,
  exportRowsToCsv,
  exportRowsToExcel,
  exportRowsToPdf,
  useDataTableState,
  type TableColumnDef,
};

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

  const handleCsv =
    onExportCsv ??
    (exportConfig
      ? () => exportRowsToCsv(`${exportConfig.filename}.csv`, exportConfig.headers, exportConfig.rows)
      : undefined);
  const handleExcel =
    onExportExcel ??
    (exportConfig
      ? () => exportRowsToExcel(`${exportConfig.filename}.xls`, exportConfig.headers, exportConfig.rows)
      : undefined);
  const handlePdf =
    onExportPdf ??
    (exportConfig
      ? () =>
          exportRowsToPdf(
            exportConfig.title ?? exportConfig.filename,
            exportConfig.headers,
            exportConfig.rows
          )
      : undefined);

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
