import { Award, UserCheck, Wallet } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import type { SalesRepTab } from './SalesRepTable';

export function getSalesRepColumns(tab: SalesRepTab, isBn: boolean) {
  return [
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'ref', label: tab === 'expenses' ? (isBn ? 'রেফারেন্স নং' : 'Ref No') : isBn ? 'চালান নং' : 'Invoice No' },
    {
      key: 'party',
      label:
        tab === 'expenses'
          ? isBn
            ? 'খরচের ক্যাটাগরি'
            : 'Category'
          : tab === 'sales_with_commission'
            ? isBn
              ? 'কাস্টমার ও এজেন্ট'
              : 'Customer & Agent'
            : isBn
              ? 'কাস্টমার'
              : 'Customer',
    },
    ...(tab !== 'sales_with_commission' ? [{ key: 'staff', label: isBn ? 'প্রতিনিধি / এন্ট্রি' : 'Staff / By' }] : []),
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'status', label: isBn ? 'অবস্থা' : 'Status' },
    ...(tab !== 'expenses'
      ? [
          { key: 'paid', label: isBn ? 'পরিশোধিত' : 'Paid' },
          { key: 'due', label: isBn ? 'বাকি' : 'Due' },
        ]
      : []),
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total' },
    ...(tab === 'sales_with_commission' ? [{ key: 'commission', label: isBn ? 'কমিশন' : 'Commission' }] : []),
  ];
}

export function SalesRepKpiStrip({
  isBn,
  summary,
}: {
  isBn: boolean;
  summary?: { sell_minus_return: number; total_expense: number; total_commission: number };
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'নিট বিক্রয় (বিক্রয় - ফেরত)' : 'Net Sales (Sell - Return)'}
          </p>
          <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">
            {formatBDT(summary?.sell_minus_return ?? 0)}
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
          <UserCheck className="w-5 h-5" />
        </div>
      </div>
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'মোট কমিশন' : 'Total Commission'}
          </p>
          <p className="text-xl font-bold mt-1 text-indigo-600 ss-num">
            {formatBDT(summary?.total_commission ?? 0)}
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
          <Award className="w-5 h-5" />
        </div>
      </div>
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'মোট খরচ' : 'Total Expense'}
          </p>
          <p className="text-xl font-bold mt-1 text-rose-600 ss-num">
            {formatBDT(summary?.total_expense ?? 0)}
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
          <Wallet className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
