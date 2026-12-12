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
  CheckCheck,
  Phone,
  ListChecks,
  UserPlus,
  Users,
  Settings,
  ChevronDown,
  ChevronUp,
  Calendar,
  ArrowUpDown,
  Wallet,
  TrendingUp,
  Menu,
  X,
  Plus,
  Pencil,
  Trash2,
} from 'lucide-react';
import { apiFetch, apiUrl, formatBdt } from '../utils/api';
import FilterSelect from '../components/FilterSelect';
import DocViewerModal from '../components/DocViewerModal';
import ConfirmLeadModal from '../components/ConfirmLeadModal';
import AddLeadForm from '../components/AddLeadForm';
import TeamManagementPanel from '../components/TeamManagementPanel';
import SettingsPanel from '../components/SettingsPanel';
import InvestorNotesModal from '../components/InvestorNotesModal';
import EditInvestorModal from '../components/EditInvestorModal';
import ReportsPanel from '../components/ReportsPanel';

const STATUS_TABS = [
  { key: 'all', label: 'সকল' },
  { key: 'lead', label: 'Lead' },
  { key: 'approved', label: 'Confirmed' },
  { key: 'pending', label: 'Pending' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'expired', label: 'Expired' },
];

const STATUS_META = {
  lead: {
    pill: 'bg-sky-50 text-sky-700 ring-1 ring-sky-600/20',
    dot: 'bg-sky-500',
    label: 'Lead',
  },
  pending: {
    pill: 'bg-amber-50 text-amber-800 ring-1 ring-amber-600/20',
    dot: 'bg-amber-500',
    label: 'Pending',
  },
  approved: {
    pill: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20',
    dot: 'bg-emerald-500',
    label: 'Confirmed',
  },
  rejected: {
    pill: 'bg-rose-50 text-rose-700 ring-1 ring-rose-600/20',
    dot: 'bg-rose-500',
    label: 'Rejected',
  },
  expired: {
    pill: 'bg-slate-100 text-slate-600 ring-1 ring-slate-500/20',
    dot: 'bg-slate-400',
    label: 'Expired',
  },
};

function getInitials(name) {
  const clean = String(name || '').trim();
  if (!clean) return 'U';
  return clean.slice(0, 1).toUpperCase();
}

