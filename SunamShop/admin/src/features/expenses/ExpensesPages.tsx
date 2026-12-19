import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  DollarSign,
  Filter,
  FolderTree,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Save,
  Tag,
  Trash2,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDDateTime, formatBDT } from '../../lib/formatters';
import { Can } from '../../lib/permissions';
import { PAYMENT_METHODS, amountInWords } from '../../lib/sales-constants';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';

interface ExpenseCategoryRow {
  id: number;
  name: string;
  code: string | null;
  parent_id: number;
  parent_name: string | null;
}

interface ExpenseRow {
  id: number;
  transaction_date: string;
  ref_no: string;
  is_recurring: number;
  recur_interval: number | null;
  recur_interval_type: string | null;
  recur_repetitions: number | null;
  category_name: string | null;
  sub_category_name: string | null;
  location_name: string;
  payment_status: string;
  tax_amount: string;
  final_total: string;
  paid_amount: string;
  payment_due: number;
  expense_for_name: string | null;
  contact_name: string | null;
  additional_notes: string | null;
  added_by_name: string;
  lines: {
    id: number;
    category_name: string | null;
    sub_category_name: string | null;
    note: string | null;
    amount: string;
  }[];
}

function expenseStatusBadge(status: string): string {
  switch ((status ?? '').toLowerCase()) {
    case 'paid':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20';
    case 'partial':
      return 'bg-amber-500/12 text-amber-700 border-amber-500/20';
    default:
      return 'bg-rose-500/12 text-rose-700 border-rose-500/20';
  }
}

