import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  DollarSign,
  ExternalLink,
  FileUp,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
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

interface PurchaseReturnRow {
  id: number;
  transaction_date: string;
  ref_no: string;
  parent_purchase_ref: string | null;
  location_name: string;
  supplier_name: string;
  payment_status: string;
  final_total: string;
  due_amount: number;
  document?: string | null;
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

export function PurchaseReturnsListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-purchase-returns'],
    queryFn: () =>
      apiRequest<{
        returns: PurchaseReturnRow[];
      }>('/purchases/returns'),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/purchases/returns?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-purchase-returns'] }),
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.returns ?? []).filter(
      (r) =>
        !q ||
        r.ref_no.toLowerCase().includes(q) ||
        (r.supplier_name ?? '').toLowerCase().includes(q) ||
        (r.location_name ?? '').toLowerCase().includes(q)
    );
  }, [data?.returns, search]);

  const summary = useMemo(() => {
    const count = rows.length;
    const totalVal = rows.reduce((s, r) => s + Number(r.final_total || 0), 0);
    const totalDue = rows.reduce((s, r) => s + Number(r.due_amount || 0), 0);
    const totalPaid = Math.max(0, totalVal - totalDue);
    return { count, totalVal, totalPaid, totalDue };
  }, [rows]);

  const columns = [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Reference No' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'supplier', label: isBn ? 'সাপ্লায়ার' : 'Supplier' },
    { key: 'status', label: isBn ? 'পরিশোধের অবস্থা' : 'Payment Status' },
    { key: 'total', label: isBn ? 'সর্বমোট' : 'Total Return' },
    { key: 'due', label: isBn ? 'বাকি পেমেন্ট' : 'Due Amount' },
    { key: 'document', label: isBn ? 'ডকুমেন্ট' : 'Document' },
  ];

  const footerLeadSpan = ['actions', 'date', 'ref', 'location', 'supplier', 'status'].filter(
    isColVisible
  ).length;

  const pagedRows = paginateRows(rows);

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
                {isBn ? 'ক্রয় ফেরত তালিকা (Purchase Returns)' : 'List Purchase Returns'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-rose-500/12 text-rose-700 text-[11px] font-semibold ss-num">
                {summary.count}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'সাপ্লায়ারকে ফেরত দেওয়া পণ্যের তালিকা ও ক্রেডিট হিসাব'
                : 'Track supplier return shipments, stock deductions & credit recovery'}
            </p>
          </div>
        </div>

        <Link
          to="/purchase-return/create"
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>{isBn ? 'নতুন ক্রয় ফেরত' : 'Add Purchase Return'}</span>
        </Link>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ক্রয় ফেরত' : 'Total Returns'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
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
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(summary.totalVal)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সমন্বিত / প্রাপ্ত' : 'Settled / Paid'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">
              {formatBDT(summary.totalPaid)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'বাকি সমন্বয় (Due)' : 'Pending Recovery'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-amber-600">
              {formatBDT(summary.totalDue)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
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
            filename: 'purchase-returns',
            title: isBn ? 'ক্রয় ফেরত তালিকা' : 'Purchase Returns',
            headers: [
              isBn ? 'তারিখ ও সময়' : 'Date & Time',
              isBn ? 'রেফারেন্স নং' : 'Ref No',
              isBn ? 'শাখা' : 'Location',
              isBn ? 'সাপ্লায়ার' : 'Supplier',
              isBn ? 'অবস্থা' : 'Payment Status',
              isBn ? 'সর্বমোট' : 'Total',
              isBn ? 'বাকি' : 'Due',
            ],
            rows: rows.map((r) => [
              formatBDDateTime(r.transaction_date).full,
              r.ref_no,
              r.location_name,
              r.supplier_name,
              r.payment_status,
              r.final_total,
              r.due_amount,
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
                {isColVisible('location') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
                )}
                {isColVisible('supplier') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'সাপ্লায়ার' : 'Supplier'}</th>
                )}
                {isColVisible('status') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'পরিশোধের অবস্থা' : 'Status'}</th>
                )}
                {isColVisible('total') && (
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'সর্বমোট' : 'Total'}</th>
                )}
                {isColVisible('due') && (
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বাকি পেমেন্ট' : 'Due'}</th>
                )}
                {isColVisible('document') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'ডকুমেন্ট' : 'Document'}</th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-55">
                    {isBn ? 'লোড হচ্ছে...' : 'Loading purchase returns...'}
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো ক্রয় ফেরত তথ্য পাওয়া যায়নি।' : 'No purchase returns found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r) => {
                  const dt = formatBDDateTime(r.transaction_date);
                  const hasDue = Number(r.due_amount) > 0.009;
                  return (
                    <tr
                      key={r.id}
                      className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                    >
                      {isColVisible('actions') && (
                        <td className="py-3 px-3.5 no-print whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  isBn
                                    ? `ক্রয় ফেরত ${r.ref_no} ডিলিট করতে চান?`
                                    : `Delete purchase return ${r.ref_no}?`
                                )
                              ) {
                                delMut.mutate(r.id);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 font-semibold transition-colors cursor-pointer"
                            title={isBn ? 'ডিলিট' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isBn ? 'ডিলিট' : 'Delete'}</span>
                          </button>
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
                          <span
                            style={{ color: 'var(--ss-accent)' }}
                            className="font-bold ss-num"
                          >
                            {r.ref_no}
                          </span>
                          {r.parent_purchase_ref && (
                            <div className="text-[11px] opacity-55 ss-num">
                              PO: {r.parent_purchase_ref}
                            </div>
                          )}
                        </td>
                      )}

                      {isColVisible('location') && (
                        <td className="py-3 px-3.5 whitespace-nowrap opacity-85">
                          {r.location_name}
                        </td>
                      )}

                      {isColVisible('supplier') && (
                        <td className="py-3 px-3.5 font-semibold">{r.supplier_name}</td>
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
                            hasDue ? 'text-amber-600' : 'opacity-65'
                          }`}
                        >
                          {formatBDT(r.due_amount)}
                        </td>
                      )}

                      {isColVisible('document') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          {r.document ? (
                            <a
                              href={
                                r.document.startsWith('http') || r.document.startsWith('/')
                                  ? r.document
                                  : `/${r.document}`
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: 'var(--ss-accent)' }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-500/8 hover:bg-slate-500/15 font-semibold transition-colors"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>{isBn ? 'দেখুন' : 'View'}</span>
                            </a>
                          ) : (
                            <span className="opacity-45">—</span>
                          )}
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
                  {isColVisible('total') && (
                    <td className="py-3 px-3.5 text-right ss-num">
                      {formatBDT(summary.totalVal)}
                    </td>
                  )}
                  {isColVisible('due') && (
                    <td className="py-3 px-3.5 text-right ss-num text-amber-600">
                      {formatBDT(summary.totalDue)}
                    </td>
                  )}
                  {isColVisible('document') && <td />}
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

export function AddPurchaseReturnPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: meta } = useQuery({
    queryKey: ['admin-pr-meta'],
    queryFn: () =>
      apiRequest<{
        locations: { id: number; name: string }[];
        suppliers: { id: number; name: string; supplier_business_name: string | null }[];
      }>('/purchases/returns'),
  });

  const [supplierId, setSupplierId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [refNo, setRefNo] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [taxAmount, setTaxAmount] = useState('0');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [lines, setLines] = useState<
    { product_id: number; variation_id: number; name: string; quantity: number; unit_price: number }[]
  >([]);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (meta?.locations?.length && !locationId) setLocationId(String(meta.locations[0].id));
    if (meta?.suppliers?.length && !supplierId) setSupplierId(String(meta.suppliers[0].id));
  }, [meta, locationId, supplierId]);

  const addItem = (item: SearchProductItem) => {
    setLines((p) =>
      p.some((x) => x.variation_id === item.variation_id)
        ? p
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

  const total = lines.reduce((s, l) => s + l.quantity * l.unit_price, 0) + Number(taxAmount || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('contact_id', supplierId);
      fd.append('location_id', locationId);
      fd.append('ref_no', refNo);
      fd.append('transaction_date', txDate);
      fd.append('tax_amount', taxAmount);
      fd.append('items', JSON.stringify(lines));
      if (docFile) fd.append('document', docFile);

      await apiRequest('/purchases/return-create', { method: 'POST', body: fd });
      await qc.invalidateQueries({ queryKey: ['admin-purchase-returns'] });
      navigate('/purchase-return');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Return failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-600 border border-rose-500/20 flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'নতুন ক্রয় ফেরত (Add Purchase Return)' : 'Add Purchase Return'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'সাপ্লায়ারকে পণ্য ফেরত পাঠান ও স্টক সমন্বয় করুন'
                : 'Return purchased items to supplier and adjust stock'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/purchase-return')}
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

      {/* Meta Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'সাপ্লায়ার *' : 'Supplier *'}
          </label>
          <SelectField
            value={supplierId}
            onChange={setSupplierId}
            searchable={true}
            placeholder={isBn ? 'বাছাই করুন' : 'Select supplier'}
            options={(meta?.suppliers ?? []).map((s) => ({
              value: String(s.id),
              label: s.supplier_business_name || s.name,
            }))}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ব্যবসার শাখা *' : 'Business Location *'}
          </label>
          <SelectField
            value={locationId}
            onChange={setLocationId}
            searchable={false}
            options={(meta?.locations ?? []).map((l) => ({
              value: String(l.id),
              label: l.name,
            }))}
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
            placeholder={isBn ? 'অটো-জেনারেটেড (ঐচ্ছিক)' : 'Auto-generated if blank'}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'তারিখ *' : 'Return Date *'}
          </label>
          <input
            type="date"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            required
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ডকুমেন্ট যোগ করুন (Max 20 MB)' : 'Attach Document (Max 20 MB)'}
          </label>
          <label className="flex items-center gap-2.5 px-3 py-2 border border-dashed border-slate-500/30 bg-slate-500/5 hover:bg-slate-500/10 rounded-xl cursor-pointer transition-colors">
            <FileUp className="w-4 h-4 opacity-60 shrink-0" />
            <span className="truncate opacity-80">
              {docFile
                ? docFile.name
                : isBn
                  ? 'ইমেজ বা ডকুমেন্ট ফাইল নির্বাচন করুন...'
                  : 'Choose an image or document file...'}
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Items Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4 text-xs">
        <ProductSearchBox
          locationId={Number(locationId || 0)}
          placeholder={isBn ? 'ফেরত দেওয়ার জন্য পণ্য খুঁজুন...' : 'Search products to return...'}
          onSelect={addItem}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80">
              <tr>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'পণ্য' : 'Product'}</th>
                <th className="py-3 px-3.5 font-bold w-28">{isBn ? 'পরিমাণ' : 'Quantity'}</th>
                <th className="py-3 px-3.5 font-bold w-32">{isBn ? 'একক মূল্য' : 'Unit Cost'}</th>
                <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'সাবটোটাল' : 'Subtotal'}</th>
                <th className="py-3 px-2.5 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center opacity-50">
                    {isBn
                      ? 'উপরের সার্চ বক্স থেকে পণ্য নির্বাচন করুন'
                      : 'Search and select products above'}
                  </td>
                </tr>
              ) : (
                lines.map((l) => (
                  <tr
                    key={l.variation_id}
                    className="even:bg-slate-500/[0.025] hover:bg-slate-500/5 transition-colors"
                  >
                    <td className="py-2.5 px-3.5 font-semibold">{l.name}</td>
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
                    <td className="py-2.5 px-2.5 text-right">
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

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-500/12">
          <div className="flex items-center gap-2.5">
            <label className="font-semibold opacity-75">
              {isBn ? 'ক্রয়ের ট্যাক্স:' : 'Purchase Tax:'}
            </label>
            <input
              type="number"
              step="any"
              value={taxAmount}
              onChange={(e) => setTaxAmount(e.target.value)}
              className="w-32 px-3 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>

          <div className="flex items-center gap-4">
            <div className="text-sm font-bold ss-num">
              {isBn ? 'মোট ফেরত:' : 'Return Total:'}{' '}
              <span style={{ color: 'var(--ss-accent)' }}>{formatBDT(total)}</span>
            </div>
            <button
              type="submit"
              disabled={saving || lines.length === 0}
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl hover:brightness-110 text-xs font-bold shadow-xs disabled:opacity-45 transition-all cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>{saving ? (isBn ? 'সাবমিট হচ্ছে...' : 'Submitting...') : isBn ? 'সাবমিট করুন' : 'Submit Return'}</span>
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