function InvestorAvatar({ investor, sizeCls = 'h-9 w-9 text-xs', onPreview, photoRev = 0 }) {
  const [imgErr, setImgErr] = useState(false);
  const photoUrl = investor?.has_investor_photo
    ? apiUrl(
        `/api/admin/view_doc.php?investor_id=${encodeURIComponent(
          investor.id
        )}&doc_type=investor_photo&r=${photoRev}`
      )
    : '';

  useEffect(() => {
    setImgErr(false);
  }, [photoUrl, investor?.has_investor_photo]);

  const showPhoto = Boolean(photoUrl && !imgErr);
  const clickable = Boolean(showPhoto && onPreview);

  const inner = showPhoto ? (
    <img
      src={photoUrl}
      alt={investor.full_name}
      onError={() => setImgErr(true)}
      className="h-full w-full object-cover"
    />
  ) : (
    getInitials(investor?.full_name)
  );

  if (clickable) {
    return (
      <button
        type="button"
        onClick={() => onPreview(investor)}
        title="ছবি বড় করে দেখুন"
        className={`flex ${sizeCls} shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 font-bold text-slate-700 ring-1 ring-slate-200/80 transition-transform hover:scale-105`}
      >
        {inner}
      </button>
    );
  }

  return (
    <div
      className={`flex ${sizeCls} shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 font-bold text-slate-700 ring-1 ring-slate-200/80`}
    >
      {inner}
    </div>
  );
}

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

  const [mainTab, setMainTab] = useState('list');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [addedByFilter, setAddedByFilter] = useState('0');
  const [callbackFilter, setCallbackFilter] = useState('all');
  const [followupFilter, setFollowupFilter] = useState('all');
  const [datePreset, setDatePreset] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [dateField, setDateField] = useState('created');
  const [sortBy, setSortBy] = useState('default');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const [actionMsg, setActionMsg] = useState('');
  const [actionErr, setActionErr] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Modals
  const [viewerInvestor, setViewerInvestor] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [notesTarget, setNotesTarget] = useState(null);
  const [photoRev, setPhotoRev] = useState(0);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [refundNote, setRefundNote] = useState('');
  const [lateTarget, setLateTarget] = useState(null);
  const [lateRefundNote, setLateRefundNote] = useState('');
  const [pinModal, setPinModal] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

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

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    setActionMsg('');
    setActionErr('');
    try {
      const res = await apiFetch('/api/admin/delete_investor.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ investor_id: deleteTarget.id }),
      });
      setActionMsg(res.message);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      setActionErr(err.message || 'রেকর্ডটি মুছে ফেলা যায়নি।');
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

  const sourceSelectValue =
    addedByFilter !== '0' ? `admin:${addedByFilter}` : sourceFilter;

  const handleSourceSelectChange = (val) => {
    if (val === 'all' || val === 'website') {
      setSourceFilter(val);
      setAddedByFilter('0');
    } else if (val.startsWith('admin:')) {
      setSourceFilter('admin');
      setAddedByFilter(val.replace('admin:', ''));
    }
  };

  const activeFilterCount =
    (callbackFilter !== 'all' ? 1 : 0) +
    (followupFilter !== 'all' ? 1 : 0) +
    (datePreset !== 'all' ? 1 : 0) +
    (sortBy !== 'default' ? 1 : 0) +
    (sourceFilter !== 'all' ? 1 : 0) +
    (addedByFilter !== '0' ? 1 : 0);

  const hasSecondaryFilters = activeFilterCount > 0 || searchQuery !== '' || statusFilter !== 'all';

  const navTabs = [
    {
      key: 'list',
      label: isSuper ? 'আবেদন ও লিড' : 'আমার তালিকা',
      shortLabel: 'তালিকা',
      title: isSuper ? 'আবেদন ও লিড ম্যানেজমেন্ট' : 'আমার লিড তালিকা',
      subtitle: 'সকল ইনভেস্টর, লিড এবং কল-ব্যাক পরিচালনা করুন',
      icon: ListChecks,
      badge: summary?.lead_count > 0 ? summary.lead_count : null,
      show: true,
    },
    {
      key: 'add',
      label: 'নতুন যোগ',
      shortLabel: 'যোগ',
      title: 'নতুন আগ্রহী যুক্ত করুন',
      subtitle: 'নতুন যোগের সময় শুধু প্রাথমিক তথ্য নিন — কনফার্ম করার সময় পূর্ণ তথ্য নেওয়া হবে',
      icon: UserPlus,
      show: true,
    },
    {
      key: 'reports',
      label: 'ডেইলি রিপোর্ট',
      shortLabel: 'রিপোর্ট',
      title: 'ডেইলি প্রগ্রেস ও টিম রিপোর্ট',
      subtitle: `প্রতি অ্যাডমিন বেস টার্গেট: ${dailyLeadTarget}+ লিড/দিন`,
      icon: BarChart3,
      show: isSuper,
    },
    {
      key: 'team',
      label: 'টিম ম্যানেজমেন্ট',
      shortLabel: 'টিম',
      title: 'টিম ও নরমাল অ্যাডমিন',
      subtitle: 'নতুন স্টাফ অ্যাকাউন্ট তৈরি ও দৈনিক টার্গেট সেট করুন',
      icon: Users,
      show: isSuper,
    },
    {
      key: 'settings',
      label: 'সেটিংস ও কনটেন্ট',
      shortLabel: 'সেটিংস',
      title: 'সাইট কনটেন্ট, সেটিংস ও অডিট লগ',
      subtitle: 'ব্যানার/টেক্সট এডিট, ব্যাংক, বিকাশ, রেজিস্ট্রেশন ও অডিট লগ নিয়ন্ত্রণ করুন',
      icon: Settings,
      show: isSuper,
    },
  ].filter((t) => t.show);

  const currentTabMeta = navTabs.find((t) => t.key === mainTab) || navTabs[0];

  const slotPct = summary
    ? Math.min(100, Math.round(((summary.approved_slots || 0) / (summary.total_slots || 100)) * 100))
    : 0;

  const renderInvestorActions = (inv, compact = false) => {
    const btnBase = compact
      ? 'inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all'
      : 'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all';

    return (
      <>
        {compact && inv.phone && (
          <a
            href={`tel:${inv.phone}`}
            className={`${btnBase} border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100`}
          >
            <Phone className="h-3.5 w-3.5" />
            Call
          </a>
        )}

        {(isSuper || Number(inv.added_by_admin_id) === Number(admin?.id)) && (
          <button
            type="button"
            onClick={() => setNotesTarget(inv)}
            className={`${btnBase} border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700`}
          >
            <StickyNote className="h-3.5 w-3.5 text-indigo-500" />
            নোট ({inv.notes_count ?? 0})
          </button>
        )}

        {(isSuper || (Number(inv.added_by_admin_id) === Number(admin?.id) && inv.status !== 'approved')) && (
          <button
            type="button"
            onClick={() => setEditTarget(inv)}
            className={`${btnBase} border border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800`}
          >
            <Pencil className="h-3.5 w-3.5 text-amber-600" />
            Edit
          </button>
        )}

        {isSuper && (inv.has_slip || inv.has_nid_front || inv.has_nid_back || inv.has_investor_photo || inv.has_signature) && (
          <button
            type="button"
            onClick={() => setViewerInvestor(inv)}
            className={`${btnBase} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}
          >
            <Eye className="h-3.5 w-3.5 text-slate-500" />
            ডকুমেন্ট
          </button>
        )}

        {isSuper && inv.status === 'lead' && (
          <>
            <button
              type="button"
              onClick={() => setConfirmTarget(inv)}
              className={`${btnBase} bg-slate-900 text-white hover:bg-slate-800 shadow-sm`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Confirm
            </button>
            <button
              type="button"
              onClick={() => {
                setRejectTarget(inv);
                setRejectReason('');
                setRefundNote('');
              }}
              className={`${btnBase} border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100`}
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
              className={`${btnBase} bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 shadow-sm`}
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
              className={`${btnBase} border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100`}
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
            className={`${btnBase} bg-amber-600 text-white hover:bg-amber-700`}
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
            className={`${btnBase} border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700`}
          >
            <KeyRound className="h-3.5 w-3.5 text-indigo-500" />
            PIN
          </button>
        )}

        <button
          type="button"
          onClick={() => handleCopyWhatsApp(inv)}
          className={`${btnBase} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}
          title="WhatsApp/SMS মেসেজ কপি"
        >
          {copiedId === inv.id ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
          )}
          {copiedId === inv.id ? 'Copied' : 'Msg'}
        </button>
        {isSuper && (
          <button
            type="button"
            onClick={() => setDeleteTarget(inv)}
            className={`${btnBase} border border-rose-200 bg-white text-rose-700 hover:bg-rose-50`}
            title="রেকর্ড সম্পূর্ণ রিমুভ করুন"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        )}
      </>
    );
  };

  const renderSidebarContent = (onCloseDrawer) => (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2 px-2 py-2">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-amber-300 shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-slate-900">Sunamshop.com</p>
              <p className="text-[11px] font-medium text-slate-500">Admin Workspace</p>
            </div>
          </div>
          {onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <p className="mt-6 mb-2 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Workspace Menu
        </p>

        <nav className="space-y-1">
          {navTabs.map((t) => {
            const Icon = t.icon;
            const active = mainTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setMainTab(t.key);
                  if (onCloseDrawer) onCloseDrawer();
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${active ? 'text-amber-300' : 'text-slate-400'}`} />
                  <span>{t.label}</span>
                </span>
                {t.badge !== null && t.badge !== undefined && (
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                      active ? 'bg-white/20 text-white' : 'bg-sky-100 text-sky-700'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Bottom: Quota Widget + User Card */}
      <div className="space-y-3">
        {summary && (
          <div className="rounded-2xl border border-slate-200/90 bg-slate-50 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="text-slate-600">স্লট প্রগ্রেস</span>
              <span className="font-mono font-bold text-slate-900">
                {summary.approved_slots} / {summary.total_slots}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                style={{ width: `${Math.max(slotPct, summary.approved_slots > 0 ? 4 : 0)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              বাকি আছে <strong className="text-slate-800">{summary.available_slots}টি</strong> স্লট
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200/90 bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                {getInitials(admin?.name)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900">
                  {admin?.name || 'Admin'}
                </p>
                <p className="truncate text-[10px] text-slate-500">
                  {isSuper ? 'Super Admin' : 'Normal Admin'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
              title="লগআউট"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        <p className="px-2 text-center text-[10px] text-slate-400">
          Powered by <span className="font-semibold text-slate-600">Supplylink Bangladesh Ltd.</span>
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col border-r border-slate-200/80 bg-white">
        {renderSidebarContent(null)}
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="lg:pl-64 flex min-h-screen flex-col">
        {/* Slim Sticky Top Utility Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                  {currentTabMeta?.title}
                </h2>
                <p className="hidden truncate text-xs text-slate-500 sm:block">
                  {currentTabMeta?.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {mainTab !== 'add' && (
                <button
                  type="button"
                  onClick={() => setMainTab('add')}
                  className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-slate-800 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5 text-amber-300" />
                  নতুন যোগ
                </button>
              )}

              {isSuper && (
                <a
                  href={apiUrl(`/api/admin/export_csv.php?status=${encodeURIComponent(statusFilter)}`)}
                  className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-600" />
                  CSV
                </a>
              )}

              <button
                type="button"
                onClick={loadAll}
                className="inline-flex h-9 w-9 sm:w-auto sm:px-3 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                title="রিফ্রেশ"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">রিফ্রেশ</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 space-y-6 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          {actionMsg && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              {actionMsg}
            </div>
          )}
          {actionErr && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
              {actionErr}
            </div>
          )}

          {/* TAB 1: MODERN LIST VIEW */}
          {mainTab === 'list' && (
            <div className="space-y-6">
              {/* Super Admin 4 Modern Metric Cards */}
              {isSuper && summary && sourceStats && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">কনফার্মড ফান্ড</span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                        <Wallet className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-3 font-mono text-2xl font-bold tracking-tight text-slate-900">
                      {formatBdt(summary.confirmed_amount)}
                    </p>
                    <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{summary.approved_slots} / {summary.total_slots} কনফার্ম</span>
                      <span className="font-semibold text-emerald-700">{slotPct}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${Math.max(slotPct, summary.approved_slots > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">অপেক্ষমাণ লিড</span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                        <Users className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-3 font-mono text-2xl font-bold tracking-tight text-slate-900">
                      {summary.lead_count ?? 0}{' '}
                      <span className="font-sans text-sm font-semibold text-slate-500">জন</span>
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="rounded-md bg-sky-50 px-2 py-0.5 font-medium text-sky-700">
                        Website: {sourceStats.website_total}
                      </span>
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                        টিম: {sourceStats.admin_total}
                      </span>
                    </div>
                  </div>

                  {todayStats && (
                    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500">আজকের অ্যাক্টিভিটি</span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                          <TrendingUp className="h-4 w-4" />
                        </span>
                      </div>
                      <p className="mt-3 font-mono text-2xl font-bold tracking-tight text-slate-900">
                        {todayStats.today_leads}{' '}
                        <span className="font-sans text-sm font-semibold text-slate-500">লিড</span>
                        <span className="mx-1.5 text-slate-300">/</span>
                        <span className="text-emerald-600">{todayStats.today_confirmed}</span>{' '}
                        <span className="font-sans text-sm font-semibold text-slate-500">কনফার্ম</span>
                      </p>
                      <p className="mt-3 text-[11px] text-slate-500">
                        কল/নোট: <strong className="text-slate-800">{todayStats.today_notes}</strong> •
                        টার্গেট: <strong className="text-slate-800">{todayStats.normal_targets_met_today}/{todayStats.active_normal_admins}</strong>
                      </p>
                    </div>
                  )}

                  <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">কল-ব্যাক রিমাইন্ডার</span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                        <CalendarClock className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCallbackFilter(callbackFilter === 'overdue' ? 'all' : 'overdue')}
                        className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors ${
                          callbackFilter === 'overdue'
                            ? 'bg-rose-600 text-white shadow-sm'
                            : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                        }`}
                      >
                        Overdue ({callbackCounts.overdue})
                      </button>
                      <button
                        type="button"
                        onClick={() => setCallbackFilter(callbackFilter === 'today' ? 'all' : 'today')}
                        className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors ${
                          callbackFilter === 'today'
                            ? 'bg-amber-600 text-white shadow-sm'
                            : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                        }`}
                      >
                        আজ ({callbackCounts.today})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCallbackFilter(callbackFilter === 'website_pending' ? 'all' : 'website_pending')
                        }
                        className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors ${
                          callbackFilter === 'website_pending'
                            ? 'bg-sky-600 text-white shadow-sm'
                            : 'bg-sky-50 text-sky-700 hover:bg-sky-100'
                        }`}
                      >
                        Web ({callbackCounts.website_scheduled})
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Normal Admin 4 Modern Metric Cards */}
              {!isSuper && myStats && summary && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">আজকের টার্গেট</span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                        <TrendingUp className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-3 font-mono text-2xl font-bold text-slate-900">
                      {myStats.today_added ?? 0}{' '}
                      <span className="text-sm text-slate-400">/ {myStats.daily_target ?? 10}+</span>
                    </p>
                    <p className="mt-2 text-[11px] text-slate-500">
                      আজ কল/নোট: {myStats.today_notes ?? 0} বার
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">আমার মোট এন্ট্রি</span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                        <Users className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-3 font-mono text-2xl font-bold text-slate-900">
                      {myStats.total_added} জন
                    </p>
                    <p className="mt-2 text-[11px] text-slate-500">
                      অপেক্ষমাণ (Lead): {myStats.lead_count} জন
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">আমার কনফার্মড</span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                        <CheckCircle2 className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-3 font-mono text-2xl font-bold text-emerald-700">
                      {myStats.approved_count} জন
                    </p>
                    <p className="mt-2 text-[11px] text-slate-500">
                      বাকি স্লট: {summary.available_slots}/{summary.total_slots}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">আমার কল-ব্যাক</span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <CalendarClock className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCallbackFilter(callbackFilter === 'overdue' ? 'all' : 'overdue')}
                        className={`rounded-xl px-2.5 py-1.5 text-xs font-bold ${
                          callbackFilter === 'overdue'
                            ? 'bg-rose-600 text-white'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        Overdue ({callbackCounts.overdue})
                      </button>
                      <button
                        type="button"
                        onClick={() => setCallbackFilter(callbackFilter === 'today' ? 'all' : 'today')}
                        className={`rounded-xl px-2.5 py-1.5 text-xs font-bold ${
                          callbackFilter === 'today'
                            ? 'bg-amber-600 text-white'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        আজ ({callbackCounts.today})
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Unified Modern SaaS Data Table Card (Toolbar + Data together) */}
              <div className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                {/* Integrated Card Toolbar */}
                <div className="border-b border-slate-200/80 p-4 sm:px-5 space-y-3.5">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    {/* Segmented Status Tabs */}
                    <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100/90 p-1">
                      {STATUS_TABS.map((st) => (
                        <button
                          key={st.key}
                          type="button"
                          onClick={() => setStatusFilter(st.key)}
                          className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                            statusFilter === st.key
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="relative flex-1 sm:w-80">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={searchInput}
                          onChange={(e) => setSearchInput(e.target.value)}
                          placeholder="নাম, মোবাইল, ঠিকানা বা SSM..."
                          className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowMobileFilters((v) => !v)}
                        className="inline-flex md:hidden min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm"
                      >
                        <Filter className="h-3.5 w-3.5 text-indigo-600" />
                        <span>ফিল্টার{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
                        {showMobileFilters ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div
                    className={`${
                      showMobileFilters ? 'flex' : 'hidden md:flex'
                    } flex-wrap items-center gap-2 pt-0.5 text-xs`}
                  >
                    {isSuper && (
                      <FilterSelect
                        icon={Globe}
                        value={sourceSelectValue}
                        onChange={handleSourceSelectChange}
                        isActive={sourceSelectValue !== 'all'}
                        options={[
                          { value: 'all', label: 'সোর্স: সব' },
                          { value: 'website', label: 'নিজে থেকে (Website)' },
                          ...teamStats.map((m) => ({
                            value: `admin:${m.id}`,
                            label: `অ্যাডমিন: ${m.name} (${m.total_added})`,
                          })),
                        ]}
                      />
                    )}

                    <FilterSelect
                      icon={Calendar}
                      value={datePreset}
                      onChange={setDatePreset}
                      isActive={datePreset !== 'all'}
                      options={[
                        { value: 'all', label: 'তারিখ: সব সময়' },
                        { value: 'today', label: 'আজ (Today)' },
                        { value: '7d', label: 'গত ৭ দিন' },
                        { value: 'month', label: 'এই মাস' },
                        { value: 'custom', label: 'কাস্টম তারিখ' },
                      ]}
                    />

                    {datePreset !== 'all' && (
                      <FilterSelect
                        icon={Calendar}
                        value={dateField}
                        onChange={setDateField}
                        isActive={dateField !== 'created'}
                        options={[
                          { value: 'created', label: 'যোগ হওয়ার তারিখ' },
                          { value: 'approved', label: 'কনফার্ম তারিখ' },
                        ]}
                      />
                    )}

                    {datePreset === 'custom' && (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="date"
                          value={dateFrom}
                          onChange={(e) => setDateFrom(e.target.value)}
                          className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-900"
                        />
                        <span className="text-slate-400">–</span>
                        <input
                          type="date"
                          value={dateTo}
                          onChange={(e) => setDateTo(e.target.value)}
                          className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-900"
                        />
                      </div>
                    )}

                    <FilterSelect
                      icon={CalendarClock}
                      value={callbackFilter}
                      onChange={setCallbackFilter}
                      isActive={callbackFilter !== 'all'}
                      options={[
                        { value: 'all', label: 'কল ব্যাক: সব' },
                        { value: 'overdue', label: `Overdue (${callbackCounts.overdue})` },
                        { value: 'today', label: `আজকের কল (${callbackCounts.today})` },
                        { value: 'scheduled', label: `সব শিডিউল (${callbackCounts.scheduled})` },
                        ...(isSuper
                          ? [{ value: 'website_pending', label: `Website কল (${callbackCounts.website_scheduled})` }]
                          : []),
                      ]}
                    />

                    <FilterSelect
                      icon={MessageSquare}
                      value={followupFilter}
                      onChange={setFollowupFilter}
                      isActive={followupFilter !== 'all'}
                      options={[
                        { value: 'all', label: 'ফলো-আপ: সব' },
                        { value: 'untouched', label: 'এখনো কথা হয়নি' },
                        { value: 'contacted', label: 'নোট / কথা হয়েছে' },
                        { value: 'face_to_face', label: 'সরাসরি সাক্ষাৎ' },
                        { value: 'call', label: 'ফোন কল হয়েছে' },
                      ]}
                    />

                    <FilterSelect
                      icon={ArrowUpDown}
                      value={sortBy}
                      onChange={setSortBy}
                      isActive={sortBy !== 'default'}
                      options={[
                        { value: 'default', label: 'সর্ট: Lead আগে' },
                        { value: 'callback_soonest', label: 'আসন্ন কল ব্যাক আগে' },
                        { value: 'last_contacted', label: 'সর্বশেষ যোগাযোগ আগে' },
                        { value: 'newest', label: 'নতুন লিড আগে' },
                        { value: 'oldest', label: 'পুরোনো লিড আগে' },
                      ]}
                    />

                    {hasSecondaryFilters && (
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        className="ml-auto rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        রিসেট
                      </button>
                    )}
                  </div>
                </div>

                {/* Mobile Card List (< lg) */}
                <div className="divide-y divide-slate-100 lg:hidden">
                  {investors.length === 0 ? (
                    <div className="p-10 text-center text-sm text-slate-500">
                      কোনো তথ্য পাওয়া যায়নি।
                    </div>
                  ) : (
                    investors.map((inv) => {
                      const sm = STATUS_META[inv.status] || STATUS_META.lead;
                      return (
                        <div key={inv.id} className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-3">
                              <InvestorAvatar
                                investor={inv}
                                sizeCls="h-10 w-10 text-sm"
                                photoRev={photoRev}
                                onPreview={isSuper ? setViewerInvestor : undefined}
                              />
                              <div>
                                <p className="text-sm font-bold text-slate-900">{inv.full_name}</p>
                                <p className="text-xs text-slate-500">{inv.address}</p>
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${sm.pill}`}
                                  >
                                    <span className={`h-1.5 w-1.5 rounded-full ${sm.dot}`} />
                                    {sm.label}
                                  </span>
                                  {inv.slot_code && (
                                    <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                                      {inv.slot_code}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              {inv.source === 'website' ? (
                                <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                                  Website
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                                  {inv.added_by_name || 'Admin'}
                                </span>
                              )}
                              <p className="mt-1 font-mono text-[10px] text-slate-400">
                                {inv.created_at}
                              </p>
                            </div>
                          </div>

                          <div className="rounded-xl bg-slate-50/90 px-3.5 py-2.5 text-xs space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <a
                                href={`tel:${inv.phone}`}
                                className="font-mono text-sm font-bold text-slate-900 hover:underline"
                              >
                                {inv.phone}
                              </a>
                              {inv.transaction_id ? (
                                <span className="font-mono text-xs font-semibold text-emerald-700">
                                  {inv.payment_method?.toUpperCase()} • {inv.transaction_id}
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400">পেমেন্ট বাকি</span>
                              )}
                            </div>

                            {inv.lead_note && (
                              <p className="text-xs text-amber-800">নোট: {inv.lead_note}</p>
                            )}
                            {inv.last_note_preview && (
                              <p className="text-xs text-indigo-700">
                                সর্বশেষ লগ: {inv.last_note_preview}
                              </p>
                            )}
                            {inv.callback_status === 'scheduled' &&
                              inv.callback_at &&
                              inv.status !== 'approved' &&
                              inv.status !== 'rejected' && (
                                <div className="pt-1 flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold font-mono ${
                                      inv.is_callback_overdue
                                        ? 'bg-rose-100 text-rose-800'
                                        : 'bg-amber-100 text-amber-800'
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
                                    className="inline-flex items-center gap-0.5 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white"
                                  >
                                    <CheckCheck className="h-3 w-3" />
                                    Done
                                  </button>
                                </div>
                              )}
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {renderInvestorActions(inv, true)}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Desktop Modern Table View (lg+) */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3.5 px-5">ইনভেস্টর / লিড</th>
                        <th className="py-3.5 px-4">স্ট্যাটাস ও স্লট</th>
                        <th className="py-3.5 px-4">সোর্স</th>
                        <th className="py-3.5 px-4">পেমেন্ট ও নোট</th>
                        <th className="py-3.5 px-5 text-right">অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {investors.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-12 text-center text-sm text-slate-500">
                            কোনো তথ্য পাওয়া যায়নি।
                          </td>
                        </tr>
                      ) : (
                        investors.map((inv) => {
                          const sm = STATUS_META[inv.status] || STATUS_META.lead;
                          return (
                            <tr key={inv.id} className="transition-colors hover:bg-slate-50/80">
                              <td className="py-4 px-5 align-top">
                                <div className="flex items-start gap-3">
                                  <InvestorAvatar
                                    investor={inv}
                                    sizeCls="h-9 w-9 text-xs"
                                    photoRev={photoRev}
                                    onPreview={isSuper ? setViewerInvestor : undefined}
                                  />
                                  <div>
                                    <p className="font-bold text-slate-900">{inv.full_name}</p>
                                    <a
                                      href={`tel:${inv.phone}`}
                                      className="inline-block font-mono text-xs font-semibold text-slate-600 hover:text-indigo-700"
                                    >
                                      {inv.phone}
                                    </a>
                                    <p className="text-xs text-slate-500 mt-0.5">{inv.address}</p>
                                  </div>
                                </div>
                              </td>

                              <td className="py-4 px-4 align-top">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${sm.pill}`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${sm.dot}`} />
                                  {sm.label}
                                </span>
                                {inv.slot_code && (
                                  <div className="mt-1.5">
                                    <span className="inline-block rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                                      {inv.slot_code}
                                    </span>
                                  </div>
                                )}
                              </td>

                              <td className="py-4 px-4 align-top">
                                {inv.source === 'website' ? (
                                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700">
                                    <Globe className="h-3.5 w-3.5" />
                                    Website
                                  </span>
                                ) : (
                                  <div>
                                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                                      <UserCheck className="h-3.5 w-3.5" />
                                      {inv.added_by_name || 'Admin'}
                                    </span>
                                    {inv.added_by_designation && (
                                      <p className="mt-1 text-[11px] text-slate-500">
                                        {inv.added_by_designation}
                                      </p>
                                    )}
                                  </div>
                                )}
                                <p className="mt-1.5 font-mono text-[11px] text-slate-400">
                                  {inv.created_at}
                                </p>
                              </td>

                              <td className="py-4 px-4 align-top text-xs">
                                {inv.transaction_id ? (
                                  <>
                                    <p className="uppercase font-semibold text-slate-700">
                                      {inv.payment_method}
                                    </p>
                                    <p className="font-mono font-semibold text-emerald-700 mt-0.5">
                                      {inv.transaction_id}
                                    </p>
                                  </>
                                ) : (
                                  <span className="text-slate-400">পেমেন্ট বাকি</span>
                                )}
                                {inv.lead_note && (
                                  <p className="mt-1 text-amber-800 max-w-xs">
                                    নোট: {inv.lead_note}
                                  </p>
                                )}
                                {inv.last_note_preview && (
                                  <p className="mt-1 text-indigo-700 max-w-xs">
                                    সর্বশেষ লগ: {inv.last_note_preview}
                                  </p>
                                )}
                                {inv.callback_status === 'scheduled' &&
                                  inv.callback_at &&
                                  inv.status !== 'approved' &&
                                  inv.status !== 'rejected' && (
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                      <span
                                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold font-mono ${
                                          inv.is_callback_overdue
                                            ? 'bg-rose-100 text-rose-800'
                                            : 'bg-amber-100 text-amber-800'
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
                                        className="inline-flex items-center gap-0.5 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                                      >
                                        <CheckCheck className="h-3 w-3" />
                                        Done
                                      </button>
                                    </div>
                                  )}
                              </td>

                              <td className="py-4 px-5 align-top text-right">
                                <div className="flex flex-wrap justify-end gap-1.5">
                                  {renderInvestorActions(inv, false)}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Add New Lead (Basic Info Only; Full Info on Confirm) */}
          {mainTab === 'add' && (
            <AddLeadForm
              isSuper={isSuper}
              onAdded={loadAll}
              onQuickConfirm={(lead) => {
                setMainTab('list');
                setConfirmTarget(lead);
              }}
            />
          )}

          {/* TAB 3: Daily Progress & Admin Report */}
          {mainTab === 'reports' && isSuper && (
            <ReportsPanel
              onFilterByAdmin={(adminId) => {
                setSourceFilter('admin');
                setAddedByFilter(String(adminId));
                setMainTab('list');
              }}
            />
          )}

          {/* TAB 4: Team Management */}
          {mainTab === 'team' && isSuper && <TeamManagementPanel onTeamChanged={loadAll} />}

          {/* TAB 5: Settings & Audit Logs */}
          {mainTab === 'settings' && isSuper && (
            <div className="space-y-6">
              <SettingsPanel onUpdated={loadAll} />

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-sm">
                <h3 className="text-base font-bold text-slate-900 mb-4">সাম্প্রতিক অডিট লগ</h3>
                <div className="space-y-2 text-xs">
                  {recentLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5"
                    >
                      <div>
                        <span className="font-mono font-bold text-indigo-700">{log.action}</span>
                        <span className="ml-2 text-slate-600">
                          by {log.admin_name || 'Website/System'}
                          {log.target_investor_id ? ` • Record #${log.target_investor_id}` : ''}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400">{log.timestamp}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Dock */}
      <nav className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xl md:hidden">
        <div
          className="grid"
          style={{ gridTemplateColumns: `repeat(${navTabs.length}, minmax(0, 1fr))` }}
        >
          {navTabs.map((t) => {
            const Icon = t.icon;
            const active = mainTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setMainTab(t.key)}
                className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-bold transition-colors ${
                  active ? 'text-slate-900' : 'text-slate-400 hover:text-slate-700'
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                    active ? 'bg-slate-900 text-amber-300' : ''
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="truncate">{t.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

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

      {editTarget && (
        <EditInvestorModal
          investor={editTarget}
          isSuper={isSuper}
          onClose={() => setEditTarget(null)}
          onSaved={async (msg) => {
            setPhotoRev((r) => r + 1);
            if (msg) setActionMsg(msg);
            await loadAll();
          }}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  রেকর্ড রিমুভ / ডিলিট করুন
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  আপনি কি নিশ্চিতভাবে <strong className="text-slate-900">{deleteTarget.full_name}</strong> ({deleteTarget.phone})
                  {deleteTarget.slot_code ? ` — স্লট ${deleteTarget.slot_code}` : ''}-এর সকল তথ্য, পেমেন্ট ও নথি স্থায়ীভাবে মুছে ফেলতে চান?
                </p>
              </div>
            </div>

            {deleteTarget.slot_code && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                মুছে ফেললে <strong>{deleteTarget.slot_code}</strong> স্লটটি আবার খালি হয়ে যাবে।
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={handleDeleteConfirm}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {busyId === deleteTarget.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                স্থায়ীভাবে Delete করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {notesTarget && (
        <InvestorNotesModal
          investor={notesTarget}
          onClose={() => setNotesTarget(null)}
          onSaved={loadAll}
        />
      )}

      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4 backdrop-blur-sm">
          <form
            onSubmit={handleRejectSubmit}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-bold text-slate-900">
              আবেদন বাতিল করুন — {rejectTarget.full_name}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">বাতিলের কারণ *</label>
              <textarea
                required
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="যেমন: আগ্রহী নন বা ভুল তথ্য"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">রিফান্ড নোট (ঐচ্ছিক)</label>
              <input
                type="text"
                value={refundNote}
                onChange={(e) => setRefundNote(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={busyId === rejectTarget.id}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                {busyId === rejectTarget.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                নিশ্চিত Reject করুন
              </button>
            </div>
          </form>
        </div>
      )}

      {lateTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">
              Late Verification — {lateTarget.full_name}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">রিফান্ড নোট</label>
              <input
                type="text"
                value={lateRefundNote}
                onChange={(e) => setLateRefundNote(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLateTarget(null)}
                className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                বন্ধ করুন
              </button>
              <button
                type="button"
                onClick={() => handleLateAction('mark_refund_required')}
                className="min-h-[40px] rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Refund Required
              </button>
              <button
                type="button"
                onClick={() => handleLateAction('reopen_approve')}
                className="min-h-[40px] rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Re-open &amp; Approve
              </button>
            </div>
          </div>
        </div>
      )}

      {pinModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white p-6 text-center space-y-4 shadow-2xl">
            <KeyRound className="mx-auto h-8 w-8 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">ওয়ান-টাইম রিসেট পিন</h3>
            <p className="text-xs text-slate-500">
              {pinModal.investor_name} ({pinModal.investor_phone}) — ৩০ মিনিট বৈধ:
            </p>
            <div className="rounded-2xl bg-slate-50 border border-slate-200 py-3 font-mono text-3xl font-extrabold tracking-widest text-emerald-700">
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
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5" />
                মেসেজ কপি করুন
              </button>
              <button
                type="button"
                onClick={() => setPinModal(null)}
                className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
