import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiGlobe, FiSearch, FiRefreshCw, FiExternalLink, FiCheckCircle,
  FiClock, FiAlertCircle, FiLayers, FiDownload
} from 'react-icons/fi';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { teamLeadGet } from '../utils/teamLeadApi';

const STATUS_BADGE = {
  pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  approved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  resubmitted: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  uploaded: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
};

export default function TeamMarketplace() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submissions, setSubmissions] = useState([]);
  const [summary, setSummary] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, resubmitted: 0, uploaded: 0 });
  const [team, setTeam] = useState([]);
  const [marketplaces, setMarketplaces] = useState([]);

  const [statusFilter, setStatusFilter] = useState('all');
  const [marketFilter, setMarketFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState('all');
  const [search, setSearch] = useState('');

  const loadMarketplace = useCallback(async (silent = false) => {
    if (!currentUser?.id) return;
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await teamLeadGet('api/reviewer/get_team_marketplace.php');
      if (res.data?.status === 'success') {
        setSubmissions(res.data.submissions || []);
        setSummary(res.data.summary || {});
        setTeam(res.data.team || []);
        setMarketplaces(res.data.marketplaces || []);
      } else {
        toast.error(res.data?.message || 'Failed to load marketplace submissions.');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not load marketplace overview.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    loadMarketplace(false);
  }, [loadMarketplace]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((s) => {
      if (statusFilter !== 'all' && s.status_normalized !== statusFilter) return false;
      if (marketFilter !== 'all' && s.market_display !== marketFilter) return false;
      if (memberFilter !== 'all' && String(s.staff_user_id) !== String(memberFilter)) return false;
      if (q) {
        const hay = `${s.task_title || ''} ${s.staff_name || ''} ${s.market_display || ''} ${s.reject_reason || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [submissions, statusFilter, marketFilter, memberFilter, search]);

  const exportCsv = () => {
    const headers = ['Task ID', 'Task Title', 'Staff Name', 'Marketplace', 'Status', 'Submitted Date', 'Approval URL', 'Reject Reason'];
    const rows = filtered.map(r => [
      r.task_id || '',
      `"${String(r.task_title || '').replace(/"/g, '""')}"`,
      `"${String(r.staff_name || '').replace(/"/g, '""')}"`,
      `"${String(r.market_display || '').replace(/"/g, '""')}"`,
      r.status_normalized || '',
      r.submitted_date || r.created_at || '',
      `"${String(r.approval_url || '').replace(/"/g, '""')}"`,
      `"${String(r.reject_reason || '').replace(/"/g, '""')}"`
    ].join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `team-marketplace-${new Date().toISOString().split('T')[0]}.csv`;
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <FiGlobe className="text-brand-400" /> Team Marketplace Hub
          </h1>
          <p className="text-white/50 text-xs sm:text-sm mt-1">
            Track marketplace submissions, approvals &amp; rejections across your team&apos;s completed tasks.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white/80 flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <FiDownload size={14} /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => loadMarketplace(true)}
            disabled={refreshing}
            className="px-3.5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FiRefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { id: 'all', label: 'Total Uploads', val: summary.total || 0, color: 'text-white', icon: FiLayers },
          { id: 'approved', label: 'Approved', val: summary.approved || 0, color: 'text-emerald-400', icon: FiCheckCircle },
          { id: 'pending', label: 'Pending Review', val: summary.pending || 0, color: 'text-amber-400', icon: FiClock },
          { id: 'rejected', label: 'Rejected', val: summary.rejected || 0, color: 'text-rose-400', icon: FiAlertCircle },
          { id: 'resubmitted', label: 'Resubmitted', val: summary.resubmitted || 0, color: 'text-sky-400', icon: FiRefreshCw },
        ].map((card) => {
          const Icon = card.icon;
          const active = statusFilter === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setStatusFilter(card.id)}
              className={`glass-card p-4 rounded-2xl border text-left transition cursor-pointer ${
                active ? 'border-brand-500 bg-brand-500/10' : 'border-white/10 hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-white/50 mb-1.5">
                <span className="font-bold uppercase tracking-wider text-[10px]">{card.label}</span>
                <Icon size={14} className={card.color} />
              </div>
              <div className={`text-2xl font-black ${card.color}`}>{card.val}</div>
            </button>
          );
        })}
      </div>

      {/* Filter Controls */}
      <div className="glass p-3.5 rounded-2xl border border-white/10 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <div className="relative sm:col-span-2">
          <FiSearch size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search task title, member, marketplace, reason..."
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
          />
        </div>
        <select
          value={marketFilter}
          onChange={(e) => setMarketFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
        >
          <option value="all">All Marketplaces</option>
          {marketplaces.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        <select
          value={memberFilter}
          onChange={(e) => setMemberFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
        >
          <option value="all">All Team Members</option>
          {team.map(m => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="glass rounded-2xl border border-white/10 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-white/40 text-xs">
            <FiGlobe size={32} className="mx-auto mb-2 opacity-30" />
            No marketplace submissions found matching filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.03] text-[10px] uppercase tracking-wider text-white/50">
                  <th className="py-3.5 px-4">Task</th>
                  <th className="py-3.5 px-4">Team Member</th>
                  <th className="py-3.5 px-4">Marketplace</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Notes / Link</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.02] transition">
                    <td className="py-3 px-4 font-bold text-white max-w-[240px]">
                      <div className="truncate">{item.task_title || `Task #${item.task_id}`}</div>
                      {item.category && <div className="text-[10px] text-white/40 truncate">{item.category}</div>}
                    </td>
                    <td className="py-3 px-4 text-white/80 font-semibold whitespace-nowrap">{item.staff_name}</td>
                    <td className="py-3 px-4 font-bold text-sky-300 whitespace-nowrap">{item.market_display}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_BADGE[item.status_normalized] || STATUS_BADGE.pending}`}>
                        {item.status_normalized}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-white/50 whitespace-nowrap">
                      {item.submitted_date || String(item.created_at || '').slice(0, 10)}
                    </td>
                    <td className="py-3 px-4 max-w-[220px]">
                      {item.approval_url ? (
                        <a
                          href={item.approval_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-400 hover:underline truncate max-w-full"
                        >
                          <FiExternalLink size={11} /> Live Asset
                        </a>
                      ) : item.reject_reason ? (
                        <span className="text-rose-300/90 line-clamp-2">{item.reject_reason}</span>
                      ) : (
                        <span className="text-white/30">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => navigate(`/review/${item.staff_user_id}`)}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-brand-600/30 border border-white/10 text-white/80 hover:text-white text-[11px] font-bold cursor-pointer"
                      >
                        Member Stats
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
