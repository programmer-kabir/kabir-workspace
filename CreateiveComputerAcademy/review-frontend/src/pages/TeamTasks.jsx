import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  FiPlus, FiSearch, FiRefreshCw, FiEdit2, FiEye, FiClock,
  FiCalendar, FiCheckCircle, FiLayers, FiMessageSquare, FiGlobe,
  FiUsers, FiAlertCircle
} from 'react-icons/fi';
import { FaCoins } from 'react-icons/fa6';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { getApiBase, teamLeadGet } from '../utils/teamLeadApi';
import TeamTaskFormModal from '../components/TeamTaskFormModal';
import TeamTaskDrawer from '../components/TeamTaskDrawer';

const STATUS_TABS = [
  { id: 'all', label: 'All Tasks', key: 'all' },
  { id: 'To-Do', label: 'To-Do', key: 'todo' },
  { id: 'In Progress', label: 'In Progress', key: 'in_progress' },
  { id: 'In Review', label: 'In Review (QA)', key: 'in_review' },
  { id: 'Completed', label: 'Completed', key: 'completed' },
  { id: 'Rejected', label: 'Rejected', key: 'rejected' },
];

const STATUS_PILL = {
  'To-Do': 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  'In Progress': 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  'In Review': 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  'Completed': 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  'Rejected': 'bg-rose-500/20 text-rose-300 border-rose-500/30',
  'Unassigned': 'bg-amber-500/20 text-amber-300 border-amber-500/30',
};

const PRIORITY_PILL = {
  Low: 'text-slate-400 bg-slate-500/10 border-slate-500/20',
  Medium: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
  High: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  Urgent: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
  Critical: 'text-rose-400 bg-rose-500/15 border-rose-500/30',
};

