import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api';
import { useDataTableState } from '../../components/ui/DataTableToolbar';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import { PurchaseActionModals } from './list/PurchaseActionModals';
import { PurchaseDetailAndMemoModals } from './list/PurchaseDetailAndMemoModals';
import { PurchasesFilterAndKpis } from './list/PurchasesFilterAndKpis';
import { PurchasesTableSection } from './list/PurchasesTableSection';
import type { PurchaseDetailRes, PurchaseFilters, PurchaseRow } from './list/purchasesListTypes';

export function PurchasesListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<PurchaseFilters>({
    location_id: '',
    supplier_id: '',
    status: '',
    payment_status: '',
    start_date: '',
    end_date: '',
  });
  const [viewId, setViewId] = useState<number | null>(null);
  const [memoGallery, setMemoGallery] = useState<{ ref: string; docs: string[] } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; ref: string } | null>(null);
  const [payModal, setPayModal] = useState<{ id: number; ref: string; due: number } | null>(null);
  const [payAmt, setPayAmt] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [payNote, setPayNote] = useState('');
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const { toast, clear, success: showToastSuccess, error: showToastError } = useLuxuryToast();

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams({ search, ...filters }).toString();
  const { data, isLoading } = useQuery({
    queryKey: ['admin-purchases', qs],
    queryFn: () =>
      apiRequest<{
        purchases: PurchaseRow[];
        total_purchase_return: number;
        meta: {
          locations: { id: number; name: string }[];
          suppliers: { id: number; name: string; supplier_business_name: string | null }[];
        };
      }>(`/purchases/list?${qs}`),
  });

  const { data: detail } = useQuery({
    queryKey: ['admin-purchase-detail', viewId],
    queryFn: () => apiRequest<PurchaseDetailRes>(`/purchases/show?id=${viewId}`),
    enabled: viewId !== null,
  });

  const delMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/purchases/delete?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setErrMsg(null);
      void qc.invalidateQueries({ queryKey: ['admin-purchases'] });
      showToastSuccess(isBn ? 'ক্রয় অর্ডার ডিলিট হয়েছে!' : 'Purchase deleted successfully!');
    },
    onError: (e) => {
      const msg = e instanceof Error ? e.message : 'Delete failed.';
      setErrMsg(msg);
      showToastError(msg);
    },
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      apiRequest(`/purchases/status?id=${id}`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-purchases'] }),
    onError: (e) => setErrMsg(e instanceof Error ? e.message : 'Status update failed.'),
  });

  const payMut = useMutation({
    mutationFn: (body: { transaction_id: number; amount: number; method: string; note: string }) =>
      apiRequest('/purchases/add-payment', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => {
      setPayModal(null);
      setPayAmt('');
      setPayNote('');
      void qc.invalidateQueries({ queryKey: ['admin-purchases'] });
      showToastSuccess(isBn ? 'পেমেন্ট সফলভাবে যুক্ত হয়েছে!' : 'Payment recorded successfully!');
    },
    onError: (e) => showToastError(e instanceof Error ? e.message : 'Payment failed.'),
  });

  const purchases = data?.purchases ?? [];
  const summary = useMemo(() => {
    const totalBill = purchases.reduce((sum, p) => sum + Number(p.final_total || 0), 0);
    const totalDue = purchases.reduce((sum, p) => sum + Number(p.due_amount || 0), 0);
    const totalPaid = Math.max(0, totalBill - totalDue);
    const receivedCount = purchases.filter((p) => p.status === 'received').length;
    return {
      count: purchases.length,
      receivedCount,
      pendingCount: purchases.length - receivedCount,
      totalBill,
      totalPaid,
      totalDue,
    };
  }, [purchases]);

  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const pagedPurchases = paginateRows(purchases);

  return (
    <div className="space-y-4">
      <PurchasesFilterAndKpis
        isBn={isBn}
        showFilters={showFilters}
        setShowFilters={setShowFilters}
        activeFilterCount={activeFilterCount}
        filters={filters}
        setFilters={setFilters}
        onResetPage={() => setPage(1)}
        summary={summary}
        totalPurchaseReturn={data?.total_purchase_return ?? 0}
        meta={data?.meta}
        errMsg={errMsg}
      />

      <PurchasesTableSection
        isBn={isBn}
        isLoading={isLoading}
        purchases={purchases}
        pagedPurchases={pagedPurchases}
        totalBill={summary.totalBill}
        totalDue={summary.totalDue}
        totalPurchaseReturn={data?.total_purchase_return ?? 0}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        hiddenCols={hiddenCols}
        toggleColumn={toggleColumn}
        isColVisible={isColVisible}
        onView={setViewId}
        onOpenMemo={(ref, docs) => setMemoGallery({ ref, docs })}
        onOpenPay={(p) => {
          const d = Number(p.due_amount || 0);
          setPayModal({ id: p.id, ref: p.ref_no, due: d });
          setPayAmt(String(d));
          setPayMethod('cash');
          setPayNote('');
        }}
        onMarkReceived={(id) => statusMut.mutate({ id, status: 'received' })}
        onRequestDelete={(p) => setDeleteConfirm({ id: p.id, ref: p.ref_no })}
      />

      <PurchaseDetailAndMemoModals
        isBn={isBn}
        viewId={viewId}
        onCloseDetail={() => setViewId(null)}
        detail={detail}
        memoGallery={memoGallery}
        onCloseMemo={() => setMemoGallery(null)}
      />

      <PurchaseActionModals
        isBn={isBn}
        deleteConfirm={deleteConfirm}
        onCloseDelete={() => setDeleteConfirm(null)}
        delPending={delMut.isPending}
        onConfirmDelete={(id) => delMut.mutate(id)}
        payModal={payModal}
        onClosePay={() => setPayModal(null)}
        payAmt={payAmt}
        setPayAmt={setPayAmt}
        payMethod={payMethod}
        setPayMethod={setPayMethod}
        payNote={payNote}
        setPayNote={setPayNote}
        payPending={payMut.isPending}
        onConfirmPay={(body) => payMut.mutate(body)}
      />

      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}
