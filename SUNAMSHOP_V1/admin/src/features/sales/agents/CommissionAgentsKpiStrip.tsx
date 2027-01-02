import { BadgePercent, TrendingUp, Users } from 'lucide-react';

interface CommissionAgentsKpiStripProps {
  isBn: boolean;
  totalAgents: number;
  avgCommission: string;
  maxCommission: string;
}

export function CommissionAgentsKpiStrip({
  isBn,
  totalAgents,
  avgCommission,
  maxCommission,
}: CommissionAgentsKpiStripProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium text-slate-500">
            {isBn ? 'মোট কমিশন এজেন্ট' : 'Total Agents'}
          </div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">{totalAgents}</div>
        </div>
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
            color: 'var(--ss-accent)',
          }}
        >
          <Users className="w-4 h-4" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium text-slate-500">
            {isBn ? 'গড় কমিশন হার' : 'Average Commission'}
          </div>
          <div className="text-xl font-bold text-emerald-600 mt-0.5">{avgCommission}%</div>
        </div>
        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
          <BadgePercent className="w-4 h-4" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium text-slate-500">
            {isBn ? 'সর্বোচ্চ কমিশন হার' : 'Highest Commission'}
          </div>
          <div className="text-xl font-bold text-indigo-600 mt-0.5">{maxCommission}%</div>
        </div>
        <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
          <TrendingUp className="w-4 h-4" />
        </div>
      </div>
    </div>
  );
}
