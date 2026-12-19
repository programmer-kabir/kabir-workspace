import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  DollarSign,
  Eye,
  Filter,
  Loader2,
  Package,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Truck,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDDateTime, formatBDT } from '../../lib/formatters';
import {
  DELIVERY_STATUSES,
  PAYMENT_METHODS,
  deliveryStatusLabel,
} from '../../lib/sales-constants';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { ProductSearchBox, type SearchProductItem } from '../../components/ui/ProductSearchBox';
import { SelectField } from '../../components/ui/SelectField';
import {
  ReceiptPrintModal,
  type PrintableSaleDetail,
} from '../../components/print/ReceiptPrintModal';

interface SellReturnRow {
  id: number;
  return_parent_id?: number | null;
  transaction_date: string;
  invoice_no: string;
  parent_invoice_no: string | null;
  customer_name: string;
  location_name: string;
  payment_status: string;
  final_total: string;
  paid_amount?: string;
  payment_due: number;
  additional_notes?: string | null;
}

function statusPillClasses(status: string): string {
  switch (status.toLowerCase()) {
    case 'paid':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20';
    case 'partial':
      return 'bg-amber-500/12 text-amber-700 border-amber-500/20';
    default:
      return 'bg-rose-500/12 text-rose-700 border-rose-500/20';
  }
}

function shippingPillClasses(status: string | null): string {
  switch ((status ?? '').toLowerCase()) {
    case 'delivered':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20';
    case 'shipped':
      return 'bg-sky-500/12 text-sky-700 border-sky-500/20';
    case 'packed':
      return 'bg-indigo-500/12 text-indigo-700 border-indigo-500/20';
    case 'cancelled':
    case 'returned':
      return 'bg-rose-500/12 text-rose-700 border-rose-500/20';
    default:
      return 'bg-amber-500/12 text-amber-700 border-amber-500/20';
  }
}

