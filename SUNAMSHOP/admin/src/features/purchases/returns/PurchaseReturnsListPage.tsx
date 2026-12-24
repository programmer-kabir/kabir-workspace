import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, DollarSign, Plus, RotateCcw } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { formatBDT } from '../../../lib/formatters';
import { useDataTableState } from '../../../components/ui/DataTableToolbar';
import { LuxuryToast, useLuxuryToast } from '../../../components/ui/LuxuryToast';
import { PurchaseReturnsModals } from './PurchaseReturnsModals';
import { PurchaseReturnsTable } from './PurchaseReturnsTable';
import type { PurchaseReturnRow } from './purchaseReturnsTypes';

export function PurchaseReturnsListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; ref: string } | null>(null);
  const [refundModal, setRefundModal] = useState<{ id: number; ref: string; due: number } | null>(null);
  const [refundAmt, setRefundAmt] = useState('');
  const [refundMethod, setRefundMethod] = useState('cash');
  const [refundNote, setRefundNote] = useState('');
  const { toast, clear, success: showToastSuccess, error: showToastError } = useLuxuryToast();

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-purchase-returns'],
    queryFn: () => apiRequest<{ returns: PurchaseReturnRow[] }>('/purchases/returns'),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/purchases/returns?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-purchase-returns'] });
      showToastSuccess(isBn ? 'ক্রয় ফেরত ডিলিট হয়েছে!' : 'Purchase return deleted!');
    },
    onError: (e) => showToastError(e instanceof Error ? e.message : 'Delete failed.'),
  });

  const refundMut = useMutation({
    mutationFn: (body: { transaction_id: number; amount: number; method: string; note: string }) =>
      apiRequest('/purchases/add-payment', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => {
      setRefundModal(null);
      setRefundAmt('');
      setRefundNote('');
      void qc.invalidateQueries({ queryKey: ['admin-purchase-returns'] });
      showToastSuccess(isBn ? 'রিফান্ড রিসিভ হয়েছে!' : 'Refund received successfully!');
    },
    onError: (e) => showToastError(e instanceof Error ? e.message : 'Refund failed.'),
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.returns ?? []).filter(
      (r) =>
        !q ||
        r.ref_no.toLowerCase().includes(q) ||
        (r.supplier_name ?? '').toLowerCase().includes(q) ||
        (r.location_name ?? '').toLowerCase().includes(q)
    );
  }, [data?.returns, search]);

  const summary = useMemo(() => {
    const count = rows.length;
    const totalVal = rows.reduce((s, r) => s + Number(r.final_total || 0), 0);
    const totalDue = rows.reduce((s, r) => s + Number(r.due_amount || 0), 0);
    return { count, totalVal, totalPaid: Math.max(0, totalVal - totalDue), totalDue };
  }, [rows]);

  const pagedRows = paginateRows(rows);

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-600 border border-rose-500/20 flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isBn ? 'ক্রয় ফেরত তালিকা (Purchase Returns)' : 'List Purchase Returns'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-rose-500/12 text-rose-700 text-[11px] font-semibold ss-num">
                {summary.count}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'সাপ্লায়ারকে ফেরত দেওয়া পণ্যের তালিকা ও ক্রেডিট হিসাব'
                : 'Track supplier return shipments, stock deductions & credit recovery'}
            </p>
          </div>
        </div>

        <Link
          to="/purchase-return/create"
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>{isBn ? 'নতুন ক্রয় ফেরত' : 'Add Purchase Return'}</span>
        </Link>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ক্রয় ফেরত' : 'Total Returns'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-600 flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ফেরত মূল্য' : 'Total Return Value'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(summary.totalVal)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সমন্বিত / প্রাপ্ত' : 'Settled / Paid'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">
              {formatBDT(summary.totalPaid)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'বাকি সমন্বয় (Due)' : 'Pending Recovery'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-amber-600">
              {formatBDT(summary.totalDue)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      <PurchaseReturnsTable
        isBn={isBn}
        isLoading={isLoading}
        rows={rows}
        pagedRows={pagedRows}
        totalVal={summary.totalVal}
        totalDue={summary.totalDue}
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
        onOpenRefund={(r) => {
          const d = Number(r.due_amount || 0);
          setRefundModal({ id: r.id, ref: r.ref_no, due: d });
          setRefundAmt(String(d));
          setRefundMethod('cash');
          setRefundNote('');
        }}
        onRequestDelete={(r) => setDeleteConfirm({ id: r.id, ref: r.ref_no })}
      />

      <PurchaseReturnsModals
        isBn={isBn}
        refundModal={refundModal}
        onCloseRefund={() => setRefundModal(null)}
        refundAmt={refundAmt}
        setRefundAmt={setRefundAmt}
        refundMethod={refundMethod}
        setRefundMethod={setRefundMethod}
        refundNote={refundNote}
        setRefundNote={setRefundNote}
        refundPending={refundMut.isPending}
        onConfirmRefund={(body) => refundMut.mutate(body)}
        deleteConfirm={deleteConfirm}
        onCloseDelete={() => setDeleteConfirm(null)}
        delPending={delMut.isPending}
        onConfirmDelete={(id) => delMut.mutate(id)}
      />

      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}
