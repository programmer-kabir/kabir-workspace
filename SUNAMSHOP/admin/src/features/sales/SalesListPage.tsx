import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DollarSign, Filter, Package, Pencil, Plus, Printer, RotateCcw, ShoppingCart, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDDateTime, formatBDT } from '../../lib/formatters';
import { Can } from '../../lib/permissions';
import {
  DELIVERY_STATUSES,
  PAYMENT_METHODS,
  deliveryStatusLabel,
  paymentMethodLabel,
} from '../../lib/sales-constants';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import {
  ReceiptPrintModal,
  type PrintableSaleDetail,
  type PrintLayoutMode,
} from '../../components/print/ReceiptPrintModal';

interface SaleRow {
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
  shipping_details: string | null;
  total_items: string;
  added_by_name: string;
  additional_notes: string | null;
  staff_note: string | null;
  delivered_to?: string | null;
}

export function SalesListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const qc = useQueryClient();

  const salesColumns = [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'invoice', label: isBn ? 'চালান নং' : 'Invoice No' },
    { key: 'customer', label: isBn ? 'কাস্টমারের নাম' : 'Customer Name' },
    { key: 'mobile', label: isBn ? 'ফোন নম্বর' : 'Mobile' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'payment_status', label: isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status' },
    { key: 'payment_methods', label: isBn ? 'পেমেন্ট মাধ্যম' : 'Payment Method' },
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total Amount' },
    { key: 'paid', label: isBn ? 'পরিশোধিত' : 'Total Paid' },
    { key: 'due', label: isBn ? 'বাকি (Due)' : 'Sell Due' },
    { key: 'return_due', label: isBn ? 'রিটার্ন বাকি' : 'Sell Return Due' },
    { key: 'shipping_status', label: isBn ? 'ডেলিভারির অবস্থা' : 'Shipping Status' },
    { key: 'items', label: isBn ? 'মোট আইটেম' : 'Total Items' },
    { key: 'added_by', label: isBn ? 'যোগ করেছেন' : 'Added By' },
    { key: 'sale_note', label: isBn ? 'বিক্রয়ের নোট' : 'Sale Note' },
    { key: 'staff_note', label: isBn ? 'স্টাফ নোট' : 'Staff Note' },
    { key: 'shipping_info', label: isBn ? 'ডেলিভারির তথ্য' : 'Shipping Info' },
  ];

  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [locationId, setLocationId] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [shippingStatus, setShippingStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const [printDocs, setPrintDocs] = useState<PrintableSaleDetail[] | null>(null);
  const [printMode, setPrintMode] = useState<PrintLayoutMode>('classic');

  const [payTarget, setPayTarget] = useState<SaleRow | null>(null);
  const [payAmount, setPayAmount] = useState('0');
  const [payMethod, setPayMethod] = useState('cash');
  const [payNote, setPayNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const { toast, clear, success: showToastSuccess, error: showToastError } = useLuxuryToast();
  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (paymentStatus) qs.set('payment_status', paymentStatus);
  if (shippingStatus) qs.set('shipping_status', shippingStatus);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (search) qs.set('search', search);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-sales-list', locationId, paymentStatus, shippingStatus, startDate, endDate, search],
    queryFn: () => apiRequest<{ sales: SaleRow[] }>(`/sales/list?${qs.toString()}`),
  });

  const rows = data?.sales ?? [];

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkPrint = async (mode: PrintLayoutMode, ids = selectedIds) => {
    if (ids.length === 0) return;
    try {
      const res = await apiRequest<{ invoices: PrintableSaleDetail[] }>('/sales/print-bulk', {
        method: 'POST',
        body: JSON.stringify({ ids }),
      });
      setPrintMode(mode);
      setPrintDocs(res.invoices);
    } catch (err) {
      showToastError(err instanceof Error ? err.message : 'প্রিন্ট ডেটা লোড করা যায়নি।');
    }
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSaving(true);
    try {
      await apiRequest(`/sales/update?id=${payTarget.id}`, {
        method: 'POST',
        body: JSON.stringify({
          add_payment: true,
          amount: Number(payAmount || 0),
          method: payMethod,
          note: payNote,
        }),
      });
      setPayTarget(null);
      await qc.invalidateQueries({ queryKey: ['admin-sales-list'] });
      showToastSuccess(isBn ? 'পেমেন্ট সফলভাবে যুক্ত হয়েছে!' : 'Payment recorded!');
    } catch (err) {
      showToastError(err instanceof Error ? err.message : 'পেমেন্ট সেভ করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setSaving(true);
    try {
      await apiRequest(`/sales/delete?id=${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      await qc.invalidateQueries({ queryKey: ['admin-sales-list'] });
      showToastSuccess(isBn ? 'বিক্রয় ডিলিট হয়েছে এবং স্টক ফেরত যুক্ত হয়েছে!' : 'Sale deleted!');
    } catch (err) {
      setDeleteId(null);
      showToastError(err instanceof Error ? err.message : 'ডিলিট করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  const leadFooterSpan =
    1 +
    ['actions', 'date', 'invoice', 'customer', 'mobile', 'location', 'payment_status', 'payment_methods'].filter(
      isColVisible
    ).length;

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 border border-emerald-500/20 flex items-center justify-center shrink-0">
            <ShoppingCart className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'সকল বিক্রয় (All Sales)' : 'All Sales'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'ইনভয়েস, ডেলিভারি, পেমেন্ট এবং বাল্ক প্রিন্ট'
                : 'Manage invoices, deliveries, due payments & bulk receipts'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
          <Can permission="sell.create">
            <Link
              to="/sells/create"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'যোগ করুন' : 'Add Sale'}</span>
            </Link>
          </Can>
        </div>
      </div>

      {showFilter && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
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
              {isBn ? 'ডেলিভারির অবস্থা' : 'Shipping Status'}
            </label>
            <SelectField
              value={shippingStatus}
              onChange={setShippingStatus}
              options={[
                { value: '', label: isBn ? 'সব' : 'All' },
                ...DELIVERY_STATUSES.map(([k, label]) => ({ value: k, label })),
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
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-500/12 no-print">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => void handleBulkPrint('classic')}
              style={
                selectedIds.length > 0
                  ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold transition-all cursor-pointer disabled:opacity-45 ${
                selectedIds.length === 0 ? 'border border-slate-500/20 bg-slate-500/8' : 'hover:brightness-110 shadow-2xs'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Invoice(s)</span>
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => void handleBulkPrint('packing_slip')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-45 transition-colors cursor-pointer"
            >
              <Package className="w-3.5 h-3.5" />
              <span>Print Packing Slip(s)</span>
            </button>
            {selectedIds.length > 0 && (
              <span
                style={{ color: 'var(--ss-accent)' }}
                className="px-2.5 py-1 rounded-lg bg-slate-500/8 font-semibold ss-num"
              >
                {selectedIds.length} {isBn ? 'টি সিলেক্টেড' : 'selected'}
              </span>
            )}
          </div>
        </div>

        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          exportConfig={{
            filename: 'all-sales',
            title: isBn ? 'সকল বিক্রয়' : 'All Sales',
            headers: [
              isBn ? 'তারিখ ও সময়' : 'Date & Time',
              isBn ? 'চালান নং' : 'Invoice No',
              isBn ? 'কাস্টমার' : 'Customer',
              isBn ? 'ফোন' : 'Mobile',
              isBn ? 'শাখা' : 'Location',
              isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status',
              isBn ? 'মোট টাকা' : 'Total',
              isBn ? 'পরিশোধিত' : 'Paid',
              'Sell Due',
            ],
            rows: rows.map((r) => [
              formatBDDateTime(r.transaction_date).full,
              r.invoice_no,
              r.customer_name,
              r.customer_mobile ?? '',
              r.location_name,
              r.payment_status,
              r.final_total,
              r.paid_amount,
              r.sell_due,
            ]),
          }}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={salesColumns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
        />

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                <th className="py-3 px-3 w-9 no-print">
                  <input
                    type="checkbox"
                    checked={rows.length > 0 && selectedIds.length === rows.length}
                    onChange={(e) => setSelectedIds(e.target.checked ? rows.map((r) => r.id) : [])}
                  />
                </th>
                {isColVisible('actions') && <th className="py-3 px-3.5 font-bold no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>}
                {isColVisible('date') && <th className="py-3 px-3.5 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
                {isColVisible('invoice') && <th className="py-3 px-3.5 font-bold">{isBn ? 'চালান নং' : 'Invoice No'}</th>}
                {isColVisible('customer') && <th className="py-3 px-3.5 font-bold">{isBn ? 'কাস্টমারের নাম' : 'Customer'}</th>}
                {isColVisible('mobile') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ফোন নম্বর' : 'Mobile'}</th>}
                {isColVisible('location') && <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
                {isColVisible('payment_status') && <th className="py-3 px-3.5 font-bold">{isBn ? 'অবস্থা' : 'Status'}</th>}
                {isColVisible('payment_methods') && <th className="py-3 px-3.5 font-bold">{isBn ? 'পেমেন্ট মাধ্যম' : 'Method'}</th>}
                {isColVisible('total') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>}
                {isColVisible('paid') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'পরিশোধিত' : 'Paid'}</th>}
                {isColVisible('due') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বাকি' : 'Sell Due'}</th>}
                {isColVisible('return_due') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'রিটার্ন বাকি' : 'Return Due'}</th>}
                {isColVisible('shipping_status') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ডেলিভারি' : 'Shipping'}</th>}
                {isColVisible('items') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'আইটেম' : 'Items'}</th>}
                {isColVisible('added_by') && <th className="py-3 px-3.5 font-bold">{isBn ? 'যোগ করেছেন' : 'Added By'}</th>}
                {isColVisible('sale_note') && <th className="py-3 px-3.5 font-bold">{isBn ? 'বিক্রয় নোট' : 'Sale Note'}</th>}
                {isColVisible('staff_note') && <th className="py-3 px-3.5 font-bold">{isBn ? 'স্টাফ নোট' : 'Staff Note'}</th>}
                {isColVisible('shipping_info') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ডেলিভারির তথ্য' : 'Delivery Info'}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={19} className="py-10 text-center opacity-50">
                    {isBn ? 'লোড হচ্ছে...' : 'Loading sales...'}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={19} className="py-10 text-center opacity-50">
                    {isBn ? 'কোনো বিক্রয় রেকর্ড পাওয়া যায়নি।' : 'No sales records found.'}
                  </td>
                </tr>
              ) : (
                paginateRows(rows).map((r) => {
                  const dt = formatBDDateTime(r.transaction_date);
                  const hasDue = Number(r.sell_due) > 0.009;
                  return (
                    <tr key={r.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                      <td className="py-3 px-3 no-print">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(r.id)}
                          onChange={() => toggleSelect(r.id)}
                        />
                      </td>
                      {isColVisible('actions') && (
                        <td className="py-3 px-3.5 no-print">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleBulkPrint('classic', [r.id])}
                              className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 transition-colors cursor-pointer"
                              title="Print Invoice"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            {r.sell_due > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPayTarget(r);
                                  setPayAmount(r.sell_due.toFixed(2));
                                  setPayNote('');
                                }}
                                className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 transition-colors cursor-pointer"
                                title="Add Payment"
                              >
                                <DollarSign className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <Link
                              to={`/sell-return?parent_sale_id=${r.id}`}
                              className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 transition-colors"
                              title="Sell Return"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </Link>
                            <Can permission="sell.update">
                              <Link
                                to={`/sells/${r.id}/edit`}
                                className="p-1.5 rounded-lg bg-slate-500/10 hover:bg-slate-500/20 transition-colors"
                                title="Edit Sale"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </Link>
                            </Can>
                            <Can permission="sell.delete">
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
                          <Link
                            to={`/sells/${r.id}/edit`}
                            style={{ color: 'var(--ss-accent)' }}
                            className="inline-flex px-2.5 py-1 rounded-lg bg-slate-500/8 hover:bg-slate-500/15 font-semibold transition-colors"
                          >
                            {r.invoice_no}
                          </Link>
                        </td>
                      )}
                      {isColVisible('customer') && <td className="py-3 px-3.5 font-medium">{r.customer_name}</td>}
                      {isColVisible('mobile') && <td className="py-3 px-3.5 opacity-75 ss-num">{r.customer_mobile ?? '-'}</td>}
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
                      {isColVisible('return_due') && (
                        <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num opacity-75">
                          {formatBDT(Number(r.total_return_amount || 0))}
                        </td>
                      )}
                      {isColVisible('shipping_status') && (
                        <td className="py-3 px-3.5">
                          {r.shipping_status ? (
                            <span className="inline-flex px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-600 font-medium text-[11px]">
                              {deliveryStatusLabel(r.shipping_status)}
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                      )}
                      {isColVisible('items') && (
                        <td className="py-3 px-3.5 text-right ss-num font-medium">
                          {Number(r.total_items).toFixed(2)}
                        </td>
                      )}
                      {isColVisible('added_by') && <td className="py-3 px-3.5 opacity-80">{r.added_by_name}</td>}
                      {isColVisible('sale_note') && <td className="py-3 px-3.5 opacity-70">{r.additional_notes || '—'}</td>}
                      {isColVisible('staff_note') && <td className="py-3 px-3.5 opacity-70">{r.staff_note || '—'}</td>}
                      {isColVisible('shipping_info') && (
                        <td className="py-3 px-3.5 opacity-75">
                          {[r.delivered_to, r.shipping_details].filter(Boolean).join(' · ') || '—'}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-500/20 bg-slate-500/8 font-bold text-xs ss-num">
                <td colSpan={leadFooterSpan} className="py-3 px-3.5 text-right">
                  {isBn ? 'মোট:' : 'Total:'}
                </td>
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
                {isColVisible('return_due') && (
                  <td className="py-3 px-3.5 text-right whitespace-nowrap">
                    {formatBDT(rows.reduce((s, r) => s + Number(r.total_return_amount || 0), 0))}
                  </td>
                )}
                <td colSpan={6} />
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

      {payTarget && (
        <Modal
          open={true}
          onClose={() => setPayTarget(null)}
          title={isBn ? `পেমেন্ট Add (${payTarget.invoice_no})` : `Add Payment (${payTarget.invoice_no})`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleAddPayment} className="space-y-3 text-xs">
            <div className="bg-slate-500/8 p-3 rounded-xl border border-slate-500/15 flex justify-between items-center">
              <span>Sell Due:</span>
              <strong className="text-rose-600 ss-num">{formatBDT(payTarget.sell_due)}</strong>
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'টাকার পরিমাণ *' : 'Amount *'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'পেমেন্টের মাধ্যম *' : 'Payment Method *'}
              </label>
              <SelectField
                value={payMethod}
                onChange={setPayMethod}
                options={PAYMENT_METHODS.map(([k, label]) => ({ value: k, label }))}
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">{isBn ? 'নোট' : 'Note'}</label>
              <input
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 font-medium cursor-pointer"
              >
                {isBn ? 'বন্ধ করুন' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
                className="px-4 py-2 rounded-xl font-semibold hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : isBn ? 'সেভ' : 'Save Payment'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {printDocs && (
        <ReceiptPrintModal
          open={true}
          onClose={() => setPrintDocs(null)}
          invoices={printDocs}
          initialMode={printMode}
        />
      )}

      <Modal
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title={isBn ? 'বিক্রয় ডিলিট নিশ্চিত করুন' : 'Confirm Delete Sale'}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            {isBn
              ? 'আপনি কি এই বিক্রয়টি ডিলিট করতে চান? ডিলিট করলে স্টক ফেরত যুক্ত হবে।'
              : 'Are you sure you want to delete this sale? Stock will be restored.'}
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
              disabled={saving}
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