const formatSecs = (sec) => {
  const s = parseInt(sec, 10) || 0;
  if (s <= 0) return '0m';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

export default function TeamTasks() {
  const { currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const API_BASE = getApiBase();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [counts, setCounts] = useState({ all: 0, todo: 0, in_progress: 0, in_review: 0, completed: 0, rejected: 0 });

  const [statusFilter, setStatusFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [preselectedMemberId, setPreselectedMemberId] = useState(null);
  const [drawerTask, setDrawerTask] = useState(null);

  const loadData = useCallback(async (silent = false) => {
    if (!currentUser?.id) return;
    if (silent) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await teamLeadGet('api/reviewer/get_team_tasks.php');
      if (res.data?.status === 'success') {
        setTasks(res.data.tasks || []);
        setTeamMembers(res.data.team || []);
        setCounts(res.data.counts || {});
      } else {
        toast.error(res.data?.message || 'Failed to load team tasks.');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not load team tasks.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  // Support /team-tasks?assignTo=<user_id> shortcut from TeamList
  useEffect(() => {
    const assignTo = searchParams.get('assignTo');
    if (assignTo && teamMembers.length > 0) {
      setEditingTask(null);
      setPreselectedMemberId(assignTo);
      setFormModalOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('assignTo');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, teamMembers.length]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (memberFilter !== 'all' && String(t.user_id) !== String(memberFilter)) return false;
      if (priorityFilter !== 'all' && (t.priority || 'Medium') !== priorityFilter) return false;
      if (q) {
        const hay = `${t.title || ''} ${t.description || ''} ${t.staff_name || ''} ${t.category || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, statusFilter, memberFilter, priorityFilter, search]);

  const openCreateForMember = (uid = null) => {
    setEditingTask(null);
    setPreselectedMemberId(uid);
    setFormModalOpen(true);
  };

  const openEditModal = (t) => {
    setPreselectedMemberId(null);
    setEditingTask(t);
    setFormModalOpen(true);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <FiLayers className="text-brand-400" /> Team Task Hub
          </h1>
          <p className="text-white/50 text-xs sm:text-sm mt-1">
            Assign tasks to your {teamMembers.length} team member{teamMembers.length !== 1 ? 's' : ''}, track active progress, edit briefs &amp; review deliveries.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white/80 flex items-center gap-1.5 cursor-pointer"
          >
            <FiRefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => openCreateForMember(memberFilter !== 'all' ? memberFilter : null)}
            disabled={teamMembers.length === 0}
            className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-extrabold shadow-lg shadow-brand-500/25 flex items-center gap-2 cursor-pointer disabled:opacity-40"
          >
            <FiPlus size={15} />
            <span>Assign New Task</span>
          </button>
        </div>
      </div>

      {/* Team Member Quick Load Strip */}
      {teamMembers.length > 0 && (
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1 custom-scrollbar">
          <button
            type="button"
            onClick={() => setMemberFilter('all')}
            className={`px-3 py-2 rounded-xl border text-xs font-bold shrink-0 cursor-pointer transition ${
              memberFilter === 'all'
                ? 'bg-brand-600 text-white border-brand-500 shadow-sm'
                : 'glass text-white/70 border-white/10 hover:border-white/20'
            }`}
          >
            <span className="flex items-center gap-1.5"><FiUsers size={13} /> All Team ({teamMembers.length})</span>
          </button>
          {teamMembers.map((m) => {
            const isSel = String(memberFilter) === String(m.user_id);
            const avatar = m.profile_picture
              ? (m.profile_picture.startsWith('http') ? m.profile_picture : `${API_BASE}${m.profile_picture.replace(/^\/+/, '')}`)
              : null;
            return (
              <div
                key={m.user_id}
                onClick={() => setMemberFilter(isSel ? 'all' : String(m.user_id))}
                className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border shrink-0 cursor-pointer transition ${
                  isSel
                    ? 'bg-brand-600/25 border-brand-500 text-white'
                    : 'glass border-white/10 text-white/80 hover:border-white/25'
                }`}
              >
                <div className="w-7 h-7 rounded-full overflow-hidden bg-white/10 flex items-center justify-center text-xs font-bold shrink-0">
                  {avatar ? <img src={avatar} alt={m.name} className="w-full h-full object-cover" /> : m.name?.[0]}
                </div>
                <div className="text-left">
                  <div className="text-xs font-bold leading-tight">{m.name}</div>
                  <div className="text-[10px] text-white/50">{m.live_status} • {m.active_tasks_count} active</div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openCreateForMember(m.user_id);
                  }}
                  title={`Assign task to ${m.name}`}
                  className="p-1 rounded-lg bg-brand-500/20 hover:bg-brand-500 text-brand-400 hover:text-white transition cursor-pointer"
                >
                  <FiPlus size={12} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="glass p-3.5 rounded-2xl border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'bg-white/5 text-white/60 hover:text-white hover:bg-white/10'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-white/5 text-white/50'}`}>
                  {counts[tab.key] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative sm:col-span-2">
            <FiSearch size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search task title, instructions, category, member..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
            />
          </div>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
          >
            <option value="all">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="Urgent">Urgent</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>
      </div>

      {/* Tasks List */}
      {teamMembers.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center border border-white/10">
          <FiAlertCircle size={36} className="mx-auto text-white/25 mb-3" />
          <p className="text-white/70 font-bold text-sm">No team members assigned to you yet.</p>
          <p className="text-white/40 text-xs mt-1">Ask Admin to assign staff to your team from Reviewer Directory.</p>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center border border-white/10">
          <FiLayers size={34} className="mx-auto text-white/20 mb-3" />
          <p className="text-white/60 font-semibold text-sm">No tasks match the current filters.</p>
          <button
            type="button"
            onClick={() => openCreateForMember(memberFilter !== 'all' ? memberFilter : null)}
            className="mt-4 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FiPlus size={14} /> Assign First Task
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredTasks.map((t) => {
            const checklistDone = Array.isArray(t.checklists)
              ? t.checklists.filter(c => c && (c.completed || c.done || c.checked)).length
              : 0;
            const checklistTotal = Array.isArray(t.checklists) ? t.checklists.length : 0;

            return (
              <div
                key={t.task_id}
                className="glass-card rounded-2xl p-4 border border-white/10 hover:border-brand-500/40 transition flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_PILL[t.status] || STATUS_PILL['To-Do']}`}>
                        {t.status}
                      </span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${PRIORITY_PILL[t.priority || 'Medium'] || PRIORITY_PILL.Medium}`}>
                        {t.priority || 'Medium'}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-amber-400 flex items-center gap-1 shrink-0">
                      <FaCoins size={11} /> {t.credit || 5}
                    </span>
                  </div>

                  <div
                    onClick={() => setDrawerTask(t)}
                    className="cursor-pointer group"
                  >
                    <h3 className="text-sm font-extrabold text-white group-hover:text-brand-400 transition line-clamp-2 leading-snug">
                      {t.title}
                    </h3>
                    {t.category && (
                      <p className="text-[11px] text-white/45 mt-0.5 truncate">{t.category}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/55">
                    <span className="font-semibold text-white/80">{t.staff_name}</span>
                    {t.deadline && (
                      <span className="flex items-center gap-1">
                        • <FiCalendar size={11} /> {t.deadline}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      • <FiClock size={11} /> {formatSecs(t.total_time_spent)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-white/50">
                    {checklistTotal > 0 && (
                      <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10">
                        Checklist: {checklistDone}/{checklistTotal}
                      </span>
                    )}
                    {t.comments_count > 0 && (
                      <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 flex items-center gap-1">
                        <FiMessageSquare size={10} /> {t.comments_count}
                      </span>
                    )}
                    {t.marketplace_summary?.total > 0 && (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 flex items-center gap-1">
                        <FiGlobe size={10} /> {t.marketplace_summary.approved}/{t.marketplace_summary.total} Market
                      </span>
                    )}
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setDrawerTask(t)}
                    className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white/80 flex items-center gap-1.5 cursor-pointer"
                  >
                    <FiEye size={12} /> Details
                  </button>

                  <div className="flex items-center gap-1.5">
                    {t.can_edit && (
                      <button
                        type="button"
                        onClick={() => openEditModal(t)}
                        className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-bold text-amber-300 flex items-center gap-1 cursor-pointer"
                      >
                        <FiEdit2 size={12} /> Edit
                      </button>
                    )}
                    {t.status === 'In Review' && (
                      <button
                        type="button"
                        onClick={() => navigate(`/pending?taskId=${t.task_id}`)}
                        className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-extrabold flex items-center gap-1 shadow-sm cursor-pointer"
                      >
                        <FiCheckCircle size={12} /> Review
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Assign / Edit Modal */}
      <TeamTaskFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        teamMembers={teamMembers}
        initialTask={editingTask}
        preselectedUserId={preselectedMemberId}
        onSuccess={() => loadData(true)}
      />

      {/* Detail / Comments / Marketplace Drawer */}
      <TeamTaskDrawer
        task={drawerTask}
        isOpen={Boolean(drawerTask)}
        onClose={() => setDrawerTask(null)}
        currentUser={currentUser}
        onEditTask={openEditModal}
      />
    </div>
  );
}
