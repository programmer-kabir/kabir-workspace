import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  DollarSign,
  Eye,
  FileText,
  Filter,
  Paperclip,
  Pencil,
  Plus,
  RotateCcw,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { API_ORIGIN, apiRequest } from '../../lib/api';
import { formatBDDateTime, formatBDT } from '../../lib/formatters';
import { Can } from '../../lib/permissions';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import { SelectField } from '../../components/ui/SelectField';

interface PurchaseRow {
  id: number;
  ref_no: string;
  transaction_date: string;
  location_name: string;
  supplier_name: string;
  supplier_business_name: string | null;
  status: string;
  document?: string | string[] | null;
  payment_status: string;
  final_total: string;
  paid_amount: string;
  due_amount: number;
  added_by_name: string | null;
}

function purchaseStatusClasses(status: string): string {
  switch (status.toLowerCase()) {
    case 'received':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20';
    case 'ordered':
      return 'bg-sky-500/12 text-sky-700 border-sky-500/20';
    default:
      return 'bg-amber-500/12 text-amber-700 border-amber-500/20';
  }
}

function paymentStatusClasses(status: string): string {
  switch (status.toLowerCase()) {
    case 'paid':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20';
    case 'partial':
      return 'bg-amber-500/12 text-amber-700 border-amber-500/20';
    default:
      return 'bg-rose-500/12 text-rose-700 border-rose-500/20';
  }
}

function parsePurchaseDocs(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  if (typeof raw === 'string') {
    const t = raw.trim();
    if (!t) return [];
    try {
      const parsed = JSON.parse(t);
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    } catch {
      return [t];
    }
    return [t];
  }
  return [];
}

