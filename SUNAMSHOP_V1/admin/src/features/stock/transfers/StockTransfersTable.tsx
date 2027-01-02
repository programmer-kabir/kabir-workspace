import { ArrowRight, CheckCircle2, Trash2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { transferStatusClasses, type StockTransferRow } from './stockTransfersTypes';

interface StockTransfersTableProps {
  isBn: boolean;
  isLoading: boolean;
  pagedRows: StockTransferRow[];
  totalRowsCount: number;
  isColVisible: (key: string) => boolean;
  footerLeadSpan: number;
  totalShipping: number;
  totalVal: number;
  onComplete: (id: number) => void;
  onDelete: (row: StockTransferRow) => void;
}

export function StockTransfersTable({
  isBn,
  isLoading,
  pagedRows,
  totalRowsCount,
  isColVisible,
  footerLeadSpan,
  totalShipping,
  totalVal,
  onComplete,
  onDelete,
}: StockTransfersTableProps) {
  return (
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
            {isColVisible('route') && (
              <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা রুট' : 'Location Route'}</th>
            )}
            {isColVisible('status') && (
              <th className="py-3 px-3.5 font-bold">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
            )}
            {isColVisible('shipping') && (
              <th className="py-3 px-3.5 font-bold text-right">
                {isBn ? 'ডেলিভারি খরচ' : 'Shipping'}
              </th>
            )}
            {isColVisible('total') && (
              <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>
            )}
            {isColVisible('notes') && (
              <th className="py-3 px-3.5 font-bold">{isBn ? 'অতিরিক্ত নোট' : 'Notes'}</th>
            )}
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={8} className="py-12 text-center opacity-55">
                {isBn ? 'লোড হচ্ছে...' : 'Loading stock transfers...'}
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={8} className="py-12 text-center opacity-55">
                {isBn
                  ? 'এখনো কোনো স্টক ট্রান্সফার রেকর্ড নেই।'
                  : 'No stock transfer records found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((t) => {
              const dt = formatBDDateTime(t.transaction_date);
              const isDone = t.status === 'completed' || t.status === 'final';
              return (
                <tr
                  key={t.id}
                  className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                >
                  {isColVisible('actions') && (
                    <td className="py-3 px-3.5 no-print whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        {!isDone && (
                          <button
                            type="button"
                            onClick={() => onComplete(t.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 font-semibold transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isBn ? 'সম্পন্ন করুন' : 'Complete'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDelete(t)}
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
                      <code
                        style={{ color: 'var(--ss-accent)' }}
                        className="px-2 py-0.5 rounded-md bg-slate-500/8 font-mono font-bold text-[11px]"
                      >
                        {t.ref_no}
                      </code>
                    </td>
                  )}

                  {isColVisible('route') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-slate-500/8 font-semibold">
                          {t.from_location_name}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 opacity-50 shrink-0" />
                        <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-semibold">
                          {t.to_location_name}
                        </span>
                      </div>
                    </td>
                  )}

                  {isColVisible('status') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide ${transferStatusClasses(
                          t.status
                        )}`}
                      >
                        {t.status.replace('_', ' ')}
                      </span>
                    </td>
                  )}

                  {isColVisible('shipping') && (
                    <td className="py-3 px-3.5 text-right ss-num whitespace-nowrap opacity-80">
                      {formatBDT(Number(t.shipping_charges))}
                    </td>
                  )}

                  {isColVisible('total') && (
                    <td className="py-3 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                      {formatBDT(Number(t.final_total))}
                    </td>
                  )}

                  {isColVisible('notes') && (
                    <td className="py-3 px-3.5 max-w-[200px]">
                      <p className="truncate opacity-75" title={t.additional_notes || undefined}>
                        {t.additional_notes || '—'}
                      </p>
                    </td>
                  )}
                </tr>
              );
            })
          )}
        </tbody>

        {totalRowsCount > 0 && (
          <tfoot className="bg-slate-500/6 border-t border-slate-500/15 font-bold text-xs">
            <tr>
              {footerLeadSpan > 0 && (
                <td colSpan={footerLeadSpan} className="py-3 px-3.5 text-right opacity-75">
                  {isBn ? 'সর্বমোট:' : 'Total:'}
                </td>
              )}
              {isColVisible('shipping') && (
                <td className="py-3 px-3.5 text-right ss-num">{formatBDT(totalShipping)}</td>
              )}
              {isColVisible('total') && (
                <td className="py-3 px-3.5 text-right ss-num">{formatBDT(totalVal)}</td>
              )}
              {isColVisible('notes') && <td />}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
