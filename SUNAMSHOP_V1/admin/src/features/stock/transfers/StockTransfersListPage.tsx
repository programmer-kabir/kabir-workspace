import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, CheckCircle2, Clock, DollarSign, Plus } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../../components/ui/DataTableToolbar';
import type { StockTransferRow } from './stockTransfersTypes';
import { StockTransfersTable } from './StockTransfersTable';

export function StockTransfersListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-stock-transfers'],
    queryFn: () => apiRequest<{ transfers: StockTransferRow[] }>('/stock/transfers'),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/stock/transfers?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-stock-transfers'] }),
  });

  const completeMut = useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/stock/transfer-status?id=${id}`, {
        method: 'POST',
        body: JSON.stringify({ status: 'completed' }),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-stock-transfers'] }),
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.transfers ?? []).filter(
      (t) =>
        !q ||
        `${t.ref_no} ${t.from_location_name} ${t.to_location_name} ${t.additional_notes ?? ''}`
          .toLowerCase()
          .includes(q)
    );
  }, [data?.transfers, search]);

  const summary = useMemo(() => {
    const count = rows.length;
    const completed = rows.filter((t) => t.status === 'completed' || t.status === 'final').length;
    const inProgress = count - completed;
    const totalVal = rows.reduce((s, t) => s + Number(t.final_total || 0), 0);
    const totalShipping = rows.reduce((s, t) => s + Number(t.shipping_charges || 0), 0);
    return { count, completed, inProgress, totalVal, totalShipping };
  }, [rows]);

  const columns = [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Reference No' },
    { key: 'route', label: isBn ? 'শাখা রুট (From → To)' : 'Transfer Route' },
    { key: 'status', label: isBn ? 'স্ট্যাটাস' : 'Status' },
    { key: 'shipping', label: isBn ? 'ডেলিভারি খরচ' : 'Shipping' },
    { key: 'total', label: isBn ? 'মোট মূল্য' : 'Total Amount' },
    { key: 'notes', label: isBn ? 'অতিরিক্ত নোট' : 'Notes' },
  ];

  const footerLeadSpan = ['actions', 'date', 'ref', 'route', 'status'].filter(isColVisible).length;
  const pagedRows = paginateRows(rows);

  const handleDelete = (t: StockTransferRow) => {
    if (
      window.confirm(
        isBn ? `ট্রান্সফার ${t.ref_no} ডিলিট করতে চান?` : `Delete transfer ${t.ref_no}?`
      )
    ) {
      delMut.mutate(t.id);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 border border-indigo-500/20 flex items-center justify-center shrink-0">
            <ArrowLeftRight className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isBn ? 'স্টক ট্রান্সফার (Stock Transfers)' : 'List Stock Transfers'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-indigo-500/12 text-indigo-700 text-[11px] font-semibold ss-num">
                {summary.count}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'এক শাখা থেকে অন্য শাখায় পণ্য স্থানান্তর ও ট্রানজিট স্ট্যাটাস'
                : 'Track inter-branch stock movements, transit status & shipping charges'}
            </p>
          </div>
        </div>

        <Link
          to="/stock-transfers/create"
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>{isBn ? 'নতুন ট্রান্সফার' : 'Add Stock Transfer'}</span>
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ট্রান্সফার' : 'Total Transfers'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-500/12 text-indigo-600 flex items-center justify-center shrink-0">
            <ArrowLeftRight className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সম্পন্ন ট্রান্সফার' : 'Completed'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">{summary.completed}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'ট্রানজিট / পেন্ডিং' : 'In Transit / Pending'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-amber-600">{summary.inProgress}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ট্রান্সফার মূল্য' : 'Transfer Value'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(summary.totalVal)}</p>
            <p className="text-[11px] opacity-55 mt-0.5 ss-num">
              {isBn ? 'পরিবহন:' : 'Shipping:'} {formatBDT(summary.totalShipping)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </div>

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
          exportConfig={{
            filename: 'stock-transfers',
            title: isBn ? 'স্টক ট্রান্সফার তালিকা' : 'Stock Transfers',
            headers: [
              isBn ? 'তারিখ ও সময়' : 'Date & Time',
              isBn ? 'রেফারেন্স নং' : 'Ref No',
              isBn ? 'যে শাখা থেকে' : 'From Location',
              isBn ? 'যে শাখায়' : 'To Location',
              isBn ? 'স্ট্যাটাস' : 'Status',
              isBn ? 'ডেলিভারি খরচ' : 'Shipping',
              isBn ? 'মোট মূল্য' : 'Total Amount',
              isBn ? 'নোট' : 'Notes',
            ],
            rows: rows.map((t) => [
              formatBDDateTime(t.transaction_date).full,
              t.ref_no,
              t.from_location_name,
              t.to_location_name,
              t.status,
              t.shipping_charges,
              t.final_total,
              t.additional_notes ?? '',
            ]),
          }}
        />

        <StockTransfersTable
          isBn={isBn}
          isLoading={isLoading}
          pagedRows={pagedRows}
          totalRowsCount={rows.length}
          isColVisible={isColVisible}
          footerLeadSpan={footerLeadSpan}
          totalShipping={summary.totalShipping}
          totalVal={summary.totalVal}
          onComplete={(id) => completeMut.mutate(id)}
          onDelete={handleDelete}
        />

        <DataTablePagination
          total={rows.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
