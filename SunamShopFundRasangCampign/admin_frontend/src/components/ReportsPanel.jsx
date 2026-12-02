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
import { apiFetch, apiUrl, formatBdt } from '../utils/api';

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
    return apiUrl(`/api/admin/reports.php?${qs.toString()}`);
  };

  const maxDailyLeads = Math.max(
    1,
    ...(data?.daily_progress || []).map((d) => Math.max(d.total_leads, d.confirmed_slots))
  );

  return (
    <div className="space-y-6">
      {/* Controls & Date Filter */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                ডেইলি প্রগ্রেস ও নরমাল অ্যাডমিন পারফরম্যান্স রিপোর্ট
              </h3>
              {data?.range && (
                <p className="text-[11px] text-slate-500 font-mono">
                  সময়কাল: {data.range.from} থেকে {data.range.to} • বেস টার্গেট: প্রতিদিন{' '}
                  {data.global_daily_target}+ লিড/অ্যাডমিন
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={exportUrl()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <Download className="h-3.5 w-3.5" />
              অ্যাডমিন রিপোর্ট CSV
            </a>
            <button
              type="button"
              onClick={loadReports}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {p.label}
            </button>
          ))}

          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 ml-1">
              <Calendar className="h-3.5 w-3.5 text-slate-500" />
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
              />
              <span className="text-xs text-slate-500">থেকে</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </div>
          )}
        </div>
      </div>

      {err && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {err}
        </div>
      )}

      {data && (
        <>
          {/* Period Totals */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-semibold text-slate-500">এই সময়ের মোট লিড</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {data.period_totals.total_leads} জন
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Website: {data.period_totals.website_leads} • Admin: {data.period_totals.admin_leads}
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
              <p className="text-[11px] font-semibold text-emerald-800">কনফার্মড স্লট ও ফান্ড</p>
              <p className="mt-1 text-xl font-bold text-emerald-700">
                {data.period_totals.confirmed_slots} টি
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                {formatBdt(data.period_totals.confirmed_amount)}
              </p>
            </div>

            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 shadow-sm">
              <p className="text-[11px] font-semibold text-indigo-800">মোট কল ও সরাসরি সাক্ষাৎ</p>
              <p className="mt-1 text-xl font-bold text-slate-900 flex items-center gap-1.5">
                <PhoneCall className="h-4 w-4 text-indigo-600" />
                {data.period_totals.notes_logged} বার
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                সরাসরি সাক্ষাৎ: {data.period_totals.face_to_face_logged ?? 0} বার
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
              <p className="text-[11px] font-semibold text-amber-900">আজ বেস টার্গেট পূরণ</p>
              <p className="mt-1 text-xl font-bold text-amber-800 flex items-center gap-1.5">
                <Award className="h-4 w-4 text-amber-600" />
                {data.team_target_summary.targets_met_today} /{' '}
                {data.team_target_summary.active_normal_admins} জন
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                বেস রিকোয়ারমেন্ট: {data.global_daily_target}+ লিড/দিন
              </p>
            </div>
          </div>

          {/* Normal Admin Performance Report */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-emerald-700" />
              <h4 className="text-sm font-bold text-slate-900">
                নরমাল অ্যাডমিন পারফরম্যান্স রিপোর্ট (প্রতি অ্যাডমিন বেস টার্গেট: {data.global_daily_target}+)
              </h4>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-3 lg:hidden">
              {(data.normal_admin_report || []).length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  এখনো কোনো নরমাল অ্যাডমিন তৈরি করা হয়নি।
                </p>
              ) : (
                data.normal_admin_report.map((r) => {
                  const pct = Math.min(100, Math.round(r.today_target_pct));
                  return (
                    <div
                      key={r.admin_id}
                      className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onFilterByAdmin && onFilterByAdmin(r.admin_id)}
                          className="text-left"
                        >
                          <p className="font-bold text-slate-900 underline-offset-2 hover:underline">
                            {r.name}
                          </p>
                          <p className="text-[11px] text-slate-500">{r.designation}</p>
                        </button>
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                          {r.conversion_rate}% কনভার্শন
                        </span>
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="text-slate-600">আজকের টার্গেট:</span>
                          <span className="font-mono font-bold text-slate-900">
                            {r.today_leads} / {r.daily_target}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full ${
                              r.today_extra > 0
                                ? 'bg-amber-500'
                                : r.today_target_met
                                ? 'bg-emerald-600'
                                : 'bg-indigo-600'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                        <div className="rounded-xl bg-white p-2 border border-slate-200">
                          <p className="text-[10px] text-slate-500">লিড</p>
                          <p className="font-mono font-bold text-slate-900">{r.period_leads}</p>
                        </div>
                        <div className="rounded-xl bg-white p-2 border border-slate-200">
                          <p className="text-[10px] text-slate-500">কনফার্ম</p>
                          <p className="font-mono font-bold text-emerald-700">{r.period_confirmed}</p>
                        </div>
                        <div className="rounded-xl bg-white p-2 border border-slate-200">
                          <p className="text-[10px] text-slate-500">কল/সাক্ষাৎ</p>
                          <p className="font-mono font-bold text-indigo-700">{r.period_notes}</p>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-3 font-semibold">অ্যাডমিন</th>
                    <th className="pb-3 font-semibold">আজকের টার্গেট ({data.global_daily_target}+)</th>
                    <th className="pb-3 font-semibold">সময়কালে লিড</th>
                    <th className="pb-3 font-semibold">সময়কালে কনফার্ম</th>
                    <th className="pb-3 font-semibold">কল / সরাসরি সাক্ষাৎ</th>
                    <th className="pb-3 font-semibold">পেন্ডিং কল ব্যাক</th>
                    <th className="pb-3 font-semibold text-right">লাইফটাইম ও কনভার্শন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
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
                        <tr key={r.admin_id} className="hover:bg-slate-50">
                          <td className="py-3 pr-3 align-top">
                            <button
                              type="button"
                              onClick={() => onFilterByAdmin && onFilterByAdmin(r.admin_id)}
                              className="text-left group"
                            >
                              <p className="font-bold text-slate-900 group-hover:text-indigo-700">
                                {r.name}
                                {!r.is_active && (
                                  <span className="ml-1.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-700">
                                    Inactive
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-slate-500">{r.designation}</p>
                            </button>
                          </td>

                          <td className="py-3 pr-4 align-top min-w-[170px]">
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="font-mono font-bold text-slate-900">
                                {r.today_leads} / {r.daily_target}
                              </span>
                              {r.today_extra > 0 ? (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                  +{r.today_extra} বেশি!
                                </span>
                              ) : r.today_target_met ? (
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                  পূরণ হয়েছে
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-500">{r.today_target_pct}%</span>
                              )}
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  r.today_extra > 0
                                    ? 'bg-amber-500'
                                    : r.today_target_met
                                    ? 'bg-emerald-600'
                                    : 'bg-indigo-600'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>

                          <td className="py-3 pr-3 align-top font-mono font-bold text-slate-800">
                            {r.period_leads}
                          </td>
                          <td className="py-3 pr-3 align-top font-mono font-bold text-emerald-700">
                            {r.period_confirmed}
                          </td>
                          <td className="py-3 pr-3 align-top">
                            <span className="font-mono font-semibold text-indigo-700">
                              {r.period_notes}
                            </span>
                            <span className="ml-1 text-[10px] text-slate-500">
                              (কল: {r.period_calls ?? 0} • সাক্ষাৎ: {r.period_face_to_face ?? 0})
                            </span>
                          </td>
                          <td className="py-3 pr-3 align-top">
                            {r.overdue_callbacks > 0 ? (
                              <span className="inline-block rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                                Overdue: {r.overdue_callbacks}
                              </span>
                            ) : (
                              <span className="text-slate-600 font-mono">
                                {r.pending_callbacks} টি
                              </span>
                            )}
                          </td>
                          <td className="py-3 text-right align-top">
                            <p className="font-mono text-slate-900 font-semibold">
                              {r.lifetime_confirmed} / {r.lifetime_leads}
                            </p>
                            <p className="text-[11px] text-emerald-700 font-semibold">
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

            {/* Channel Reconciliation Footer */}
            {data.channel_summary && (
              <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-3.5 text-xs">
                  <p className="font-bold text-sky-900">
                    Website Direct (নিজে থেকে এসেছে — Super Admin পরিচালনা)
                  </p>
                  <p className="mt-1 text-slate-700">
                    আজ: <strong>{data.channel_summary.website_direct.today_leads}</strong> • সময়কালে:{' '}
                    <strong>{data.channel_summary.website_direct.period_leads}</strong> • পেন্ডিং কল ব্যাক:{' '}
                    <strong className="text-amber-800">
                      {data.channel_summary.website_direct.pending_callbacks}
                    </strong>{' '}
                    (Overdue: {data.channel_summary.website_direct.overdue_callbacks}) • কনফার্ম:{' '}
                    <strong className="text-emerald-700">
                      {data.channel_summary.website_direct.lifetime_confirmed}/
                      {data.channel_summary.website_direct.lifetime_leads}
                    </strong>
                  </p>
                </div>

                <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-3.5 text-xs">
                  <p className="font-bold text-indigo-900">Super Admin ডাইরেক্ট এন্ট্রি</p>
                  <div className="mt-1 space-y-0.5 text-slate-700">
                    {(data.channel_summary.super_admins || []).map((sa) => (
                      <p key={sa.admin_id}>
                        {sa.name}: সময়কালে লিড <strong>{sa.period_leads}</strong> • কল/নোট{' '}
                        <strong>{sa.period_notes}</strong> • মোট কনফার্ম{' '}
                        <strong className="text-emerald-700">{sa.lifetime_confirmed}</strong>
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Daily Progress Timeline */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-indigo-600" />
              <h4 className="text-sm font-bold text-slate-900">তারিখ অনুযায়ী দৈনিক অগ্রগতি (Daily Progress)</h4>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-3 font-semibold">তারিখ</th>
                    <th className="pb-3 font-semibold">নতুন লিড (Web / Admin)</th>
                    <th className="pb-3 font-semibold">গ্রাফ (লিড বনাম কনফার্ম)</th>
                    <th className="pb-3 font-semibold">কল / নোট লগ</th>
                    <th className="pb-3 font-semibold text-right">কনফার্মড স্লট ও ফান্ড</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...(data.daily_progress || [])].reverse().map((day) => {
                    const leadW = Math.round((day.total_leads / maxDailyLeads) * 100);
                    const confW = Math.round((day.confirmed_slots / maxDailyLeads) * 100);
                    return (
                      <tr key={day.date} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                          {day.date}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <span className="font-mono font-bold text-slate-900">{day.total_leads}</span>{' '}
                          <span className="text-[11px] text-slate-500">
                            (W: {day.website_leads} • A: {day.admin_leads})
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 min-w-[140px]">
                          <div className="space-y-1">
                            <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                              <div className="h-full bg-sky-500 rounded-full" style={{ width: `${leadW}%` }} />
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                              <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${confW}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-indigo-700 font-semibold whitespace-nowrap">
                          {day.notes_logged} টি
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <span className="font-mono font-bold text-emerald-700">
                            {day.confirmed_slots} টি
                          </span>{' '}
                          <span className="text-[11px] text-slate-500">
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
