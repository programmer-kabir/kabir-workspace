import { Eye, Loader2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';

export interface RegisterRow {
  id: number;
  created_at: string;
  closed_at: string | null;
  status: string;
  location_name: string;
  user_name: string;
  cash_in_hand: number;
  total_sell: number;
  expected_cash: number;
  by_method: Record<string, number>;
}

interface RegisterReportTableProps {
  isBn: boolean;
  isLoading: boolean;
  pagedRows: RegisterRow[];
  isColVisible: (key: string) => boolean;
  onViewDetail: (id: number) => void;
}

export function RegisterReportTable({
  isBn,
  isLoading,
  pagedRows,
  isColVisible,
  onViewDetail,
}: RegisterReportTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            {isColVisible('opened') && <th className="py-3.5 px-4 font-bold">{isBn ? 'খোলার সময়' : 'Opened At'}</th>}
            {isColVisible('closed') && <th className="py-3.5 px-3 font-bold">{isBn ? 'বন্ধের সময়' : 'Closed At'}</th>}
            {isColVisible('location') && <th className="py-3.5 px-3 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
            {isColVisible('user') && <th className="py-3.5 px-3 font-bold">{isBn ? 'ব্যবহারকারী' : 'User'}</th>}
            {isColVisible('cash') && <th className="py-3.5 px-3 font-bold text-right">Cash</th>}
            {isColVisible('card') && <th className="py-3.5 px-3 font-bold text-right">Card</th>}
            {isColVisible('bank') && <th className="py-3.5 px-3 font-bold text-right">Bank</th>}
            {isColVisible('total') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'মোট বিক্রয়' : 'Total Sell'}</th>}
            {isColVisible('action') && <th className="py-3.5 px-4 font-bold text-right no-print">{isBn ? 'অ্যাকশন' : 'Action'}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={9} className="py-12 text-center opacity-60">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isBn ? 'লোড হচ্ছে...' : 'Loading registers...'}
                </span>
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={9} className="py-12 text-center opacity-55">
                {isBn ? 'কোনো ক্যাশ রেজিস্টার তথ্য নেই।' : 'No register shifts found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r) => {
              const openDt = formatBDDateTime(r.created_at);
              const closeDt = r.closed_at ? formatBDDateTime(r.closed_at) : null;
              return (
                <tr key={r.id} className="hover:bg-slate-500/5 transition-colors">
                  {isColVisible('opened') && (
                    <td className="py-3 px-4 whitespace-nowrap ss-num">
                      <div className="font-semibold">{openDt.date}</div>
                      {openDt.time && <div className="text-[11px] opacity-55">{openDt.time}</div>}
                    </td>
                  )}
                  {isColVisible('closed') && (
                    <td className="py-3 px-3 whitespace-nowrap ss-num">
                      {closeDt ? (
                        <>
                          <div className="font-semibold">{closeDt.date}</div>
                          {closeDt.time && <div className="text-[11px] opacity-55">{closeDt.time}</div>}
                        </>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 text-[10px] font-bold uppercase">
                          OPEN
                        </span>
                      )}
                    </td>
                  )}
                  {isColVisible('location') && (
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-slate-500/10 text-[11px] font-medium">
                        {r.location_name}
                      </span>
                    </td>
                  )}
                  {isColVisible('user') && <td className="py-3 px-3 font-medium">{r.user_name}</td>}
                  {isColVisible('cash') && <td className="py-3 px-3 text-right ss-num">{formatBDT(r.by_method?.cash ?? 0)}</td>}
                  {isColVisible('card') && <td className="py-3 px-3 text-right ss-num">{formatBDT(r.by_method?.card ?? 0)}</td>}
                  {isColVisible('bank') && <td className="py-3 px-3 text-right ss-num">{formatBDT(r.by_method?.bank_transfer ?? 0)}</td>}
                  {isColVisible('total') && (
                    <td className="py-3 px-3 text-right font-bold text-emerald-600 ss-num">
                      {formatBDT(r.total_sell)}
                    </td>
                  )}
                  {isColVisible('action') && (
                    <td className="py-3 px-4 text-right no-print">
                      <button
                        type="button"
                        onClick={() => onViewDetail(r.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-semibold transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{isBn ? 'দেখুন' : 'View'}</span>
                      </button>
                    </td>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
