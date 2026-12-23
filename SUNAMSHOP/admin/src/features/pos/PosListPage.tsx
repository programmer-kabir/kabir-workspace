import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Filter, MonitorSmartphone, Plus, Printer, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDDateTime, formatBDT } from '../../lib/formatters';
import { useAuth } from '../../lib/auth-context';
import { Can } from '../../lib/permissions';
import { paymentMethodLabel } from '../../lib/sales-constants';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { SelectField } from '../../components/ui/SelectField';
import { Modal } from '../../components/ui/Modal';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import { ReceiptPrintModal, type PrintableSaleDetail } from '../../components/print/ReceiptPrintModal';

interface PosSaleRow {
  id: number;
  transaction_date: string;
  invoice_no: string;
  customer_name: string;
  customer_mobile: string | null;
  location_name: string;
  payment_status: string;
  payment_methods: string;
  final_total: string;
  paid_amount: string;
  sell_due: number;
  total_return_amount: string;
  shipping_status: string | null;
  total_items: string;
  added_by_name: string;
}

export function PosListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const qc = useQueryClient();

  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [locationId, setLocationId] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [printDocs, setPrintDocs] = useState<PrintableSaleDetail[] | null>(null);
  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const posColumns = [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'invoice', label: isBn ? 'চালান নং' : 'Invoice No' },
    { key: 'customer', label: isBn ? 'কাস্টমারের নাম' : 'Customer' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'payment_status', label: isBn ? 'অবস্থা' : 'Status' },
    { key: 'payment_methods', label: isBn ? 'পেমেন্ট মাধ্যম' : 'Method' },
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total' },
    { key: 'paid', label: isBn ? 'পরিশোধিত' : 'Paid' },
    { key: 'due', label: isBn ? 'বাকি' : 'Sell Due' },
    { key: 'items', label: isBn ? 'আইটেম' : 'Items' },
    { key: 'added_by', label: isBn ? 'যোগ করেছেন' : 'Added By' },
  ];

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (paymentStatus) qs.set('payment_status', paymentStatus);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (search) qs.set('search', search);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-pos-list', locationId, paymentStatus, startDate, endDate, search],
    queryFn: () => apiRequest<{ sales: PosSaleRow[] }>(`/pos/list?${qs.toString()}`),
  });

  const rows = data?.sales ?? [];
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { toast, clear, success: showToastSuccess, error: showToastError } = useLuxuryToast();

  const handlePrint = async (id: number) => {
    try {
      const res = await apiRequest<PrintableSaleDetail>(`/pos/receipt?id=${id}`);
      setPrintDocs([res]);
    } catch (err) {
      showToastError(err instanceof Error ? err.message : 'রিসিট লোড করা যায়নি।');
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await apiRequest(`/sales/delete?id=${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      await qc.invalidateQueries({ queryKey: ['admin-pos-list'] });
      showToastSuccess(isBn ? 'POS বিক্রয় ডিলিট হয়েছে!' : 'POS sale deleted!');
    } catch (err) {
      setDeleteId(null);
      showToastError(err instanceof Error ? err.message : 'ডিলিট করা যায়নি।');
    } finally {
      setDeleting(false);
    }
  };

  const leadFooterSpan = ['actions', 'date', 'invoice', 'customer', 'location', 'payment_status', 'payment_methods'].filter(
    isColVisible
  ).length;
  const trailFooterSpan = ['items', 'added_by'].filter(isColVisible).length;

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
          >
            <MonitorSmartphone className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'POS বিক্রয় তালিকা (List POS)' : 'List POS'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn ? 'POS টার্মিনাল থেকে হওয়া সব বিক্রয়ের তালিকা' : 'All sales processed through POS terminal'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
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
          <Can permission="pos.create">
            <Link
              to="/pos/create"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'নতুন POS বিল' : 'Add POS Sale'}</span>
            </Link>
          </Can>
        </div>
      </div>

      {showFilter && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'ব্যবসার শাখা' : 'Business Location'}
            </label>
            <SelectField
              value={locationId}
              onChange={setLocationId}
              options={[
                { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                ...locations.map((l) => ({ value: String(l.id), label: l.name })),
              ]}
            />
          </div>
          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'পরিশোধের অবস্থা' : 'Payment Status'}
            </label>
            <SelectField
              value={paymentStatus}
              onChange={setPaymentStatus}
              options={[
                { value: '', label: isBn ? 'সব' : 'All' },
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
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'শেষ তারিখ' : 'End Date'}
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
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
          exportConfig={{
            filename: 'pos-sales',
            title: isBn ? 'POS বিক্রয় তালিকা' : 'POS Sales List',
            headers: [
              isBn ? 'তারিখ ও সময়' : 'Date & Time',
              isBn ? 'চালান নং' : 'Invoice No',
              isBn ? 'কাস্টমার' : 'Customer',
              isBn ? 'শাখা' : 'Location',
              isBn ? 'অবস্থা' : 'Status',
              isBn ? 'মোট টাকা' : 'Total',
              isBn ? 'পরিশোধিত' : 'Paid',
              'Sell Due',
            ],
            rows: rows.map((r) => [
              formatBDDateTime(r.transaction_date).full,
              r.invoice_no,
              r.customer_name,
              r.location_name,
              r.payment_status,
              r.final_total,
              r.paid_amount,
              r.sell_due,
            ]),
          }}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={posColumns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
        />

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('actions') && <th className="py-3 px-4 font-bold no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>}
                {isColVisible('date') && <th className="py-3 px-3.5 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
                {isColVisible('invoice') && <th className="py-3 px-3.5 font-bold">{isBn ? 'চালান নং' : 'Invoice No'}</th>}
                {isColVisible('customer') && <th className="py-3 px-3.5 font-bold">{isBn ? 'কাস্টমারের নাম' : 'Customer'}</th>}
                {isColVisible('location') && <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
                {isColVisible('payment_status') && <th className="py-3 px-3.5 font-bold">{isBn ? 'অবস্থা' : 'Status'}</th>}
                {isColVisible('payment_methods') && <th className="py-3 px-3.5 font-bold">{isBn ? 'পেমেন্ট মাধ্যম' : 'Method'}</th>}
                {isColVisible('total') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>}
                {isColVisible('paid') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'পরিশোধিত' : 'Paid'}</th>}
                {isColVisible('due') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বাকি' : 'Sell Due'}</th>}
                {isColVisible('items') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'আইটেম' : 'Items'}</th>}
                {isColVisible('added_by') && <th className="py-3 px-4 font-bold">{isBn ? 'যোগ করেছেন' : 'Added By'}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={12} className="py-10 text-center opacity-50">
                    {isBn ? 'লোড হচ্ছে...' : 'Loading POS sales...'}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-10 text-center opacity-50">
                    {isBn ? 'কোনো POS বিক্রয় পাওয়া যায়নি।' : 'No POS sales found.'}
                  </td>
                </tr>
              ) : (
                paginateRows(rows).map((r) => {
                  const dt = formatBDDateTime(r.transaction_date);
                  const hasDue = Number(r.sell_due) > 0.009;
                  return (
                    <tr key={r.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                      {isColVisible('actions') && (
                        <td className="py-3 px-4 no-print">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handlePrint(r.id)}
                              className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 transition-colors cursor-pointer"
                              title="Print Receipt"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <Can permission="pos.delete">
                              <button
                                type="button"
                                onClick={() => setDeleteId(r.id)}
                                className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </Can>
                          </div>
                        </td>
                      )}
                      {isColVisible('date') && (
                        <td className="py-3 px-3.5 whitespace-nowrap ss-num">
                          <span className="font-semibold">{dt.date}</span>
                          {dt.time && <span className="ml-2 text-[11px] opacity-60">{dt.time}</span>}
                        </td>
                      )}
                      {isColVisible('invoice') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => void handlePrint(r.id)}
                            style={{ color: 'var(--ss-accent)' }}
                            className="inline-flex px-2.5 py-1 rounded-lg bg-slate-500/8 hover:bg-slate-500/15 font-semibold transition-colors cursor-pointer"
                          >
                            {r.invoice_no}
                          </button>
                        </td>
                      )}
                      {isColVisible('customer') && (
                        <td className="py-3 px-3.5">
                          <div className="font-medium">{r.customer_name}</div>
                          {r.customer_mobile && (
                            <div className="text-[10.5px] opacity-55 ss-num">{r.customer_mobile}</div>
                          )}
                        </td>
                      )}
                      {isColVisible('location') && <td className="py-3 px-3.5 opacity-80">{r.location_name}</td>}
                      {isColVisible('payment_status') && (
                        <td className="py-3 px-3.5">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase ${
                              r.payment_status === 'paid'
                                ? 'bg-emerald-500/15 text-emerald-600'
                                : r.payment_status === 'partial'
                                  ? 'bg-amber-500/15 text-amber-600'
                                  : 'bg-rose-500/15 text-rose-600'
                            }`}
                          >
                            {r.payment_status}
                          </span>
                        </td>
                      )}
                      {isColVisible('payment_methods') && (
                        <td className="py-3 px-3.5 opacity-85">
                          {r.payment_methods
                            ? r.payment_methods
                                .split(',')
                                .map((m) => paymentMethodLabel(m.trim()))
                                .join(', ')
                            : '-'}
                        </td>
                      )}
                      {isColVisible('total') && (
                        <td className="py-3 px-3.5 text-right font-bold whitespace-nowrap ss-num">
                          {formatBDT(Number(r.final_total))}
                        </td>
                      )}
                      {isColVisible('paid') && (
                        <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num opacity-85">
                          {formatBDT(Number(r.paid_amount))}
                        </td>
                      )}
                      {isColVisible('due') && (
                        <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num">
                          {hasDue ? (
                            <span className="inline-flex px-2.5 py-0.5 rounded-lg bg-rose-500/10 text-rose-600 font-bold">
                              {formatBDT(Number(r.sell_due))}
                            </span>
                          ) : (
                            <span className="opacity-55">{formatBDT(0)}</span>
                          )}
                        </td>
                      )}
                      {isColVisible('items') && (
                        <td className="py-3 px-3.5 text-right ss-num font-medium">
                          {Number(r.total_items).toFixed(2)}
                        </td>
                      )}
                      {isColVisible('added_by') && <td className="py-3 px-4 opacity-80">{r.added_by_name}</td>}
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-500/20 bg-slate-500/8 font-bold text-xs ss-num">
                {leadFooterSpan > 0 && (
                  <td colSpan={leadFooterSpan} className="py-3 px-3.5 text-right">
                    {isBn ? 'মোট:' : 'Total:'}
                  </td>
                )}
                {isColVisible('total') && (
                  <td className="py-3 px-3.5 text-right whitespace-nowrap">
                    {formatBDT(rows.reduce((s, r) => s + Number(r.final_total || 0), 0))}
                  </td>
                )}
                {isColVisible('paid') && (
                  <td className="py-3 px-3.5 text-right whitespace-nowrap">
                    {formatBDT(rows.reduce((s, r) => s + Number(r.paid_amount || 0), 0))}
                  </td>
                )}
                {isColVisible('due') && (
                  <td className="py-3 px-3.5 text-right text-rose-600 whitespace-nowrap">
                    {formatBDT(rows.reduce((s, r) => s + Number(r.sell_due || 0), 0))}
                  </td>
                )}
                {trailFooterSpan > 0 && <td colSpan={trailFooterSpan} />}
              </tr>
            </tfoot>
          </table>
        </div>

        <DataTablePagination
          total={rows.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {printDocs && (
        <ReceiptPrintModal
          open={true}
          onClose={() => setPrintDocs(null)}
          invoices={printDocs}
          initialMode="80mm"
        />
      )}

      <Modal
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title={isBn ? 'POS বিক্রয় ডিলিট নিশ্চিত করুন' : 'Confirm Delete POS Sale'}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            {isBn
              ? 'এই POS বিক্রয়টি ডিলিট করলে স্টক ফেরত যাবে। আপনি কি নিশ্চিত?'
              : 'Delete this POS sale? Stock will be restored.'}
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
              disabled={deleting}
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
