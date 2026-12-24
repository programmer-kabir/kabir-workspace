import { Printer, Trash2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { Can } from '../../../lib/permissions';
import { paymentMethodLabel } from '../../../lib/sales-constants';
import type { PosSaleRow } from './posListTypes';

interface PosListTableProps {
  isBn: boolean;
  isLoading: boolean;
  rows: PosSaleRow[];
  pagedRows: PosSaleRow[];
  isColVisible: (key: string) => boolean;
  leadFooterSpan: number;
  trailFooterSpan: number;
  onPrint: (id: number) => void;
  onDeleteRequest: (id: number) => void;
}

export function PosListTable({
  isBn,
  isLoading,
  rows,
  pagedRows,
  isColVisible,
  leadFooterSpan,
  trailFooterSpan,
  onPrint,
  onDeleteRequest,
}: PosListTableProps) {
  return (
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
            pagedRows.map((r) => {
              const dt = formatBDDateTime(r.transaction_date);
              const hasDue = Number(r.sell_due) > 0.009;
              return (
                <tr key={r.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                  {isColVisible('actions') && (
                    <td className="py-3 px-4 no-print">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPrint(r.id)}
                          className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 transition-colors cursor-pointer"
                          title="Print Receipt"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <Can permission="pos.delete">
                          <button
                            type="button"
                            onClick={() => onDeleteRequest(r.id)}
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
                        onClick={() => onPrint(r.id)}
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
  );
}
