import { Link } from 'react-router-dom';
import { Barcode, Loader2, Plus, Trash2 } from 'lucide-react';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';
import { Modal } from '../../../components/ui/Modal';
import {
  buildBarcodeExportConfig,
  getBarcodeColumns,
  type BarcodeRow,
} from './barcodesTemplatesTypes';

interface BarcodesTableAndModalProps {
  isBn: boolean;
  isLoading: boolean;
  filteredRows: BarcodeRow[];
  paginatedRows: BarcodeRow[];
  search: string;
  onSearchChange: (v: string) => void;
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (n: number) => void;
  hiddenCols: string[];
  toggleColumn: (k: string) => void;
  isColVisible: (k: string) => boolean;
  deleteTarget: BarcodeRow | null;
  setDeleteTarget: (b: BarcodeRow | null) => void;
  deleting: boolean;
  onConfirmDelete: () => Promise<void>;
}

export function BarcodesTableAndModal({
  isBn,
  isLoading,
  filteredRows,
  paginatedRows,
  search,
  onSearchChange,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  hiddenCols,
  toggleColumn,
  isColVisible,
  deleteTarget,
  setDeleteTarget,
  deleting,
  onConfirmDelete,
}: BarcodesTableAndModalProps) {
  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4">
        <DataTableToolbar
          search={search}
          onSearchChange={onSearchChange}
          pageSize={pageSize}
          onPageSizeChange={onPageSizeChange}
          columns={getBarcodeColumns(isBn)}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          searchPlaceholder={
            isBn ? 'স্টিকার সেটিংয়ের নাম বা বিবরণ খুঁজুন...' : 'Search sticker setting name or size...'
          }
          exportConfig={buildBarcodeExportConfig(filteredRows)}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-500/8 text-slate-600 border-b border-slate-500/15 uppercase tracking-wider text-[10px]">
                {isColVisible('name') && <th className="py-3 px-3.5 font-semibold">Sticker Sheet setting Name</th>}
                {isColVisible('description') && <th className="py-3 px-3 font-semibold">Sticker Sheet setting Description</th>}
                {isColVisible('dimensions') && <th className="py-3 px-3 font-semibold">Sticker (W × H)</th>}
                {isColVisible('paper_width') && <th className="py-3 px-3 font-semibold">Paper Width</th>}
                {isColVisible('row_sheet') && <th className="py-3 px-3 font-semibold">Row / Sheet</th>}
                <th className="py-3 px-3.5 font-semibold text-right no-print">{isBn ? 'অ্যাকশন' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isBn ? 'লোড হচ্ছে...' : 'Loading barcode settings...'}</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2.5">
                      <div className="w-11 h-11 rounded-2xl bg-slate-500/8 text-slate-400 flex items-center justify-center">
                        <Barcode className="w-5 h-5" />
                      </div>
                      <div className="text-slate-600 font-medium">
                        {isBn
                          ? 'কোনো বারকোড স্টিকার সেটিং যুক্ত করা হয়নি।'
                          : 'No barcode sticker settings configured yet.'}
                      </div>
                      <Link
                        to="/barcodes/create"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-2xs hover:opacity-95 transition"
                        style={{
                          backgroundColor: 'var(--ss-accent)',
                          color: 'var(--ss-sidebar-active-text)',
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {isBn ? 'প্রথম সেটিং যুক্ত করুন' : 'Create First Sticker Preset'}
                      </Link>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRows.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-500/5 transition-colors">
                    {isColVisible('name') && (
                      <td className="py-3 px-3.5 font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <span>{b.name}</span>
                          {Boolean(b.is_default) && (
                            <span className="px-2 py-0.5 bg-emerald-500/12 text-emerald-700 rounded-full text-[10px] font-semibold">
                              {isBn ? 'ডিফল্ট' : 'Default'}
                            </span>
                          )}
                        </div>
                      </td>
                    )}
                    {isColVisible('description') && (
                      <td className="py-3 px-3 text-slate-600">{b.description || '—'}</td>
                    )}
                    {isColVisible('dimensions') && (
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-semibold">
                          {b.width}" × {b.height}"
                        </span>
                      </td>
                    )}
                    {isColVisible('paper_width') && (
                      <td className="py-3 px-3 font-mono text-slate-700">{b.paper_width}"</td>
                    )}
                    {isColVisible('row_sheet') && (
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-700 text-[11px] font-medium">
                          {b.stickers_in_one_row} / {b.is_continuous ? 'Continuous Roll' : b.stickers_in_one_sheet}
                        </span>
                      </td>
                    )}
                    <td className="py-3 px-3.5 text-right no-print">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(b)}
                        aria-label={`Delete barcode setting ${b.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 font-medium transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isBn ? 'ডিলিট' : 'Delete'}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <DataTablePagination total={filteredRows.length} page={page} pageSize={pageSize} onPageChange={onPageChange} />
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={isBn ? 'বারকোড সেটিং ডিলিট করুন' : 'Delete Barcode Setting'}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600 leading-relaxed">
            {isBn
              ? `আপনি কি নিশ্চিতভাবে "${deleteTarget?.name ?? ''}" বারকোড সেটিংটি ডিলিট করতে চান?`
              : `Are you sure you want to delete "${deleteTarget?.name ?? ''}"?`}
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void onConfirmDelete()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-60 cursor-pointer"
            >
              {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {deleting ? (isBn ? 'ডিলিট হচ্ছে...' : 'Deleting...') : isBn ? 'ডিলিট করুন' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