export function ExpensesListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const qc = useQueryClient();

  const [showFilter, setShowFilter] = useState(false);
  const [locationId, setLocationId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');

  const [payTarget, setPayTarget] = useState<ExpenseRow | null>(null);
  const [payAmt, setPayAmt] = useState('0');
  const [payMethod, setPayMethod] = useState('cash');
  const [payNote, setPayNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ExpenseRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (categoryId) qs.set('category_id', categoryId);
  if (paymentStatus) qs.set('payment_status', paymentStatus);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (search) qs.set('search', search);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-expenses-list', locationId, categoryId, paymentStatus, startDate, endDate, search],
    queryFn: () => apiRequest<{ expenses: ExpenseRow[] }>(`/expenses/list?${qs.toString()}`),
  });
  const { data: catRes } = useQuery({
    queryKey: ['admin-expense-categories'],
    queryFn: () =>
      apiRequest<{ categories: ExpenseCategoryRow[]; parents: ExpenseCategoryRow[] }>('/expenses/categories'),
  });

  const rows = useMemo(() => data?.expenses ?? [], [data]);
  const pagedRows = paginateRows(rows);

  const activeFiltersCount = [locationId, categoryId, paymentStatus, startDate, endDate].filter(Boolean).length;

  const stats = useMemo(() => {
    let totalAmount = 0;
    let totalPaid = 0;
    let totalDue = 0;
    for (const r of rows) {
      totalAmount += Number(r.final_total || 0);
      totalPaid += Number(r.paid_amount || 0);
      totalDue += Number(r.payment_due || 0);
    }
    return {
      count: rows.length,
      totalAmount,
      totalPaid,
      totalDue,
    };
  }, [rows]);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSaving(true);
    setPayError(null);
    try {
      await apiRequest(`/expenses/update?id=${payTarget.id}`, {
        method: 'POST',
        body: JSON.stringify({
          add_payment: true,
          amount: Number(payAmt || 0),
          method: payMethod,
          note: payNote,
        }),
      });
      setPayTarget(null);
      await qc.invalidateQueries({ queryKey: ['admin-expenses-list'] });
    } catch (err) {
      setPayError(err instanceof Error ? err.message : isBn ? 'পেমেন্ট সেভ করতে সমস্যা হয়েছে।' : 'Failed to record payment.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/expenses/delete?id=${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      await qc.invalidateQueries({ queryKey: ['admin-expenses-list'] });
    } finally {
      setDeleting(false);
    }
  };

  const resetFilters = () => {
    setLocationId('');
    setCategoryId('');
    setPaymentStatus('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const columns = [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ' : 'Date' },
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Ref No' },
    { key: 'recurring', label: isBn ? 'রিকারিং' : 'Recurring' },
    { key: 'category', label: isBn ? 'ক্যাটাগরি' : 'Category' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'status', label: isBn ? 'পরিশোধের অবস্থা' : 'Status' },
    { key: 'tax', label: isBn ? 'ট্যাক্স' : 'Tax' },
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total' },
    { key: 'due', label: isBn ? 'বাকি পেমেন্ট' : 'Due' },
    { key: 'contact', label: isBn ? 'কন্টাক্ট / বিস্তারিত' : 'Contact & Note' },
    { key: 'added_by', label: isBn ? 'যোগ করেছেন' : 'Added By' },
  ];

  return (
    <div className="space-y-4">
      {/* Modern Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
          >
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'খরচের তালিকা (Expenses)' : 'Expenses'}
            </h1>
            <p className="text-xs opacity-65 mt-0.5">
              {isBn
                ? 'দৈনিক খরচ, রিকারিং খরচ ও পেমেন্ট ট্র্যাকিং'
                : 'Daily operating expenses, recurring costs & payment tracking'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilter((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              showFilter || activeFiltersCount > 0
                ? 'border-sky-500/30 bg-sky-500/10 text-sky-700'
                : 'border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{isBn ? 'ফিল্টার' : 'Filter'}</span>
            {activeFiltersCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-sky-600 text-white text-[10px] ss-num">
                {activeFiltersCount}
              </span>
            )}
          </button>

          <Can permission="expense.create">
            <Link
              to="/expenses/create"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-90 transition-opacity"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'নতুন খরচ যোগ করুন' : 'Add Expense'}</span>
            </Link>
          </Can>
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট এন্ট্রি' : 'Total Entries'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{stats.count}</p>
          </div>
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          >
            <Receipt className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সর্বমোট খরচ' : 'Total Expense'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(stats.totalAmount)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট পরিশোধিত' : 'Total Paid'}
            </p>
            <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">{formatBDT(stats.totalPaid)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'বাকি পেমেন্ট' : 'Total Due'}
            </p>
            <p className="text-xl font-bold mt-1 text-rose-600 ss-num">{formatBDT(stats.totalDue)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Collapsible Filter Panel */}
      {showFilter && (
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold opacity-80">
              {isBn ? 'খরচ ফিল্টার করুন' : 'Filter Expenses'}
            </span>
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                {isBn ? 'রিসেট করুন' : 'Reset'}
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <SelectField
              size="sm"
              value={locationId}
              onChange={(val) => {
                setLocationId(val);
                setPage(1);
              }}
              placeholder={isBn ? 'সব শাখা' : 'All Locations'}
              options={[
                { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                ...locations.map((l) => ({ value: String(l.id), label: l.name })),
              ]}
            />
            <SelectField
              size="sm"
              value={categoryId}
              onChange={(val) => {
                setCategoryId(val);
                setPage(1);
              }}
              placeholder={isBn ? 'সব খরচের ক্যাটাগরি' : 'All Categories'}
              options={[
                { value: '', label: isBn ? 'সব খরচের ক্যাটাগরি' : 'All Categories' },
                ...(catRes?.parents ?? []).map((c) => ({ value: String(c.id), label: c.name })),
              ]}
            />
            <SelectField
              size="sm"
              value={paymentStatus}
              onChange={(val) => {
                setPaymentStatus(val);
                setPage(1);
              }}
              searchable={false}
              placeholder={isBn ? 'সব পরিশোধের অবস্থা' : 'All Status'}
              options={[
                { value: '', label: isBn ? 'সব পরিশোধের অবস্থা' : 'All Payment Status' },
                { value: 'paid', label: 'Paid' },
                { value: 'partial', label: 'Partial' },
                { value: 'due', label: 'Due' },
              ]}
            />
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-slate-500/20 rounded-xl text-xs"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-slate-500/20 rounded-xl text-xs"
            />
          </div>
        </div>
      )}

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 space-y-4">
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
          searchPlaceholder={
            isBn ? 'রেফারেন্স নং, ক্যাটাগরি বা নোট খুঁজুন...' : 'Search ref no, category or note...'
          }
          exportConfig={{
            filename: 'expenses',
            title: isBn ? 'খরচের তালিকা' : 'Expenses List',
            headers: [
              isBn ? 'তারিখ' : 'Date',
              isBn ? 'রেফারেন্স নং' : 'Ref No',
              isBn ? 'ক্যাটাগরি' : 'Category',
              isBn ? 'শাখা' : 'Location',
              isBn ? 'অবস্থা' : 'Status',
              isBn ? 'ট্যাক্স' : 'Tax',
              isBn ? 'মোট টাকা' : 'Total',
              isBn ? 'বাকি' : 'Due',
            ],
            rows: rows.map((r) => [
              formatBDDateTime(r.transaction_date).full,
              r.ref_no,
              r.category_name ?? '',
              r.location_name,
              r.payment_status.toUpperCase(),
              r.tax_amount,
              r.final_total,
              r.payment_due,
            ]),
          }}
        />

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('actions') && (
                  <th className="py-3.5 px-3 font-bold no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                )}
                {isColVisible('date') && (
                  <th className="py-3.5 px-3.5 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
                )}
                {isColVisible('ref') && (
                  <th className="py-3.5 px-3.5 font-bold">{isBn ? 'রেফারেন্স নং' : 'Ref No'}</th>
                )}
                {isColVisible('recurring') && (
                  <th className="py-3.5 px-3.5 font-bold">{isBn ? 'রিকারিং' : 'Recurring'}</th>
                )}
                {isColVisible('category') && (
                  <th className="py-3.5 px-3.5 font-bold">{isBn ? 'খরচের বিষয়' : 'Category'}</th>
                )}
                {isColVisible('location') && (
                  <th className="py-3.5 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
                )}
                {isColVisible('status') && (
                  <th className="py-3.5 px-3.5 font-bold">{isBn ? 'অবস্থা' : 'Status'}</th>
                )}
                {isColVisible('tax') && (
                  <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'ট্যাক্স' : 'Tax'}</th>
                )}
                {isColVisible('total') && (
                  <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>
                )}
                {isColVisible('due') && (
                  <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'বাকি পেমেন্ট' : 'Due'}</th>
                )}
                {isColVisible('contact') && (
                  <th className="py-3.5 px-3.5 font-bold">{isBn ? 'বিস্তারিত / কন্টাক্ট' : 'Details / Contact'}</th>
                )}
                {isColVisible('added_by') && (
                  <th className="py-3.5 px-3.5 font-bold">{isBn ? 'যোগ করেছেন' : 'Added By'}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'খরচের তালিকা লোড হচ্ছে...' : 'Loading expenses...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো খরচ রেকর্ড পাওয়া যায়নি।' : 'No expense records found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r) => {
                  const dt = formatBDDateTime(r.transaction_date);
                  const detailText =
                    r.lines?.length > 1
                      ? `${r.lines.length} ${isBn ? 'টি সারি' : 'lines'} (${r.lines.map((l) => l.note || l.category_name).filter(Boolean).join(', ')})`
                      : r.additional_notes || r.lines?.[0]?.note || '';
                  return (
                    <tr key={r.id} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('actions') && (
                        <td className="py-3 px-3 no-print whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {r.payment_due > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPayTarget(r);
                                  setPayAmt(r.payment_due.toFixed(2));
                                  setPayNote('');
                                  setPayError(null);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 font-semibold transition-colors cursor-pointer"
                                title={isBn ? 'পেমেন্ট যোগ করুন' : 'Add Payment'}
                              >
                                <DollarSign className="w-3.5 h-3.5" />
                                <span className="hidden xl:inline">{isBn ? 'পে' : 'Pay'}</span>
                              </button>
                            )}
                            <Can permission="expense.delete">
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(r)}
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
                        <td className="py-3 px-3.5 whitespace-nowrap ss-num">
                          <div className="font-semibold">{dt.date}</div>
                          {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                        </td>
                      )}

                      {isColVisible('ref') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                            {r.ref_no}
                          </code>
                        </td>
                      )}

                      {isColVisible('recurring') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          {r.is_recurring ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 border border-indigo-500/20 text-[10px] font-semibold">
                              <RefreshCw className="w-3 h-3" />
                              Every {r.recur_interval} {r.recur_interval_type}
                            </span>
                          ) : (
                            <span className="opacity-40">—</span>
                          )}
                        </td>
                      )}

                      {isColVisible('category') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <div className="font-semibold">{r.category_name ?? '—'}</div>
                          {r.sub_category_name && (
                            <div className="text-[11px] opacity-60">↳ {r.sub_category_name}</div>
                          )}
                        </td>
                      )}

                      {isColVisible('location') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-slate-500/10 font-medium text-[11px]">
                            {r.location_name}
                          </span>
                        </td>
                      )}

                      {isColVisible('status') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${expenseStatusBadge(r.payment_status)}`}
                          >
                            {r.payment_status}
                          </span>
                        </td>
                      )}

                      {isColVisible('tax') && (
                        <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num opacity-75">
                          {formatBDT(Number(r.tax_amount))}
                        </td>
                      )}

                      {isColVisible('total') && (
                        <td className="py-3 px-3.5 text-right whitespace-nowrap font-bold ss-num">
                          {formatBDT(Number(r.final_total))}
                        </td>
                      )}

                      {isColVisible('due') && (
                        <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num">
                          {Number(r.payment_due) > 0 ? (
                            <span className="font-bold text-rose-600">
                              {formatBDT(Number(r.payment_due))}
                            </span>
                          ) : (
                            <span className="opacity-45">{formatBDT(0)}</span>
                          )}
                        </td>
                      )}

                      {isColVisible('contact') && (
                        <td className="py-3 px-3.5 max-w-[240px]">
                          {(r.expense_for_name || r.contact_name) && (
                            <div className="font-semibold text-[11px] truncate">
                              {r.expense_for_name || r.contact_name}
                            </div>
                          )}
                          <div className="text-[11px] opacity-70 truncate" title={detailText || undefined}>
                            {detailText || '—'}
                          </div>
                        </td>
                      )}

                      {isColVisible('added_by') && (
                        <td className="py-3 px-3.5 whitespace-nowrap opacity-75">{r.added_by_name}</td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <DataTablePagination
          total={rows.length}
          pageSize={pageSize}
          page={page}
          onPageChange={setPage}
        />
      </div>

      {/* Add Payment Modal */}
      {payTarget && (
        <Modal
          open={true}
          onClose={() => setPayTarget(null)}
          title={isBn ? `পেমেন্ট যোগ করুন (${payTarget.ref_no})` : `Add Payment (${payTarget.ref_no})`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handlePay} className="space-y-4 text-xs">
            {payError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{payError}</span>
              </div>
            )}

            <div className="rounded-xl bg-rose-500/8 border border-rose-500/20 px-3.5 py-2.5 flex items-center justify-between">
              <span className="font-medium opacity-80">{isBn ? 'বাকি পেমেন্ট:' : 'Remaining Due:'}</span>
              <strong className="text-sm text-rose-600 ss-num">{formatBDT(payTarget.payment_due)}</strong>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-semibold opacity-80">{isBn ? 'টাকার পরিমাণ *' : 'Payment Amount *'}</label>
                <button
                  type="button"
                  onClick={() => setPayAmt(payTarget.payment_due.toFixed(2))}
                  className="text-[11px] font-semibold text-sky-600 hover:underline cursor-pointer"
                >
                  {isBn ? 'পুরো বাকি বসান' : 'Fill Full Due'}
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={payAmt}
                onChange={(e) => setPayAmt(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-500/25 rounded-xl font-semibold ss-num"
              />
            </div>

            <div>
              <label className="block font-semibold opacity-80 mb-1.5">
                {isBn ? 'পেমেন্টের মাধ্যম *' : 'Payment Method *'}
              </label>
              <SelectField
                value={payMethod}
                onChange={setPayMethod}
                searchable={false}
                options={PAYMENT_METHODS.map(([k, l]) => ({ value: k, label: l }))}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-80 mb-1.5">{isBn ? 'নোট' : 'Payment Note'}</label>
              <input
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder={isBn ? 'ঐচ্ছিক নোট লিখুন...' : 'Optional payment note...'}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-500/25 rounded-xl"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/12">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 font-semibold cursor-pointer"
              >
                {isBn ? 'বন্ধ করুন' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                style={{
                  backgroundColor: 'var(--ss-accent)',
                  color: 'var(--ss-sidebar-active-text)',
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold disabled:opacity-60 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'পেমেন্ট সেভ করুন' : 'Save Payment'}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        title={isBn ? 'খরচ ডিলিট নিশ্চিত করুন' : 'Confirm Delete Expense'}
        onClose={() => setDeleteTarget(null)}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs">
          <p className="leading-relaxed opacity-80">
            {isBn ? (
              <>
                আপনি কি নিশ্চিতভাবে <strong className="font-bold">{deleteTarget?.ref_no}</strong> খরচটি মুছে ফেলতে চান?
              </>
            ) : (
              <>
                Are you sure you want to delete expense <strong className="font-bold">{deleteTarget?.ref_no}</strong>?
              </>
            )}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 font-semibold cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-60 cursor-pointer"
            >
              {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isBn ? 'ডিলিট করুন' : 'Delete'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

interface ExpenseDetailLine {
  expense_category_id: string;
  sub_category_id: string;
  note: string;
  amount: string;
}

export function ExpenseFormPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [locationId, setLocationId] = useState<number>(() => locations[0]?.id ?? 1);
  const [refNo, setRefNo] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [contactId, setContactId] = useState('');
  const [taxId, setTaxId] = useState('');
  const [notes, setNotes] = useState('');

  const [isRecurring, setIsRecurring] = useState(false);
  const [recurInterval, setRecurInterval] = useState('1');
  const [recurType, setRecurType] = useState('months');
  const [recurRep, setRecurRep] = useState('');

  const [lines, setLines] = useState<ExpenseDetailLine[]>([
    { expense_category_id: '', sub_category_id: '', note: '', amount: '0' },
  ]);

  const [paidAmount, setPaidAmount] = useState('0');
  const [paidOn, setPaidOn] = useState(new Date().toISOString().slice(0, 10));
  const [payMethod, setPayMethod] = useState('cash');
  const [payNote, setPayNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: catRes } = useQuery({
    queryKey: ['admin-expense-categories'],
    queryFn: () =>
      apiRequest<{
        parents: ExpenseCategoryRow[];
        sub_categories: ExpenseCategoryRow[];
      }>('/expenses/categories'),
  });
  const { data: conRes } = useQuery({
    queryKey: ['admin-exp-contacts'],
    queryFn: () => apiRequest<{ contacts: { id: number; name: string }[] }>('/contacts/list'),
  });
  const { data: taxRes } = useQuery({
    queryKey: ['admin-tax-rates'],
    queryFn: () => apiRequest<{ tax_rates: { id: number; name: string; amount: string }[] }>('/settings/tax-rates'),
  });

  const parents = catRes?.parents ?? [];
  const subs = catRes?.sub_categories ?? [];
  const taxRates = taxRes?.tax_rates ?? [];

  const subtotal = useMemo(
    () => lines.reduce((s, l) => s + Math.max(0, Number(l.amount || 0)), 0),
    [lines]
  );
  const taxPct = useMemo(() => {
    const t = taxRates.find((tr) => String(tr.id) === taxId);
    return t ? Number(t.amount) : 0;
  }, [taxRates, taxId]);
  const taxAmount = subtotal * (taxPct / 100);
  const totalExpense = subtotal + taxAmount;
  const dueAmount = Math.max(0, totalExpense - Number(paidAmount || 0));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subtotal <= 0) {
      setError(isBn ? 'কমপক্ষে একটি খরচের সারিতে টাকার পরিমাণ দিন।' : 'Please enter an amount on at least one expense line.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/expenses/create', {
        method: 'POST',
        body: JSON.stringify({
          location_id: locationId,
          ref_no: refNo || undefined,
          transaction_date: txDate,
          contact_id: contactId ? Number(contactId) : null,
          tax_id: taxId ? Number(taxId) : null,
          additional_notes: notes,
          is_recurring: isRecurring,
          recur_interval: isRecurring ? Number(recurInterval || 1) : null,
          recur_interval_type: isRecurring ? recurType : null,
          recur_repetitions: isRecurring && recurRep ? Number(recurRep) : null,
          lines: lines.map((l) => ({
            expense_category_id: l.expense_category_id ? Number(l.expense_category_id) : null,
            sub_category_id: l.sub_category_id ? Number(l.sub_category_id) : null,
            note: l.note,
            amount: Number(l.amount || 0),
          })),
          paid_amount: Number(paidAmount || 0),
          paid_on: paidOn,
          payment_method: payMethod,
          payment_note: payNote,
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-expenses-list'] });
      navigate('/expenses');
    } catch (err) {
      setError(err instanceof Error ? err.message : isBn ? 'খরচ সেভ করতে ব্যর্থ হয়েছে।' : 'Failed to save expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
          >
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'খরচ যোগ করুন (Add Expense)' : 'Add Expense'}
            </h1>
            <p className="text-xs opacity-65 mt-0.5">
              {isBn
                ? 'ক্যাটাগরি অনুযায়ী একাধিক খরচের সারি, ট্যাক্স ও পেমেন্ট এন্ট্রি করুন'
                : 'Record multi-line expenses, applicable tax, recurring schedules and payment'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/expenses')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isBn ? 'খরচের তালিকায় ফিরুন' : 'Back to Expenses'}</span>
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* General Info Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 sm:p-5 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div>
          <label className="block font-semibold opacity-80 mb-1.5">
            {isBn ? 'ব্যবসার শাখা *' : 'Business Location *'}
          </label>
          <SelectField
            value={String(locationId)}
            onChange={(val) => setLocationId(Number(val))}
            searchable={false}
            options={locations.map((l) => ({
              value: String(l.id),
              label: `${l.name} (${l.location_id})`,
            }))}
          />
        </div>
        <div>
          <label className="block font-semibold opacity-80 mb-1.5">
            {isBn ? 'রেফারেন্স নং' : 'Ref. No'}
          </label>
          <input
            value={refNo}
            onChange={(e) => setRefNo(e.target.value)}
            placeholder={isBn ? 'অটো জেনারেট (Auto)' : 'Auto-generated'}
            className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl text-xs"
          />
        </div>
        <div>
          <label className="block font-semibold opacity-80 mb-1.5">
            {isBn ? 'তারিখ *' : 'Date *'}
          </label>
          <input
            type="date"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl text-xs"
          />
        </div>
        <div>
          <label className="block font-semibold opacity-80 mb-1.5">
            {isBn ? 'খরচ কার জন্য (কন্টাক্ট)' : 'Expense For Contact'}
          </label>
          <SelectField
            value={contactId}
            onChange={setContactId}
            placeholder={isBn ? 'বাছাই করুন' : 'Select contact (optional)'}
            options={[
              { value: '', label: isBn ? '— কেউ নয় —' : '— None —' },
              ...(conRes?.contacts ?? []).map((c) => ({ value: String(c.id), label: c.name })),
            ]}
          />
        </div>
      </div>

      {/* Main Split: Details + Summary/Payment */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 space-y-4">
          {/* Expense Details Multi-Line Card */}
          <div className="bg-white rounded-2xl border border-slate-500/15 p-4 sm:p-5 shadow-2xs space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 opacity-70" />
                <h2 className="text-sm font-bold">{isBn ? 'খরচের বিস্তারিত সারি' : 'Expense Details'}</h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  setLines((prev) => [
                    ...prev,
                    { expense_category_id: '', sub_category_id: '', note: '', amount: '0' },
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/10 text-sky-700 font-semibold hover:bg-sky-500/20 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isBn ? 'নতুন সারি যোগ করুন' : 'Add Expense Line'}</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-500/15">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
                  <tr>
                    <th className="py-3 px-3 font-bold min-w-[170px]">{isBn ? 'খরচের ক্যাটাগরি' : 'Expense Category'}</th>
                    <th className="py-3 px-3 font-bold min-w-[160px]">{isBn ? 'সাব-ক্যাটাগরি' : 'Sub Category'}</th>
                    <th className="py-3 px-3 font-bold min-w-[160px]">{isBn ? 'নোট' : 'Note'}</th>
                    <th className="py-3 px-3 font-bold w-36">{isBn ? 'টাকার পরিমাণ' : 'Amount'}</th>
                    <th className="py-3 px-2 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-500/12">
                  {lines.map((line, idx) => {
                    const filteredSubs = subs.filter(
                      (s) => !line.expense_category_id || String(s.parent_id) === line.expense_category_id
                    );
                    return (
                      <tr key={idx} className="align-top">
                        <td className="py-2.5 px-2.5">
                          <SelectField
                            size="sm"
                            value={line.expense_category_id}
                            onChange={(val) =>
                              setLines((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, expense_category_id: val, sub_category_id: '' } : x
                                )
                              )
                            }
                            placeholder={isBn ? 'বাছাই করুন' : 'Select category'}
                            options={[
                              { value: '', label: isBn ? '— বাছাই করুন —' : '— Select —' },
                              ...parents.map((p) => ({ value: String(p.id), label: p.name })),
                            ]}
                          />
                        </td>
                        <td className="py-2.5 px-2.5">
                          <SelectField
                            size="sm"
                            value={line.sub_category_id}
                            onChange={(val) =>
                              setLines((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, sub_category_id: val } : x))
                              )
                            }
                            placeholder={isBn ? 'কোনোটিই নয়' : 'None'}
                            options={[
                              { value: '', label: isBn ? 'কোনোটিই নয়' : 'None' },
                              ...filteredSubs.map((s) => ({ value: String(s.id), label: s.name })),
                            ]}
                          />
                        </td>
                        <td className="py-2.5 px-2.5">
                          <input
                            value={line.note}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, note: e.target.value } : x))
                              )
                            }
                            placeholder={isBn ? 'সংক্ষিপ্ত বিবরণ...' : 'Line note...'}
                            className="w-full px-3 py-2 border border-slate-500/20 rounded-xl text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-2.5">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={line.amount}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, amount: e.target.value } : x))
                              )
                            }
                            className="w-full px-3 py-2 border border-slate-500/20 rounded-xl font-bold text-right ss-num text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          {lines.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title={isBn ? 'সারি মুছুন' : 'Remove row'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recurring & Notes Card */}
          <div className="bg-white rounded-2xl border border-slate-500/15 p-4 sm:p-5 shadow-2xs grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-3 rounded-xl border border-slate-500/15 bg-slate-500/4 p-3.5">
              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                />
                <CalendarClock className="w-4 h-4 text-indigo-600" />
                <span>{isBn ? 'এটি কি রিকারিং (পুনরাবৃত্তি) খরচ?' : 'Is Recurring Expense?'}</span>
              </label>

              {isRecurring ? (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div>
                    <span className="block text-[10px] opacity-60 mb-1">{isBn ? 'ব্যবধান' : 'Interval'}</span>
                    <input
                      type="number"
                      min="1"
                      value={recurInterval}
                      onChange={(e) => setRecurInterval(e.target.value)}
                      placeholder="1"
                      className="w-full px-2.5 py-2 border border-slate-500/20 rounded-xl ss-num bg-white"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] opacity-60 mb-1">{isBn ? 'সময়কাল' : 'Period'}</span>
                    <SelectField
                      size="sm"
                      value={recurType}
                      onChange={setRecurType}
                      searchable={false}
                      options={[
                        { value: 'days', label: isBn ? 'দিন' : 'Days' },
                        { value: 'months', label: isBn ? 'মাস' : 'Months' },
                        { value: 'years', label: isBn ? 'বছর' : 'Years' },
                      ]}
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] opacity-60 mb-1">{isBn ? 'কতবার' : 'Repetitions'}</span>
                    <input
                      type="number"
                      min="1"
                      value={recurRep}
                      onChange={(e) => setRecurRep(e.target.value)}
                      placeholder="∞"
                      className="w-full px-2.5 py-2 border border-slate-500/20 rounded-xl ss-num bg-white"
                    />
                  </div>
                </div>
              ) : (
                <p className="text-[11px] opacity-60">
                  {isBn
                    ? 'মাসিক ভাড়া বা বিল অটোমেটিক রিমাইন্ডারের জন্য চালু করুন।'
                    : 'Enable for recurring rent, utility bills or subscriptions.'}
                </p>
              )}
            </div>

            <div>
              <label className="block font-semibold opacity-80 mb-1.5">
                {isBn ? 'অতিরিক্ত নোট (Additional Notes)' : 'Additional Notes'}
              </label>
              <textarea
                rows={3}
                placeholder={isBn ? 'খরচের বিস্তারিত নোট লিখুন...' : 'Write extra details about this expense...'}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl text-xs"
              />
            </div>
          </div>
        </div>

        {/* Right Summary & Payment Column */}
        <div className="xl:col-span-4 space-y-4">
          {/* Tax & Total Summary */}
          <div className="bg-white rounded-2xl border border-slate-500/15 p-4 sm:p-5 shadow-2xs space-y-3 text-xs">
            <h2 className="text-sm font-bold">{isBn ? 'ট্যাক্স ও মোট হিসাব' : 'Tax & Summary'}</h2>

            <div>
              <label className="block font-semibold opacity-80 mb-1.5">
                {isBn ? 'প্রযোজ্য ট্যাক্স (Applicable Tax)' : 'Applicable Tax'}
              </label>
              <SelectField
                value={taxId}
                onChange={setTaxId}
                placeholder="None"
                searchable={false}
                options={[
                  { value: '', label: isBn ? 'ট্যাক্স নেই (None)' : 'None' },
                  ...taxRates.map((tr) => ({
                    value: String(tr.id),
                    label: `${tr.name} (${Number(tr.amount)}%)`,
                  })),
                ]}
              />
            </div>

            <div className="rounded-xl bg-slate-500/6 border border-slate-500/12 p-3.5 space-y-2">
              <div className="flex justify-between opacity-75">
                <span>{isBn ? 'উপ-মোট (Subtotal)' : 'Subtotal'}</span>
                <span className="font-semibold ss-num">{formatBDT(subtotal)}</span>
              </div>
              <div className="flex justify-between opacity-75">
                <span>{isBn ? 'ট্যাক্স' : 'Tax'} ({taxPct}%)</span>
                <span className="font-semibold ss-num">{formatBDT(taxAmount)}</span>
              </div>
              <div className="pt-2 border-t border-slate-500/15 flex justify-between items-baseline">
                <span className="font-bold">{isBn ? 'সর্বমোট খরচ' : 'Total Expense'}</span>
                <span style={{ color: 'var(--ss-accent)' }} className="text-lg font-extrabold ss-num">
                  {formatBDT(totalExpense)}
                </span>
              </div>
              <div className="pt-1 text-[11px] font-medium opacity-75">
                {amountInWords(totalExpense)}
              </div>
            </div>
          </div>

          {/* Payment Info */}
          <div className="bg-white rounded-2xl border border-slate-500/15 p-4 sm:p-5 shadow-2xs space-y-3.5 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">{isBn ? 'পেমেন্ট তথ্য' : 'Payment Info'}</h2>
              {totalExpense > 0 && (
                <button
                  type="button"
                  onClick={() => setPaidAmount(totalExpense.toFixed(2))}
                  className="text-[11px] font-semibold text-sky-600 hover:underline cursor-pointer"
                >
                  {isBn ? 'সম্পূর্ণ পরিশোধ' : 'Pay Full'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3">
              <div>
                <label className="block font-semibold opacity-80 mb-1.5">
                  {isBn ? 'পরিশোধিত টাকা *' : 'Paid Amount *'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl font-bold ss-num text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold opacity-80 mb-1.5">
                  {isBn ? 'পরিশোধের তারিখ *' : 'Paid On *'}
                </label>
                <input
                  type="date"
                  value={paidOn}
                  onChange={(e) => setPaidOn(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold opacity-80 mb-1.5">
                  {isBn ? 'পেমেন্টের মাধ্যম *' : 'Payment Method *'}
                </label>
                <SelectField
                  value={payMethod}
                  onChange={setPayMethod}
                  searchable={false}
                  options={PAYMENT_METHODS.map(([k, l]) => ({ value: k, label: l }))}
                />
              </div>
              <div>
                <label className="block font-semibold opacity-80 mb-1.5">
                  {isBn ? 'পেমেন্ট নোট' : 'Payment Note'}
                </label>
                <input
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder={isBn ? 'ঐচ্ছিক নোট...' : 'Optional note...'}
                  className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-rose-500/8 border border-rose-500/20 px-3.5 py-2.5">
              <span className="font-semibold opacity-80">{isBn ? 'বাকি পেমেন্ট:' : 'Payment Due:'}</span>
              <span className="font-extrabold text-sm text-rose-600 ss-num">{formatBDT(dueAmount)}</span>
            </div>

            <button
              type="submit"
              disabled={saving}
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs font-bold shadow-sm hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'খরচ সেভ করুন' : 'Save Expense'}</span>
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

export function ExpenseCategoriesPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'main' | 'sub'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [isSub, setIsSub] = useState(false);
  const [parentId, setParentId] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ExpenseCategoryRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-expense-categories'],
    queryFn: () =>
      apiRequest<{
        categories: ExpenseCategoryRow[];
        parents: ExpenseCategoryRow[];
      }>('/expenses/categories'),
  });

  const rows = useMemo(() => data?.categories ?? [], [data]);
  const parents = useMemo(() => data?.parents ?? [], [data]);

  const stats = useMemo(() => {
    const mainCount = rows.filter((c) => c.parent_id === 0).length;
    const subCount = rows.filter((c) => c.parent_id > 0).length;
    return { total: rows.length, mainCount, subCount };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((c) => {
      if (kindFilter === 'main' && c.parent_id > 0) return false;
      if (kindFilter === 'sub' && c.parent_id === 0) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.code ?? '').toLowerCase().includes(q) ||
        (c.parent_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, search, kindFilter]);

  const pagedRows = paginateRows(filteredRows);

  const openNew = () => {
    setEditId(null);
    setName('');
    setCode('');
    setIsSub(false);
    setParentId(parents[0] ? String(parents[0].id) : '');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (c: ExpenseCategoryRow) => {
    setEditId(c.id);
    setName(c.name);
    setCode(c.code ?? '');
    setIsSub(c.parent_id > 0);
    setParentId(c.parent_id > 0 ? String(c.parent_id) : '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSub && !parentId) {
      setFormError(isBn ? 'অনুগ্রহ করে মূল ক্যাটাগরি বাছাই করুন।' : 'Please select a parent category.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        name: name.trim(),
        code: code.trim(),
        is_sub_category: isSub,
        parent_id: isSub && parentId ? Number(parentId) : 0,
      };
      if (editId) {
        await apiRequest(`/expenses/categories?id=${editId}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
      } else {
        await apiRequest('/expenses/categories', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      }
      setModalOpen(false);
      await qc.invalidateQueries({ queryKey: ['admin-expense-categories'] });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : isBn ? 'সেভ করতে সমস্যা হয়েছে।' : 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/expenses/categories?id=${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      await qc.invalidateQueries({ queryKey: ['admin-expense-categories'] });
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    { key: 'name', label: isBn ? 'ক্যাটাগরির নাম' : 'Category Name' },
    { key: 'code', label: isBn ? 'ক্যাটাগরি কোড' : 'Category Code' },
    { key: 'parent', label: isBn ? 'মূল ক্যাটাগরি' : 'Parent Category' },
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
  ];

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
          >
            <FolderTree className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'খরচের ক্যাটাগরি (Expense Categories)' : 'Expense Categories'}
            </h1>
            <p className="text-xs opacity-65 mt-0.5">
              {isBn
                ? 'মূল ক্যাটাগরি ও সাব-ক্যাটাগরি ব্যবস্থাপনা'
                : 'Organize operating expenses into parent categories & sub-categories'}
            </p>
          </div>
        </div>

        <Can permission="expense.create">
          <button
            type="button"
            onClick={openNew}
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? 'ক্যাটাগরি যোগ করুন' : 'Add Category'}</span>
          </button>
        </Can>
      </div>

      {/* 3-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ক্যাটাগরি' : 'Total Categories'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{stats.total}</p>
          </div>
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          >
            <FolderTree className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মূল ক্যাটাগরি' : 'Main Categories'}
            </p>
            <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">{stats.mainCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <Tag className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সাব-ক্যাটাগরি' : 'Sub-Categories'}
            </p>
            <p className="text-xl font-bold mt-1 text-sky-600 ss-num">{stats.subCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/12 text-xs">
            {(
              [
                { id: 'all', label: isBn ? `সব (${stats.total})` : `All (${stats.total})` },
                { id: 'main', label: isBn ? `মূল ক্যাটাগরি (${stats.mainCount})` : `Main (${stats.mainCount})` },
                { id: 'sub', label: isBn ? `সাব-ক্যাটাগরি (${stats.subCount})` : `Sub (${stats.subCount})` },
              ] as const
            ).map((opt) => {
              const active = kindFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setKindFilter(opt.id);
                    setPage(1);
                  }}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--ss-accent)',
                          color: 'var(--ss-sidebar-active-text)',
                        }
                      : undefined
                  }
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                    active ? 'shadow-2xs' : 'opacity-70 hover:opacity-100 hover:bg-slate-500/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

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
          searchPlaceholder={isBn ? 'নাম বা কোড দিয়ে খুঁজুন...' : 'Search name or code...'}
          exportConfig={{
            filename: 'expense-categories',
            title: isBn ? 'খরচের ক্যাটাগরি' : 'Expense Categories',
            headers: [
              isBn ? 'ক্যাটাগরির নাম' : 'Category Name',
              isBn ? 'কোড' : 'Code',
              isBn ? 'মূল ক্যাটাগরি' : 'Parent Category',
            ],
            rows: filteredRows.map((c) => [c.name, c.code ?? '', c.parent_name ?? '—']),
          }}
        />

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('name') && (
                  <th className="py-3.5 px-4 font-bold">{isBn ? 'খরচের বিষয়ের নাম' : 'Category Name'}</th>
                )}
                {isColVisible('code') && (
                  <th className="py-3.5 px-4 font-bold">{isBn ? 'ক্যাটাগরি কোড' : 'Category Code'}</th>
                )}
                {isColVisible('parent') && (
                  <th className="py-3.5 px-4 font-bold">{isBn ? 'মূল ক্যাটাগরি' : 'Parent Category'}</th>
                )}
                {isColVisible('actions') && (
                  <th className="py-3.5 px-4 font-bold text-right no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'লোড হচ্ছে...' : 'Loading categories...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো খরচের ক্যাটাগরি নেই।' : 'No expense categories found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((c) => {
                  const isChild = c.parent_id > 0;
                  return (
                    <tr key={c.id} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('name') && (
                        <td className="py-3 px-4">
                          <div className={`flex items-center gap-2.5 ${isChild ? 'pl-4' : ''}`}>
                            <div
                              style={
                                !isChild
                                  ? {
                                      backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
                                      color: 'var(--ss-accent)',
                                    }
                                  : undefined
                              }
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                isChild ? 'bg-sky-500/10 text-sky-600' : ''
                              }`}
                            >
                              {isChild ? <Layers className="w-4 h-4" /> : <Tag className="w-4 h-4" />}
                            </div>
                            <div>
                              <p className="font-bold text-[13px]">
                                {isChild ? `↳ ${c.name}` : c.name}
                              </p>
                              <p className="text-[11px] opacity-55">
                                {isChild ? (isBn ? 'সাব-ক্যাটাগরি' : 'Sub-category') : isBn ? 'মূল ক্যাটাগরি' : 'Main Category'}
                              </p>
                            </div>
                          </div>
                        </td>
                      )}

                      {isColVisible('code') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          {c.code ? (
                            <code className="px-2.5 py-1 rounded-lg bg-slate-500/10 border border-slate-500/15 font-mono text-[11px] font-bold">
                              {c.code}
                            </code>
                          ) : (
                            <span className="opacity-45">—</span>
                          )}
                        </td>
                      )}

                      {isColVisible('parent') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          {c.parent_name ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 border border-sky-500/20 text-[11px] font-semibold">
                              {c.parent_name}
                            </span>
                          ) : (
                            <span className="opacity-45">—</span>
                          )}
                        </td>
                      )}

                      {isColVisible('actions') && (
                        <td className="py-3 px-4 text-right no-print whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <Can permission="expense.update">
                              <button
                                type="button"
                                onClick={() => openEdit(c)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 font-semibold transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>{isBn ? 'এডিট' : 'Edit'}</span>
                              </button>
                            </Can>
                            <Can permission="expense.delete">
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(c)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 font-semibold transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{isBn ? 'ডিলিট' : 'Delete'}</span>
                              </button>
                            </Can>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <DataTablePagination
          total={filteredRows.length}
          pageSize={pageSize}
          page={page}
          onPageChange={setPage}
        />
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editId
            ? isBn
              ? 'খরচের ক্যাটাগরি এডিট করুন'
              : 'Edit Expense Category'
            : isBn
              ? 'খরচের ক্যাটাগরি যোগ করুন'
              : 'Add Expense Category'
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {formError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              {isBn ? 'খরচের বিষয়ের নাম *' : 'Category Name *'}
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isBn ? 'যেমন: দোকান ভাড়া ও ইউটিলিটি' : 'e.g. Shop Rent & Utilities'}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-500/25 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              {isBn ? 'ক্যাটাগরি কোড' : 'Category Code'}
            </label>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. EXP-RENT"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-500/25 rounded-xl font-mono"
            />
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-slate-500/15 bg-slate-500/4 px-3.5 py-2.5 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={isSub}
              onChange={(e) => setIsSub(e.target.checked)}
            />
            <span>{isBn ? 'সাব-ক্যাটাগরি হিসেবে যোগ করুন' : 'Add as sub-category'}</span>
          </label>

          {isSub && (
            <div>
              <label className="block font-semibold opacity-80 mb-1.5">
                {isBn ? 'মূল ক্যাটাগরি *' : 'Parent Category *'}
              </label>
              <SelectField
                value={parentId}
                onChange={setParentId}
                placeholder={isBn ? 'মূল ক্যাটাগরি বাছাই করুন' : 'Select parent category'}
                options={[
                  { value: '', label: isBn ? '— বাছাই করুন —' : '— Select —' },
                  ...parents
                    .filter((p) => p.id !== editId)
                    .map((p) => ({ value: String(p.id), label: p.name })),
                ]}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/12">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 font-semibold cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save Category'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        title={isBn ? 'ক্যাটাগরি ডিলিট নিশ্চিত করুন' : 'Confirm Delete Category'}
        onClose={() => setDeleteTarget(null)}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs">
          <p className="leading-relaxed opacity-80">
            {isBn ? (
              <>
                আপনি কি নিশ্চিতভাবে <strong className="font-bold">{deleteTarget?.name}</strong> ক্যাটাগরিটি মুছে ফেলতে চান?
              </>
            ) : (
              <>
                Are you sure you want to delete category <strong className="font-bold">{deleteTarget?.name}</strong>?
              </>
            )}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 font-semibold cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-60 cursor-pointer"
            >
              {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isBn ? 'ডিলিট করুন' : 'Delete'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
