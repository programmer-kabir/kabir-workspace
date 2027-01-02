import { AlertTriangle, ArrowUpRight, Plus } from 'lucide-react';
import { formatBDT } from '../../lib/formatters';
import type { HawlatPartyRow } from './cashbookTypes';

interface HawlatTabProps {
  isBn: boolean;
  parties: HawlatPartyRow[];
  totalPayable: number;
  overdueCount: number;
  onAddNew: () => void;
  onRepay: (party: HawlatPartyRow) => void;
}

export function HawlatTab({
  isBn,
  parties,
  totalPayable,
  overdueCount,
  onAddNew,
  onRepay,
}: HawlatTabProps) {
  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-violet-50/60 px-4 py-3">
        <div>
          <div className="text-[11px] font-semibold text-violet-700">
            {isBn ? 'মোট পরিশোধযোগ্য হাওলাত (অনুমোদিত)' : 'Total Hawlat Payable (Approved)'}
          </div>
          <div className="text-xl font-extrabold text-violet-900 ss-num">{formatBDT(totalPayable)}</div>
          {overdueCount > 0 && (
            <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-rose-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              {isBn ? `${overdueCount} জনের ফেরতের তারিখ পার হয়েছে` : `${overdueCount} party(ies) overdue`}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onAddNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 font-bold text-white hover:bg-violet-700 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {isBn ? 'নতুন হাওলাত নিন / ফেরত দিন' : 'New Hawlat / Repay'}
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-3.5 py-2.5">{isBn ? 'ব্যক্তির নাম' : 'Party Name'}</th>
              <th className="px-3.5 py-2.5 text-right">{isBn ? 'মোট নেওয়া' : 'Total Taken'}</th>
              <th className="px-3.5 py-2.5 text-right">{isBn ? 'মোট ফেরত' : 'Total Repaid'}</th>
              <th className="px-3.5 py-2.5 text-right">{isBn ? 'বাকি আছে' : 'Remaining'}</th>
              <th className="px-3.5 py-2.5">{isBn ? 'ফেরতের তারিখ' : 'Due Date'}</th>
              <th className="px-3.5 py-2.5 text-right">{isBn ? 'অ্যাকশন' : 'Action'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {parties.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  {isBn
                    ? 'এখনো কোনো হাওলাত রেকর্ড নেই। "নতুন হাওলাত" বাটন দিয়ে যোগ করুন।'
                    : 'No Hawlat records yet. Use "New Hawlat / Repay" to add one.'}
                </td>
              </tr>
            ) : (
              parties.map((p) => (
                <tr key={p.party_name} className="hover:bg-slate-50/70">
                  <td className="px-3.5 py-2.5">
                    <div className="font-bold text-slate-900">{p.party_name}</div>
                    {p.party_phone && <div className="text-[10.5px] text-slate-500">{p.party_phone}</div>}
                    {(p.pending_taken > 0 || p.pending_repaid > 0) && (
                      <div className="text-[10px] text-amber-700 font-semibold mt-0.5">
                        {isBn ? 'পেন্ডিং:' : 'Pending:'} +{formatBDT(p.pending_taken)} / −{formatBDT(p.pending_repaid)}
                      </div>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-right ss-num font-semibold text-slate-700">{formatBDT(p.total_taken)}</td>
                  <td className="px-3.5 py-2.5 text-right ss-num font-semibold text-emerald-700">{formatBDT(p.total_repaid)}</td>
                  <td className={`px-3.5 py-2.5 text-right ss-num font-extrabold ${p.balance > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                    {formatBDT(p.balance)}
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                    {p.earliest_due_date ? (
                      <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-bold ${p.is_overdue ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'text-slate-600'}`}>
                        {p.is_overdue && <AlertTriangle className="h-3 w-3" />}
                        {p.earliest_due_date}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-right">
                    {p.balance > 0.01 ? (
                      <button
                        type="button"
                        onClick={() => onRepay(p)}
                        className="inline-flex items-center gap-1 rounded-lg bg-fuchsia-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-fuchsia-700 cursor-pointer"
                      >
                        <ArrowUpRight className="h-3 w-3" />
                        {isBn ? 'ফেরত দিন' : 'Repay'}
                      </button>
                    ) : (
                      <span className="text-[11px] font-bold text-emerald-600">{isBn ? 'পরিশোধিত' : 'Settled'}</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
