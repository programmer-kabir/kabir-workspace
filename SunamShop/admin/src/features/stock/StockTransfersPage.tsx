import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Clock,
  DollarSign,
  Loader2,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDDateTime, formatBDT } from '../../lib/formatters';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { ProductSearchBox, type SearchProductItem } from '../../components/ui/ProductSearchBox';
import { SelectField } from '../../components/ui/SelectField';

interface StockTransferRow {
  id: number;
  transaction_date: string;
  ref_no: string;
  from_location_name: string;
  to_location_name: string;
  status: string;
  shipping_charges: string;
  final_total: string;
  additional_notes: string | null;
}

function transferStatusClasses(status: string): string {
  switch (status.toLowerCase()) {
    case 'completed':
    case 'final':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20';
    case 'in_transit':
      return 'bg-sky-500/12 text-sky-700 border-sky-500/20';
    default:
      return 'bg-amber-500/12 text-amber-700 border-amber-500/20';
  }
}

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

  return (
    <div className="space-y-4">
      {/* Header Card */}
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

      {/* KPI Summary Strip */}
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

      {/* Main Table Card */}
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

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('actions') && (
                  <th className="py-3 px-3.5 font-bold no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                )}
                {isColVisible('date') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
                )}
                {isColVisible('ref') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'রেফারেন্স নং' : 'Ref No'}</th>
                )}
                {isColVisible('route') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা রুট' : 'Location Route'}</th>
                )}
                {isColVisible('status') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
                )}
                {isColVisible('shipping') && (
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'ডেলিভারি খরচ' : 'Shipping'}</th>
                )}
                {isColVisible('total') && (
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>
                )}
                {isColVisible('notes') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'অতিরিক্ত নোট' : 'Notes'}</th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center opacity-55">
                    {isBn ? 'লোড হচ্ছে...' : 'Loading stock transfers...'}
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center opacity-55">
                    {isBn
                      ? 'এখনো কোনো স্টক ট্রান্সফার রেকর্ড নেই।'
                      : 'No stock transfer records found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((t) => {
                  const dt = formatBDDateTime(t.transaction_date);
                  const isDone = t.status === 'completed' || t.status === 'final';
                  return (
                    <tr
                      key={t.id}
                      className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                    >
                      {isColVisible('actions') && (
                        <td className="py-3 px-3.5 no-print whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            {!isDone && (
                              <button
                                type="button"
                                onClick={() => completeMut.mutate(t.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 font-semibold transition-colors cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{isBn ? 'সম্পন্ন করুন' : 'Complete'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    isBn
                                      ? `ট্রান্সফার ${t.ref_no} ডিলিট করতে চান?`
                                      : `Delete transfer ${t.ref_no}?`
                                  )
                                ) {
                                  delMut.mutate(t.id);
                                }
                              }}
                              className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                              title={isBn ? 'ডিলিট' : 'Delete'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}

                      {isColVisible('date') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <div className="font-semibold ss-num">{dt.date}</div>
                          <div className="text-[11px] opacity-55 ss-num">{dt.time}</div>
                        </td>
                      )}

                      {isColVisible('ref') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <code
                            style={{ color: 'var(--ss-accent)' }}
                            className="px-2 py-0.5 rounded-md bg-slate-500/8 font-mono font-bold text-[11px]"
                          >
                            {t.ref_no}
                          </code>
                        </td>
                      )}

                      {isColVisible('route') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-slate-500/8 font-semibold">
                              {t.from_location_name}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5 opacity-50 shrink-0" />
                            <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-semibold">
                              {t.to_location_name}
                            </span>
                          </div>
                        </td>
                      )}

                      {isColVisible('status') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide ${transferStatusClasses(
                              t.status
                            )}`}
                          >
                            {t.status.replace('_', ' ')}
                          </span>
                        </td>
                      )}

                      {isColVisible('shipping') && (
                        <td className="py-3 px-3.5 text-right ss-num whitespace-nowrap opacity-80">
                          {formatBDT(Number(t.shipping_charges))}
                        </td>
                      )}

                      {isColVisible('total') && (
                        <td className="py-3 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                          {formatBDT(Number(t.final_total))}
                        </td>
                      )}

                      {isColVisible('notes') && (
                        <td className="py-3 px-3.5 max-w-[200px]">
                          <p className="truncate opacity-75" title={t.additional_notes || undefined}>
                            {t.additional_notes || '—'}
                          </p>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>

            {rows.length > 0 && (
              <tfoot className="bg-slate-500/6 border-t border-slate-500/15 font-bold text-xs">
                <tr>
                  {footerLeadSpan > 0 && (
                    <td colSpan={footerLeadSpan} className="py-3 px-3.5 text-right opacity-75">
                      {isBn ? 'সর্বমোট:' : 'Total:'}
                    </td>
                  )}
                  {isColVisible('shipping') && (
                    <td className="py-3 px-3.5 text-right ss-num">
                      {formatBDT(summary.totalShipping)}
                    </td>
                  )}
                  {isColVisible('total') && (
                    <td className="py-3 px-3.5 text-right ss-num">
                      {formatBDT(summary.totalVal)}
                    </td>
                  )}
                  {isColVisible('notes') && <td />}
                </tr>
              </tfoot>
            )}
          </table>
        </div>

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

export function AddStockTransferPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ['admin-st-meta'],
    queryFn: () =>
      apiRequest<{ locations: { id: number; location_id: string; name: string }[] }>('/stock/transfers'),
  });

  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [refNo, setRefNo] = useState('');
  const [status, setStatus] = useState('completed');
  const [fromLoc, setFromLoc] = useState('');
  const [toLoc, setToLoc] = useState('');
  const [shipping, setShipping] = useState('0');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<
    { product_id: number; variation_id: number; name: string; quantity: number; unit_price: number }[]
  >([]);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const locations = data?.locations ?? [];

  useEffect(() => {
    if (locations.length && !fromLoc) {
      setFromLoc(String(locations[0].id));
      if (locations.length > 1) setToLoc(String(locations[1].id));
    }
  }, [locations, fromLoc]);

  const addItem = (item: SearchProductItem) => {
    setLines((p) =>
      p.some((x) => x.variation_id === item.variation_id)
        ? p.map((x) =>
            x.variation_id === item.variation_id ? { ...x, quantity: x.quantity + 1 } : x
          )
        : [
            ...p,
            {
              product_id: item.product_id,
              variation_id: item.variation_id,
              name: item.product_name,
              quantity: 1,
              unit_price: Number(item.default_purchase_price || 0),
            },
          ]
    );
  };

  const itemsSubTotal = lines.reduce((s, l) => s + l.quantity * l.unit_price, 0);
  const total = itemsSubTotal + Number(shipping || 0);

  const fromName = locations.find((l) => String(l.id) === fromLoc)?.name ?? '—';
  const toName = locations.find((l) => String(l.id) === toLoc)?.name ?? '—';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      await apiRequest('/stock/transfer-create', {
        method: 'POST',
        body: JSON.stringify({
          transaction_date: txDate,
          ref_no: refNo,
          status,
          from_location_id: Number(fromLoc),
          to_location_id: Number(toLoc),
          shipping_charges: Number(shipping || 0),
          additional_notes: note,
          items: lines,
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-stock-transfers'] });
      navigate('/stock-transfers');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Stock transfer failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 border border-indigo-500/20 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'নতুন স্টক ট্রান্সফার (Add Stock Transfer)' : 'Add Stock Transfer'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'এক শাখা থেকে অন্য শাখায় স্টক স্থানান্তর তৈরি করুন'
                : 'Transfer inventory units between business locations'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/stock-transfers')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isBn ? 'তালিকায় ফিরুন' : 'Back to List'}</span>
        </button>
      </div>

      {err && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium">
          {err}
        </div>
      )}

      {/* Meta & Route Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'তারিখ *' : 'Transfer Date *'}
            </label>
            <input
              type="date"
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>

          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'রেফারেন্স নং' : 'Reference No'}
            </label>
            <input
              type="text"
              value={refNo}
              onChange={(e) => setRefNo(e.target.value)}
              placeholder={isBn ? 'ফাঁকা থাকলে অটো তৈরি হবে' : 'Auto-generated if blank'}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>

          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'স্ট্যাটাস *' : 'Status *'}
            </label>
            <SelectField
              value={status}
              onChange={setStatus}
              searchable={false}
              options={[
                { value: 'completed', label: 'Completed' },
                { value: 'in_transit', label: 'In Transit' },
                { value: 'pending', label: 'Pending' },
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'যে শাখা থেকে *' : 'Location (From) *'}
            </label>
            <SelectField
              value={fromLoc}
              onChange={setFromLoc}
              searchable={false}
              placeholder={isBn ? 'বাছাই করুন' : 'Select source'}
              options={locations.map((l) => ({
                value: String(l.id),
                label: `${l.name} (${l.location_id})`,
              }))}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'যে শাখায় *' : 'Location (To) *'}
            </label>
            <SelectField
              value={toLoc}
              onChange={setToLoc}
              searchable={false}
              placeholder={isBn ? 'বাছাই করুন' : 'Select destination'}
              options={locations.map((l) => ({
                value: String(l.id),
                label: `${l.name} (${l.location_id})`,
              }))}
            />
          </div>
        </div>

        {/* Route Visual Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-slate-500/6 border border-slate-500/12">
          <div className="flex items-center gap-2">
            <span className="opacity-65 font-medium">{isBn ? 'ট্রান্সফার রুট:' : 'Transfer Route:'}</span>
            <span className="px-2.5 py-0.5 rounded-lg bg-white border border-slate-500/15 font-bold">
              {fromName}
            </span>
            <ArrowRight className="w-4 h-4 opacity-50" />
            <span
              style={{ color: 'var(--ss-accent)' }}
              className="px-2.5 py-0.5 rounded-lg bg-white border border-slate-500/15 font-bold"
            >
              {toName}
            </span>
          </div>
          {fromLoc && toLoc && fromLoc === toLoc && (
            <span className="text-amber-600 font-semibold">
              {isBn
                ? 'সতর্কতা: একই শাখা থেকে একই শাখায় ট্রান্সফার নির্বাচিত হয়েছে।'
                : 'Note: Source and destination branch are the same.'}
            </span>
          )}
        </div>
      </div>

      {/* Product Search & Line Items Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4 text-xs">
        <ProductSearchBox
          locationId={Number(fromLoc || 0)}
          disabled={!fromLoc}
          placeholder={
            fromLoc
              ? isBn
                ? 'ট্রান্সফারের জন্য পণ্যের নাম বা SKU লিখুন...'
                : 'Search products by name or SKU...'
              : isBn
                ? 'প্রথমে উৎস শাখা সিলেক্ট করুন'
                : 'Select source location first'
          }
          onSelect={addItem}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80">
              <tr>
                <th className="py-3 px-4 font-bold">{isBn ? 'পণ্য' : 'Product'}</th>
                <th className="py-3 px-3.5 font-bold w-32">{isBn ? 'পরিমাণ' : 'Quantity'}</th>
                <th className="py-3 px-3.5 font-bold w-36">{isBn ? 'একক মূল্য' : 'Unit Cost'}</th>
                <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'সাবটোটাল' : 'Subtotal'}</th>
                <th className="py-3 px-3 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center opacity-50">
                    {isBn
                      ? 'উপরের সার্চ বক্স থেকে পণ্য খুঁজে ট্রান্সফার লিস্টে যোগ করুন'
                      : 'Search and select products above to add transfer items'}
                  </td>
                </tr>
              ) : (
                lines.map((l) => (
                  <tr
                    key={l.variation_id}
                    className="even:bg-slate-500/[0.025] hover:bg-slate-500/5 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-semibold">{l.name}</td>
                    <td className="py-2.5 px-3.5">
                      <input
                        type="number"
                        step="any"
                        min={0.01}
                        value={l.quantity}
                        onChange={(e) =>
                          setLines((p) =>
                            p.map((x) =>
                              x.variation_id === l.variation_id
                                ? { ...x, quantity: Number(e.target.value) }
                                : x
                            )
                          )
                        }
                        className="w-24 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                      />
                    </td>
                    <td className="py-2.5 px-3.5">
                      <input
                        type="number"
                        step="any"
                        value={l.unit_price}
                        onChange={(e) =>
                          setLines((p) =>
                            p.map((x) =>
                              x.variation_id === l.variation_id
                                ? { ...x, unit_price: Number(e.target.value) }
                                : x
                            )
                          )
                        }
                        className="w-28 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                      />
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-bold ss-num">
                      {formatBDT(l.quantity * l.unit_price)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setLines((p) => p.filter((x) => x.variation_id !== l.variation_id))
                        }
                        className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-3 border-t border-slate-500/12 items-end">
          <div className="md:col-span-3">
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'ডেলিভারি / পরিবহন খরচ' : 'Shipping Charges'}
            </label>
            <input
              type="number"
              step="any"
              value={shipping}
              onChange={(e) => setShipping(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>

          <div className="md:col-span-5">
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'অতিরিক্ত নোট' : 'Additional Notes'}
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={isBn ? 'ট্রান্সফার সংক্রান্ত নোট...' : 'Optional transfer remarks...'}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>

          <div className="md:col-span-4 rounded-xl bg-slate-500/6 border border-slate-500/15 p-3.5 flex items-center justify-between ss-num">
            <div>
              <span className="block text-[11px] opacity-60">
                {isBn ? 'আইটেম মোট:' : 'Items Subtotal:'} {formatBDT(itemsSubTotal)}
              </span>
              <span className="font-bold text-sm">{isBn ? 'সর্বমোট:' : 'Grand Total:'}</span>
            </div>
            <span style={{ color: 'var(--ss-accent)' }} className="text-lg font-extrabold">
              {formatBDT(total)}
            </span>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => navigate('/stock-transfers')}
          className="px-4 py-2.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold cursor-pointer"
        >
          {isBn ? 'বাতিল করুন' : 'Cancel'}
        </button>
        <button
          type="submit"
          disabled={saving || lines.length === 0}
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-45 text-xs font-bold shadow-xs transition-all cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'ট্রান্সফার সেভ করুন' : 'Save Stock Transfer'}</span>
        </button>
      </div>
    </form>
  );
}
