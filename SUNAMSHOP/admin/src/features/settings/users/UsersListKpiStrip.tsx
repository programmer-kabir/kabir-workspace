import { CheckCircle2, KeyRound, Users, XCircle } from 'lucide-react';

interface UsersListKpiStripProps {
  isBn: boolean;
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  loginAllowedUsers: number;
}

export function UsersListKpiStrip({
  isBn,
  totalUsers,
  activeUsers,
  inactiveUsers,
  loginAllowedUsers,
}: UsersListKpiStripProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium text-slate-500">
            {isBn ? 'মোট ব্যবহারকারী' : 'Total Users'}
          </div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">{totalUsers}</div>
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
            {isBn ? 'সক্রিয় ইউজার' : 'Active Users'}
          </div>
          <div className="text-xl font-bold text-emerald-600 mt-0.5">{activeUsers}</div>
        </div>
        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-4 h-4" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium text-slate-500">
            {isBn ? 'নিষ্ক্রিয় ইউজার' : 'Inactive Users'}
          </div>
          <div className="text-xl font-bold text-slate-700 mt-0.5">{inactiveUsers}</div>
        </div>
        <div className="w-9 h-9 rounded-xl bg-slate-500/10 text-slate-600 flex items-center justify-center shrink-0">
          <XCircle className="w-4 h-4" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium text-slate-500">
            {isBn ? 'লগইন অনুমোদিত' : 'Login Enabled'}
          </div>
          <div className="text-xl font-bold text-indigo-600 mt-0.5">{loginAllowedUsers}</div>
        </div>
        <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
          <KeyRound className="w-4 h-4" />
        </div>
      </div>
    </div>
  );
}
