import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { FileSpreadsheet, RefreshCw } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { formatBDDateTime } from '../../../lib/formatters';
import { CsvImportPanel } from '../../../components/ui/CsvImportPanel';
import type { ImportBatchRow } from './discountsImportTypes';

export function ImportSalesPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { data, refetch, isFetching } = useQuery({
    queryKey: ['admin-import-sales-history'],
    queryFn: () => apiRequest<{ imports: ImportBatchRow[] }>('/sales/import'),
  });

  const imports = data?.imports ?? [];
  const totalInvoices = imports.reduce((s, r) => s + Number(r.invoice_count), 0);

  return (
    <div className="space-y-4">
      <CsvImportPanel
        title={isBn ? 'বিক্রয় ইমপোর্ট (Import Sales)' : 'Import Sales'}
        subtitle={
          isBn
            ? 'CSV/Excel ফাইল দিয়ে একসাথে একাধিক বিক্রয় ইনভয়েস আপলোড করুন'
            : 'Bulk upload sales invoices from CSV / Excel spreadsheets'
        }
        endpoint="/sales/import"
        templateFilename="import_sales_template.csv"
        onSuccess={() => void refetch()}
        instructions={[
          { col: 'invoice_no', note: isBn ? 'ঐচ্ছিক ইনভয়েস নং (ফাঁকা থাকলে অটো জেনারেট হবে)' : 'Optional invoice no (auto-generated if empty)' },
          { col: 'customer_name', note: isBn ? 'কাস্টমারের নাম (না মিললে Walk-In Customer)' : 'Customer name (defaults to Walk-In Customer)' },
          { col: 'customer_phone', note: isBn ? 'কাস্টমার মোবাইল নম্বর' : 'Customer mobile number' },
          { col: 'customer_email', note: isBn ? 'ইমেইল' : 'Customer email' },
          { col: 'sale_date', note: isBn ? 'বিক্রয়ের তারিখ (YYYY-MM-DD)' : 'Sale date (YYYY-MM-DD)' },
          { col: 'product_name', note: isBn ? 'পণ্যের নাম' : 'Product name' },
          { col: 'sku', required: true, note: isBn ? 'বাধ্যতামূলক SKU / Sub-SKU কোড' : 'Required SKU / Sub-SKU code' },
          { col: 'quantity', required: true, note: isBn ? 'বাধ্যতামূলক বিক্রয়ের পরিমাণ' : 'Required sold quantity' },
          { col: 'unit_price', note: isBn ? 'একক বিক্রয় মূল্য (ফাঁকা থাকলে ডিফল্ট মূল্য)' : 'Unit price (uses default if blank)' },
          { col: 'item_tax', note: isBn ? 'আইটেম ট্যাক্স' : 'Item tax amount' },
          { col: 'item_discount', note: isBn ? 'আইটেম ডিসকাউন্ট' : 'Item discount' },
          { col: 'item_description', note: isBn ? 'আইটেম নোট/বিবরণ' : 'Item description / note' },
          { col: 'order_total', note: isBn ? 'অর্ডার মোট (রেফারেন্স)' : 'Order total (reference)' },
        ]}
      />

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
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {imports.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center opacity-55">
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
