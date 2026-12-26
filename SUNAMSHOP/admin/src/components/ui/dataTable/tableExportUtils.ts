import { useState } from 'react';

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

export function useDataTableState(defaultPageSize = 25, initialHiddenCols: string[] = []) {
  const [pageSize, setPageSize] = useState<number>(defaultPageSize);
  const [page, setPage] = useState<number>(1);
  const [hiddenCols, setHiddenCols] = useState<string[]>(initialHiddenCols);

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
