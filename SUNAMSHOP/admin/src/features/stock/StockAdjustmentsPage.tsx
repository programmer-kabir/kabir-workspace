import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Boxes,
  CheckCircle2,
  DollarSign,
  Filter,
  Loader2,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  TrendingDown,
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

interface StockAdjustmentRow {
  id: number;
  transaction_date: string;
  ref_no: string;
  location_name: string;
  sub_type: string;
  adjustment_type: string;
  final_total: string;
  total_amount_recovered: string;
  total_qty: string;
  details_text: string | null;
  additional_notes: string | null;
  added_by_name: string | null;
}

export function StockAdjustmentsListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [directionFilter, setDirectionFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-stock-adjustments', locationFilter],
    queryFn: () =>
      apiRequest<{
        adjustments: StockAdjustmentRow[];
        locations: { id: number; name: string }[];
      }>(`/stock/adjustments?location_id=${locationFilter}`),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/stock/adjustments?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-stock-adjustments'] }),
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.adjustments ?? []).filter((a) => {
      if (directionFilter && a.sub_type !== directionFilter) return false;
      if (categoryFilter && a.adjustment_type !== categoryFilter) return false;
      if (!q) return true;
      return `${a.ref_no} ${a.additional_notes ?? ''} ${a.details_text ?? ''} ${a.location_name}`
        .toLowerCase()
        .includes(q);
    });
  }, [data?.adjustments, directionFilter, categoryFilter, search]);

  const summary = useMemo(() => {
    const count = rows.length;
    const totalQty = rows.reduce((s, r) => s + Number(r.total_qty || 0), 0);
    const totalVal = rows.reduce((s, r) => s + Number(r.final_total || 0), 0);
    const totalRecovered = rows.reduce((s, r) => s + Number(r.total_amount_recovered || 0), 0);
    return { count, totalQty, totalVal, totalRecovered };
  }, [rows]);

  const activeFilterCount = [locationFilter, directionFilter, categoryFilter].filter(Boolean).length;

  const columns = [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Reference No' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'type', label: isBn ? 'অ্যাডজাস্টমেন্ট ধরন' : 'Adjustment Type' },
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total Amount' },
    { key: 'recovered', label: isBn ? 'ফেরত পাওয়া টাকা' : 'Amount Recovered' },
    { key: 'details', label: isBn ? 'পণ্যের বিবরণ' : 'Stock Details' },
    { key: 'reason', label: isBn ? 'কারণ (Reason)' : 'Reason' },
    { key: 'added_by', label: isBn ? 'যোগ করেছেন' : 'Added By' },
  ];

  const footerLeadSpan = ['actions', 'date', 'ref', 'location', 'type'].filter(isColVisible).length;
  const pagedRows = paginateRows(rows);

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 border border-amber-500/20 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isBn
                  ? 'স্টক অ্যাডজাস্টমেন্ট (Stock Adjustments +/-)'
                  : 'Stock Adjustments (+/-)'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-700 text-[11px] font-semibold ss-num">
                {summary.count}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'ড্যামেজ, মেয়াদোত্তীর্ণ ও ম্যানুয়াল স্টক সমন্বয় তালিকা'
                : 'Manage damaged goods, stock count corrections & manual inventory adjustments'}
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
            to="/stock-adjustments/create"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? 'নতুন অ্যাডজাস্টমেন্ট' : 'Add Stock Adjustment'}</span>
          </Link>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট এন্ট্রি' : 'Total Adjustments'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট সমন্বিত পরিমাণ' : 'Total Quantity'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.totalQty.toFixed(2)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট সমন্বয় মূল্য' : 'Adjustment Value'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-rose-600">
              {formatBDT(summary.totalVal)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-600 flex items-center justify-center shrink-0">
            <TrendingDown className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ফেরত পাওয়া টাকা' : 'Total Recovered'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">
              {formatBDT(summary.totalRecovered)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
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
              value={locationFilter}
              onChange={(val) => {
                setLocationFilter(val);
                setPage(1);
              }}
              options={[
                { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                ...(data?.locations ?? []).map((l) => ({ value: String(l.id), label: l.name })),
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'দিকনির্দেশ (Direction)' : 'Direction'}
            </label>
            <SelectField
              value={directionFilter}
              onChange={(val) => {
                setDirectionFilter(val);
                setPage(1);
              }}
              searchable={false}
              options={[
                { value: '', label: isBn ? 'সব ধরন' : 'All Directions' },
                { value: 'decrease', label: 'Product (-)' },
                { value: 'increase', label: 'Product (+)' },
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'ক্যাটাগরি' : 'Category'}
            </label>
            <SelectField
              value={categoryFilter}
              onChange={(val) => {
                setCategoryFilter(val);
                setPage(1);
              }}
              searchable={false}
              options={[
                { value: '', label: isBn ? 'সব ক্যাটাগরি' : 'All Categories' },
                { value: 'normal', label: 'Normal' },
                { value: 'abnormal', label: 'Abnormal' },
              ]}
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={activeFilterCount === 0}
              onClick={() => {
                setLocationFilter('');
                setDirectionFilter('');
                setCategoryFilter('');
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
            filename: 'stock-adjustments',
            title: isBn ? 'স্টক অ্যাডজাস্টমেন্ট তালিকা' : 'Stock Adjustments',
            headers: [
              isBn ? 'তারিখ ও সময়' : 'Date & Time',
              isBn ? 'রেফারেন্স নং' : 'Ref No',
              isBn ? 'শাখা' : 'Location',
              isBn ? 'ধরন' : 'Type',
              isBn ? 'মোট টাকা' : 'Total Amount',
              isBn ? 'ফেরত পাওয়া টাকা' : 'Recovered',
              isBn ? 'বিবরণ' : 'Details',
              isBn ? 'কারণ' : 'Reason',
            ],
            rows: rows.map((a) => [
              formatBDDateTime(a.transaction_date).full,
              a.ref_no,
              a.location_name,
              `${a.sub_type === 'increase' ? 'Product (+)' : 'Product (-)'} · ${a.adjustment_type}`,
              a.final_total,
              a.total_amount_recovered,
              a.details_text ?? '',
              a.additional_notes ?? '',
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
                {isColVisible('type') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'অ্যাডজাস্টমেন্ট ধরন' : 'Adjustment Type'}</th>
                )}
                {isColVisible('total') && (
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>
                )}
                {isColVisible('recovered') && (
                  <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'ফেরত পাওয়া' : 'Recovered'}</th>
                )}
                {isColVisible('details') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'পণ্যের বিবরণ' : 'Stock Details'}</th>
                )}
                {isColVisible('reason') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'কারণ' : 'Reason'}</th>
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
                    {isBn ? 'লোড হচ্ছে...' : 'Loading stock adjustments...'}
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো স্টক অ্যাডজাস্টমেন্ট পাওয়া যায়নি।' : 'No stock adjustments found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((a) => {
                  const dt = formatBDDateTime(a.transaction_date);
                  const isInc = a.sub_type === 'increase';
                  const isAbnormal = a.adjustment_type === 'abnormal';
                  return (
                    <tr
                      key={a.id}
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
                                    ? `অ্যাডজাস্টমেন্ট ${a.ref_no} ডিলিট করতে চান?`
                                    : `Delete adjustment ${a.ref_no}?`
                                )
                              ) {
                                delMut.mutate(a.id);
                              }
                            }}
                            className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                            title={isBn ? 'ডিলিট' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
                          <code
                            style={{ color: 'var(--ss-accent)' }}
                            className="px-2 py-0.5 rounded-md bg-slate-500/8 font-mono font-bold text-[11px]"
                          >
                            {a.ref_no}
                          </code>
                        </td>
                      )}

                      {isColVisible('location') && (
                        <td className="py-3 px-3.5 whitespace-nowrap opacity-85">
                          {a.location_name}
                        </td>
                      )}

                      {isColVisible('type') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                                isInc
                                  ? 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20'
                                  : 'bg-rose-500/12 text-rose-700 border-rose-500/20'
                              }`}
                            >
                              {isInc ? 'Product (+)' : 'Product (-)'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                                isAbnormal
                                  ? 'bg-amber-500/12 text-amber-700'
                                  : 'bg-slate-500/10 opacity-75'
                              }`}
                            >
                              {a.adjustment_type}
                            </span>
                          </div>
                        </td>
                      )}

                      {isColVisible('total') && (
                        <td className="py-3 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                          {formatBDT(Number(a.final_total))}
                        </td>
                      )}

                      {isColVisible('recovered') && (
                        <td className="py-3 px-3.5 text-right ss-num whitespace-nowrap text-emerald-600 font-semibold">
                          {formatBDT(Number(a.total_amount_recovered))}
                        </td>
                      )}

                      {isColVisible('details') && (
                        <td className="py-3 px-3.5 max-w-[260px]">
                          <p className="truncate opacity-85" title={a.details_text || undefined}>
                            {a.details_text || '—'}
                          </p>
                        </td>
                      )}

                      {isColVisible('reason') && (
                        <td className="py-3 px-3.5 max-w-[180px]">
                          <p className="truncate opacity-75" title={a.additional_notes || undefined}>
                            {a.additional_notes || '—'}
                          </p>
                        </td>
                      )}

                      {isColVisible('added_by') && (
                        <td className="py-3 px-3.5 whitespace-nowrap opacity-80">
                          {a.added_by_name || '—'}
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
                  {isColVisible('recovered') && (
                    <td className="py-3 px-3.5 text-right ss-num text-emerald-600">
                      {formatBDT(summary.totalRecovered)}
                    </td>
                  )}
                  <td
                    colSpan={Math.max(
                      0,
                      ['details', 'reason', 'added_by'].filter(isColVisible).length
                    )}
                    className="py-3 px-3.5 text-right ss-num opacity-75"
                  >
                    {isBn ? 'মোট পরিমাণ:' : 'Total Qty:'} {summary.totalQty.toFixed(2)}
                  </td>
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

export function AddStockAdjustmentPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ['admin-sa-meta'],
    queryFn: () => apiRequest<{ locations: { id: number; name: string }[] }>('/stock/adjustments'),
  });

  const [locationId, setLocationId] = useState('');
  const [reason, setReason] = useState('Damage Product');
  const [customReason, setCustomReason] = useState('');
  const [refNo, setRefNo] = useState('');
  const [adjDirection, setAdjDirection] = useState<'decrease' | 'increase'>('decrease');
  const [adjType, setAdjType] = useState<'normal' | 'abnormal'>('normal');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [recovered, setRecovered] = useState('0');
  const [lines, setLines] = useState<
    { product_id: number; variation_id: number; name: string; quantity: number; unit_price: number }[]
  >([]);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data?.locations?.length && !locationId) setLocationId(String(data.locations[0].id));
  }, [data, locationId]);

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

  const totalAmount = lines.reduce((s, l) => s + l.quantity * l.unit_price, 0);
  const totalQty = lines.reduce((s, l) => s + Number(l.quantity || 0), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      await apiRequest('/stock/adjustment-create', {
        method: 'POST',
        body: JSON.stringify({
          location_id: Number(locationId),
          adj_direction: adjDirection,
          adjustment_type: adjType,
          additional_notes: reason === 'Custom' ? customReason : reason,
          ref_no: refNo,
          transaction_date: txDate,
          total_amount_recovered: Number(recovered || 0),
          items: lines,
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-stock-adjustments'] });
      navigate('/stock-adjustments');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Stock adjustment failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 border border-amber-500/20 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'নতুন স্টক অ্যাডজাস্টমেন্ট (Add Stock Adjustment)' : 'Add Stock Adjustment'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'ড্যামেজ, মেয়াদোত্তীর্ণ বা গণনার পার্থক্য অনুযায়ী স্টক বাড়ান বা কমান'
                : 'Adjust inventory quantities up (+) or down (-) with reason & recovery tracking'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/stock-adjustments')}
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
            {isBn ? 'ব্যবসার শাখা *' : 'Business Location *'}
          </label>
          <SelectField
            value={locationId}
            onChange={setLocationId}
            searchable={false}
            options={(data?.locations ?? []).map((l) => ({ value: String(l.id), label: l.name }))}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'অ্যাডজাস্টমেন্টের কারণ *' : 'Adjustment Reason *'}
          </label>
          <SelectField
            value={reason}
            onChange={setReason}
            searchable={false}
            options={[
              { value: 'Damage Product', label: 'Damage Product' },
              { value: 'Expired', label: 'Expired' },
              { value: 'Stock Count Correction', label: 'Stock Count Correction' },
              { value: 'Custom', label: isBn ? 'অন্যান্য কারণ লিখুন' : 'Write custom reason' },
            ]}
          />
        </div>

        {reason === 'Custom' && (
          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'কারণ লিখুন *' : 'Custom Reason *'}
            </label>
            <input
              type="text"
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              required
              placeholder={isBn ? 'কারণ উল্লেখ করুন...' : 'Enter reason...'}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
        )}

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'রেফারেন্স নং' : 'Reference No'}
          </label>
          <input
            type="text"
            value={refNo}
            onChange={(e) => setRefNo(e.target.value)}
            placeholder={isBn ? 'ফাঁকা রাখলে অটো তৈরি হবে' : 'Auto-generated if blank'}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'অ্যাডজাস্টমেন্ট ধরন *' : 'Adj. Direction *'}
          </label>
          <SelectField
            value={adjDirection}
            onChange={(val) => setAdjDirection(val as 'decrease' | 'increase')}
            searchable={false}
            options={[
              { value: 'decrease', label: isBn ? 'Product (-) — স্টক কমান' : 'Product (-) — Decrease' },
              { value: 'increase', label: isBn ? 'Product (+) — স্টক বাড়ান' : 'Product (+) — Increase' },
            ]}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ক্যাটাগরি' : 'Adjustment Category'}
          </label>
          <SelectField
            value={adjType}
            onChange={(val) => setAdjType(val as 'normal' | 'abnormal')}
            searchable={false}
            options={[
              { value: 'normal', label: isBn ? 'Normal (স্বাভাবিক)' : 'Normal' },
              { value: 'abnormal', label: isBn ? 'Abnormal (অস্বাভাবিক)' : 'Abnormal' },
            ]}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'তারিখ *' : 'Adjustment Date *'}
          </label>
          <input
            type="date"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            required
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>
      </div>

      {/* Product Search & Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4 text-xs">
        <ProductSearchBox
          locationId={Number(locationId || 0)}
          placeholder={
            isBn
              ? 'স্টক অ্যাডজাস্টমেন্টের জন্য পণ্য খুঁজুন (নাম বা SKU)...'
              : 'Search products for stock adjustment...'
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
                      ? 'উপরের সার্চ বক্স থেকে পণ্য খুঁজে অ্যাডজাস্টমেন্ট তালিকায় যোগ করুন'
                      : 'Search and select products above to adjust stock'}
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
          <div className="md:col-span-4">
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'মোট ফেরত পাওয়া টাকা (Recovered)' : 'Total Amount Recovered'}
            </label>
            <input
              type="number"
              step="any"
              value={recovered}
              onChange={(e) => setRecovered(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>

          <div className="md:col-span-4">
            <div className="px-4 py-2.5 rounded-xl bg-slate-500/5 border border-slate-500/12 ss-num flex items-center justify-between">
              <span className="opacity-65">{isBn ? 'মোট পরিমাণ:' : 'Total Qty:'}</span>
              <strong>{totalQty.toFixed(2)}</strong>
            </div>
          </div>

          <div className="md:col-span-4 rounded-xl bg-slate-500/6 border border-slate-500/15 px-4 py-2.5 flex items-center justify-between ss-num">
            <span className="font-bold">{isBn ? 'মোট সমন্বয় মূল্য:' : 'Total Amount:'}</span>
            <span style={{ color: 'var(--ss-accent)' }} className="text-base font-extrabold">
              {formatBDT(totalAmount)}
            </span>
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => navigate('/stock-adjustments')}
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
          <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save Adjustment'}</span>
        </button>
      </div>
    </form>
  );
}
