import { Link } from 'react-router-dom';
import { CheckCircle2, Loader2, Pencil, Printer, Trash2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import type { DraftQuotationRow, DraftQuotationSummary } from './draftsQuotationsTypes';

interface DraftQuotationTableProps {
  isBn: boolean;
  isDraft: boolean;
  isLoading: boolean;
  rows: DraftQuotationRow[];
  paginatedRows: DraftQuotationRow[];
  summary: DraftQuotationSummary;
  isColVisible: (key: string) => boolean;
  busyId: number | null;
  printingId: number | null;
  onConvertToFinal: (id: number) => void;
  onPrintPreview: (id: number) => void;
  onDeleteRequest: (id: number) => void;
}

export function DraftQuotationTable({
  isBn,
  isDraft,
  isLoading,
  rows,
  paginatedRows,
  summary,
  isColVisible,
  busyId,
  printingId,
  onConvertToFinal,
  onPrintPreview,
  onDeleteRequest,
}: DraftQuotationTableProps) {
  return (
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
            {isColVisible('ref') && (
              <th className="py-3 px-3.5 font-bold">{isBn ? 'রেফারেন্স নং' : 'Reference No'}</th>
            )}
            {isColVisible('customer') && (
              <th className="py-3 px-3.5 font-bold">{isBn ? 'কাস্টমার' : 'Customer'}</th>
            )}
            {isColVisible('items') && (
              <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট আইটেম' : 'Items'}</th>
            )}
            {isColVisible('total') && (
              <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total Amount'}</th>
            )}
            {isColVisible('notes') && (
              <th className="py-3 px-3.5 font-bold">{isBn ? 'নোট' : 'Note'}</th>
            )}
            {isColVisible('added_by') && (
              <th className="py-3 px-3.5 font-bold">{isBn ? 'যোগ করেছেন' : 'Added By'}</th>
            )}
            {isColVisible('location') && (
              <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={9} className="py-12 text-center opacity-55">
                {isBn ? 'তালিকা লোড হচ্ছে...' : 'Loading entries...'}
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={9} className="py-12 text-center opacity-55">
                {isBn
                  ? isDraft
                    ? 'কোনো ড্রাফট অর্ডার পাওয়া যায়নি।'
                    : 'কোনো কোটেশন পাওয়া যায়নি।'
                  : isDraft
                    ? 'No draft orders found.'
                    : 'No quotations found.'}
              </td>
            </tr>
          ) : (
            paginatedRows.map((r) => {
              const dt = formatBDDateTime(r.transaction_date);
              const refLabel = r.ref_no || r.invoice_no;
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
                          disabled={busyId === r.id}
                          onClick={() => onConvertToFinal(r.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/22 border border-emerald-500/20 font-semibold transition-colors cursor-pointer disabled:opacity-50"
                          title={isBn ? 'ফাইনাল বিক্রয়ে রূপান্তর করুন' : 'Convert to Final Sale'}
                        >
                          {busyId === r.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>{isBn ? 'ফাইনাল করুন' : 'Convert to Sale'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={printingId === r.id}
                          onClick={() => onPrintPreview(r.id)}
                          className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 transition-colors cursor-pointer disabled:opacity-50"
                          title={isBn ? 'প্রিন্ট / প্রিভিউ' : 'Print / Preview'}
                        >
                          {printingId === r.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Printer className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <Link
                          to={`/sells/${r.id}/edit`}
                          className="p-1.5 rounded-lg bg-slate-500/10 hover:bg-slate-500/20 transition-colors"
                          title={isBn ? 'এডিট করুন' : 'Edit'}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Link>

                        <button
                          type="button"
                          onClick={() => onDeleteRequest(r.id)}
                          className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                          title={isBn ? 'ডিলিট' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

                  {isColVisible('ref') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPrintPreview(r.id)}
                          style={{ color: 'var(--ss-accent)' }}
                          className="font-bold hover:underline ss-num cursor-pointer"
                        >
                          {refLabel}
                        </button>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
                            isDraft
                              ? 'bg-amber-500/12 text-amber-700'
                              : 'bg-indigo-500/12 text-indigo-700'
                          }`}
                        >
                          {isDraft ? (isBn ? 'ড্রাফট' : 'Draft') : isBn ? 'কোটেশন' : 'Quote'}
                        </span>
                      </div>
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

                  {isColVisible('items') && (
                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-500/10 font-semibold ss-num">
                        {Number(r.total_items).toFixed(2)}
                      </span>
                    </td>
                  )}

                  {isColVisible('total') && (
                    <td className="py-3 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                      {formatBDT(Number(r.final_total))}
                    </td>
                  )}

                  {isColVisible('notes') && (
                    <td className="py-3 px-3.5 max-w-[220px]">
                      <p className="truncate opacity-75" title={r.additional_notes || undefined}>
                        {r.additional_notes || '—'}
                      </p>
                    </td>
                  )}

                  {isColVisible('added_by') && (
                    <td className="py-3 px-3.5 whitespace-nowrap opacity-80">{r.added_by_name}</td>
                  )}

                  {isColVisible('location') && (
                    <td className="py-3 px-3.5 whitespace-nowrap opacity-80">{r.location_name}</td>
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
                colSpan={['actions', 'date', 'ref', 'customer'].filter(isColVisible).length || 1}
                className="py-3 px-3.5 text-right opacity-75"
              >
                {isBn ? 'সর্বমোট (ফিল্টারকৃত):' : 'Total (Filtered):'}
              </td>
              {isColVisible('items') && (
                <td className="py-3 px-3.5 text-right ss-num">
                  {summary.totalItems.toFixed(2)}
                </td>
              )}
              {isColVisible('total') && (
                <td className="py-3 px-3.5 text-right ss-num text-emerald-600">
                  {formatBDT(summary.totalAmount)}
                </td>
              )}
              <td
                colSpan={Math.max(
                  0,
                  ['notes', 'added_by', 'location'].filter(isColVisible).length
                )}
              />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
