import { Loader2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';

export interface StockAdjustmentRow {
  id: number;
  transaction_date: string;
  ref_no: string;
  location_name: string;
  adjustment_type: string;
  final_total: string;
  total_amount_recovered: string;
  additional_notes: string;
  added_by_name: string;
}

interface StockAdjustmentTableProps {
  isBn: boolean;
  isLoading: boolean;
  pagedRows: StockAdjustmentRow[];
  isColVisible: (key: string) => boolean;
}

export function StockAdjustmentTable({
  isBn,
  isLoading,
  pagedRows,
  isColVisible,
}: StockAdjustmentTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            {isColVisible('date') && <th className="py-3.5 px-4 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
            {isColVisible('ref') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'রেফারেন্স নং' : 'Ref No'}</th>}
            {isColVisible('location') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
            {isColVisible('type') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'ধরন' : 'Type'}</th>}
            {isColVisible('total') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>}
            {isColVisible('recovered') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'ফেরত পাওয়া টাকা' : 'Recovered'}</th>}
            {isColVisible('reason') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'কারণ' : 'Reason'}</th>}
            {isColVisible('added_by') && <th className="py-3.5 px-4 font-bold">{isBn ? 'যোগ করেছেন' : 'Added By'}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={8} className="py-12 text-center opacity-60">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isBn ? 'লোড হচ্ছে...' : 'Loading adjustments...'}
                </span>
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={8} className="py-12 text-center opacity-55">
                {isBn ? 'কোনো স্টক অ্যাডজাস্টমেন্ট পাওয়া যায়নি।' : 'No stock adjustments found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r) => {
              const dt = formatBDDateTime(r.transaction_date);
              return (
                <tr key={r.id} className="hover:bg-slate-500/5 transition-colors">
                  {isColVisible('date') && (
                    <td className="py-3 px-4 whitespace-nowrap ss-num">
                      <div className="font-semibold">{dt.date}</div>
                      {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                    </td>
                  )}
                  {isColVisible('ref') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                        {r.ref_no}
                      </code>
                    </td>
                  )}
                  {isColVisible('location') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-slate-500/10 text-[11px] font-medium">
                        {r.location_name}
                      </span>
                    </td>
                  )}
                  {isColVisible('type') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                          r.adjustment_type === 'abnormal'
                            ? 'bg-rose-500/10 text-rose-700 border-rose-500/20'
                            : 'bg-amber-500/10 text-amber-700 border-amber-500/20'
                        }`}
                      >
                        {r.adjustment_type}
                      </span>
                    </td>
                  )}
                  {isColVisible('total') && (
                    <td className="py-3 px-3.5 text-right font-bold ss-num">{formatBDT(Number(r.final_total))}</td>
                  )}
                  {isColVisible('recovered') && (
                    <td className="py-3 px-3.5 text-right text-emerald-600 font-semibold ss-num">
                      {formatBDT(Number(r.total_amount_recovered))}
                    </td>
                  )}
                  {isColVisible('reason') && <td className="py-3 px-3.5 max-w-[240px] truncate">{r.additional_notes || '—'}</td>}
                  {isColVisible('added_by') && <td className="py-3 px-4 whitespace-nowrap opacity-75">{r.added_by_name}</td>}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
