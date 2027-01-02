import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Filter, MonitorSmartphone, Plus } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { Can } from '../../lib/permissions';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { SelectField } from '../../components/ui/SelectField';
import { Modal } from '../../components/ui/Modal';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import { ReceiptPrintModal, type PrintableSaleDetail } from '../../components/print/ReceiptPrintModal';
import { getPosColumns, getPosExportConfig, type PosSaleRow } from './list/posListTypes';
import { PosListTable } from './list/PosListTable';

export function PosListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const qc = useQueryClient();

  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [locationId, setLocationId] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [printDocs, setPrintDocs] = useState<PrintableSaleDetail[] | null>(null);
  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const posColumns = getPosColumns(isBn);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (paymentStatus) qs.set('payment_status', paymentStatus);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (search) qs.set('search', search);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-pos-list', locationId, paymentStatus, startDate, endDate, search],
    queryFn: () => apiRequest<{ sales: PosSaleRow[] }>(`/pos/list?${qs.toString()}`),
  });

  const rows = data?.sales ?? [];
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { toast, clear, success: showToastSuccess, error: showToastError } = useLuxuryToast();

  const handlePrint = async (id: number) => {
    try {
      const res = await apiRequest<PrintableSaleDetail>(`/pos/receipt?id=${id}`);
      setPrintDocs([res]);
    } catch (err) {
      showToastError(err instanceof Error ? err.message : 'রিসিট লোড করা যায়নি।');
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await apiRequest(`/sales/delete?id=${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      await qc.invalidateQueries({ queryKey: ['admin-pos-list'] });
      showToastSuccess(isBn ? 'POS বিক্রয় ডিলিট হয়েছে!' : 'POS sale deleted!');
    } catch (err) {
      setDeleteId(null);
      showToastError(err instanceof Error ? err.message : 'ডিলিট করা যায়নি।');
    } finally {
      setDeleting(false);
    }
  };

  const leadFooterSpan = ['actions', 'date', 'invoice', 'customer', 'location', 'payment_status', 'payment_methods'].filter(
    isColVisible
  ).length;
  const trailFooterSpan = ['items', 'added_by'].filter(isColVisible).length;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
          >
            <MonitorSmartphone className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'POS বিক্রয় তালিকা (List POS)' : 'List POS'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn ? 'POS টার্মিনাল থেকে হওয়া সব বিক্রয়ের তালিকা' : 'All sales processed through POS terminal'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilter((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              showFilter
                ? 'border-blue-500/40 bg-blue-500/10 text-blue-600'
                : 'border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{isBn ? 'ফিল্টার' : 'Filters'}</span>
          </button>
          <Can permission="pos.create">
            <Link
              to="/pos/create"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'নতুন POS বিল' : 'Add POS Sale'}</span>
            </Link>
          </Can>
        </div>
      </div>

      {showFilter && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'ব্যবসার শাখা' : 'Business Location'}
            </label>
            <SelectField
              value={locationId}
              onChange={setLocationId}
              options={[
                { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                ...locations.map((l) => ({ value: String(l.id), label: l.name })),
              ]}
            />
          </div>
          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'পরিশোধের অবস্থা' : 'Payment Status'}
            </label>
            <SelectField
              value={paymentStatus}
              onChange={setPaymentStatus}
              options={[
                { value: '', label: isBn ? 'সব' : 'All' },
                { value: 'paid', label: 'Paid' },
                { value: 'partial', label: 'Partial' },
                { value: 'due', label: 'Due' },
              ]}
            />
          </div>
          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'শুরুর তারিখ' : 'Start Date'}
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'শেষ তারিখ' : 'End Date'}
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          exportConfig={getPosExportConfig(isBn, rows)}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={posColumns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
        />

        <PosListTable
          isBn={isBn}
          isLoading={isLoading}
          rows={rows}
          pagedRows={paginateRows(rows)}
          isColVisible={isColVisible}
          leadFooterSpan={leadFooterSpan}
          trailFooterSpan={trailFooterSpan}
          onPrint={(id) => void handlePrint(id)}
          onDeleteRequest={setDeleteId}
        />

        <DataTablePagination
          total={rows.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {printDocs && (
        <ReceiptPrintModal
          open={true}
          onClose={() => setPrintDocs(null)}
          invoices={printDocs}
          initialMode="80mm"
        />
      )}

      <Modal
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title={isBn ? 'POS বিক্রয় ডিলিট নিশ্চিত করুন' : 'Confirm Delete POS Sale'}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            {isBn
              ? 'এই POS বিক্রয়টি ডিলিট করলে স্টক ফেরত যাবে। আপনি কি নিশ্চিত?'
              : 'Delete this POS sale? Stock will be restored.'}
          </p>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setDeleteId(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void confirmDelete()}
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
            >
              {isBn ? 'হ্যাঁ, ডিলিট করুন' : 'Yes, Delete'}
            </button>
          </div>
        </div>
      </Modal>

      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}
