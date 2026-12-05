import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  FiCalendar, FiClock, FiCoffee, FiUsers, FiCheckCircle,
  FiAlertCircle, FiDownload, FiRefreshCw, FiBarChart2, FiStar
} from 'react-icons/fi';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { getApiBase, teamLeadGet } from '../utils/teamLeadApi';

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const monthStartStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
};

const ROSTER_BADGE = {
  present: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  late: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  on_break: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  on_leave: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  student_leave_ot: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  holiday: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  absent: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  not_started: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
};

const fmtDuration = (mins) => {
  if (!mins && mins !== 0) return '—';
  const m = parseInt(mins, 10) || 0;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h <= 0) return `${rem}m`;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
};

export default function TeamAttendanceReport() {
  const { currentUser } = useAuth();
  const API_BASE = getApiBase();

  const [activeTab, setActiveTab] = useState('live'); // live | report | leaves | breaks
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [startDate, setStartDate] = useState(monthStartStr());
  const [endDate, setEndDate] = useState(todayStr());
  const [memberFilter, setMemberFilter] = useState('all');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState({
    live_summary: { total: 0, present: 0, late: 0, on_break: 0, on_leave: 0, absent: 0, holiday: 0 },
    live_roster: [],
    leaves_history: [],
    breaks_history: [],
    team_report: [],
    is_holiday: false,
    holiday_title: null,
  });

  const loadReport = useCallback(async (silent = false) => {
    if (!currentUser?.id) return;
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await teamLeadGet('api/reviewer/get_team_attendance_report.php', {
        date: selectedDate,
        start_date: startDate,
        end_date: endDate,
      });
      if (res.data?.status === 'success') {
        setData(res.data);
      } else {
        toast.error(res.data?.message || 'Failed to load team attendance report.');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not load team attendance data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentUser?.id, selectedDate, startDate, endDate]);

  useEffect(() => {
    loadReport(false);
  }, [loadReport]);

  const filteredRoster = useMemo(() => {
    if (memberFilter === 'all') return data.live_roster || [];
    return (data.live_roster || []).filter(r => String(r.user_id) === String(memberFilter));
  }, [data.live_roster, memberFilter]);

  const filteredReport = useMemo(() => {
    if (memberFilter === 'all') return data.team_report || [];
    return (data.team_report || []).filter(r => String(r.user_id) === String(memberFilter));
  }, [data.team_report, memberFilter]);

  const filteredLeaves = useMemo(() => {
    if (memberFilter === 'all') return data.leaves_history || [];
    return (data.leaves_history || []).filter(r => String(r.user_id) === String(memberFilter));
  }, [data.leaves_history, memberFilter]);

  const filteredBreaks = useMemo(() => {
    if (memberFilter === 'all') return data.breaks_history || [];
    return (data.breaks_history || []).filter(r => String(r.user_id) === String(memberFilter));
  }, [data.breaks_history, memberFilter]);

  const exportTeamReportCsv = () => {
    const headers = [
      'Member', 'Designation', 'Working Days', 'Present', 'Late', 'Leave',
      'Student OT Days', 'Absent', 'Attendance %', 'Worked Hours',
      'Regular Break Mins', 'Mango OT Mins', 'Mango Full Days',
      'Tasks Total', 'Tasks Completed', 'Tasks Rejected', 'Avg Rating', 'Marketplace Approved'
    ];
    const rows = filteredReport.map(r => [
      `"${String(r.name || '').replace(/"/g, '""')}"`,
      `"${String(r.designation || '').replace(/"/g, '""')}"`,
      r.working_days,
      r.present_days,
      r.late_days,
      r.leave_days,
      r.student_ot_days,
      r.absent_days,
      `${r.attendance_rate}%`,
      r.worked_hours,
      r.regular_break_mins,
      r.mango_ot_break_mins,
      r.mango_full_days,
      r.tasks_total,
      r.tasks_completed,
      r.tasks_rejected,
      r.avg_rating ?? '',
      r.marketplace_approved
    ].join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `team-report-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-72">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="mx-auto space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <FiBarChart2 className="text-brand-400" /> Team Attendance, Breaks &amp; Report
          </h1>
          <p className="text-white/50 text-xs sm:text-sm mt-1">
            Read-only visibility into your team&apos;s attendance, live breaks, approved leaves, and overall productivity report.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportTeamReportCsv}
            disabled={filteredReport.length === 0}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white/80 flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <FiDownload size={14} /> Export Report CSV
          </button>
          <button
            type="button"
            onClick={() => loadReport(true)}
            disabled={refreshing}
            className="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FiRefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="glass p-3.5 rounded-2xl border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'live', label: 'Today Live Attendance' },
            { id: 'report', label: 'Team Master Report' },
            { id: 'leaves', label: `Leave History (${filteredLeaves.length})` },
            { id: 'breaks', label: `Break Logs (${filteredBreaks.length})` },
          ].map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setActiveTab(tb.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === tb.id
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-white/5 text-white/60 hover:text-white hover:bg-white/10'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
          >
            <option value="all">All Team Members ({data.live_roster?.length || 0})</option>
            {(data.live_roster || []).map(m => (
              <option key={m.user_id} value={m.user_id}>{m.name}</option>
            ))}
          </select>

          {activeTab === 'live' ? (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
            />
          ) : (
            <div className="flex items-center gap-1.5 text-xs">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
              />
              <span className="text-white/40">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
              />
            </div>
          )}
        </div>
      </div>

      {/* TAB 1: LIVE DAILY ROSTER */}
      {activeTab === 'live' && (
        <div className="space-y-4">
          {data.is_holiday && (
            <div className="p-3.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-xs text-indigo-200 font-semibold flex items-center gap-2">
              <FiCalendar size={14} className="text-indigo-400" />
              <span>{data.holiday_title || 'Center Holiday / Weekly Off'} ({selectedDate}) — Voluntary check-ins count as Overtime.</span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Team', val: data.live_summary?.total || 0, cls: 'text-white' },
              { label: 'Present / OT', val: data.live_summary?.present || 0, cls: 'text-emerald-400' },
              { label: 'Late', val: data.live_summary?.late || 0, cls: 'text-orange-400' },
              { label: 'On Break Now', val: data.live_summary?.on_break || 0, cls: 'text-amber-400' },
              { label: 'On Leave', val: data.live_summary?.on_leave || 0, cls: 'text-sky-400' },
              { label: 'Absent', val: data.live_summary?.absent || 0, cls: 'text-rose-400' },
            ].map((c) => (
              <div key={c.label} className="glass-card p-3.5 rounded-2xl border border-white/10">
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/45">{c.label}</div>
                <div className={`text-2xl font-black mt-1 ${c.cls}`}>{c.val}</div>
              </div>
            ))}
          </div>

          <div className="glass rounded-2xl border border-white/10 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-[10px] uppercase tracking-wider text-white/50">
                    <th className="py-3.5 px-4">Team Member</th>
                    <th className="py-3.5 px-4">Live Status</th>
                    <th className="py-3.5 px-4">Check In</th>
                    <th className="py-3.5 px-4">Check Out</th>
                    <th className="py-3.5 px-4">Work Duration</th>
                    <th className="py-3.5 px-4">Today Breaks</th>
                    <th className="py-3.5 px-4">Leave Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredRoster.length === 0 ? (
                    <tr><td colSpan={7} className="py-10 text-center text-white/40">No team members found.</td></tr>
                  ) : filteredRoster.map((r) => {
                    const avatar = r.profile_picture
                      ? (r.profile_picture.startsWith('http') ? r.profile_picture : `${API_BASE}${r.profile_picture.replace(/^\/+/, '')}`)
                      : null;
                    return (
                      <tr key={r.user_id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full overflow-hidden bg-white/10 flex items-center justify-center font-bold shrink-0">
                              {avatar ? <img src={avatar} alt={r.name} className="w-full h-full object-cover" /> : r.name?.[0]}
                            </div>
                            <div>
                              <div className="font-bold text-white">{r.name}</div>
                              <div className="text-[10px] text-white/45">{r.designation || 'Staff'}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${ROSTER_BADGE[r.status_key] || ROSTER_BADGE.not_started}`}>
                            {r.status_label}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-white/80 whitespace-nowrap">{r.check_in || '—'}</td>
                        <td className="py-3 px-4 font-mono text-white/80 whitespace-nowrap">{r.check_out || '—'}</td>
                        <td className="py-3 px-4 font-semibold text-white/80 whitespace-nowrap">{fmtDuration(r.work_minutes)}</td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="text-white/80">
                            {r.today_regular_break_mins > 0 ? `${r.today_regular_break_mins}m (${r.today_break_count})` : '0m'}
                            {r.today_mango_break_mins > 0 && (
                              <span className="ml-1.5 text-amber-300 font-bold">• 🥭 {r.today_mango_break_mins}m</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-white/60 max-w-[200px] truncate">
                          {r.leave_info ? `${r.leave_info.type}: ${r.leave_info.reason || ''}` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TEAM MASTER REPORT */}
      {activeTab === 'report' && (
        <div className="glass rounded-2xl border border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.03] text-[10px] uppercase tracking-wider text-white/50">
                  <th className="py-3.5 px-4">Team Member</th>
                  <th className="py-3.5 px-3 text-center">Present</th>
                  <th className="py-3.5 px-3 text-center">Late</th>
                  <th className="py-3.5 px-3 text-center">Leave</th>
                  <th className="py-3.5 px-3 text-center">Absent</th>
                  <th className="py-3.5 px-3 text-center">Att %</th>
                  <th className="py-3.5 px-3 text-center">Worked</th>
                  <th className="py-3.5 px-3 text-center">Reg. Breaks</th>
                  <th className="py-3.5 px-3 text-center">Mango OT / Days</th>
                  <th className="py-3.5 px-3 text-center">Tasks Done / Total</th>
                  <th className="py-3.5 px-3 text-center">Rejected</th>
                  <th className="py-3.5 px-3 text-center">Avg Rating</th>
                  <th className="py-3.5 px-3 text-center">Market OK</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredReport.map((r) => (
                  <tr key={r.user_id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4">
                      <div className="font-bold text-white">{r.name}</div>
                      <div className="text-[10px] text-white/45">{r.designation || 'Staff'}</div>
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-emerald-400">
                      {r.present_days}
                      {r.student_ot_days > 0 && <span className="text-[10px] text-teal-300 block">+{r.student_ot_days} OT</span>}
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-orange-400">{r.late_days}</td>
                    <td className="py-3 px-3 text-center font-bold text-sky-400">{r.leave_days}</td>
                    <td className="py-3 px-3 text-center font-bold text-rose-400">{r.absent_days}</td>
                    <td className="py-3 px-3 text-center font-black text-white">{r.attendance_rate}%</td>
                    <td className="py-3 px-3 text-center font-mono text-white/80">{r.worked_hours}h</td>
                    <td className="py-3 px-3 text-center text-white/80">
                      {fmtDuration(r.regular_break_mins)} <span className="text-white/40">({r.regular_break_count})</span>
                    </td>
                    <td className="py-3 px-3 text-center text-amber-300 font-semibold">
                      {fmtDuration(r.mango_ot_break_mins)} / {r.mango_full_days}d
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-white">
                      <span className="text-emerald-400">{r.tasks_completed}</span> / {r.tasks_total}
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-rose-400">{r.tasks_rejected}</td>
                    <td className="py-3 px-3 text-center font-bold text-amber-300">
                      {r.avg_rating !== null ? (
                        <span className="inline-flex items-center gap-0.5"><FiStar size={11} /> {r.avg_rating}</span>
                      ) : '—'}
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-sky-300">
                      {r.marketplace_approved} / {r.marketplace_total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: LEAVE HISTORY */}
      {activeTab === 'leaves' && (
        <div className="glass rounded-2xl border border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.03] text-[10px] uppercase tracking-wider text-white/50">
                  <th className="py-3.5 px-4">Team Member</th>
                  <th className="py-3.5 px-4">Leave Type</th>
                  <th className="py-3.5 px-4">Dates</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredLeaves.length === 0 ? (
                  <tr><td colSpan={5} className="py-10 text-center text-white/40">No leave requests found for your team.</td></tr>
                ) : filteredLeaves.map((lv) => {
                  const st = String(lv.status || '').toLowerCase();
                  const cls = st === 'approved'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : st === 'rejected'
                      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                      : 'bg-amber-500/15 text-amber-300 border-amber-500/30';
                  return (
                    <tr key={lv.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-bold text-white whitespace-nowrap">{lv.staff_name}</td>
                      <td className="py-3 px-4 text-sky-300 font-semibold whitespace-nowrap">{lv.type}</td>
                      <td className="py-3 px-4 font-mono text-white/75 whitespace-nowrap">
                        {lv.start_date} → {lv.end_date}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${cls}`}>{lv.status}</span>
                      </td>
                      <td className="py-3 px-4 text-white/70 max-w-md">{lv.reason || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: BREAK LOGS */}
      {activeTab === 'breaks' && (
        <div className="glass rounded-2xl border border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.03] text-[10px] uppercase tracking-wider text-white/50">
                  <th className="py-3.5 px-4">Team Member</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Break Type</th>
                  <th className="py-3.5 px-4">Duration</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Reason / Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredBreaks.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-white/40">No breaks recorded in this date range.</td></tr>
                ) : filteredBreaks.map((bk) => (
                  <tr key={bk.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-bold text-white whitespace-nowrap">{bk.staff_name}</td>
                    <td className="py-3 px-4 font-mono text-white/70 whitespace-nowrap">{bk.date}</td>
                    <td className="py-3 px-4 font-semibold text-amber-300 whitespace-nowrap">{bk.break_type}</td>
                    <td className="py-3 px-4 font-mono text-white/80 whitespace-nowrap">{fmtDuration(bk.duration_minutes)}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/5 border border-white/10 text-white/75">
                        {bk.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-white/70 max-w-md">{bk.reason || bk.purpose || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
