import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Barcode, CheckCircle2, Layers, Plus, ScrollText } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { useDataTableState } from '../../../components/ui/DataTableToolbar';
import { BarcodesTableAndModal } from './BarcodesTableAndModal';
import type { BarcodeRow } from './barcodesTemplatesTypes';

export function BarcodesListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<BarcodeRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-barcodes'],
    queryFn: () => apiRequest<{ barcodes: BarcodeRow[] }>('/settings/barcodes'),
  });

  const rows = data?.barcodes ?? [];
  const rollCount = rows.filter((r) => Boolean(r.is_continuous)).length;
  const sheetCount = rows.length - rollCount;
  const defaultPreset = rows.find((r) => Boolean(r.is_default));

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((b) =>
      `${b.name} ${b.description ?? ''} ${b.width} ${b.height}`.toLowerCase().includes(q)
    );
  }, [rows, search]);

  const paginatedRows = paginateRows(filteredRows);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await apiRequest(`/settings/barcodes?id=${deleteTarget.id}`, { method: 'DELETE' });
      await qc.invalidateQueries({ queryKey: ['admin-barcodes'] });
      setDeleteTarget(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete barcode setting.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Barcode className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn ? 'বারকোড সেটিংস (Barcode Settings)' : 'Barcode Settings'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'স্টিকার শিট ও থার্মাল লেবেল পেপারের মাপ কনফিগার করুন'
                : 'Configure barcode sticker sheet dimensions and thermal roll sizes'}
            </p>
          </div>
        </div>

        <Link
          to="/barcodes/create"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition"
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
        >
          <Plus className="w-4 h-4" />
          {isBn ? 'নতুন বারকোড সেটিং যোগ করুন' : 'Add barcode sticker setting'}
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'মোট প্রিসেট' : 'Total Presets'}</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{rows.length}</div>
          </div>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Barcode className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'শিট ফরম্যাট' : 'Sheet Formats'}</div>
            <div className="text-xl font-bold text-sky-600 mt-0.5">{sheetCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'থার্মাল রোল' : 'Continuous Rolls'}</div>
            <div className="text-xl font-bold text-indigo-600 mt-0.5">{rollCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <ScrollText className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'ডিফল্ট প্রিসেট' : 'Default Preset'}</div>
            <div className="text-sm font-bold text-emerald-700 mt-1 truncate">
              {defaultPreset?.name ?? (isBn ? 'নির্ধারিত নয়' : 'None')}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <BarcodesTableAndModal
        isBn={isBn}
        isLoading={isLoading}
        filteredRows={filteredRows}
        paginatedRows={paginatedRows}
        search={search}
        onSearchChange={(val) => { setSearch(val); setPage(1); }}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(n) => { setPageSize(n); setPage(1); }}
        hiddenCols={hiddenCols}
        toggleColumn={toggleColumn}
        isColVisible={isColVisible}
        deleteTarget={deleteTarget}
        setDeleteTarget={setDeleteTarget}
        deleting={deleting}
        onConfirmDelete={confirmDelete}
      />
    </div>
  );
}
