import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { CreditCard, DollarSign, Receipt, Wallet } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { PAYMENT_METHODS, paymentMethodLabel } from '../../../lib/sales-constants';
import {
  DataTablePagination,
  DataTableToolbar,
  exportRowsToCsv,
  useDataTableState,
} from '../../../components/ui/DataTableToolbar';
import { SelectField } from '../../../components/ui/SelectField';
import { ReportShell } from '../ReportLayout';
import { PaymentReportTable, type PaymentReportRow } from './PaymentReportTable';

export function PaymentReportBase({ mode }: { mode: 'purchase' | 'sell' }) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (methodFilter) qs.set('method', methodFilter);

  const isPurchase = mode === 'purchase';
  const { data, isLoading } = useQuery({
    queryKey: ['report-payments', mode, locationId, startDate, endDate, methodFilter],
    queryFn: () =>
      apiRequest<{ payments: PaymentReportRow[] }>(
        `${isPurchase ? '/reports/purchase-payment' : '/reports/sell-payment'}?${qs.toString()}`
      ),
  });

  const allRows = useMemo(() => data?.payments ?? [], [data]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((r) => {
      if (isPurchase && methodFilter && r.method !== methodFilter) return false;
      if (!q) return true;
      return (
        r.payment_ref_no.toLowerCase().includes(q) ||
        (r.supplier_name ?? '').toLowerCase().includes(q) ||
        (r.customer_name ?? '').toLowerCase().includes(q) ||
        (r.purchase_ref_no ?? '').toLowerCase().includes(q) ||
        (r.sell_invoice_no ?? '').toLowerCase().includes(q)
      );
    });
  }, [allRows, search, isPurchase, methodFilter]);

  const pagedRows = paginateRows(filteredRows);

  const stats = useMemo(() => {
    let totalAmount = 0;
    let cashAmount = 0;
    let digitalAmount = 0;
    for (const r of filteredRows) {
      const amt = Number(r.amount || 0);
      totalAmount += amt;
      if (r.method === 'cash') cashAmount += amt;
      else digitalAmount += amt;
    }
    return { count: filteredRows.length, totalAmount, cashAmount, digitalAmount };
  }, [filteredRows]);

  const columns = [
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Payment Ref' },
    { key: 'date', label: isBn ? 'পরিশোধের তারিখ' : 'Paid On' },
    { key: 'amount', label: isBn ? 'টাকার পরিমাণ' : 'Amount' },
    { key: 'contact', label: isPurchase ? (isBn ? 'সাপ্লায়ার' : 'Supplier') : isBn ? 'কাস্টমার' : 'Customer' },
    ...(!isPurchase ? [{ key: 'group', label: isBn ? 'ক্রেতার গ্রুপ' : 'Customer Group' }] : []),
    { key: 'method', label: isBn ? 'পেমেন্টের মাধ্যম' : 'Payment Method' },
    { key: 'tx', label: isPurchase ? (isBn ? 'ক্রয় রেফ' : 'Purchase Ref') : isBn ? 'চালান নং' : 'Invoice No' },
  ];

  return (
    <ReportShell
      title={
        isPurchase
          ? isBn
            ? 'ক্রয় পেমেন্ট রিপোর্ট (Purchase Payment Report)'
            : 'Purchase Payment Report'
          : isBn
            ? 'বিক্রয় পেমেন্ট রিপোর্ট (Sell Payment Report)'
            : 'Sell Payment Report'
      }
      subtitle={
        isPurchase
          ? isBn
            ? 'সাপ্লায়ারকে প্রদত্ত সব পেমেন্টের বিস্তারিত বিবরণ'
            : 'Supplier payment transactions across cash, bank & cards'
          : isBn
            ? 'কাস্টমারের কাছ থেকে প্রাপ্ত সব পেমেন্টের বিস্তারিত বিবরণ'
            : 'Customer payment collections by invoice, group & method'
      }
      locationId={locationId}
      onLocationChange={(v) => {
        setLocationId(v);
        setPage(1);
      }}
      startDate={startDate}
      onStartDateChange={(v) => {
        setStartDate(v);
        setPage(1);
      }}
      endDate={endDate}
      onEndDateChange={(v) => {
        setEndDate(v);
        setPage(1);
      }}
      extraFilters={
        <div className="min-w-[190px]">
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'পেমেন্টের মাধ্যম' : 'Payment Method'}</label>
          <SelectField
            size="sm"
            value={methodFilter}
            onChange={(val) => {
              setMethodFilter(val);
              setPage(1);
            }}
            placeholder={isBn ? 'সব মাধ্যম' : 'All Methods'}
            options={[
              { value: '', label: isBn ? 'সব মাধ্যম' : 'All Methods' },
              ...PAYMENT_METHODS.map(([k, l]) => ({ value: k, label: l })),
            ]}
          />
        </div>
      }
      onExportCsv={() =>
        exportRowsToCsv(
          `${mode}-payment-report.csv`,
          ['Payment Ref', 'Paid On', 'Amount', 'Contact', 'Method', 'Transaction'],
          filteredRows.map((r) => [
            r.payment_ref_no,
            r.paid_on,
            r.amount,
            r.supplier_name ?? r.customer_name ?? '-',
            r.method,
            r.purchase_ref_no ?? r.sell_invoice_no ?? '-',
          ])
        )
      }
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট লেনদেন' : 'Total Payments'}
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
              {isPurchase ? (isBn ? 'সর্বমোট পরিশোধ' : 'Total Paid Out') : isBn ? 'সর্বমোট আদায়' : 'Total Collected'}
            </p>
            <p className={`text-xl font-bold mt-1 ss-num ${isPurchase ? 'text-sky-600' : 'text-emerald-600'}`}>
              {formatBDT(stats.totalAmount)}
            </p>
          </div>
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isPurchase ? 'bg-sky-500/10 text-sky-600' : 'bg-emerald-500/10 text-emerald-600'
            }`}
          >
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'নগদ (Cash)' : 'Cash Payments'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(stats.cashAmount)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'ব্যাংক / কার্ড / অন্যান্য' : 'Bank / Card / Digital'}
            </p>
            <p className="text-xl font-bold mt-1 text-indigo-600 ss-num">{formatBDT(stats.digitalAmount)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4 text-xs">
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
            isBn ? 'রেফারেন্স, কন্টাক্ট বা চালান নং খুঁজুন...' : 'Search payment ref, contact or invoice...'
          }
          exportConfig={{
            filename: `${mode}-payment-report`,
            title: isPurchase ? 'Purchase Payment Report' : 'Sell Payment Report',
            headers: [
              'Payment Ref',
              'Paid On',
              'Amount',
              isPurchase ? 'Supplier' : 'Customer',
              ...(!isPurchase ? ['Customer Group'] : []),
              'Method',
              isPurchase ? 'Purchase Ref' : 'Invoice No',
            ],
            rows: filteredRows.map((r) => [
              r.payment_ref_no,
              formatBDDateTime(r.paid_on).full,
              r.amount,
              r.supplier_name ?? r.customer_name ?? '-',
              ...(!isPurchase ? [r.customer_group_name ?? '-'] : []),
              paymentMethodLabel(r.method),
              r.purchase_ref_no ?? r.sell_invoice_no ?? '-',
            ]),
          }}
        />

        <PaymentReportTable
          isPurchase={isPurchase}
          isBn={isBn}
          isLoading={isLoading}
          pagedRows={pagedRows}
          filteredCount={filteredRows.length}
          totalAmount={stats.totalAmount}
          isColVisible={isColVisible}
        />

        <DataTablePagination
          total={filteredRows.length}
          pageSize={pageSize}
          page={page}
          onPageChange={setPage}
        />
      </div>
    </ReportShell>
  );
}
