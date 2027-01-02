import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Download, FileSpreadsheet, Loader2, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { API_BASE, apiRequest } from '../../../lib/api';
import { formatBDDateTime } from '../../../lib/formatters';
import { Can } from '../../../lib/permissions';
import { parseCsvRows } from '../../products/imports/productImportsTypes';
import type { ImportBatchRow } from './discountsImportTypes';

const TARGET_FIELDS: { key: string; label: string; required?: boolean }[] = [
  { key: 'invoice_no', label: 'Invoice No' },
  { key: 'customer_name', label: 'Customer Name' },
  { key: 'customer_phone', label: 'Customer Phone' },
  { key: 'customer_email', label: 'Customer Email' },
  { key: 'customer_address', label: 'Customer Address' },
  { key: 'sale_date', label: 'Sale Date' },
  { key: 'product_name', label: 'Product Name' },
  { key: 'product_unit', label: 'Product Unit' },
  { key: 'sku', label: 'SKU / Sub-SKU', required: true },
  { key: 'quantity', label: 'Quantity', required: true },
  { key: 'unit_price', label: 'Unit Price' },
  { key: 'item_tax', label: 'Item Tax' },
  { key: 'item_discount', label: 'Item Discount' },
  { key: 'item_description', label: 'Item Description' },
  { key: 'order_total', label: 'Order Total' },
];

