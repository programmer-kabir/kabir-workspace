import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  LogOut,
  RefreshCw,
  Download,
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  KeyRound,
  MessageSquare,
  RotateCcw,
  Loader2,
  Copy,
  Check,
  Globe,
  UserCheck,
  CalendarClock,
  BarChart3,
  StickyNote,
  Filter,
  Award,
  CheckCheck,
} from 'lucide-react';
import { apiFetch, formatBdt } from '../utils/api';
import DocViewerModal from '../components/DocViewerModal';
import ConfirmLeadModal from '../components/ConfirmLeadModal';
import AddLeadForm from '../components/AddLeadForm';
import OfflineEntryForm from '../components/OfflineEntryForm';
import TeamManagementPanel from '../components/TeamManagementPanel';
import SettingsPanel from '../components/SettingsPanel';
import InvestorNotesModal from '../components/InvestorNotesModal';
import ReportsPanel from '../components/ReportsPanel';

const STATUS_TABS = [
  { key: 'all', label: 'সকল' },
  { key: 'lead', label: 'Lead (অপেক্ষমাণ)' },
  { key: 'approved', label: 'Confirmed' },
  { key: 'pending', label: 'Pending' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'expired', label: 'Expired' },
];

const BADGE_MAP = {
  lead: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  approved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  expired: 'bg-slate-700/60 text-slate-300 border-slate-600',
};

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [admin, setAdmin] = useState(null);
  const [summary, setSummary] = useState(null);
  const [sourceStats, setSourceStats] = useState(null);
  const [todayStats, setTodayStats] = useState(null);
  const [dailyLeadTarget, setDailyLeadTarget] = useState(10);
  const [teamStats, setTeamStats] = useState([]);
  const [myStats, setMyStats] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [investors, setInvestors] = useState([]);
  const [callbackCounts, setCallbackCounts] = useState({
    overdue: 0,
    today: 0,
    scheduled: 0,
    website_scheduled: 0,
  });

  const [mainTab, setMainTab] = useState('list'); // 'list' | 'add' | 'reports' | 'team' | 'settings'
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all'); // 'all' | 'website' | 'admin'
  const [addedByFilter, setAddedByFilter] = useState('0');
  const [callbackFilter, setCallbackFilter] = useState('all'); // 'all' | 'overdue' | 'today' | 'scheduled' | 'website_pending'
  const [followupFilter, setFollowupFilter] = useState('all'); // 'all' | 'untouched' | 'contacted'
  const [datePreset, setDatePreset] = useState('all'); // 'all' | 'today' | '7d' | 'month' | 'custom'
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [dateField, setDateField] = useState('created'); // 'created' | 'approved'
  const [sortBy, setSortBy] = useState('default');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [actionMsg, setActionMsg] = useState('');
  const [actionErr, setActionErr] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Modals
  const [viewerInvestor, setViewerInvestor] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [notesTarget, setNotesTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [refundNote, setRefundNote] = useState('');
  const [lateTarget, setLateTarget] = useState(null);
  const [lateRefundNote, setLateRefundNote] = useState('');
  const [pinModal, setPinModal] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  // Debounce search input cleanly (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadOverview = useCallback(async () => {
    try {
      const ov = await apiFetch('/api/admin/overview.php');
      setAdmin(ov.admin);
      setSummary(ov.summary);
      setSourceStats(ov.source_stats || null);
      setTodayStats(ov.today_stats || null);
      setDailyLeadTarget(ov.daily_lead_target || 10);
      setTeamStats(ov.team_stats || []);
      setMyStats(ov.my_stats || null);
      setRecentLogs(ov.recent_logs || []);
    } catch (err) {
      if (err.status === 401) {
        navigate('/login');
        return;
      }
      setActionErr(err.message || 'ওভারভিউ লোড করা যায়নি।');
    }
  }, [navigate]);

  const loadInvestors = useCallback(async () => {
    if (datePreset === 'custom' && (!dateFrom || !dateTo)) {
      return;
    }
    setLoading(true);
    setActionErr('');
    try {
      const qs = new URLSearchParams({
        status: statusFilter,
        source: sourceFilter,
        added_by: addedByFilter,
        callback: callbackFilter,
        followup: followupFilter,
        date_preset: datePreset,
        date_field: dateField,
        sort: sortBy,
        q: searchQuery,
      });
      if (datePreset === 'custom') {
        qs.set('date_from', dateFrom);
        qs.set('date_to', dateTo);
      }
      const invRes = await apiFetch(`/api/admin/investors.php?${qs.toString()}`);
      setInvestors(invRes.investors || []);
      if (invRes.callback_counts) {
        setCallbackCounts(invRes.callback_counts);
      }
    } catch (err) {
      if (err.status === 401) {
        navigate('/login');
        return;
      }
      setActionErr(err.message || 'ডেটা লোড করা যায়নি।');
    } finally {
      setLoading(false);
    }
  }, [
    navigate,
    statusFilter,
    sourceFilter,
    addedByFilter,
    callbackFilter,
    followupFilter,
    datePreset,
    dateFrom,
    dateTo,
    dateField,
    sortBy,
    searchQuery,
  ]);

  const loadAll = useCallback(async () => {
    await Promise.all([loadOverview(), loadInvestors()]);
  }, [loadOverview, loadInvestors]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadInvestors();
  }, [loadInvestors]);

  const isSuper = admin?.role === 'super_admin';

  const handleLogout = async () => {
    try {
      await apiFetch('/api/admin/logout.php', { method: 'POST' });
    } finally {
      navigate('/login');
    }
  };

  const handleApprove = async (inv) => {
    if (!window.confirm(`${inv.full_name}-এর আবেদনটি Approve করবেন?`)) return;
    setBusyId(inv.id);
    setActionMsg('');
    setActionErr('');
    try {
      const res = await apiFetch('/api/admin/approve.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ investor_id: inv.id }),
      });
      setActionMsg(res.message);
      await loadAll();
    } catch (err) {
      setActionErr(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    setActionMsg('');
    setActionErr('');
    try {
      const res = await apiFetch('/api/admin/reject.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investor_id: rejectTarget.id,
          reject_reason: rejectReason,
          refund_note: refundNote,
        }),
      });
      setActionMsg(res.message);
      setRejectTarget(null);
      setRejectReason('');
      setRefundNote('');
      await loadAll();
    } catch (err) {
      setActionErr(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleLateAction = async (actionType) => {
    if (!lateTarget) return;
    setBusyId(lateTarget.id);
    setActionMsg('');
    setActionErr('');
    try {
      const res = await apiFetch('/api/admin/late_action.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investor_id: lateTarget.id,
          action: actionType,
          refund_note: lateRefundNote,
        }),
      });
      setActionMsg(res.message);
      setLateTarget(null);
      setLateRefundNote('');
      await loadAll();
    } catch (err) {
      setActionErr(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleGeneratePin = async (inv) => {
    setBusyId(inv.id);
    setActionErr('');
    try {
      const res = await apiFetch('/api/admin/generate_pin.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ investor_id: inv.id }),
      });
      setPinModal(res);
    } catch (err) {
      setActionErr(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyWhatsApp = async (inv) => {
    let text = '';
    if (inv.status === 'approved') {
      text = `অভিনন্দন ${inv.full_name}! Sunamshop.com-এ আপনার ৳২০,০০০ বিনিয়োগ কনফার্ম হয়েছে। ফাউন্ডার স্লট আইডি: ${inv.slot_code}। ওয়েবসাইটে লগইন করে আপনার QR কার্ড ও চুক্তিপত্র ডাউনলোড করুন।`;
    } else if (inv.status === 'rejected') {
      text = `প্রিয় ${inv.full_name}, আপনার Sunamshop.com আবেদনটি বাতিল হয়েছে। কারণ: ${inv.reject_reason || 'তথ্য অসঙ্গতি'}।`;
    } else {
      text = `প্রিয় ${inv.full_name}, Sunamshop.com-এ আপনার তথ্য গৃহীত হয়েছে। আমাদের টিম শীঘ্রই বিস্তারিত কথা বলে কনফার্ম করবেন।`;
    }
    await navigator.clipboard.writeText(text);
    setCopiedId(inv.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleQuickCallbackDone = async (inv) => {
    setBusyId(inv.id);
    setActionMsg('');
    setActionErr('');
    try {
      const res = await apiFetch('/api/admin/callback.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ investor_id: inv.id, action: 'done' }),
      });
      setActionMsg(res.message);
      await loadAll();
    } catch (err) {
      setActionErr(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const resetAllFilters = () => {
    setStatusFilter('all');
    setSourceFilter('all');
    setAddedByFilter('0');
    setCallbackFilter('all');
    setFollowupFilter('all');
    setDatePreset('all');
    setDateFrom('');
    setDateTo('');
    setDateField('created');
    setSortBy('default');
    setSearchInput('');
    setSearchQuery('');
  };

  const hasSecondaryFilters =
    callbackFilter !== 'all' ||
    followupFilter !== 'all' ||
    datePreset !== 'all' ||
    sortBy !== 'default' ||
    sourceFilter !== 'all' ||
    addedByFilter !== '0' ||
    searchQuery !== '';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-white">Sunamshop.com</h1>
                <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-indigo-300">
                  {isSuper ? 'Super Admin' : 'Normal Admin'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {admin ? `${admin.name} (${admin.designation})` : 'Loading...'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isSuper && (
              <a
                href={`/api/admin/export_csv.php?status=${encodeURIComponent(statusFilter)}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5 text-emerald-400" />
                CSV এক্সপোর্ট
              </a>
            )}
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              রিফ্রেশ
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              লগআউট
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6">
        {/* SUPER ADMIN OVERVIEW: Source Breakdown + Team Counts */}
        {isSuper && summary && sourceStats && (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <p className="text-[11px] text-slate-400">Confirmed ফান্ড</p>
                <p className="mt-1 text-lg font-bold text-emerald-400">
                  {formatBdt(summary.confirmed_amount)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {summary.approved_slots} / {summary.total_slots} কনফার্মড
                </p>
              </div>

              <div className="rounded-2xl border border-sky-500/25 bg-slate-900 p-4">
                <div className="flex items-center gap-1.5 text-[11px] text-sky-300">
                  <Globe className="h-3.5 w-3.5" />
                  <span>নিজে থেকে এসেছে (Website)</span>
                </div>
                <p className="mt-1 text-lg font-bold text-white">
                  {sourceStats.website_total} জন
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Lead: {sourceStats.website_leads} • Confirmed: {sourceStats.website_approved}
                </p>
              </div>

              <div className="rounded-2xl border border-indigo-500/25 bg-slate-900 p-4">
                <div className="flex items-center gap-1.5 text-[11px] text-indigo-300">
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>অ্যাডমিনরা অ্যাড করেছে</span>
                </div>
                <p className="mt-1 text-lg font-bold text-white">
                  {sourceStats.admin_total} জন
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Lead: {sourceStats.admin_leads} • Confirmed: {sourceStats.admin_approved}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <p className="text-[11px] text-slate-400">মোট অপেক্ষমাণ (Lead)</p>
                <p className="mt-1 text-lg font-bold text-amber-300">
                  {summary.lead_count ?? 0} জন
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">কনফার্মের অপেক্ষায়</p>
              </div>

              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-950/30 p-4">
                <p className="text-[11px] text-emerald-300">খালি স্লট বাকি</p>
                <p className="mt-1 text-lg font-bold text-white">
                  {summary.available_slots} / {summary.total_slots}
                </p>
                <p className="mt-0.5 text-[11px] text-emerald-200/60">১০০ পরিবারের কোটা</p>
              </div>
            </div>

            {/* Interactive Source & Admin Leaderboard Filter Strip */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs font-bold text-slate-300 mb-3">
                সোর্স ও অ্যাডমিন অনুযায়ী হিসাব (ক্লিক করে ফিল্টার করুন):
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSourceFilter('all');
                    setAddedByFilter('0');
                    setMainTab('list');
                  }}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    sourceFilter === 'all' && addedByFilter === '0'
                      ? 'border-indigo-500 bg-indigo-600 text-white'
                      : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  সকল সোর্স ({sourceStats.website_total + sourceStats.admin_total})
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSourceFilter('website');
                    setAddedByFilter('0');
                    setMainTab('list');
                  }}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    sourceFilter === 'website'
                      ? 'border-sky-500 bg-sky-600 text-white'
                      : 'border-slate-700 bg-slate-950 text-sky-300 hover:border-sky-500/40'
                  }`}
                >
                  নিজে থেকে এসেছে: {sourceStats.website_total} (Conf: {sourceStats.website_approved})
                </button>

                {teamStats.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSourceFilter('admin');
                      setAddedByFilter(String(m.id));
                      setMainTab('list');
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      addedByFilter === String(m.id)
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-emerald-500/40'
                    }`}
                  >
                    {m.name}: {m.total_added} (আজ: {m.today_added ?? 0}/{m.effective_daily_target ?? dailyLeadTarget})
                  </button>
                ))}
              </div>
            </div>

            {/* Super Admin Today's Snapshot + Call Back Queue */}
            {todayStats && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-indigo-500/25 bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold text-indigo-300 flex items-center gap-1.5">
                      <Award className="h-3.5 w-3.5" />
                      আজকের ডেইলি প্রগ্রেস ও টিম বেস টার্গেট ({dailyLeadTarget}+/অ্যাডমিন)
                    </p>
                    <p className="mt-1 text-xs text-slate-300">
                      আজকের নতুন লিড: <strong className="text-white">{todayStats.today_leads}</strong>{' '}
                      (Website: {todayStats.today_website_leads}, Admin: {todayStats.today_admin_leads}) •
                      আজকের কনফার্ম: <strong className="text-emerald-400">{todayStats.today_confirmed}</strong> •
                      কল/নোট: <strong className="text-indigo-300">{todayStats.today_notes}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-300">
                      টার্গেট পূরণ: {todayStats.normal_targets_met_today} / {todayStats.active_normal_admins} জন
                    </span>
                    <button
                      type="button"
                      onClick={() => setMainTab('reports')}
                      className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500"
                    >
                      রিপোর্ট দেখুন
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-amber-500/25 bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs">
                    <p className="font-bold text-amber-300 flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5" />
                      Call Back রিমাইন্ডার কিউ
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      ওয়েবসাইট থেকে নিজে আসা পেন্ডিং কল ব্যাক: {callbackCounts.website_scheduled} টি
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCallbackFilter('overdue');
                        setMainTab('list');
                      }}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                        callbackFilter === 'overdue'
                          ? 'border-rose-500 bg-rose-600 text-white'
                          : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                      }`}
                    >
                      Overdue ({callbackCounts.overdue})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCallbackFilter('today');
                        setMainTab('list');
                      }}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                        callbackFilter === 'today'
                          ? 'border-amber-500 bg-amber-600 text-white'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                      }`}
                    >
                      আজকের কল ({callbackCounts.today})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCallbackFilter('website_pending');
                        setMainTab('list');
                      }}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                        callbackFilter === 'website_pending'
                          ? 'border-sky-500 bg-sky-600 text-white'
                          : 'border-sky-500/30 bg-sky-500/10 text-sky-300'
                      }`}
                    >
                      Website কল ({callbackCounts.website_scheduled})
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* NORMAL ADMIN OVERVIEW */}
        {!isSuper && myStats && summary && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              <div className="rounded-2xl border border-amber-500/30 bg-slate-900 p-4">
                <p className="text-[11px] text-amber-300">আজকের বেস টার্গেট</p>
                <p className="mt-1 text-2xl font-bold text-white font-mono">
                  {myStats.today_added ?? 0}{' '}
                  <span className="text-sm text-slate-400">/ {myStats.daily_target ?? 10}+</span>
                </p>
                <p className="mt-0.5 text-[11px] font-semibold">
                  {(myStats.today_added ?? 0) > (myStats.daily_target ?? 10) ? (
                    <span className="text-amber-300">
                      +{(myStats.today_added ?? 0) - (myStats.daily_target ?? 10)} টার্গেটের চেয়ে বেশি!
                    </span>
                  ) : (myStats.today_added ?? 0) >= (myStats.daily_target ?? 10) ? (
                    <span className="text-emerald-400">আজকের বেস টার্গেট পূরণ!</span>
                  ) : (
                    <span className="text-slate-400">আজ কল/নোট: {myStats.today_notes ?? 0}</span>
                  )}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <p className="text-[11px] text-slate-400">আমার মোট অ্যাড</p>
                <p className="mt-1 text-2xl font-bold text-white">{myStats.total_added} জন</p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <p className="text-[11px] text-slate-400">অপেক্ষমাণ (Lead)</p>
                <p className="mt-1 text-2xl font-bold text-amber-300">{myStats.lead_count} জন</p>
              </div>
              <div className="rounded-2xl border border-emerald-500/20 bg-slate-900 p-4">
                <p className="text-[11px] text-emerald-300">আমার কনফার্মড</p>
                <p className="mt-1 text-2xl font-bold text-emerald-400">{myStats.approved_count} জন</p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <p className="text-[11px] text-slate-400">মোট খালি স্লট</p>
                <p className="mt-1 text-2xl font-bold text-white">
                  {summary.available_slots} / {summary.total_slots}
                </p>
              </div>
            </div>

            {/* Normal Admin Own Call Back Queue */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-200 flex items-center gap-1.5">
                <CalendarClock className="h-4 w-4 text-amber-400" />
                আমার আনা ইনভেস্টরদের কল-ব্যাক কিউ:
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCallbackFilter(callbackFilter === 'overdue' ? 'all' : 'overdue');
                    setMainTab('list');
                  }}
                  className={`rounded-xl border px-3 py-1 font-bold ${
                    callbackFilter === 'overdue'
                      ? 'border-rose-500 bg-rose-600 text-white'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                  }`}
                >
                  Overdue ({callbackCounts.overdue})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCallbackFilter(callbackFilter === 'today' ? 'all' : 'today');
                    setMainTab('list');
                  }}
                  className={`rounded-xl border px-3 py-1 font-bold ${
                    callbackFilter === 'today'
                      ? 'border-amber-500 bg-amber-600 text-white'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  আজকের কল ({callbackCounts.today})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCallbackFilter(callbackFilter === 'scheduled' ? 'all' : 'scheduled');
                    setMainTab('list');
                  }}
                  className={`rounded-xl border px-3 py-1 font-bold ${
                    callbackFilter === 'scheduled'
                      ? 'border-indigo-500 bg-indigo-600 text-white'
                      : 'border-slate-700 bg-slate-950 text-slate-300'
                  }`}
                >
                  মোট শিডিউল ({callbackCounts.scheduled})
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Primary Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          <button
            type="button"
            onClick={() => setMainTab('list')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              mainTab === 'list'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            {isSuper ? 'আবেদন ও লিড তালিকা' : 'আমার অ্যাড করা তালিকা'}
          </button>

          <button
            type="button"
            onClick={() => setMainTab('add')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              mainTab === 'add'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            {isSuper ? 'নতুন লিড ও অফলাইন এন্ট্রি' : '+ নতুন ব্যক্তি অ্যাড করুন'}
          </button>

          {isSuper && (
            <>
              <button
                type="button"
                onClick={() => setMainTab('reports')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                  mainTab === 'reports'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                ডেইলি প্রগ্রেস ও রিপোর্ট
              </button>
              <button
                type="button"
                onClick={() => setMainTab('team')}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                  mainTab === 'team'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                টিম ও নরমাল অ্যাডমিন
              </button>
              <button
                type="button"
                onClick={() => setMainTab('settings')}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                  mainTab === 'settings'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                সাইট সেটিংস ও অডিট লগ
              </button>
            </>
          )}
        </div>

        {actionMsg && (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
            {actionMsg}
          </div>
        )}
        {actionErr && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-300">
            {actionErr}
          </div>
        )}

        {/* TAB 1: Leads & Investors Table */}
        {mainTab === 'list' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {STATUS_TABS.map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setStatusFilter(st.key)}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                      statusFilter === st.key
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="নাম, মোবাইল, ঠিকানা, নোট বা SSM..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-900 pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Advanced CRM Filter Bar */}
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-3 text-xs">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 mr-1">
                <Filter className="h-3.5 w-3.5 text-indigo-400" />
                ফিল্টার:
              </span>

              <select
                value={datePreset}
                onChange={(e) => setDatePreset(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="all">তারিখ: সব সময়</option>
                <option value="today">আজ (Today)</option>
                <option value="7d">গত ৭ দিন</option>
                <option value="month">এই মাস</option>
                <option value="custom">কাস্টম তারিখ</option>
              </select>

              {datePreset !== 'all' && (
                <select
                  value={dateField}
                  onChange={(e) => setDateField(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
                >
                  <option value="created">যোগ হওয়ার তারিখ</option>
                  <option value="approved">কনফার্ম তারিখ</option>
                </select>
              )}

              {datePreset === 'custom' && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  />
                  <span className="text-slate-500">–</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  />
                </div>
              )}

              <select
                value={callbackFilter}
                onChange={(e) => setCallbackFilter(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="all">কল ব্যাক: সব</option>
                <option value="overdue">Overdue ({callbackCounts.overdue})</option>
                <option value="today">আজকের কল ({callbackCounts.today})</option>
                <option value="scheduled">সব শিডিউল ({callbackCounts.scheduled})</option>
                {isSuper && (
                  <option value="website_pending">
                    Website কল ({callbackCounts.website_scheduled})
                  </option>
                )}
              </select>

              <select
                value={followupFilter}
                onChange={(e) => setFollowupFilter(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="all">ফলো-আপ: সব</option>
                <option value="untouched">এখনো কথা হয়নি (Untouched)</option>
                <option value="contacted">নোট / কথা হয়েছে</option>
                <option value="face_to_face">সরাসরি সাক্ষাৎ হয়েছে</option>
                <option value="call">ফোন কল হয়েছে</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="default">সর্ট: ডিফল্ট (Lead আগে)</option>
                <option value="callback_soonest">আসন্ন কল ব্যাক আগে</option>
                <option value="last_contacted">সর্বশেষ যোগাযোগ আগে</option>
                <option value="newest">নতুন লিড আগে</option>
                <option value="oldest">পুরোনো লিড আগে</option>
              </select>

              {hasSecondaryFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="ml-auto rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  ফিল্টার মুছুন
                </button>
              )}
            </div>

            <div className="overflow-x-auto rounded-3xl border border-slate-800 bg-slate-900">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="p-4 font-semibold">স্ট্যাটাস / স্লট</th>
                    <th className="p-4 font-semibold">নাম, মোবাইল ও ঠিকানা</th>
                    <th className="p-4 font-semibold">সোর্স / অ্যাড করেছেন</th>
                    <th className="p-4 font-semibold">পেমেন্ট ও নোট</th>
                    <th className="p-4 font-semibold text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {investors.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-500">
                        কোনো তথ্য পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : (
                    investors.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-800/30">
                        <td className="p-4 align-top">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              BADGE_MAP[inv.status] || ''
                            }`}
                          >
                            {inv.status}
                          </span>
                          {inv.slot_code && (
                            <p className="mt-1.5 font-mono text-sm font-bold text-emerald-400">
                              {inv.slot_code}
                            </p>
                          )}
                        </td>

                        <td className="p-4 align-top">
                          <p className="font-bold text-white text-sm">{inv.full_name}</p>
                          <p className="font-mono text-slate-300 mt-0.5">{inv.phone}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">{inv.address}</p>
                          {inv.nid_number && (
                            <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                              NID: {inv.nid_number}
                            </p>
                          )}
                        </td>

                        <td className="p-4 align-top">
                          {inv.source === 'website' ? (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-300">
                              <Globe className="h-3 w-3" />
                              নিজে থেকে (Website)
                            </span>
                          ) : (
                            <div>
                              <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/15 px-2.5 py-1 text-[11px] font-semibold text-indigo-300">
                                <UserCheck className="h-3 w-3" />
                                {inv.added_by_name || 'Admin'}
                              </span>
                              {inv.added_by_designation && (
                                <p className="mt-1 text-[10px] text-slate-500">
                                  {inv.added_by_designation}
                                </p>
                              )}
                            </div>
                          )}
                          <p className="mt-1.5 font-mono text-[10px] text-slate-500">
                            {inv.created_at}
                          </p>
                        </td>

                        <td className="p-4 align-top">
                          {inv.transaction_id ? (
                            <>
                              <p className="uppercase font-semibold text-slate-300">
                                {inv.payment_method}
                              </p>
                              <p className="font-mono text-emerald-300 mt-0.5">
                                {inv.transaction_id}
                              </p>
                            </>
                          ) : (
                            <span className="text-slate-500">পেমেন্ট বাকি</span>
                          )}
                          {inv.lead_note && (
                            <p className="mt-1 text-[11px] text-amber-300/90 max-w-xs">
                              প্রাথমিক নোট: {inv.lead_note}
                            </p>
                          )}
                          {inv.last_note_preview && (
                            <p className="mt-1 text-[11px] text-indigo-300 max-w-xs">
                              সর্বশেষ লগ: {inv.last_note_preview}
                            </p>
                          )}
                          {inv.face_to_face_count > 0 && (
                            <span className="mt-1 inline-block rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                              সরাসরি সাক্ষাৎ ({inv.face_to_face_count})
                            </span>
                          )}
                          {inv.callback_status === 'scheduled' &&
                            inv.callback_at &&
                            inv.status !== 'approved' &&
                            inv.status !== 'rejected' && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-bold font-mono ${
                                    inv.is_callback_overdue
                                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                                      : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                  }`}
                                >
                                  <CalendarClock className="h-3 w-3" />
                                  {inv.is_callback_overdue ? 'Overdue: ' : 'Call: '}
                                  {inv.callback_at.slice(0, 16)}
                                </span>
                                <button
                                  type="button"
                                  disabled={busyId === inv.id}
                                  onClick={() => handleQuickCallbackDone(inv)}
                                  className="inline-flex items-center gap-0.5 rounded-md bg-emerald-600/80 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-emerald-500"
                                  title="কল-ব্যাক সম্পন্ন মার্ক করুন"
                                >
                                  <CheckCheck className="h-3 w-3" />
                                  Done
                                </button>
                              </div>
                            )}
                          {inv.reject_reason && (
                            <p className="mt-1 text-[11px] text-rose-400 max-w-xs">
                              কারণ: {inv.reject_reason}
                            </p>
                          )}
                        </td>

                        <td className="p-4 align-top text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            {(isSuper || Number(inv.added_by_admin_id) === Number(admin?.id)) && (
                              <button
                                type="button"
                                onClick={() => setNotesTarget(inv)}
                                className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-500/25"
                              >
                                <StickyNote className="h-3.5 w-3.5" />
                                Notes ({inv.notes_count ?? 0})
                              </button>
                            )}
                            {isSuper && (inv.has_slip || inv.has_nid_front || inv.has_nid_back || inv.has_signature) && (
                              <button
                                type="button"
                                onClick={() => setViewerInvestor(inv)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Docs
                              </button>
                            )}

                            {isSuper && inv.status === 'lead' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setConfirmTarget(inv)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectTarget(inv);
                                    setRejectReason('');
                                    setRefundNote('');
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-500"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Reject
                                </button>
                              </>
                            )}

                            {isSuper && inv.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyId === inv.id}
                                  onClick={() => handleApprove(inv)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectTarget(inv);
                                    setRejectReason('');
                                    setRefundNote('');
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-500"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Reject
                                </button>
                              </>
                            )}

                            {isSuper && inv.status === 'expired' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setLateTarget(inv);
                                  setLateRefundNote('');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-500"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Late Action
                              </button>
                            )}

                            {isSuper && inv.status === 'approved' && (
                              <button
                                type="button"
                                disabled={busyId === inv.id}
                                onClick={() => handleGeneratePin(inv)}
                                className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-500/25"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                PIN
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleCopyWhatsApp(inv)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-slate-700"
                              title="WhatsApp/SMS মেসেজ কপি"
                            >
                              {copiedId === inv.id ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <MessageSquare className="h-3.5 w-3.5" />
                              )}
                              {copiedId === inv.id ? 'Copied' : 'Msg'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: Add New Lead / Offline Entry */}
        {mainTab === 'add' && (
          <div className="space-y-6">
            <AddLeadForm onAdded={loadAll} />
            {isSuper && <OfflineEntryForm onSuccess={loadAll} />}
          </div>
        )}

        {/* TAB 3: Daily Progress & Admin Report (Super Admin Only) */}
        {mainTab === 'reports' && isSuper && (
          <ReportsPanel
            onFilterByAdmin={(adminId) => {
              setSourceFilter('admin');
              setAddedByFilter(String(adminId));
              setMainTab('list');
            }}
          />
        )}

        {/* TAB 4: Team Management (Super Admin Only) */}
        {mainTab === 'team' && isSuper && <TeamManagementPanel onTeamChanged={loadAll} />}

        {/* TAB 4: Settings & Audit Logs (Super Admin Only) */}
        {mainTab === 'settings' && isSuper && (
          <div className="space-y-6">
            <SettingsPanel onUpdated={loadAll} />

            <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6">
              <h3 className="text-base font-bold text-white mb-4">সাম্প্রতিক অডিট লগ</h3>
              <div className="space-y-2 text-xs">
                {recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5"
                  >
                    <div>
                      <span className="font-mono font-bold text-indigo-300">{log.action}</span>
                      <span className="ml-2 text-slate-400">
                        by {log.admin_name || 'Website/System'}
                        {log.target_investor_id ? ` • Record #${log.target_investor_id}` : ''}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">{log.timestamp}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      {viewerInvestor && (
        <DocViewerModal investor={viewerInvestor} onClose={() => setViewerInvestor(null)} />
      )}

      {confirmTarget && (
        <ConfirmLeadModal
          investor={confirmTarget}
          onClose={() => setConfirmTarget(null)}
          onConfirmed={loadAll}
        />
      )}

      {notesTarget && (
        <InvestorNotesModal
          investor={notesTarget}
          onClose={() => setNotesTarget(null)}
          onSaved={loadAll}
        />
      )}

      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <form
            onSubmit={handleRejectSubmit}
            className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-white">
              আবেদন বাতিল করুন — {rejectTarget.full_name}
            </h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">বাতিলের কারণ *</label>
              <textarea
                required
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="যেমন: আগ্রহী নন বা ভুল তথ্য"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">রিফান্ড নোট (ঐচ্ছিক)</label>
              <input
                type="text"
                value={refundNote}
                onChange={(e) => setRefundNote(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={busyId === rejectTarget.id}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                {busyId === rejectTarget.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                নিশ্চিত Reject করুন
              </button>
            </div>
          </form>
        </div>
      )}

      {lateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-6 space-y-4">
            <h3 className="text-base font-bold text-white">
              Late Verification — {lateTarget.full_name}
            </h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">রিফান্ড নোট</label>
              <input
                type="text"
                value={lateRefundNote}
                onChange={(e) => setLateRefundNote(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLateTarget(null)}
                className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300"
              >
                বন্ধ করুন
              </button>
              <button
                type="button"
                onClick={() => handleLateAction('mark_refund_required')}
                className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Refund Required
              </button>
              <button
                type="button"
                onClick={() => handleLateAction('reopen_approve')}
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Re-open &amp; Approve
              </button>
            </div>
          </div>
        </div>
      )}

      {pinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-indigo-500/30 bg-slate-900 p-6 text-center space-y-4">
            <KeyRound className="mx-auto h-8 w-8 text-indigo-400" />
            <h3 className="text-base font-bold text-white">ওয়ান-টাইম রিসেট পিন</h3>
            <p className="text-xs text-slate-400">
              {pinModal.investor_name} ({pinModal.investor_phone}) — ৩০ মিনিট বৈধ:
            </p>
            <div className="rounded-2xl bg-slate-950 border border-slate-800 py-3 font-mono text-3xl font-extrabold tracking-widest text-emerald-400">
              {pinModal.pin}
            </div>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(
                    `Sunamshop.com রিসেট পিন: ${pinModal.pin} (৩০ মিনিট বৈধ)।`
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Copy className="h-3.5 w-3.5" />
                মেসেজ কপি করুন
              </button>
              <button
                type="button"
                onClick={() => setPinModal(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
