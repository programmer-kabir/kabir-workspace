import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Download,
  RefreshCw,
  Award,
  TrendingUp,
  Users,
  PhoneCall,
  Calendar,
} from 'lucide-react';
import { apiFetch, formatBdt } from '../utils/api';

const PRESETS = [
  { key: 'today', label: 'আজ' },
  { key: '7d', label: 'গত ৭ দিন' },
  { key: '30d', label: 'গত ৩০ দিন' },
  { key: 'month', label: 'এই মাস' },
  { key: 'custom', label: 'কাস্টম তারিখ' },
];

export default function ReportsPanel({ onFilterByAdmin }) {
  const [preset, setPreset] = useState('7d');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [data, setData] = useState(null);

  const loadReports = useCallback(async () => {
    if (preset === 'custom' && (!fromDate || !toDate)) {
      return;
    }
    setLoading(true);
    setErr('');
    try {
      const qs = new URLSearchParams({ preset });
      if (preset === 'custom') {
        qs.set('from', fromDate);
        qs.set('to', toDate);
      }
      const res = await apiFetch(`/api/admin/reports.php?${qs.toString()}`);
      setData(res);
    } catch (e) {
      setErr(e.message || 'রিপোর্ট লোড করা যায়নি।');
    } finally {
      setLoading(false);
    }
  }, [preset, fromDate, toDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const exportUrl = () => {
    const qs = new URLSearchParams({ preset, export: 'csv' });
    if (preset === 'custom' && fromDate && toDate) {
      qs.set('from', fromDate);
      qs.set('to', toDate);
    }
    return `/api/admin/reports.php?${qs.toString()}`;
  };

  const maxDailyLeads = Math.max(
    1,
    ...(data?.daily_progress || []).map((d) => Math.max(d.total_leads, d.confirmed_slots))
  );

  return (
    <div className="space-y-6">
      {/* Controls & Date Filter */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-5 w-5 text-indigo-400" />
            <div>
              <h3 className="text-base font-bold text-white">
                ডেইলি প্রগ্রেস ও নরমাল অ্যাডমিন পারফরম্যান্স রিপোর্ট
              </h3>
              {data?.range && (
                <p className="text-[11px] text-slate-400 font-mono">
                  সময়কাল: {data.range.from} থেকে {data.range.to} • বেস টার্গেট: প্রতিদিন{' '}
                  {data.global_daily_target}+ লিড/অ্যাডমিন
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={exportUrl()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              অ্যাডমিন রিপোর্ট CSV
            </a>
            <button
              type="button"
              onClick={loadReports}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              রিফ্রেশ
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPreset(p.key)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                preset === p.key
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}

          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 ml-1">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
              />
              <span className="text-xs text-slate-500">থেকে</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
              />
            </div>
          )}
        </div>
      </div>

      {err && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {err}
        </div>
      )}

      {data && (
        <>
          {/* Period Totals */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
              <p className="text-[11px] text-slate-400">এই সময়ের মোট লিড</p>
              <p className="mt-1 text-xl font-bold text-white">
                {data.period_totals.total_leads} জন
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Website: {data.period_totals.website_leads} • Admin: {data.period_totals.admin_leads}
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-500/25 bg-slate-900 p-4">
              <p className="text-[11px] text-emerald-300">কনফার্মড স্লট ও ফান্ড</p>
              <p className="mt-1 text-xl font-bold text-emerald-400">
                {data.period_totals.confirmed_slots} টি
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {formatBdt(data.period_totals.confirmed_amount)}
              </p>
            </div>

            <div className="rounded-2xl border border-indigo-500/25 bg-slate-900 p-4">
              <p className="text-[11px] text-indigo-300">মোট কল ও সরাসরি সাক্ষাৎ</p>
              <p className="mt-1 text-xl font-bold text-white flex items-center gap-1.5">
                <PhoneCall className="h-4 w-4 text-indigo-400" />
                {data.period_totals.notes_logged} বার
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                সরাসরি সাক্ষাৎ: {data.period_totals.face_to_face_logged ?? 0} বার
              </p>
            </div>

            <div className="rounded-2xl border border-amber-500/25 bg-slate-900 p-4">
              <p className="text-[11px] text-amber-300">আজ বেস টার্গেট পূরণ</p>
              <p className="mt-1 text-xl font-bold text-amber-300 flex items-center gap-1.5">
                <Award className="h-4 w-4 text-amber-400" />
                {data.team_target_summary.targets_met_today} /{' '}
                {data.team_target_summary.active_normal_admins} জন
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                বেস রিকোয়ারমেন্ট: {data.global_daily_target}+ লিড/দিন
              </p>
            </div>
          </div>

          {/* Normal Admin Performance Report Table */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-emerald-400" />
                <h4 className="text-sm font-bold text-white">
                  নরমাল অ্যাডমিন পারফরম্যান্স রিপোর্ট (প্রতি অ্যাডমিন বেস টার্গেট: {data.global_daily_target}+)
                </h4>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="pb-3 font-semibold">অ্যাডমিন</th>
                    <th className="pb-3 font-semibold">আজকের টার্গেট ({data.global_daily_target}+)</th>
                    <th className="pb-3 font-semibold">সময়কালে লিড</th>
                    <th className="pb-3 font-semibold">সময়কালে কনফার্ম</th>
                    <th className="pb-3 font-semibold">কল / সরাসরি সাক্ষাৎ</th>
                    <th className="pb-3 font-semibold">পেন্ডিং কল ব্যাক</th>
                    <th className="pb-3 font-semibold text-right">লাইফটাইম ও কনভার্শন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {(data.normal_admin_report || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-500">
                        এখনো কোনো নরমাল অ্যাডমিন তৈরি করা হয়নি।
                      </td>
                    </tr>
                  ) : (
                    data.normal_admin_report.map((r) => {
                      const pct = Math.min(100, Math.round(r.today_target_pct));
                      return (
                        <tr key={r.admin_id} className="hover:bg-slate-800/30">
                          <td className="py-3 pr-3 align-top">
                            <button
                              type="button"
                              onClick={() => onFilterByAdmin && onFilterByAdmin(r.admin_id)}
                              className="text-left group"
                            >
                              <p className="font-bold text-white group-hover:text-indigo-300">
                                {r.name}
                                {!r.is_active && (
                                  <span className="ml-1.5 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] text-rose-300">
                                    Inactive
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-slate-400">{r.designation}</p>
                            </button>
                          </td>

                          <td className="py-3 pr-4 align-top min-w-[170px]">
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="font-mono font-bold text-white">
                                {r.today_leads} / {r.daily_target}
                              </span>
                              {r.today_extra > 0 ? (
                                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                  +{r.today_extra} বেশি!
                                </span>
                              ) : r.today_target_met ? (
                                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                  পূরণ হয়েছে
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-400">{r.today_target_pct}%</span>
                              )}
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  r.today_extra > 0
                                    ? 'bg-amber-400'
                                    : r.today_target_met
                                    ? 'bg-emerald-500'
                                    : 'bg-indigo-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>

                          <td className="py-3 pr-3 align-top font-mono font-bold text-slate-200">
                            {r.period_leads}
                          </td>
                          <td className="py-3 pr-3 align-top font-mono font-bold text-emerald-400">
                            {r.period_confirmed}
                          </td>
                          <td className="py-3 pr-3 align-top">
                            <span className="font-mono font-semibold text-indigo-300">
                              {r.period_notes}
                            </span>
                            <span className="ml-1 text-[10px] text-slate-400">
                              (কল: {r.period_calls ?? 0} • সাক্ষাৎ: {r.period_face_to_face ?? 0})
                            </span>
                          </td>
                          <td className="py-3 pr-3 align-top">
                            {r.overdue_callbacks > 0 ? (
                              <span className="inline-block rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                                Overdue: {r.overdue_callbacks}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-mono">
                                {r.pending_callbacks} টি
                              </span>
                            )}
                          </td>
                          <td className="py-3 text-right align-top">
                            <p className="font-mono text-white font-semibold">
                              {r.lifetime_confirmed} / {r.lifetime_leads}
                            </p>
                            <p className="text-[11px] text-emerald-400 font-semibold">
                              {r.conversion_rate}% কনভার্শন
                            </p>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Channel Reconciliation Footer (Website Direct + Super Admin Direct) */}
            {data.channel_summary && (
              <div className="grid grid-cols-1 gap-3 border-t border-slate-800 pt-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-sky-500/20 bg-slate-950/60 p-3.5 text-xs">
                  <p className="font-bold text-sky-300">
                    Website Direct (নিজে থেকে এসেছে — Super Admin পরিচালনা)
                  </p>
                  <p className="mt-1 text-slate-300">
                    আজ: <strong>{data.channel_summary.website_direct.today_leads}</strong> • সময়কালে:{' '}
                    <strong>{data.channel_summary.website_direct.period_leads}</strong> • পেন্ডিং কল ব্যাক:{' '}
                    <strong className="text-amber-300">
                      {data.channel_summary.website_direct.pending_callbacks}
                    </strong>{' '}
                    (Overdue: {data.channel_summary.website_direct.overdue_callbacks}) • কনফার্ম:{' '}
                    <strong className="text-emerald-400">
                      {data.channel_summary.website_direct.lifetime_confirmed}/
                      {data.channel_summary.website_direct.lifetime_leads}
                    </strong>
                  </p>
                </div>

                <div className="rounded-2xl border border-indigo-500/20 bg-slate-950/60 p-3.5 text-xs">
                  <p className="font-bold text-indigo-300">Super Admin ডাইরেক্ট এন্ট্রি</p>
                  <div className="mt-1 space-y-0.5 text-slate-300">
                    {(data.channel_summary.super_admins || []).map((sa) => (
                      <p key={sa.admin_id}>
                        {sa.name}: সময়কালে লিড <strong>{sa.period_leads}</strong> • কল/নোট{' '}
                        <strong>{sa.period_notes}</strong> • মোট কনফার্ম{' '}
                        <strong className="text-emerald-400">{sa.lifetime_confirmed}</strong>
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Daily Progress Timeline */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-indigo-400" />
              <h4 className="text-sm font-bold text-white">তারিখ অনুযায়ী দৈনিক অগ্রগতি (Daily Progress)</h4>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="pb-3 font-semibold">তারিখ</th>
                    <th className="pb-3 font-semibold">নতুন লিড (Web / Admin)</th>
                    <th className="pb-3 font-semibold">গ্রাফ (লিড বনাম কনফার্ম)</th>
                    <th className="pb-3 font-semibold">কল / নোট লগ</th>
                    <th className="pb-3 font-semibold text-right">কনফার্মড স্লট ও ফান্ড</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {[...(data.daily_progress || [])].reverse().map((day) => {
                    const leadW = Math.round((day.total_leads / maxDailyLeads) * 100);
                    const confW = Math.round((day.confirmed_slots / maxDailyLeads) * 100);
                    return (
                      <tr key={day.date} className="hover:bg-slate-800/30">
                        <td className="py-2.5 pr-3 font-mono font-semibold text-slate-200">
                          {day.date}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className="font-mono font-bold text-white">{day.total_leads}</span>{' '}
                          <span className="text-[11px] text-slate-400">
                            (W: {day.website_leads} • A: {day.admin_leads})
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 min-w-[160px]">
                          <div className="space-y-1">
                            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                              <div className="h-full bg-sky-400 rounded-full" style={{ width: `${leadW}%` }} />
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                              <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${confW}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-indigo-300">
                          {day.notes_logged} টি
                        </td>
                        <td className="py-2.5 text-right">
                          <span className="font-mono font-bold text-emerald-400">
                            {day.confirmed_slots} টি
                          </span>{' '}
                          <span className="text-[11px] text-slate-400">
                            ({formatBdt(day.confirmed_amount)})
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
