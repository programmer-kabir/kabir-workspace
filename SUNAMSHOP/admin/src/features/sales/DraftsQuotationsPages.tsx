import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ClipboardList,
  DollarSign,
  FileText,
  Filter,
  Loader2,
  Package,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDDateTime, formatBDT } from '../../lib/formatters';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { SelectField } from '../../components/ui/SelectField';
import { Modal } from '../../components/ui/Modal';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import {
  ReceiptPrintModal,
  type PrintableSaleDetail,
} from '../../components/print/ReceiptPrintModal';

interface DraftQuotationRow {
  id: number;
  transaction_date: string;
  invoice_no: string;
  ref_no: string;
  customer_name: string;
  customer_mobile: string | null;
  total_items: string;
  final_total: string;
  added_by_name: string;
  location_name: string;
  additional_notes?: string | null;
}

function DraftOrQuotationBoard({ mode }: { mode: 'draft' | 'quotation' }) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const qc = useQueryClient();

  const [showFilter, setShowFilter] = useState(false);
  const [locationId, setLocationId] = useState('');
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

  const columns = [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Reference No' },
    { key: 'customer', label: isBn ? 'কাস্টমার' : 'Customer' },
    { key: 'items', label: isBn ? 'মোট আইটেম' : 'Total Items' },
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total Amount' },
    { key: 'notes', label: isBn ? 'নোট' : 'Note' },
    { key: 'added_by', label: isBn ? 'যোগ করেছেন' : 'Added By' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
  ];

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (search) qs.set('search', search);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-sales-dq', mode, locationId, startDate, endDate, search],
    queryFn: () =>
      apiRequest<{ drafts?: DraftQuotationRow[]; quotations?: DraftQuotationRow[] }>(
        `${endpoint}?${qs.toString()}`
      ),
  });

  const rows = (isDraft ? data?.drafts : data?.quotations) ?? [];

  const summary = useMemo(() => {
    const count = rows.length;
    const totalAmount = rows.reduce((acc, r) => acc + Number(r.final_total || 0), 0);
    const totalItems = rows.reduce((acc, r) => acc + Number(r.total_items || 0), 0);
    const avgAmount = count > 0 ? totalAmount / count : 0;
    return { count, totalAmount, totalItems, avgAmount };
  }, [rows]);

  const activeFilterCount = [locationId, startDate, endDate].filter(Boolean).length;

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

  const paginatedRows = paginateRows(rows);

  return (
    <div className="space-y-4">
      {/* Header Card */}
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

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isDraft
                ? isBn
                  ? 'মোট ড্রাফট'
                  : 'Total Drafts'
                : isBn
                  ? 'মোট কোটেশন'
                  : 'Total Quotations'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'ফাইনাল করার অপেক্ষায়' : 'Pending conversion'}
            </p>
          </div>
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isDraft ? 'bg-amber-500/12 text-amber-600' : 'bg-indigo-500/12 text-indigo-600'
            }`}
          >
            {isDraft ? <ClipboardList className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সম্ভাব্য মোট মূল্য' : 'Estimated Value'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">
              {formatBDT(summary.totalAmount)}
            </p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'ফিল্টারকৃত তালিকার যোগফল' : 'Across listed entries'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট পণ্যের পরিমাণ' : 'Total Items'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.totalItems.toFixed(0)}</p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'ইউনিট / পিস সংরক্ষিত' : 'Units queued for sale'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'গড় অর্ডার মূল্য' : 'Average Value'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(summary.avgAmount)}</p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'প্রতি এন্ট্রির গড়' : 'Per entry average'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-violet-500/12 text-violet-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Collapsible Filter Panel */}
      {showFilter && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-end">
          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'ব্যবসার শাখা' : 'Business Location'}
            </label>
            <SelectField
              value={locationId}
              onChange={(val) => {
                setLocationId(val);
                setPage(1);
              }}
              options={[
                { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                ...locations.map((l) => ({ value: String(l.id), label: l.name })),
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
              onChange={(e) => {
                setStartDate(e.target.value);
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
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={activeFilterCount === 0}
              onClick={() => {
                setLocationId('');
                setStartDate('');
                setEndDate('');
                setPage(1);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 disabled:opacity-40 font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isBn ? 'ফিল্টার রিসেট' : 'Reset Filters'}</span>
            </button>
          </div>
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
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={columns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          exportConfig={{
            filename: isDraft ? 'draft-orders' : 'quotations',
            title: isDraft
              ? isBn
                ? 'ড্রাফট অর্ডার তালিকা'
                : 'Order List (Draft)'
              : isBn
                ? 'কোটেশনের তালিকা'
                : 'Quotations List',
            headers: [
              isBn ? 'তারিখ ও সময়' : 'Date & Time',
              isBn ? 'রেফারেন্স নং' : 'Reference No',
              isBn ? 'কাস্টমার' : 'Customer',
              isBn ? 'ফোন' : 'Mobile',
              isBn ? 'মোট আইটেম' : 'Total Items',
              isBn ? 'মোট টাকা' : 'Total Amount',
              isBn ? 'নোট' : 'Note',
              isBn ? 'শাখা' : 'Location',
            ],
            rows: rows.map((r) => [
              formatBDDateTime(r.transaction_date).full,
              r.ref_no || r.invoice_no,
              r.customer_name,
              r.customer_mobile ?? '',
              r.total_items,
              r.final_total,
              r.additional_notes ?? '',
              r.location_name,
            ]),
          }}
        />

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('actions') && (
                  <th className="py-3 px-3.5 font-bold no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                )}
                {isColVisible('date') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
                )}
                {isColVisible('ref') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'রেফারেন্স নং' : 'Reference No'}</th>
                )}
                {isColVisible('customer') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'কাস্টমার' : 'Customer'}</th>
                )}
                {isColVisible('items') && (
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট আইটেম' : 'Items'}</th>
                )}
                {isColVisible('total') && (
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total Amount'}</th>
                )}
                {isColVisible('notes') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'নোট' : 'Note'}</th>
                )}
                {isColVisible('added_by') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'যোগ করেছেন' : 'Added By'}</th>
                )}
                {isColVisible('location') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-55">
                    {isBn ? 'তালিকা লোড হচ্ছে...' : 'Loading entries...'}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-55">
                    {isBn
                      ? isDraft
                        ? 'কোনো ড্রাফট অর্ডার পাওয়া যায়নি।'
                        : 'কোনো কোটেশন পাওয়া যায়নি।'
                      : isDraft
                        ? 'No draft orders found.'
                        : 'No quotations found.'}
                  </td>
                </tr>
              ) : (
                paginatedRows.map((r) => {
                  const dt = formatBDDateTime(r.transaction_date);
                  const refLabel = r.ref_no || r.invoice_no;
                  return (
                    <tr
                      key={r.id}
                      className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                    >
                      {isColVisible('actions') && (
                        <td className="py-3 px-3.5 no-print whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() => void convertToFinal(r.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/22 border border-emerald-500/20 font-semibold transition-colors cursor-pointer disabled:opacity-50"
                              title={isBn ? 'ফাইনাল বিক্রয়ে রূপান্তর করুন' : 'Convert to Final Sale'}
                            >
                              {busyId === r.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              <span>{isBn ? 'ফাইনাল করুন' : 'Convert to Sale'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={printingId === r.id}
                              onClick={() => void handlePrintPreview(r.id)}
                              className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 transition-colors cursor-pointer disabled:opacity-50"
                              title={isBn ? 'প্রিন্ট / প্রিভিউ' : 'Print / Preview'}
                            >
                              {printingId === r.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Printer className="w-3.5 h-3.5" />
                              )}
                            </button>

                            <Link
                              to={`/sells/${r.id}/edit`}
                              className="p-1.5 rounded-lg bg-slate-500/10 hover:bg-slate-500/20 transition-colors"
                              title={isBn ? 'এডিট করুন' : 'Edit'}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Link>

                            <button
                              type="button"
                              onClick={() => setDeleteId(r.id)}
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
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handlePrintPreview(r.id)}
                              style={{ color: 'var(--ss-accent)' }}
                              className="font-bold hover:underline ss-num cursor-pointer"
                            >
                              {refLabel}
                            </button>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
                                isDraft
                                  ? 'bg-amber-500/12 text-amber-700'
                                  : 'bg-indigo-500/12 text-indigo-700'
                              }`}
                            >
                              {isDraft ? (isBn ? 'ড্রাফট' : 'Draft') : isBn ? 'কোটেশন' : 'Quote'}
                            </span>
                          </div>
                        </td>
                      )}

                      {isColVisible('customer') && (
                        <td className="py-3 px-3.5">
                          <div className="font-semibold">{r.customer_name}</div>
                          <div className="text-[11px] opacity-55 ss-num">
                            {r.customer_mobile || (isBn ? 'নম্বর নেই' : 'No mobile')}
                          </div>
                        </td>
                      )}

                      {isColVisible('items') && (
                        <td className="py-3 px-3.5 text-right whitespace-nowrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-500/10 font-semibold ss-num">
                            {Number(r.total_items).toFixed(2)}
                          </span>
                        </td>
                      )}

                      {isColVisible('total') && (
                        <td className="py-3 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                          {formatBDT(Number(r.final_total))}
                        </td>
                      )}

                      {isColVisible('notes') && (
                        <td className="py-3 px-3.5 max-w-[220px]">
                          <p
                            className="truncate opacity-75"
                            title={r.additional_notes || undefined}
                          >
                            {r.additional_notes || '—'}
                          </p>
                        </td>
                      )}

                      {isColVisible('added_by') && (
                        <td className="py-3 px-3.5 whitespace-nowrap opacity-80">
                          {r.added_by_name}
                        </td>
                      )}

                      {isColVisible('location') && (
                        <td className="py-3 px-3.5 whitespace-nowrap opacity-80">
                          {r.location_name}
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
                  <td
                    colSpan={
                      ['actions', 'date', 'ref', 'customer'].filter(isColVisible).length || 1
                    }
                    className="py-3 px-3.5 text-right opacity-75"
                  >
                    {isBn ? 'সর্বমোট (ফিল্টারকৃত):' : 'Total (Filtered):'}
                  </td>
                  {isColVisible('items') && (
                    <td className="py-3 px-3.5 text-right ss-num">
                      {summary.totalItems.toFixed(2)}
                    </td>
                  )}
                  {isColVisible('total') && (
                    <td className="py-3 px-3.5 text-right ss-num text-emerald-600">
                      {formatBDT(summary.totalAmount)}
                    </td>
                  )}
                  <td
                    colSpan={Math.max(
                      0,
                      ['notes', 'added_by', 'location'].filter(isColVisible).length
                    )}
                  />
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

      <ReceiptPrintModal
        open={Boolean(printDocs && printDocs.length > 0)}
        invoices={printDocs ?? []}
        initialMode="classic"
        onClose={() => setPrintDocs(null)}
      />

      <Modal
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title={isBn ? 'ডিলিট নিশ্চিত করুন' : 'Confirm Delete'}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            {isBn
              ? isDraft
                ? 'এই ড্রাফট অর্ডারটি ডিলিট করতে চান?'
                : 'এই কোটেশনটি ডিলিট করতে চান?'
              : isDraft
                ? 'Delete this draft order?'
                : 'Delete this quotation?'}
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
              disabled={busyId !== null}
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

export function DraftsListPage() {
  return <DraftOrQuotationBoard mode="draft" />;
}

export function QuotationsListPage() {
  return <DraftOrQuotationBoard mode="quotation" />;
}
