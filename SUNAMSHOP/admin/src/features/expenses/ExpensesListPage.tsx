import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Filter, Plus, Wallet } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDDateTime } from '../../lib/formatters';
import { Can } from '../../lib/permissions';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import type { ExpenseCategoryRow, ExpenseRow } from './types';
import { ExpenseFilterPanel } from './components/ExpenseFilterPanel';
import { ExpensesKpiStrip, ExpensesListTable } from './components/ExpensesListTable';
import { ExpenseListModals } from './components/ExpenseListModals';

export function ExpensesListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const qc = useQueryClient();

  const [showFilter, setShowFilter] = useState(false);
  const [locationId, setLocationId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [contactId, setContactId] = useState('');
  const [expenseFor, setExpenseFor] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [payTarget, setPayTarget] = useState<ExpenseRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExpenseRow | null>(null);

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (categoryId) qs.set('category_id', categoryId);
  if (subCategoryId) qs.set('sub_category_id', subCategoryId);
  if (contactId) qs.set('contact_id', contactId);
  if (expenseFor) qs.set('expense_for', expenseFor);
  if (paymentStatus) qs.set('payment_status', paymentStatus);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (search) qs.set('search', search);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-expenses-list', locationId, categoryId, subCategoryId, contactId, expenseFor, paymentStatus, startDate, endDate, search],
    queryFn: () => apiRequest<{ expenses: ExpenseRow[] }>(`/expenses/list?${qs.toString()}`),
  });
  const { data: catRes } = useQuery({
    queryKey: ['admin-expense-categories'],
    queryFn: () =>
      apiRequest<{
        categories: ExpenseCategoryRow[];
        parents: ExpenseCategoryRow[];
        sub_categories?: ExpenseCategoryRow[];
      }>('/expenses/categories'),
  });
  const { data: expContactMeta } = useQuery({
    queryKey: ['admin-exp-contacts-meta'],
    queryFn: () =>
      apiRequest<{
        contacts: { id: number; name: string }[];
        staff_users?: { id: number; name: string }[];
      }>('/contacts/list'),
    enabled: showFilter,
  });

  const rows = useMemo(() => data?.expenses ?? [], [data]);
  const pagedRows = paginateRows(rows);
  const activeFiltersCount = [
    locationId,
    categoryId,
    subCategoryId,
    contactId,
    expenseFor,
    paymentStatus,
    startDate,
    endDate,
  ].filter(Boolean).length;

  const stats = useMemo(() => {
    let totalAmount = 0;
    let totalPaid = 0;
    let totalDue = 0;
    for (const r of rows) {
      totalAmount += Number(r.final_total || 0);
      totalPaid += Number(r.paid_amount || 0);
      totalDue += Number(r.payment_due || 0);
    }
    return { count: rows.length, totalAmount, totalPaid, totalDue };
  }, [rows]);

  const resetFilters = () => {
    setLocationId('');
    setCategoryId('');
    setSubCategoryId('');
    setContactId('');
    setExpenseFor('');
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

      <ExpensesKpiStrip isBn={isBn} stats={stats} />

      {showFilter && (
        <ExpenseFilterPanel
          isBn={isBn}
          activeFiltersCount={activeFiltersCount}
          onReset={resetFilters}
          locations={locations}
          parents={catRes?.parents ?? []}
          subCategories={catRes?.sub_categories ?? []}
          contacts={expContactMeta?.contacts ?? []}
          staffUsers={expContactMeta?.staff_users ?? []}
          locationId={locationId}
          onLocationChange={(val) => {
            setLocationId(val);
            setPage(1);
          }}
          categoryId={categoryId}
          onCategoryChange={(val) => {
            setCategoryId(val);
            setSubCategoryId('');
            setPage(1);
          }}
          subCategoryId={subCategoryId}
          onSubCategoryChange={(val) => {
            setSubCategoryId(val);
            setPage(1);
          }}
          contactId={contactId}
          onContactChange={(val) => {
            setContactId(val);
            setPage(1);
          }}
          expenseFor={expenseFor}
          onExpenseForChange={(val) => {
            setExpenseFor(val);
            setPage(1);
          }}
          paymentStatus={paymentStatus}
          onPaymentStatusChange={(val) => {
            setPaymentStatus(val);
            setPage(1);
          }}
          startDate={startDate}
          onStartDateChange={(val) => {
            setStartDate(val);
            setPage(1);
          }}
          endDate={endDate}
          onEndDateChange={(val) => {
            setEndDate(val);
            setPage(1);
          }}
        />
      )}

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

        <ExpensesListTable
          isBn={isBn}
          isLoading={isLoading}
          pagedRows={pagedRows}
          isColVisible={isColVisible}
          onPay={setPayTarget}
          onDelete={setDeleteTarget}
        />

        <DataTablePagination total={rows.length} pageSize={pageSize} page={page} onPageChange={setPage} />
      </div>

      <ExpenseListModals
        isBn={isBn}
        payTarget={payTarget}
        deleteTarget={deleteTarget}
        onClosePay={() => setPayTarget(null)}
        onCloseDelete={() => setDeleteTarget(null)}
        onRefresh={async () => {
          await qc.invalidateQueries({ queryKey: ['admin-expenses-list'] });
        }}
      />
    </div>
  );
}