export function SellReturnsListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const parentSaleParam = searchParams.get('parent_sale_id');

  const [showFilter, setShowFilter] = useState(false);
  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const [modalOpen, setModalOpen] = useState(false);
  const [retLocId, setRetLocId] = useState<number>(() => locations[0]?.id ?? 1);
  const [retCustId, setRetCustId] = useState<number>(1);
  const [parentSaleId, setParentSaleId] = useState<number | null>(null);
  const [retItems, setRetItems] = useState<
    { product_id: number; variation_id: number; name: string; quantity: number; unit_price: number; sell_line_id?: number }[]
  >([]);
  const [paidAmount, setPaidAmount] = useState('0');
  const [payMethod, setPayMethod] = useState('cash');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [detailTarget, setDetailTarget] = useState<SellReturnRow | null>(null);
  const [parentPrintDocs, setParentPrintDocs] = useState<PrintableSaleDetail[] | null>(null);

  useEffect(() => {
    if (parentSaleParam) {
      const sid = Number(parentSaleParam);
      if (sid > 0) {
        apiRequest<{
          sale: { id: number; location_id: number; contact_id: number };
          lines: {
            id: number;
            product_id: number;
            variation_id: number;
            product_name: string;
            quantity: string;
            quantity_returned: string;
            unit_price_inc_tax: string;
          }[];
        }>(`/sales/show?id=${sid}`).then((res) => {
          setParentSaleId(res.sale.id);
          setRetLocId(res.sale.location_id);
          setRetCustId(res.sale.contact_id);
          setRetItems(
            res.lines
              .map((l) => {
                const avail = Math.max(0, Number(l.quantity) - Number(l.quantity_returned || 0));
                return {
                  product_id: l.product_id,
                  variation_id: l.variation_id,
                  sell_line_id: l.id,
                  name: l.product_name,
                  quantity: avail,
                  unit_price: Number(l.unit_price_inc_tax),
                };
              })
              .filter((x) => x.quantity > 0)
          );
          setModalOpen(true);
          setSearchParams({}, { replace: true });
        });
      }
    }
  }, [parentSaleParam, setSearchParams]);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-sell-returns', locationId, startDate, endDate],
    queryFn: () => apiRequest<{ sell_returns: SellReturnRow[] }>(`/sales/returns?${qs.toString()}`),
  });
  const { data: custRes } = useQuery({
    queryKey: ['admin-return-customers'],
    queryFn: () => apiRequest<{ contacts: { id: number; name: string }[] }>('/contacts/list?type=customer'),
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.sell_returns ?? []).filter(
      (r) =>
        !q ||
        r.invoice_no.toLowerCase().includes(q) ||
        (r.parent_invoice_no ?? '').toLowerCase().includes(q) ||
        (r.customer_name ?? '').toLowerCase().includes(q)
    );
  }, [data?.sell_returns, search]);

  const summary = useMemo(() => {
    const count = rows.length;
    const totalReturned = rows.reduce((s, r) => s + Number(r.final_total || 0), 0);
    const totalDue = rows.reduce((s, r) => s + Number(r.payment_due || 0), 0);
    const totalRefunded = Math.max(0, totalReturned - totalDue);
    return { count, totalReturned, totalRefunded, totalDue };
  }, [rows]);

  const activeFilterCount = [locationId, startDate, endDate].filter(Boolean).length;
  const totalReturnVal = retItems.reduce((s, x) => s + x.quantity * x.unit_price, 0);

  const returnColumns = [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'invoice', label: isBn ? 'ক্রেডিট নোট নং' : 'Credit Note No' },
    { key: 'parent', label: isBn ? 'মূল চালান' : 'Parent Sale' },
    { key: 'customer', label: isBn ? 'কাস্টমার' : 'Customer' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'status', label: isBn ? 'পরিশোধের অবস্থা' : 'Payment Status' },
    { key: 'total', label: isBn ? 'মোট ফেরত টাকা' : 'Total Return' },
    { key: 'due', label: isBn ? 'বাকি রিফান্ড' : 'Payment Due' },
  ];

  const handleAddSearchProduct = (item: SearchProductItem) => {
    setRetItems((prev) => [
      ...prev,
      {
        product_id: item.product_id,
        variation_id: item.variation_id,
        name: item.product_name,
        quantity: 1,
        unit_price: Number(item.default_sell_price || 0),
      },
    ]);
  };

  const handlePreviewParentSale = async (parentId: number) => {
    const res = await apiRequest<{ invoices: PrintableSaleDetail[] }>('/sales/print-bulk', {
      method: 'POST',
      body: JSON.stringify({ ids: [parentId] }),
    });
    setParentPrintDocs(res.invoices);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (retItems.length === 0) {
      setError(isBn ? 'কমপক্ষে একটি পণ্য যোগ করুন।' : 'Add at least one item to return.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/sales/returns', {
        method: 'POST',
        body: JSON.stringify({
          return_parent_id: parentSaleId,
          location_id: retLocId,
          contact_id: retCustId,
          paid_amount: Number(paidAmount || 0),
          payment_method: payMethod,
          additional_notes: notes,
          items: retItems,
        }),
      });
      setModalOpen(false);
      setRetItems([]);
      setParentSaleId(null);
      setNotes('');
      await qc.invalidateQueries({ queryKey: ['admin-sell-returns'] });
      await qc.invalidateQueries({ queryKey: ['admin-dashboard-metrics'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sell Return failed');
    } finally {
      setSaving(false);
    }
  };

  const paginatedRows = paginateRows(rows);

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
                {isBn ? 'বিক্রয় ফেরতের তালিকা (Sell Returns)' : 'Sell Returns'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-rose-500/12 text-rose-700 text-[11px] font-semibold ss-num">
                {summary.count}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'কাস্টমার রিটার্ন, ক্রেডিট নোট, রিফান্ড এবং স্টক পুনরুদ্ধার রেকর্ড'
                : 'Track customer returns, credit notes, refunds & restored stock'}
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

          <button
            type="button"
            onClick={() => {
              setParentSaleId(null);
              setRetItems([]);
              setError(null);
              setModalOpen(true);
            }}
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? 'নতুন রিটার্ন' : 'Add Sell Return'}</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট রিটার্ন' : 'Total Returns'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'ক্রেডিট নোট ইস্যুকৃত' : 'Issued credit notes'}
            </p>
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
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(summary.totalReturned)}</p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'ফিল্টারকৃত রিটার্ন যোগফল' : 'Across listed returns'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'পরিশোধিত রিফান্ড' : 'Refunded Amount'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">
              {formatBDT(summary.totalRefunded)}
            </p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'কাস্টমারকে ফেরত দেওয়া' : 'Settled to customers'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'বাকি রিফান্ড' : 'Refund Due'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-rose-600">
              {formatBDT(summary.totalDue)}
            </p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'অপরিশোধিত রিটার্ন ব্যালেন্স' : 'Pending settlement'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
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
          columns={returnColumns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          exportConfig={{
            filename: 'sell-returns',
            title: isBn ? 'বিক্রয় ফেরতের তালিকা' : 'Sell Returns',
            headers: [
              isBn ? 'তারিখ ও সময়' : 'Date & Time',
              isBn ? 'ক্রেডিট নোট নং' : 'Credit Note No',
              isBn ? 'মূল চালান' : 'Parent Sale',
              isBn ? 'কাস্টমার' : 'Customer',
              isBn ? 'শাখা' : 'Location',
              isBn ? 'অবস্থা' : 'Payment Status',
              isBn ? 'মোট টাকা' : 'Total Return',
              isBn ? 'বাকি রিফান্ড' : 'Payment Due',
            ],
            rows: rows.map((r) => [
              formatBDDateTime(r.transaction_date).full,
              r.invoice_no,
              r.parent_invoice_no ?? '-',
              r.customer_name,
              r.location_name,
              r.payment_status,
              r.final_total,
              r.payment_due,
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
                {isColVisible('invoice') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'ক্রেডিট নোট নং' : 'Credit Note No'}</th>
                )}
                {isColVisible('parent') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'মূল চালান' : 'Parent Sale'}</th>
                )}
                {isColVisible('customer') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'কাস্টমার' : 'Customer'}</th>
                )}
                {isColVisible('location') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
                )}
                {isColVisible('status') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'পরিশোধের অবস্থা' : 'Status'}</th>
                )}
                {isColVisible('total') && (
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট ফেরত' : 'Total Return'}</th>
                )}
                {isColVisible('due') && (
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বাকি রিফান্ড' : 'Refund Due'}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-55">
                    {isBn ? 'লোড হচ্ছে...' : 'Loading returns...'}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো বিক্রয় ফেরত রেকর্ড নেই।' : 'No sell return records found.'}
                  </td>
                </tr>
              ) : (
                paginatedRows.map((r) => {
                  const dt = formatBDDateTime(r.transaction_date);
                  const hasDue = Number(r.payment_due) > 0.009;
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
                              onClick={() => setDetailTarget(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 font-semibold transition-colors cursor-pointer"
                              title={isBn ? 'বিস্তারিত দেখুন' : 'View Credit Note'}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>{isBn ? 'দেখুন' : 'View'}</span>
                            </button>
                            {r.return_parent_id ? (
                              <button
                                type="button"
                                onClick={() => void handlePreviewParentSale(r.return_parent_id!)}
                                className="p-1.5 rounded-lg bg-slate-500/10 hover:bg-slate-500/20 transition-colors cursor-pointer"
                                title={isBn ? 'মূল ইনভয়েস প্রিন্ট করুন' : 'Print Parent Invoice'}
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </td>
                      )}

                      {isColVisible('date') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <div className="font-semibold ss-num">{dt.date}</div>
                          <div className="text-[11px] opacity-55 ss-num">{dt.time}</div>
                        </td>
                      )}

                      {isColVisible('invoice') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setDetailTarget(r)}
                            style={{ color: 'var(--ss-accent)' }}
                            className="font-bold hover:underline ss-num cursor-pointer"
                          >
                            {r.invoice_no}
                          </button>
                        </td>
                      )}

                      {isColVisible('parent') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          {r.parent_invoice_no ? (
                            r.return_parent_id ? (
                              <button
                                type="button"
                                onClick={() => void handlePreviewParentSale(r.return_parent_id!)}
                                className="inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-500/10 hover:bg-slate-500/20 font-semibold ss-num cursor-pointer transition-colors"
                              >
                                {r.parent_invoice_no}
                              </button>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-500/10 font-semibold ss-num">
                                {r.parent_invoice_no}
                              </span>
                            )
                          ) : (
                            <span className="opacity-45">—</span>
                          )}
                        </td>
                      )}

                      {isColVisible('customer') && (
                        <td className="py-3 px-3.5 font-semibold">{r.customer_name}</td>
                      )}

                      {isColVisible('location') && (
                        <td className="py-3 px-3.5 whitespace-nowrap opacity-80">{r.location_name}</td>
                      )}

                      {isColVisible('status') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide ${statusPillClasses(
                              r.payment_status
                            )}`}
                          >
                            {r.payment_status}
                          </span>
                        </td>
                      )}

                      {isColVisible('total') && (
                        <td className="py-3 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                          {formatBDT(Number(r.final_total))}
                        </td>
                      )}

                      {isColVisible('due') && (
                        <td
                          className={`py-3 px-3.5 text-right font-semibold ss-num whitespace-nowrap ${
                            hasDue ? 'text-rose-600' : 'opacity-65'
                          }`}
                        >
                          {formatBDT(Number(r.payment_due))}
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
                      ['actions', 'date', 'invoice', 'parent', 'customer', 'location', 'status'].filter(
                        isColVisible
                      ).length || 1
                    }
                    className="py-3 px-3.5 text-right opacity-75"
                  >
                    {isBn ? 'সর্বমোট (ফিল্টারকৃত):' : 'Total (Filtered):'}
                  </td>
                  {isColVisible('total') && (
                    <td className="py-3 px-3.5 text-right ss-num">
                      {formatBDT(summary.totalReturned)}
                    </td>
                  )}
                  {isColVisible('due') && (
                    <td className="py-3 px-3.5 text-right ss-num text-rose-600">
                      {formatBDT(summary.totalDue)}
                    </td>
                  )}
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

      {/* Create Sell Return Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isBn ? 'নতুন বিক্রয় ফেরত (Sell Return)' : 'New Sell Return'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {error && (
            <div className="bg-rose-500/10 border border-rose-500/25 text-rose-600 rounded-xl p-2.5 font-medium">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ব্যবসার শাখা *' : 'Business Location *'}
              </label>
              <SelectField
                value={String(retLocId)}
                onChange={(val) => setRetLocId(Number(val))}
                searchable={false}
                options={locations.map((l) => ({ value: String(l.id), label: l.name }))}
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'কাস্টমার *' : 'Customer *'}
              </label>
              <SelectField
                value={String(retCustId)}
                onChange={(val) => setRetCustId(Number(val))}
                searchable={true}
                options={(custRes?.contacts ?? []).map((c) => ({
                  value: String(c.id),
                  label: c.name,
                }))}
              />
            </div>
          </div>

          <ProductSearchBox locationId={retLocId} onSelect={handleAddSearchProduct} />

          <div className="rounded-xl border border-slate-500/15 overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80">
                <tr>
                  <th className="py-2 px-3">{isBn ? 'পণ্য' : 'Product'}</th>
                  <th className="py-2 px-3 w-24">{isBn ? 'পরিমাণ' : 'Qty'}</th>
                  <th className="py-2 px-3 w-28">{isBn ? 'একক মূল্য' : 'Unit Price'}</th>
                  <th className="py-2 px-3 text-right">{isBn ? 'মোট' : 'Total'}</th>
                  <th className="py-2 px-3 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/12">
                {retItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center opacity-50">
                      {isBn
                        ? 'উপরের সার্চ বক্স থেকে ফেরত যোগ্য পণ্য যোগ করুন'
                        : 'Search and select products above to add return items'}
                    </td>
                  </tr>
                ) : (
                  retItems.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 font-medium">{it.name}</td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={it.quantity}
                          onChange={(e) =>
                            setRetItems((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, quantity: Math.max(0.01, Number(e.target.value || 1)) }
                                  : x
                              )
                            )
                          }
                          className="w-full px-2 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={it.unit_price}
                          onChange={(e) =>
                            setRetItems((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, unit_price: Math.max(0, Number(e.target.value || 0)) }
                                  : x
                              )
                            )
                          }
                          className="w-full px-2 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-bold ss-num">
                        {formatBDT(it.quantity * it.unit_price)}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setRetItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 cursor-pointer"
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'রিফান্ড প্রদান' : 'Refund Amount'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}
              </label>
              <SelectField
                value={payMethod}
                onChange={setPayMethod}
                searchable={false}
                options={PAYMENT_METHODS.map(([k, l]) => ({ value: k, label: l }))}
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'নোট' : 'Return Note'}
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={isBn ? 'কারণ লিখুন...' : 'Reason for return...'}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-500/15">
            <div className="text-sm font-bold ss-num">
              {isBn ? 'মোট রিটার্ন:' : 'Return Total:'}{' '}
              <span style={{ color: 'var(--ss-accent)' }}>{formatBDT(totalReturnVal)}</span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 font-semibold disabled:opacity-60 cursor-pointer"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সাবমিট' : 'Save Return'}</span>
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Credit Note Summary Modal */}
      {detailTarget && (
        <Modal
          open={true}
          onClose={() => setDetailTarget(null)}
          title={`${isBn ? 'ক্রেডিট নোট' : 'Credit Note'} — ${detailTarget.invoice_no}`}
          maxWidth="max-w-md"
        >
          <div className="space-y-3 text-xs">
            <div className="rounded-xl bg-slate-500/6 border border-slate-500/15 p-3.5 space-y-2">
              <div className="flex justify-between">
                <span className="opacity-65">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</span>
                <span className="font-semibold ss-num">
                  {formatBDDateTime(detailTarget.transaction_date).full}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-65">{isBn ? 'কাস্টমার' : 'Customer'}</span>
                <span className="font-semibold">{detailTarget.customer_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-65">{isBn ? 'শাখা' : 'Location'}</span>
                <span className="font-semibold">{detailTarget.location_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-65">{isBn ? 'মূল চালান' : 'Parent Sale'}</span>
                <span className="font-semibold ss-num">{detailTarget.parent_invoice_no ?? '—'}</span>
              </div>
              <div className="flex justify-between items-center pt-1 border-t border-slate-500/15">
                <span className="opacity-65">{isBn ? 'পরিশোধের অবস্থা' : 'Status'}</span>
                <span
                  className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${statusPillClasses(
                    detailTarget.payment_status
                  )}`}
                >
                  {detailTarget.payment_status}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-1">
                <span>{isBn ? 'মোট ফেরত মূল্য' : 'Total Return'}</span>
                <span className="ss-num">{formatBDT(Number(detailTarget.final_total))}</span>
              </div>
              <div className="flex justify-between font-semibold text-rose-600">
                <span>{isBn ? 'বাকি রিফান্ড' : 'Refund Due'}</span>
                <span className="ss-num">{formatBDT(Number(detailTarget.payment_due))}</span>
              </div>
              {detailTarget.additional_notes && (
                <div className="pt-2 border-t border-slate-500/15">
                  <span className="block opacity-65 mb-0.5">{isBn ? 'নোট' : 'Note'}</span>
                  <p className="opacity-90">{detailTarget.additional_notes}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              {detailTarget.return_parent_id ? (
                <button
                  type="button"
                  onClick={() => {
                    const pid = detailTarget.return_parent_id!;
                    setDetailTarget(null);
                    void handlePreviewParentSale(pid);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isBn ? 'মূল ইনভয়েস দেখুন' : 'Print Parent Invoice'}</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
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
        </Modal>
      )}

      <ReceiptPrintModal
        open={Boolean(parentPrintDocs && parentPrintDocs.length > 0)}
        invoices={parentPrintDocs ?? []}
        initialMode="classic"
        onClose={() => setParentPrintDocs(null)}
      />
    </div>
  );
}

interface ShipmentRow {
  id: number;
  transaction_date: string;
  invoice_no: string;
  customer_name: string;
  customer_mobile: string | null;
  location_name: string;
  shipping_status: string | null;
  shipping_details: string | null;
  delivered_to: string | null;
  payment_status: string;
  final_total: string;
}

export function ShipmentsListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const qc = useQueryClient();

  const [showFilter, setShowFilter] = useState(false);
  const [locationId, setLocationId] = useState('');
  const [shipStatus, setShipStatus] = useState('');
  const [payStatus, setPayStatus] = useState('');
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const [editTarget, setEditTarget] = useState<ShipmentRow | null>(null);
  const [nextStatus, setNextStatus] = useState('ordered');
  const [nextDelTo, setNextDelTo] = useState('');
  const [nextDetails, setNextDetails] = useState('');
  const [saving, setSaving] = useState(false);
  const [printDocs, setPrintDocs] = useState<PrintableSaleDetail[] | null>(null);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (shipStatus) qs.set('shipping_status', shipStatus);
  if (payStatus) qs.set('payment_status', payStatus);
  if (search) qs.set('search', search);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-shipments', locationId, shipStatus, payStatus, search],
    queryFn: () => apiRequest<{ shipments: ShipmentRow[] }>(`/sales/shipments?${qs.toString()}`),
  });

  const rows = data?.shipments ?? [];

  const summary = useMemo(() => {
    const total = rows.length;
    const pending = rows.filter((r) => !r.shipping_status || ['ordered', 'pending', 'partial'].includes(r.shipping_status)).length;
    const inTransit = rows.filter((r) => ['packed', 'shipped'].includes(r.shipping_status ?? '')).length;
    const delivered = rows.filter((r) => r.shipping_status === 'delivered').length;
    return { total, pending, inTransit, delivered };
  }, [rows]);

  const activeFilterCount = [locationId, shipStatus, payStatus].filter(Boolean).length;

  const shipmentColumns = [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'invoice', label: isBn ? 'চালান নং' : 'Invoice No' },
    { key: 'customer', label: isBn ? 'কাস্টমার' : 'Customer' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'shipping_status', label: isBn ? 'ডেলিভারির অবস্থা' : 'Shipping Status' },
    { key: 'payment_status', label: isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status' },
    { key: 'delivered_to', label: isBn ? 'প্রাপক / ঠিকানা' : 'Delivered To' },
    { key: 'total', label: isBn ? 'মোট বিল' : 'Total Amount' },
  ];

  const handlePrint = async (id: number) => {
    const res = await apiRequest<{ invoices: PrintableSaleDetail[] }>('/sales/print-bulk', {
      method: 'POST',
      body: JSON.stringify({ ids: [id] }),
    });
    setPrintDocs(res.invoices);
  };

  const handleSaveStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    try {
      await apiRequest(`/sales/shipments?id=${editTarget.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          shipping_status: nextStatus,
          delivered_to: nextDelTo,
          shipping_details: nextDetails,
        }),
      });
      setEditTarget(null);
      await qc.invalidateQueries({ queryKey: ['admin-shipments'] });
      await qc.invalidateQueries({ queryKey: ['admin-sales-list'] });
    } finally {
      setSaving(false);
    }
  };

  const paginatedRows = paginateRows(rows);

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-600 border border-sky-500/20 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isBn ? 'ডেলিভারি ও শিপমেন্ট তালিকা (Shipments)' : 'Shipments'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-sky-500/12 text-sky-700 text-[11px] font-semibold ss-num">
                {summary.total}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'অর্ডার প্যাকিং, ট্রানজিট ও ডেলিভারি স্ট্যাটাস ব্যবস্থাপনা'
                : 'Manage order packing, transit dispatch & delivery status'}
            </p>
          </div>
        </div>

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
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট শিপমেন্ট' : 'Total Shipments'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.total}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'অর্ডার / পেন্ডিং' : 'Ordered / Pending'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-amber-600">{summary.pending}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'প্যাকড / পথে আছে' : 'Packed / Shipped'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-indigo-600">{summary.inTransit}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-500/12 text-indigo-600 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'ডেলিভারি সম্পন্ন' : 'Delivered'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">{summary.delivered}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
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
              {isBn ? 'ডেলিভারির অবস্থা' : 'Shipping Status'}
            </label>
            <SelectField
              value={shipStatus}
              onChange={(val) => {
                setShipStatus(val);
                setPage(1);
              }}
              options={[
                { value: '', label: isBn ? 'সব অবস্থা' : 'All Shipping Status' },
                ...DELIVERY_STATUSES.map(([k, l]) => ({ value: k, label: l })),
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'পরিশোধের অবস্থা' : 'Payment Status'}
            </label>
            <SelectField
              value={payStatus}
              onChange={(val) => {
                setPayStatus(val);
                setPage(1);
              }}
              options={[
                { value: '', label: isBn ? 'সব' : 'All Payment Status' },
                { value: 'paid', label: 'Paid' },
                { value: 'partial', label: 'Partial' },
                { value: 'due', label: 'Due' },
              ]}
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={activeFilterCount === 0}
              onClick={() => {
                setLocationId('');
                setShipStatus('');
                setPayStatus('');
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
          columns={shipmentColumns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          exportConfig={{
            filename: 'shipments',
            title: isBn ? 'ডেলিভারি তালিকা' : 'Shipments',
            headers: [
              isBn ? 'তারিখ ও সময়' : 'Date & Time',
              isBn ? 'চালান নং' : 'Invoice No',
              isBn ? 'কাস্টমার' : 'Customer',
              isBn ? 'ফোন' : 'Mobile',
              isBn ? 'শাখা' : 'Location',
              isBn ? 'ডেলিভারির অবস্থা' : 'Shipping Status',
              isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status',
              isBn ? 'মোট বিল' : 'Total',
            ],
            rows: rows.map((r) => [
              formatBDDateTime(r.transaction_date).full,
              r.invoice_no,
              r.customer_name,
              r.customer_mobile ?? '',
              r.location_name,
              r.shipping_status ?? '',
              r.payment_status,
              r.final_total,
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
                {isColVisible('invoice') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'চালান নং' : 'Invoice No'}</th>
                )}
                {isColVisible('customer') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'কাস্টমার' : 'Customer'}</th>
                )}
                {isColVisible('location') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
                )}
                {isColVisible('shipping_status') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'ডেলিভারির অবস্থা' : 'Shipping Status'}</th>
                )}
                {isColVisible('payment_status') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'পেমেন্ট' : 'Payment'}</th>
                )}
                {isColVisible('delivered_to') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'প্রাপক / তথ্য' : 'Delivered To'}</th>
                )}
                {isColVisible('total') && (
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট বিল' : 'Total'}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-55">
                    {isBn ? 'লোড হচ্ছে...' : 'Loading shipments...'}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো শিপমেন্ট রেকর্ড নেই।' : 'No shipment records found.'}
                  </td>
                </tr>
              ) : (
                paginatedRows.map((r) => {
                  const dt = formatBDDateTime(r.transaction_date);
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
                              onClick={() => {
                                setEditTarget(r);
                                setNextStatus(r.shipping_status ?? 'ordered');
                                setNextDelTo(r.delivered_to ?? '');
                                setNextDetails(r.shipping_details ?? '');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 font-semibold transition-colors cursor-pointer"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              <span>{isBn ? 'স্ট্যাটাস আপডেট' : 'Update Status'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handlePrint(r.id)}
                              className="p-1.5 rounded-lg bg-slate-500/10 hover:bg-slate-500/20 transition-colors cursor-pointer"
                              title={isBn ? 'ইনভয়েস / প্যাকিং স্লিপ' : 'Print Invoice'}
                            >
                              <Printer className="w-3.5 h-3.5" />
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

                      {isColVisible('invoice') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => void handlePrint(r.id)}
                            style={{ color: 'var(--ss-accent)' }}
                            className="font-bold hover:underline ss-num cursor-pointer"
                          >
                            {r.invoice_no}
                          </button>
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

                      {isColVisible('location') && (
                        <td className="py-3 px-3.5 whitespace-nowrap opacity-80">{r.location_name}</td>
                      )}

                      {isColVisible('shipping_status') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${shippingPillClasses(
                              r.shipping_status
                            )}`}
                          >
                            {r.shipping_status ? deliveryStatusLabel(r.shipping_status) : 'N/A'}
                          </span>
                        </td>
                      )}

                      {isColVisible('payment_status') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide ${statusPillClasses(
                              r.payment_status
                            )}`}
                          >
                            {r.payment_status}
                          </span>
                        </td>
                      )}

                      {isColVisible('delivered_to') && (
                        <td className="py-3 px-3.5 max-w-[180px]">
                          <div className="truncate font-medium" title={r.delivered_to || undefined}>
                            {r.delivered_to || '—'}
                          </div>
                          {r.shipping_details && (
                            <div className="truncate text-[11px] opacity-55" title={r.shipping_details}>
                              {r.shipping_details}
                            </div>
                          )}
                        </td>
                      )}

                      {isColVisible('total') && (
                        <td className="py-3 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                          {formatBDT(Number(r.final_total))}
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
          total={rows.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {editTarget && (
        <Modal
          open={true}
          onClose={() => setEditTarget(null)}
          title={`${isBn ? 'শিপমেন্ট আপডেট' : 'Update Shipment'} (${editTarget.invoice_no})`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSaveStatus} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ডেলিভারির অবস্থা *' : 'Shipping Status *'}
              </label>
              <SelectField
                value={nextStatus}
                onChange={setNextStatus}
                searchable={false}
                options={DELIVERY_STATUSES.map(([k, label]) => ({ value: k, label }))}
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'প্রাপকের নাম / ঠিকানা' : 'Delivered To'}
              </label>
              <input
                value={nextDelTo}
                onChange={(e) => setNextDelTo(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ডেলিভারির বিস্তারিত' : 'Shipping Details'}
              </label>
              <textarea
                rows={2}
                value={nextDetails}
                onChange={(e) => setNextDetails(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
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
                className="px-4 py-2 rounded-xl hover:brightness-110 font-semibold disabled:opacity-60 cursor-pointer"
              >
                {saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <ReceiptPrintModal
        open={Boolean(printDocs && printDocs.length > 0)}
        invoices={printDocs ?? []}
        initialMode="packing_slip"
        onClose={() => setPrintDocs(null)}
      />
    </div>
  );
}
