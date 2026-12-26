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
  status: 'pending' | 'paid' | 'preview';
  paid_at: string | null;
}

interface ProfitDistributionTableProps {
  isBn: boolean;
  payouts: PayoutRow[];
  fixedPct: number;
  shopperPct: number;
  isPreview?: boolean;
  canManage?: boolean;
  pending: boolean;
  onMarkPaid: (payoutId: number) => void;
}

export function ProfitDistributionTable({
  isBn,
  payouts,
  fixedPct,
  shopperPct,
  isPreview = false,
  canManage = false,
  pending,
  onMarkPaid,
}: ProfitDistributionTableProps) {
  if (payouts.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
        {isBn ? 'কোনো পেআউট রেকর্ড নেই।' : 'No payout records available for this selection.'}
      </div>
    );
  }

  const totalShopping = payouts.reduce((acc, p) => acc + Number(p.shopping_amount || 0), 0);
  const totalFixed = payouts.reduce((acc, p) => acc + Number(p.fixed_amount || 0), 0);
  const totalBonus = payouts.reduce((acc, p) => acc + Number(p.shopper_bonus || 0), 0);
  const totalPayable = payouts.reduce((acc, p) => acc + Number(p.total_amount || 0), 0);

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs">
        <span className="font-bold text-slate-700">
          {isPreview
            ? isBn
              ? `বণ্টনের প্রিভিউ (${payouts.length}টি স্লট — সংরক্ষণের আগে)`
              : `Distribution Preview (${payouts.length} slots — before saving)`
            : isBn
              ? `সংরক্ষিত পেআউট তালিকা (${payouts.length}টি স্লট)`
              : `Saved Payout Ledger (${payouts.length} slots)`}
        </span>
        {isPreview && (
          <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
            {isBn ? 'প্রিভিউ' : 'Preview'}
          </span>
        )}
      </div>

      <table className="w-full text-left text-xs border-collapse">
        <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
          <tr>
            <th className="py-3 px-4 font-bold">{isBn ? 'স্লট' : 'Slot'}</th>
            <th className="py-3 px-4 font-bold">{isBn ? 'বিনিয়োগকারী' : 'Investor'}</th>
            <th className="py-3 px-4 font-bold text-right">{isBn ? 'নিট কেনাকাটা' : 'Net Shopping'}</th>
            <th className="py-3 px-4 font-bold text-right">
              {isBn ? `স্থায়ী (${fixedPct}%)` : `Fixed (${fixedPct}%)`}
            </th>
            <th className="py-3 px-4 font-bold text-right">
              {isBn ? `শপার বোনাস (${shopperPct}%)` : `Shopper Bonus (${shopperPct}%)`}
            </th>
            <th className="py-3 px-4 font-bold text-right">{isBn ? 'মোট প্রাপ্য' : 'Total Payable'}</th>
            <th className="py-3 px-4 font-bold text-center">{isBn ? 'অবস্থা' : 'Status'}</th>
            {!isPreview && <th className="py-3 px-4 font-bold text-right">{isBn ? 'অ্যাকশন' : 'Action'}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {payouts.map((p) => (
            <tr key={`${p.status}-${p.id}`} className="hover:bg-slate-50/70">
              <td className="py-2.5 px-4 font-bold text-indigo-700 ss-num">{p.slot_code}</td>
              <td className="py-2.5 px-4">
                <div className="font-semibold text-slate-900">{p.full_name}</div>
                <div className="text-[11px] text-slate-500 ss-num">{p.phone || '—'}</div>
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
                      : p.status === 'preview'
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {p.status === 'paid'
                    ? isBn
                      ? 'পরিশোধিত'
                      : 'Paid'
                    : p.status === 'preview'
                      ? isBn
                        ? 'প্রিভিউ'
                        : 'Preview'
                      : isBn
                        ? 'পেন্ডিং'
                        : 'Pending'}
                </span>
              </td>
              {!isPreview && (
                <td className="py-2.5 px-4 text-right">
                  {p.status === 'pending' && canManage ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => onMarkPaid(p.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {isBn ? 'পরিশোধ করুন' : 'Mark Paid'}
                    </button>
                  ) : p.status === 'paid' ? (
                    <span className="text-[11px] text-slate-400 ss-num">
                      {p.paid_at ? p.paid_at.slice(0, 10) : isBn ? 'পরিশোধিত' : 'Paid'}
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">—</span>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-extrabold text-slate-900">
          <tr>
            <td colSpan={2} className="py-3 px-4">
              {isBn ? 'মোট' : 'Total'} ({payouts.length})
            </td>
            <td className="py-3 px-4 text-right ss-num">{formatBDT(totalShopping)}</td>
            <td className="py-3 px-4 text-right ss-num">{formatBDT(totalFixed)}</td>
            <td className="py-3 px-4 text-right ss-num text-emerald-700">{formatBDT(totalBonus)}</td>
            <td className="py-3 px-4 text-right ss-num">{formatBDT(totalPayable)}</td>
            <td colSpan={isPreview ? 1 : 2} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