export function ImportSalesPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { data, refetch, isFetching } = useQuery({
    queryKey: ['admin-import-sales-history'],
    queryFn: () => apiRequest<{ imports: ImportBatchRow[] }>('/sales/import'),
  });

  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvDataRows, setCsvDataRows] = useState<string[][]>([]);
  const [colMap, setColMap] = useState<Record<string, string>>({});
  const [importing, setImporting] = useState(false);
  const [rollingBack, setRollingBack] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const imports = data?.imports ?? [];
  const totalInvoices = imports.reduce((s, r) => s + Number(r.invoice_count), 0);

  const handleFilePick = async (file: File | null) => {
    if (!file) return;
    setErr(null);
    setMsg(null);
    const text = (await file.text()).replace(/^\uFEFF/, '');
    const parsed = parseCsvRows(text);
    if (parsed.length < 2) {
      setErr(isBn ? 'CSV ফাইলে অন্তত হেডার ও ১টি ডেটা সারি থাকতে হবে।' : 'CSV must include headers and at least 1 data row.');
      return;
    }
    const headers = parsed[0].map((h) => h.trim());
    const autoMap: Record<string, string> = {};
    for (const tf of TARGET_FIELDS) {
      const hit = headers.find((h) => h.toLowerCase() === tf.key.toLowerCase());
      if (hit) autoMap[tf.key] = hit;
    }
    setCsvHeaders(headers);
    setCsvDataRows(parsed.slice(1));
    setColMap(autoMap);
  };

  const handleConfirmImport = async () => {
    if (!colMap.sku || !colMap.quantity) {
      setErr(isBn ? 'SKU এবং Quantity কলাম ম্যাপিং করা বাধ্যতামূলক।' : 'Please map both SKU and Quantity columns.');
      return;
    }
    setImporting(true);
    setErr(null);
    setMsg(null);
    try {
      const mappedRows = csvDataRows.map((r) => {
        const obj: Record<string, string> = {};
        for (const tf of TARGET_FIELDS) {
          const srcCol = colMap[tf.key];
          if (!srcCol) continue;
          const idx = csvHeaders.indexOf(srcCol);
          if (idx >= 0) obj[tf.key] = (r[idx] ?? '').trim();
        }
        return obj;
      });
      const res = await apiRequest<{ batch_id: string; imported: number; skipped: number; warnings?: string[] }>(
        '/sales/import',
        { method: 'POST', body: JSON.stringify({ rows: mappedRows }) }
      );
      const warnTxt = res.warnings?.length ? ` (${res.warnings.slice(0, 3).join('; ')})` : '';
      setMsg(
        isBn
          ? `ব্যাচ ${res.batch_id}: ${res.imported}টি ইনভয়েস ইমপোর্ট হয়েছে, ${res.skipped}টি বাদ পড়েছে${warnTxt}`
          : `Batch ${res.batch_id}: Imported ${res.imported}, skipped ${res.skipped}${warnTxt}`
      );
      setCsvHeaders([]);
      setCsvDataRows([]);
      setColMap({});
      void refetch();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  const handleRollback = async (batch: string) => {
    if (!window.confirm(isBn ? `ব্যাচ ${batch}-এর সব ইনভয়েস রোলব্যাক/ডিলিট করবেন? স্টক আবার ফেরত যাবে।` : `Rollback batch ${batch}? Stock will be restored.`)) {
      return;
    }
    setRollingBack(batch);
    setErr(null);
    setMsg(null);
    try {
      const res = await apiRequest<{ message: string }>(`/sales/import?batch=${encodeURIComponent(batch)}`, {
        method: 'DELETE',
      });
      setMsg(res.message);
      void refetch();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Rollback failed.');
    } finally {
      setRollingBack(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold">{isBn ? 'বিক্রয় ইমপোর্ট (Import Sales)' : 'Import Sales'}</h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'CSV আপলোড করে কলাম ম্যাপিং ও প্রিভিউ দেখে ইমপোর্ট করুন (১৫টি কলাম)'
                : 'Upload CSV, review & map 15 columns, then import sales'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`${API_BASE}/sales/import.php?template=1`}
              download="import_sales_template.csv"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isBn ? 'টেমপ্লেট CSV (১৫ কলাম)' : 'Template CSV (15 Cols)'}</span>
            </a>
            <label className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer">
              <UploadCloud className="w-3.5 h-3.5" />
              <span>{isBn ? 'CSV ফাইল বাছুন' : 'Upload & Review CSV'}</span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  void handleFilePick(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>

        {err && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-rose-700 font-medium">{err}</div>}
        {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-emerald-700 font-medium">{msg}</div>}

        {csvHeaders.length > 0 && (
          <div className="space-y-4 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-indigo-900">
                {isBn ? `কলাম ম্যাপিং ও রিভিউ (${csvDataRows.length}টি সারি)` : `Column Mapping & Review (${csvDataRows.length} rows)`}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { setCsvHeaders([]); setCsvDataRows([]); setColMap({}); }}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => void handleConfirmImport()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>{isBn ? 'নিশ্চিত ও ইমপোর্ট করুন' : 'Confirm & Import'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {TARGET_FIELDS.map((tf) => (
                <div key={tf.key} className="bg-white rounded-lg border border-slate-200 p-2">
                  <label className="block text-[10.5px] font-bold mb-1">
                    {tf.label} {tf.required && <span className="text-rose-600">*</span>}
                  </label>
                  <select
                    value={colMap[tf.key] ?? ''}
                    onChange={(e) => setColMap((p) => ({ ...p, [tf.key]: e.target.value }))}
                    className="w-full px-2 py-1 rounded border border-slate-300 bg-slate-50 text-xs"
                  >
                    <option value="">{isBn ? '— বাদ দিন —' : '— Skip —'}</option>
                    {csvHeaders.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white max-h-48">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-100 border-b">
                  <tr>
                    {csvHeaders.map((h) => (
                      <th key={h} className="py-1.5 px-2.5 font-bold whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {csvDataRows.slice(0, 5).map((r, idx) => (
                    <tr key={idx}>
                      {csvHeaders.map((h, ci) => (
                        <td key={h} className="py-1.5 px-2.5 whitespace-nowrap">{r[ci] ?? ''}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold">
                  {isBn ? 'ইমপোর্ট ইতিহাস (Imports History)' : 'Imports History'}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-slate-500/10 text-[11px] font-semibold ss-num">
                  {totalInvoices} {isBn ? 'ইনভয়েস' : 'invoices'}
                </span>
              </div>
              <p className="text-[11px] opacity-55">
                {isBn ? 'পূর্ববর্তী বাল্ক সেল আপলোড ব্যাচসমূহ' : 'Previously uploaded sales import batches'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'ইমপোর্ট ব্যাচ' : 'Import Batch'}</th>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'ইমপোর্ট সময়' : 'Import Time'}</th>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'তৈরি করেছেন' : 'Created By'}</th>
                <th className="py-3 px-3.5 font-bold">
                  {isBn ? `ইনভয়েস (${totalInvoices})` : `Invoices (${totalInvoices})`}
                </th>
                <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'অ্যাকশন' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {imports.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center opacity-55">
                    {isBn ? 'এখনো কোনো সেল ইমপোর্ট হিস্ট্রি নেই।' : 'No sales import history yet.'}
                  </td>
                </tr>
              ) : (
                imports.map((r) => {
                  const dt = formatBDDateTime(r.import_time);
                  return (
                    <tr
                      key={r.import_batch}
                      className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                    >
                      <td className="py-3 px-3.5 font-bold ss-num">{r.import_batch}</td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="font-semibold ss-num">{dt.date}</div>
                        <div className="text-[11px] opacity-55 ss-num">{dt.time}</div>
                      </td>
                      <td className="py-3 px-3.5">{r.created_by_name}</td>
                      <td className="py-3 px-3.5 opacity-85">{r.invoices}</td>
                      <td className="py-3 px-3.5 text-right">
                        <Can permission={['sell.delete', 'pos.delete']}>
                          <button
                            type="button"
                            disabled={rollingBack === r.import_batch}
                            onClick={() => void handleRollback(r.import_batch)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 disabled:opacity-50 font-semibold cursor-pointer"
                          >
                            {rollingBack === r.import_batch ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Trash2 className="w-3 h-3" />
                            )}
                            <span>{isBn ? 'রোলব্যাক' : 'Rollback'}</span>
                          </button>
                        </Can>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
