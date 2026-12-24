import { Percent, Tag, Users } from 'lucide-react';

interface CustomerGroupsKpiStripProps {
  isBn: boolean;
  stats: {
    total: number;
    percentageCount: number;
    spgLinked: number;
    avgPct: number;
  };
}

export function CustomerGroupsKpiStrip({ isBn, stats }: CustomerGroupsKpiStripProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'সর্বমোট গ্রুপ' : 'Total Groups'}
          </p>
          <p className="text-xl font-bold mt-1 ss-num">{stats.total}</p>
        </div>
        <div
          style={{
            backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
            color: 'var(--ss-accent)',
          }}
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        >
          <Users className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'শতাংশ ভিত্তিক' : 'Percentage Rules'}
          </p>
          <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">{stats.percentageCount}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
          <Percent className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'মূল্য গ্রুপ যুক্ত' : 'Price Group Linked'}
          </p>
          <p className="text-xl font-bold mt-1 text-sky-600 ss-num">{stats.spgLinked}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
          <Tag className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'গড় হিসাবের হার' : 'Avg. Calc. Rate'}
          </p>
          <p className="text-xl font-bold mt-1 ss-num">
            {stats.avgPct > 0 ? `+${stats.avgPct.toFixed(2)}%` : `${stats.avgPct.toFixed(2)}%`}
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
          <Percent className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
