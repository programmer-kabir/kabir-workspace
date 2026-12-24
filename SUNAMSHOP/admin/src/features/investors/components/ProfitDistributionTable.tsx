import { CheckCircle2 } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';

export interface PayoutRow {
  id: number;
  slot_code: string;
  full_name: string;
  phone: string;
  shopping_amount: string | number;
  fixed_amount: string | number;
  shopper_bonus: string | number;
  total_amount: string | number;
  status: 'pending' | 'paid';
  paid_at: string | null;
}

interface ProfitDistributionTableProps {
  isBn: boolean;
  payouts: PayoutRow[];
  pending: boolean;
  onMarkPaid: (payoutId: number) => void;
}

export function ProfitDistributionTable({
  isBn,
  payouts,
  pending,
  onMarkPaid,
}: ProfitDistributionTableProps) {
  if (payouts.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
        {isBn ? 'কোনো পেআউট রেকর্ড নেই।' : 'No payout records selected.'}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
      <table className="w-full text-left text-xs border-collapse">
        <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
          <tr>
            <th className="py-3 px-4 font-bold">{isBn ? 'স্লট' : 'Slot'}</th>
            <th className="py-3 px-4 font-bold">{isBn ? 'বিনিয়োগকারী' : 'Investor'}</th>
            <th className="py-3 px-4 font-bold text-right">{isBn ? 'কেনাকাটা' : 'Shopping'}</th>
            <th className="py-3 px-4 font-bold text-right">{isBn ? 'স্থায়ী (৫০%)' : 'Fixed (50%)'}</th>
            <th className="py-3 px-4 font-bold text-right">{isBn ? 'শপার বোনাস' : 'Shopper Bonus'}</th>
            <th className="py-3 px-4 font-bold text-right">{isBn ? 'মোট প্রাপ্য' : 'Total Payable'}</th>
            <th className="py-3 px-4 font-bold text-center">{isBn ? 'অবস্থা' : 'Status'}</th>
            <th className="py-3 px-4 font-bold text-right">{isBn ? 'অ্যাকশন' : 'Action'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {payouts.map((p) => (
            <tr key={p.id} className="hover:bg-slate-50/70">
              <td className="py-2.5 px-4 font-bold text-indigo-700 ss-num">{p.slot_code}</td>
              <td className="py-2.5 px-4">
                <div className="font-semibold text-slate-900">{p.full_name}</div>
                <div className="text-[11px] text-slate-500 ss-num">{p.phone}</div>
              </td>
              <td className="py-2.5 px-4 text-right ss-num">{formatBDT(Number(p.shopping_amount))}</td>
              <td className="py-2.5 px-4 text-right ss-num">{formatBDT(Number(p.fixed_amount))}</td>
              <td className="py-2.5 px-4 text-right ss-num text-emerald-700 font-semibold">
                {formatBDT(Number(p.shopper_bonus))}
              </td>
              <td className="py-2.5 px-4 text-right ss-num font-extrabold text-slate-900">
                {formatBDT(Number(p.total_amount))}
              </td>
              <td className="py-2.5 px-4 text-center">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    p.status === 'paid'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {p.status}
                </span>
              </td>
              <td className="py-2.5 px-4 text-right">
                {p.status === 'pending' ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => onMarkPaid(p.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {isBn ? 'পরিশোধ করুন' : 'Mark Paid'}
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    {p.paid_at ? p.paid_at.slice(0, 10) : 'Paid'}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
