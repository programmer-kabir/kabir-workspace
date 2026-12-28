import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Filter, Plus, ShoppingCart } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { Can } from '../../lib/permissions';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import {
  ReceiptPrintModal,
  type PrintableSaleDetail,
  type PrintLayoutMode,
} from '../../components/print/ReceiptPrintModal';
import { getSalesColumns, getSalesExportConfig, type SaleRow } from './list/salesListTypes';
import { matchPaymentAccountId, usePaymentAccounts } from '../accounts/usePaymentAccounts';
import { SalesListFilterBar } from './list/SalesListFilterBar';
import { SalesBulkPrintBar } from './list/SalesBulkPrintBar';
import { SalesListTable } from './list/SalesListTable';
import { SaleAddPaymentModal } from './list/SaleAddPaymentModal';
import { SaleDeleteConfirmModal } from './list/SaleDeleteConfirmModal';

export function SalesListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const qc = useQueryClient();
  const salesColumns = getSalesColumns(isBn);

  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [locationId, setLocationId] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [shippingStatus, setShippingStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const [printDocs, setPrintDocs] = useState<PrintableSaleDetail[] | null>(null);
  const [printMode, setPrintMode] = useState<PrintLayoutMode>('classic');

  const [payTarget, setPayTarget] = useState<SaleRow | null>(null);
  const [payAmount, setPayAmount] = useState('0');
  const [payMethod, setPayMethod] = useState('cash');
  const [payAccountId, setPayAccountId] = useState('');
  const [payNote, setPayNote] = useState('');
  const { data: paymentAccounts = [] } = usePaymentAccounts();
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const { toast, clear, success: showToastSuccess, error: showToastError } = useLuxuryToast();
  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (paymentStatus) qs.set('payment_status', paymentStatus);
  if (shippingStatus) qs.set('shipping_status', shippingStatus);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (search) qs.set('search', search);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-sales-list', locationId, paymentStatus, shippingStatus, startDate, endDate, search],
    queryFn: () => apiRequest<{ sales: SaleRow[] }>(`/sales/list?${qs.toString()}`),
  });

  const rows = data?.sales ?? [];

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkPrint = async (mode: PrintLayoutMode, ids = selectedIds) => {
    if (ids.length === 0) return;
    try {
      const res = await apiRequest<{ invoices: PrintableSaleDetail[] }>('/sales/print-bulk', {
        method: 'POST',
        body: JSON.stringify({ ids }),
      });
      setPrintMode(mode);
      setPrintDocs(res.invoices);
    } catch (err) {
      showToastError(err instanceof Error ? err.message : 'প্রিন্ট ডেটা লোড করা যায়নি।');
    }
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSaving(true);
    try {
      await apiRequest(`/sales/update?id=${payTarget.id}`, {
        method: 'POST',
        body: JSON.stringify({
          add_payment: true,
          amount: Number(payAmount || 0),
          method: payMethod,
          ...(payMethod !== 'advance' && payAccountId ? { account_id: Number(payAccountId) } : {}),
          note: payNote,
        }),
      });
      setPayTarget(null);
      await qc.invalidateQueries({ queryKey: ['admin-sales-list'] });
      void qc.invalidateQueries({ queryKey: ['admin-payment-accounts'] });
      void qc.invalidateQueries({ queryKey: ['admin-payment-accounts-active'] });
      void qc.invalidateQueries({ queryKey: ['admin-cash-flow'] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard-totals'] });
      showToastSuccess(isBn ? 'পেমেন্ট সফলভাবে যুক্ত হয়েছে!' : 'Payment recorded!');
    } catch (err) {
      showToastError(err instanceof Error ? err.message : 'পেমেন্ট সেভ করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setSaving(true);
    try {
      await apiRequest(`/sales/delete?id=${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      await qc.invalidateQueries({ queryKey: ['admin-sales-list'] });
      showToastSuccess(isBn ? 'বিক্রয় ডিলিট হয়েছে এবং স্টক ফেরত যুক্ত হয়েছে!' : 'Sale deleted!');
    } catch (err) {
      setDeleteId(null);
      showToastError(err instanceof Error ? err.message : 'ডিলিট করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  const leadFooterSpan =
    1 +
    ['actions', 'date', 'invoice', 'customer', 'mobile', 'location', 'payment_status', 'payment_methods'].filter(
      isColVisible
    ).length;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 border border-emerald-500/20 flex items-center justify-center shrink-0">
            <ShoppingCart className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'সকল বিক্রয় (All Sales)' : 'All Sales'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'ইনভয়েস, ডেলিভারি, পেমেন্ট এবং বাল্ক প্রিন্ট'
                : 'Manage invoices, deliveries, due payments & bulk receipts'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
          <Can permission="sell.create">
            <Link
              to="/sells/create"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'যোগ করুন' : 'Add Sale'}</span>
            </Link>
          </Can>
        </div>
      </div>

      {showFilter && (
        <SalesListFilterBar
          isBn={isBn}
          locations={locations}
          locationId={locationId}
          setLocationId={setLocationId}
          paymentStatus={paymentStatus}
          setPaymentStatus={setPaymentStatus}
          shippingStatus={shippingStatus}
          setShippingStatus={setShippingStatus}
          startDate={startDate}
          setStartDate={setStartDate}
          endDate={endDate}
          setEndDate={setEndDate}
        />
      )}

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <SalesBulkPrintBar
          isBn={isBn}
          selectedCount={selectedIds.length}
          onBulkPrint={(mode) => void handleBulkPrint(mode)}
        />

        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          exportConfig={getSalesExportConfig(isBn, rows)}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={salesColumns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
        />

        <SalesListTable
          isBn={isBn}
          isLoading={isLoading}
          rows={rows}
          pagedRows={paginateRows(rows)}
          selectedIds={selectedIds}
          onToggleSelectAll={(checked) => setSelectedIds(checked ? rows.map((r) => r.id) : [])}
          onToggleSelect={toggleSelect}
          isColVisible={isColVisible}
          leadFooterSpan={leadFooterSpan}
          onPrintSingle={(mode, ids) => void handleBulkPrint(mode, ids)}
          onOpenPayment={(r) => {
            setPayTarget(r);
            setPayAmount(r.sell_due.toFixed(2));
            setPayMethod('cash');
            setPayAccountId(matchPaymentAccountId(paymentAccounts, 'cash'));
            setPayNote('');
          }}
          onDeleteRequest={setDeleteId}
        />

        <DataTablePagination
          total={rows.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {payTarget && (
        <SaleAddPaymentModal
          isBn={isBn}
          payTarget={payTarget}
          payAmount={payAmount}
          setPayAmount={setPayAmount}
          payMethod={payMethod}
          setPayMethod={(m) => {
            setPayMethod(m);
            setPayAccountId(matchPaymentAccountId(paymentAccounts, m));
          }}
          payAccountId={payAccountId}
          setPayAccountId={setPayAccountId}
          paymentAccounts={paymentAccounts}
          payNote={payNote}
          setPayNote={setPayNote}
          saving={saving}
          onClose={() => setPayTarget(null)}
          onSubmit={handleAddPayment}
        />
      )}

      {printDocs && (
        <ReceiptPrintModal
          open={true}
          onClose={() => setPrintDocs(null)}
          invoices={printDocs}
          initialMode={printMode}
        />
      )}

      <SaleDeleteConfirmModal
        isBn={isBn}
        open={deleteId !== null}
        saving={saving}
        onClose={() => setDeleteId(null)}
        onConfirm={() => void confirmDelete()}
      />

      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}