export function PurchasesListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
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
    queryFn: () =>
      apiRequest<{
        purchase: PurchaseRow & { additional_notes: string | null };
        lines: { id: number; product_name: string; sub_sku: string; quantity: string; purchase_price: string }[];
        payments: { id: number; amount: string; method: string; paid_on: string }[];
      }>(`/purchases/show?id=${viewId}`),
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
      apiRequest('/purchases/add-payment', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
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

  const columns = [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Reference No' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'supplier', label: isBn ? 'সাপ্লায়ার' : 'Supplier' },
    { key: 'status', label: isBn ? 'ক্রয়ের অবস্থা' : 'Purchase Status' },
    { key: 'payment_status', label: isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status' },
    { key: 'total', label: isBn ? 'সর্বমোট বিল' : 'Grand Total' },
    { key: 'due', label: isBn ? 'বাকি পেমেন্ট' : 'Purchase Due' },
    { key: 'added_by', label: isBn ? 'যোগ করেছেন' : 'Added By' },
  ];

  const footerLeadSpan = ['actions', 'date', 'ref', 'location', 'supplier', 'status', 'payment_status'].filter(
    isColVisible
  ).length;

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 border border-amber-500/20 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isBn ? 'সকল ক্রয় তালিকা (List Purchases)' : 'List Purchases'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-700 text-[11px] font-semibold ss-num">
                {summary.count}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'সাপ্লায়ার ক্রয় অর্ডার, স্টক গ্রহণ ও বকেয়া পেমেন্ট ব্যবস্থাপনা'
                : 'Manage supplier purchase orders, received stock & supplier due payments'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              showFilters || activeFilterCount > 0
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

          <Can permission="purchase.create">
            <Link
              to="/purchases/create"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'নতুন ক্রয়' : 'Add Purchase'}</span>
            </Link>
          </Can>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ক্রয় অর্ডার' : 'Total Purchases'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
            <p className="text-[11px] opacity-55 mt-0.5 ss-num">
              {isBn
                ? `${summary.receivedCount} গৃহীত / ${summary.pendingCount} অপেক্ষমান`
                : `${summary.receivedCount} received / ${summary.pendingCount} open`}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সর্বমোট ক্রয়মূল্য' : 'Total Purchase Value'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(summary.totalBill)}</p>
            <p className="text-[11px] opacity-55 mt-0.5 ss-num">
              {isBn ? 'ক্রয় ফেরত:' : 'Purchase Return:'} {formatBDT(data?.total_purchase_return ?? 0)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'পরিশোধিত টাকা' : 'Total Paid'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">
              {formatBDT(summary.totalPaid)}
            </p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'সাপ্লায়ারকে পরিশোধিত' : 'Settled to suppliers'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'বাকি পেমেন্ট (Due)' : 'Purchase Due'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-rose-600">
              {formatBDT(summary.totalDue)}
            </p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'সাপ্লায়ার পাওনা' : 'Outstanding payable'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Collapsible Filter Panel */}
      {showFilters && data?.meta && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'শাখা' : 'Location'}
              </label>
              <SelectField
                value={filters.location_id}
                onChange={(val) => {
                  setFilters((p) => ({ ...p, location_id: val }));
                  setPage(1);
                }}
                options={[
                  { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                  ...data.meta.locations.map((l) => ({ value: String(l.id), label: l.name })),
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'সাপ্লায়ার' : 'Supplier'}
              </label>
              <SelectField
                value={filters.supplier_id}
                onChange={(val) => {
                  setFilters((p) => ({ ...p, supplier_id: val }));
                  setPage(1);
                }}
                searchable={true}
                options={[
                  { value: '', label: isBn ? 'সব সাপ্লায়ার' : 'All Suppliers' },
                  ...data.meta.suppliers.map((s) => ({
                    value: String(s.id),
                    label: s.supplier_business_name || s.name,
                  })),
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'ক্রয়ের অবস্থা' : 'Purchase Status'}
              </label>
              <SelectField
                value={filters.status}
                onChange={(val) => {
                  setFilters((p) => ({ ...p, status: val }));
                  setPage(1);
                }}
                searchable={false}
                options={[
                  { value: '', label: isBn ? 'সব' : 'All Status' },
                  { value: 'received', label: 'Received' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'ordered', label: 'Ordered' },
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'পরিশোধের অবস্থা' : 'Payment Status'}
              </label>
              <SelectField
                value={filters.payment_status}
                onChange={(val) => {
                  setFilters((p) => ({ ...p, payment_status: val }));
                  setPage(1);
                }}
                searchable={false}
                options={[
                  { value: '', label: isBn ? 'সব' : 'All Payment' },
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
                value={filters.start_date}
                onChange={(e) => {
                  setFilters((p) => ({ ...p, start_date: e.target.value }));
                  setPage(1);
                }}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'শেষ তারিখ' : 'End Date'}
              </label>
              <input
                type="date"
                value={filters.end_date}
                onChange={(e) => {
                  setFilters((p) => ({ ...p, end_date: e.target.value }));
                  setPage(1);
                }}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>
          </div>

          {activeFilterCount > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setFilters({
                    location_id: '',
                    supplier_id: '',
                    status: '',
                    payment_status: '',
                    start_date: '',
                    end_date: '',
                  });
                  setPage(1);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isBn ? 'ফিল্টার রিসেট' : 'Reset Filters'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {errMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium">
          {errMsg}
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          exportConfig={{
            filename: 'purchases',
            title: isBn ? 'সকল ক্রয় তালিকা' : 'List Purchases',
            headers: [
              isBn ? 'তারিখ ও সময়' : 'Date & Time',
              isBn ? 'রেফারেন্স নং' : 'Ref No',
              isBn ? 'শাখা' : 'Location',
              isBn ? 'সাপ্লায়ার' : 'Supplier',
              isBn ? 'ক্রয়ের অবস্থা' : 'Status',
              isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status',
              isBn ? 'সর্বমোট' : 'Total',
              isBn ? 'বাকি' : 'Due',
            ],
            rows: purchases.map((p) => [
              formatBDDateTime(p.transaction_date).full,
              p.ref_no,
              p.location_name,
              p.supplier_business_name || p.supplier_name,
              p.status,
              p.payment_status,
              p.final_total,
              p.due_amount,
            ]),
          }}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={columns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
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
                {isColVisible('location') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
                )}
                {isColVisible('supplier') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'সাপ্লায়ার' : 'Supplier'}</th>
                )}
                {isColVisible('status') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'ক্রয়ের অবস্থা' : 'Status'}</th>
                )}
                {isColVisible('payment_status') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'পেমেন্ট অবস্থা' : 'Payment'}</th>
                )}
                {isColVisible('total') && (
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'সর্বমোট' : 'Total'}</th>
                )}
                {isColVisible('due') && (
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বাকি পেমেন্ট' : 'Due'}</th>
                )}
                {isColVisible('added_by') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'যোগ করেছেন' : 'Added By'}</th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center opacity-55">
                    {isBn ? 'লোড হচ্ছে...' : 'Loading purchases...'}
                  </td>
                </tr>
              ) : pagedPurchases.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো ক্রয় রেকর্ড পাওয়া যায়নি।' : 'No purchase records found.'}
                  </td>
                </tr>
              ) : (
                pagedPurchases.map((p) => {
                  const dt = formatBDDateTime(p.transaction_date);
                  const hasDue = Number(p.due_amount) > 0.009;
                  return (
                    <tr
                      key={p.id}
                      className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                    >
                      {isColVisible('actions') && (
                        <td className="py-3 px-3.5 no-print whitespace-nowrap">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setViewId(p.id)}
                              className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 transition-colors cursor-pointer"
                              title={isBn ? 'বিস্তারিত দেখুন' : 'View Details'}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            {(() => {
                              const docs = parsePurchaseDocs(p.document);
                              if (docs.length === 0) return null;
                              return (
                                <button
                                  type="button"
                                  onClick={() => setMemoGallery({ ref: p.ref_no, docs })}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 hover:bg-indigo-500/20 text-[11px] font-bold transition-colors cursor-pointer"
                                  title={isBn ? 'মেমো দেখুন' : 'View Memos'}
                                >
                                  <Paperclip className="w-3 h-3" />
                                  <span>{docs.length}</span>
                                </button>
                              );
                            })()}

                            {Number(p.due_amount || 0) > 0.01 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const d = Number(p.due_amount || 0);
                                  setPayModal({ id: p.id, ref: p.ref_no, due: d });
                                  setPayAmt(String(d));
                                  setPayMethod('cash');
                                  setPayNote('');
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 text-[11px] font-bold transition-colors cursor-pointer"
                                title={isBn ? 'বাকি পরিশোধ করুন' : 'Pay Due'}
                              >
                                <DollarSign className="w-3 h-3" />
                                <span>{isBn ? 'পরিশোধ' : 'Pay'}</span>
                              </button>
                            )}

                            {p.status !== 'received' && (
                              <button
                                type="button"
                                onClick={() => statusMut.mutate({ id: p.id, status: 'received' })}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 font-semibold transition-colors cursor-pointer"
                                title={isBn ? 'গৃহীত (Received) হিসেবে চিহ্নিত করুন' : 'Mark Received'}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span className="hidden xl:inline">Received</span>
                              </button>
                            )}

                            <Can permission="purchase.update">
                              <Link
                                to={`/purchases/${p.id}/edit`}
                                className="p-1.5 rounded-lg bg-slate-500/10 hover:bg-slate-500/20 transition-colors"
                                title={isBn ? 'এডিট করুন' : 'Edit Purchase'}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </Link>
                            </Can>

                            <Can permission="purchase.delete">
                              <button
                                type="button"
                                onClick={() => setDeleteConfirm({ id: p.id, ref: p.ref_no })}
                                className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                                title={isBn ? 'ডিলিট' : 'Delete'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </Can>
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
                          <button
                            type="button"
                            onClick={() => setViewId(p.id)}
                            style={{ color: 'var(--ss-accent)' }}
                            className="font-bold hover:underline ss-num cursor-pointer"
                          >
                            {p.ref_no}
                          </button>
                        </td>
                      )}

                      {isColVisible('location') && (
                        <td className="py-3 px-3.5 whitespace-nowrap opacity-85">{p.location_name}</td>
                      )}

                      {isColVisible('supplier') && (
                        <td className="py-3 px-3.5">
                          <div className="font-semibold">
                            {p.supplier_business_name || p.supplier_name}
                          </div>
                          {p.supplier_business_name && p.supplier_name && (
                            <div className="text-[11px] opacity-55">{p.supplier_name}</div>
                          )}
                        </td>
                      )}

                      {isColVisible('status') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide ${purchaseStatusClasses(
                              p.status
                            )}`}
                          >
                            {p.status}
                          </span>
                        </td>
                      )}

                      {isColVisible('payment_status') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide ${paymentStatusClasses(
                              p.payment_status
                            )}`}
                          >
                            {p.payment_status}
                          </span>
                        </td>
                      )}

                      {isColVisible('total') && (
                        <td className="py-3 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                          {formatBDT(Number(p.final_total))}
                        </td>
                      )}

                      {isColVisible('due') && (
                        <td
                          className={`py-3 px-3.5 text-right font-semibold ss-num whitespace-nowrap ${
                            hasDue ? 'text-rose-600' : 'opacity-65'
                          }`}
                        >
                          {formatBDT(p.due_amount)}
                        </td>
                      )}

                      {isColVisible('added_by') && (
                        <td className="py-3 px-3.5 whitespace-nowrap opacity-80">
                          {p.added_by_name || '—'}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>

            {purchases.length > 0 && (
              <tfoot className="bg-slate-500/6 border-t border-slate-500/15 font-bold text-xs">
                <tr>
                  {footerLeadSpan > 0 && (
                    <td colSpan={footerLeadSpan} className="py-3 px-3.5 text-right opacity-75">
                      {isBn ? 'সর্বমোট (ফিল্টারকৃত):' : 'Total (Filtered):'}
                    </td>
                  )}
                  {isColVisible('total') && (
                    <td className="py-3 px-3.5 text-right ss-num">
                      {formatBDT(summary.totalBill)}
                    </td>
                  )}
                  {isColVisible('due') && (
                    <td className="py-3 px-3.5 text-right ss-num text-rose-600">
                      {formatBDT(summary.totalDue)}
                    </td>
                  )}
                  {isColVisible('added_by') && (
                    <td className="py-3 px-3.5 text-[11px] opacity-75 ss-num whitespace-nowrap">
                      {isBn ? 'ফেরত:' : 'Return:'} {formatBDT(data?.total_purchase_return ?? 0)}
                    </td>
                  )}
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <DataTablePagination
          total={purchases.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Purchase Detail Modal */}
      <Modal
        open={viewId !== null}
        title={`${isBn ? 'ক্রয় বিস্তারিত' : 'Purchase Details'} — ${detail?.purchase.ref_no ?? ''}`}
        onClose={() => setViewId(null)}
        maxWidth="max-w-2xl"
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-500/6 border border-slate-500/15 p-3.5 rounded-xl">
              <div>
                <span className="block text-[10px] uppercase opacity-55 font-semibold">
                  {isBn ? 'সাপ্লায়ার' : 'Supplier'}
                </span>
                <span className="font-bold">
                  {detail.purchase.supplier_business_name || detail.purchase.supplier_name}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase opacity-55 font-semibold">
                  {isBn ? 'শাখা' : 'Location'}
                </span>
                <span className="font-semibold">{detail.purchase.location_name}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase opacity-55 font-semibold">
                  {isBn ? 'তারিখ ও সময়' : 'Date & Time'}
                </span>
                <span className="font-semibold ss-num">
                  {formatBDDateTime(detail.purchase.transaction_date).full}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase opacity-55 font-semibold">
                  {isBn ? 'অবস্থা' : 'Status'}
                </span>
                <div className="flex items-center gap-1 mt-0.5">
                  <span
                    className={`px-1.5 py-0.5 rounded-full border text-[10px] font-bold uppercase ${purchaseStatusClasses(
                      detail.purchase.status
                    )}`}
                  >
                    {detail.purchase.status}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full border text-[10px] font-bold uppercase ${paymentStatusClasses(
                      detail.purchase.payment_status
                    )}`}
                  >
                    {detail.purchase.payment_status}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-500/15 overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80">
                  <tr>
                    <th className="py-2 px-3">{isBn ? 'পণ্য' : 'Product'}</th>
                    <th className="py-2 px-3 text-right">{isBn ? 'পরিমাণ' : 'Qty'}</th>
                    <th className="py-2 px-3 text-right">{isBn ? 'একক খরচ' : 'Unit Cost'}</th>
                    <th className="py-2 px-3 text-right">{isBn ? 'উপমোট' : 'Subtotal'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-500/12">
                  {detail.lines.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 px-3">
                        <span className="font-medium">{l.product_name}</span>{' '}
                        <span className="opacity-55 ss-num">({l.sub_sku})</span>
                      </td>
                      <td className="py-2 px-3 text-right ss-num">{Number(l.quantity)}</td>
                      <td className="py-2 px-3 text-right ss-num">
                        {formatBDT(Number(l.purchase_price))}
                      </td>
                      <td className="py-2 px-3 text-right font-bold ss-num">
                        {formatBDT(Number(l.quantity) * Number(l.purchase_price))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {detail.payments && detail.payments.length > 0 && (
              <div className="rounded-xl border border-slate-500/15 p-3 space-y-2 bg-slate-500/[0.03]">
                <p className="font-bold text-[11px] uppercase tracking-wider opacity-65">
                  {isBn ? 'পেমেন্ট ইতিহাস' : 'Payment History'}
                </p>
                <div className="space-y-1">
                  {detail.payments.map((pay) => (
                    <div
                      key={pay.id}
                      className="flex items-center justify-between text-xs py-1 border-b last:border-b-0 border-slate-500/10"
                    >
                      <span className="ss-num opacity-75">
                        {formatBDDateTime(pay.paid_on).full} ·{' '}
                        <span className="uppercase font-semibold">{pay.method}</span>
                      </span>
                      <span className="font-bold text-emerald-600 ss-num">
                        {formatBDT(Number(pay.amount))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-500/15">
              <div className="flex items-center gap-4 ss-num">
                <span>
                  {isBn ? 'মোট বিল:' : 'Grand Total:'}{' '}
                  <strong>{formatBDT(Number(detail.purchase.final_total))}</strong>
                </span>
                <span className="text-rose-600">
                  {isBn ? 'বাকি:' : 'Due:'}{' '}
                  <strong>{formatBDT(Number(detail.purchase.due_amount ?? 0))}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewId(null)}
                style={{
                  backgroundColor: 'var(--ss-accent)',
                  color: 'var(--ss-sidebar-active-text)',
                }}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
              >
                {isBn ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={memoGallery !== null}
        onClose={() => setMemoGallery(null)}
        title={
          memoGallery
            ? `${isBn ? 'সাপ্লায়ার মেমো গ্যালারি' : 'Supplier Memo Gallery'} — ${memoGallery.ref}`
            : ''
        }
        maxWidth="max-w-4xl"
      >
        {memoGallery && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[70vh] overflow-y-auto p-1">
              {memoGallery.docs.map((path, idx) => {
                const url = path.startsWith('http')
                  ? path
                  : `${API_ORIGIN}/${path.replace(/^\/+/, '')}`;
                const isPdf = path.toLowerCase().endsWith('.pdf');
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                      <span>
                        {isBn ? `মেমো পাতা #${idx + 1}` : `Memo Page #${idx + 1}`}
                      </span>
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-600 hover:underline"
                      >
                        {isBn ? 'নতুন ট্যাবে খুলুন' : 'Open Full'}
                      </a>
                    </div>
                    {isPdf ? (
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-indigo-300 bg-white py-10 text-indigo-600 hover:bg-indigo-50"
                      >
                        <FileText className="w-8 h-8" />
                        <span className="text-xs font-bold">PDF Document #{idx + 1}</span>
                      </a>
                    ) : (
                      <a href={url} target="_blank" rel="noreferrer">
                        <img
                          src={url}
                          alt={`Memo ${idx + 1}`}
                          className="w-full max-h-80 object-contain rounded-lg bg-white border border-slate-200"
                        />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={deleteConfirm !== null}
        onClose={() => setDeleteConfirm(null)}
        title={isBn ? 'ক্রয় অর্ডার ডিলিট নিশ্চিত করুন' : 'Confirm Delete Purchase'}
        maxWidth="max-w-md"
      >
        {deleteConfirm && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {isBn
                ? `আপনি কি ক্রয় অর্ডার "${deleteConfirm.ref}" ডিলিট করতে চান? ডিলিট করলে এর স্টক সমন্বয় হয়ে যাবে।`
                : `Are you sure you want to delete purchase "${deleteConfirm.ref}"?`}
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={delMut.isPending}
                onClick={() => {
                  delMut.mutate(deleteConfirm.id);
                  setDeleteConfirm(null);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                {isBn ? 'হ্যাঁ, ডিলিট করুন' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={payModal !== null}
        onClose={() => setPayModal(null)}
        title={payModal ? `${isBn ? 'বাকি পরিশোধ' : 'Pay Due'} — ${payModal.ref}` : ''}
        maxWidth="max-w-md"
      >
        {payModal && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-rose-800 font-bold">
              {isBn ? 'মোট বাকি:' : 'Remaining Due:'} {formatBDT(payModal.due)}
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'পরিশোধের পরিমাণ *' : 'Amount *'}
              </label>
              <input
                type="number"
                step="any"
                min={0.01}
                max={payModal.due}
                value={payAmt}
                onChange={(e) => setPayAmt(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl ss-num font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'পেমেন্ট মাধ্যম' : 'Method'}
              </label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold"
              >
                <option value="cash">Cash (নগদ)</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'নোট (ঐচ্ছিক)' : 'Note'}
              </label>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={payMut.isPending || !(Number(payAmt) > 0)}
                onClick={() =>
                  payMut.mutate({
                    transaction_id: payModal.id,
                    amount: Number(payAmt),
                    method: payMethod,
                    note: payNote,
                  })
                }
                className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {isBn ? 'পেমেন্ট সেভ করুন' : 'Save Payment'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}
