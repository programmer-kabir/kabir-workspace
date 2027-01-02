import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, FileText, Filter, Plus } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { useAuth } from '../../../lib/auth-context';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../../components/ui/DataTableToolbar';
import { LuxuryToast, useLuxuryToast } from '../../../components/ui/LuxuryToast';
import {
  ReceiptPrintModal,
  type PrintableSaleDetail,
} from '../../../components/print/ReceiptPrintModal';
import {
  getDraftQuotationColumns,
  getDraftQuotationExportConfig,
  type DraftQuotationRow,
} from './draftsQuotationsTypes';
import { DraftQuotationKpiStrip } from './DraftQuotationKpiStrip';
import { DraftQuotationFilterBar } from './DraftQuotationFilterBar';
import { DraftQuotationTable } from './DraftQuotationTable';
import { DraftQuotationDeleteModal } from './DraftQuotationDeleteModal';

export function DraftOrQuotationBoard({ mode }: { mode: 'draft' | 'quotation' }) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const qc = useQueryClient();

  const [showFilter, setShowFilter] = useState(false);
  const [locationId, setLocationId] = useState('');
  const [contactId, setContactId] = useState('');
  const [createdBy, setCreatedBy] = useState('');
  const [productId, setProductId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [printDocs, setPrintDocs] = useState<PrintableSaleDetail[] | null>(null);
  const [printingId, setPrintingId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const { toast, clear, success: showToastSuccess, error: showToastError } = useLuxuryToast();

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const isDraft = mode === 'draft';
  const endpoint = isDraft ? '/sales/drafts' : '/sales/quotations';
  const columns = getDraftQuotationColumns(isBn);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (contactId) qs.set('contact_id', contactId);
  if (createdBy) qs.set('created_by', createdBy);
  if (productId) qs.set('product_id', productId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (search) qs.set('search', search);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-sales-dq', mode, locationId, contactId, createdBy, productId, startDate, endDate, search],
    queryFn: () =>
      apiRequest<{ drafts?: DraftQuotationRow[]; quotations?: DraftQuotationRow[] }>(
        `${endpoint}?${qs.toString()}`
      ),
  });

  const { data: contactMeta } = useQuery({
    queryKey: ['admin-dq-contacts-meta'],
    queryFn: () =>
      apiRequest<{
        contacts: { id: number; name: string }[];
        staff_users?: { id: number; name: string }[];
      }>('/contacts/list?type=customer'),
    enabled: showFilter,
  });

  const { data: prodMeta } = useQuery({
    queryKey: ['admin-dq-products-meta'],
    queryFn: () => apiRequest<{ products: { id: number; name: string; sku?: string }[] }>('/products/list'),
    enabled: showFilter,
  });

  const rows = (isDraft ? data?.drafts : data?.quotations) ?? [];

  const summary = useMemo(() => {
    const count = rows.length;
    const totalAmount = rows.reduce((acc, r) => acc + Number(r.final_total || 0), 0);
    const totalItems = rows.reduce((acc, r) => acc + Number(r.total_items || 0), 0);
    const avgAmount = count > 0 ? totalAmount / count : 0;
    return { count, totalAmount, totalItems, avgAmount };
  }, [rows]);

  const activeFilterCount = [locationId, contactId, createdBy, productId, startDate, endDate].filter(Boolean).length;

  const convertToFinal = async (id: number) => {
    setBusyId(id);
    try {
      await apiRequest(`/sales/update?id=${id}`, {
        method: 'POST',
        body: JSON.stringify({ convert_to_final: true }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-sales-dq'] });
      await qc.invalidateQueries({ queryKey: ['admin-sales-list'] });
      await qc.invalidateQueries({ queryKey: ['admin-dashboard-metrics'] });
      await qc.invalidateQueries({ queryKey: ['admin-dashboard-quotations'] });
      showToastSuccess(isBn ? 'বিক্রয়ে রূপান্তর সম্পন্ন হয়েছে!' : 'Converted to final sale!');
    } catch (err) {
      showToastError(err instanceof Error ? err.message : 'রূপান্তর করা যায়নি।');
    } finally {
      setBusyId(null);
    }
  };

  const handlePrintPreview = async (id: number) => {
    setPrintingId(id);
    try {
      const res = await apiRequest<{ invoices: PrintableSaleDetail[] }>('/sales/print-bulk', {
        method: 'POST',
        body: JSON.stringify({ ids: [id] }),
      });
      setPrintDocs(res.invoices);
    } catch (err) {
      showToastError(err instanceof Error ? err.message : 'প্রিন্ট ডেটা লোড করা যায়নি।');
    } finally {
      setPrintingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setBusyId(deleteId);
    try {
      await apiRequest(`/sales/delete?id=${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      await qc.invalidateQueries({ queryKey: ['admin-sales-dq'] });
      await qc.invalidateQueries({ queryKey: ['admin-dashboard-quotations'] });
      showToastSuccess(isBn ? 'সফলভাবে ডিলিট হয়েছে!' : 'Deleted successfully!');
    } catch (err) {
      setDeleteId(null);
      showToastError(err instanceof Error ? err.message : 'ডিলিট করা যায়নি।');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              isDraft
                ? 'bg-amber-500/15 text-amber-600 border-amber-500/20'
                : 'bg-indigo-500/15 text-indigo-600 border-indigo-500/20'
            }`}
          >
            {isDraft ? <ClipboardList className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isDraft
                  ? isBn
                    ? 'ড্রাফট অর্ডার তালিকা (Drafts)'
                    : 'Order List (Draft)'
                  : isBn
                    ? 'কোটেশনের তালিকা (Quotations)'
                    : 'Quotations List'}
              </h1>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ss-num ${
                  isDraft
                    ? 'bg-amber-500/12 text-amber-700'
                    : 'bg-indigo-500/12 text-indigo-700'
                }`}
              >
                {summary.count}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isDraft
                ? isBn
                  ? 'এক ক্লিকে ড্রাফট অর্ডার ফাইনাল বিক্রয়ে রূপান্তর, এডিট বা প্রিন্ট করুন (স্টক ফাইনাল হলে কাটবে)'
                  : 'Review, edit, print or convert draft orders to final sales in one click (stock updates upon finalizing)'
                : isBn
                  ? 'কাস্টমারকে পাঠানো কোটেশন ও এস্টিমেট যাচাই ও ফাইনাল বিক্রয়ে রূপান্তর করুন'
                  : 'Manage customer estimates, print quotes & convert approved quotations into invoices'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilter((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              showFilter || activeFilterCount > 0
                ? 'border-blue-500/40 bg-blue-500/10 text-blue-600'
                : 'border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{isBn ? 'ফিল্টার' : 'Filters'}</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] ss-num">
                {activeFilterCount}
              </span>
            )}
          </button>

          <Link
            to={isDraft ? '/sells/create?status=draft' : '/sells/create?status=quotation'}
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>
              {isDraft
                ? isBn
                  ? 'নতুন ড্রাফট'
                  : 'Create Order (Draft)'
                : isBn
                  ? 'নতুন কোটেশন'
                  : 'Add Quotation'}
            </span>
          </Link>
        </div>
      </div>

      <DraftQuotationKpiStrip isBn={isBn} isDraft={isDraft} summary={summary} />

      {showFilter && (
        <DraftQuotationFilterBar
          isBn={isBn}
          locations={locations}
          locationId={locationId}
          setLocationId={setLocationId}
          customers={contactMeta?.contacts ?? []}
          contactId={contactId}
          setContactId={setContactId}
          users={contactMeta?.staff_users ?? []}
          createdBy={createdBy}
          setCreatedBy={setCreatedBy}
          products={prodMeta?.products ?? []}
          productId={productId}
          setProductId={setProductId}
          startDate={startDate}
          setStartDate={setStartDate}
          endDate={endDate}
          setEndDate={setEndDate}
          activeFilterCount={activeFilterCount}
          setPage={setPage}
        />
      )}

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={columns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          exportConfig={getDraftQuotationExportConfig(isBn, isDraft, rows)}
        />

        <DraftQuotationTable
          isBn={isBn}
          isDraft={isDraft}
          isLoading={isLoading}
          rows={rows}
          paginatedRows={paginateRows(rows)}
          summary={summary}
          isColVisible={isColVisible}
          busyId={busyId}
          printingId={printingId}
          onConvertToFinal={(id) => void convertToFinal(id)}
          onPrintPreview={(id) => void handlePrintPreview(id)}
          onDeleteRequest={setDeleteId}
        />

        <DataTablePagination
          total={rows.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      <ReceiptPrintModal
        open={Boolean(printDocs && printDocs.length > 0)}
        invoices={printDocs ?? []}
        initialMode="classic"
        onClose={() => setPrintDocs(null)}
      />

      <DraftQuotationDeleteModal
        isBn={isBn}
        isDraft={isDraft}
        open={deleteId !== null}
        busy={busyId !== null}
        onClose={() => setDeleteId(null)}
        onConfirm={() => void confirmDelete()}
      />

      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}
