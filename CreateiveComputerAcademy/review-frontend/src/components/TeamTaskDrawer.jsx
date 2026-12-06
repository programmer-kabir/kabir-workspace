import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  FiX, FiEdit2, FiClock, FiCalendar, FiMessageSquare, FiSend,
  FiPackage, FiCheckSquare, FiExternalLink, FiGlobe, FiStar, FiUser, FiCheckCircle, FiImage, FiDownload
} from 'react-icons/fi';
import { HiSparkles } from 'react-icons/hi';
import { toast } from 'sonner';
import TaskDeliverablesViewer from './TaskDeliverablesViewer';
import MarketplaceSubmissions from './MarketplaceSubmissions';
import TaskTimeline from './TaskTimeline';
import TaskCreditsTab from './TaskCreditsTab';
import AgenticBlueprintViewer from './AgenticBlueprintViewer';
import { downloadFile } from '../utils/fileDownloader';
import { getApiBase } from '../utils/teamLeadApi';

const toAssetUrl = (path, base) => {
  if (!path || typeof path !== 'string') return '';
  const trimmed = path.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `${base}${trimmed.replace(/^\/+/, '')}`;
};

const STATUS_BADGE = {
  'To-Do': 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  'In Progress': 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  'In Review': 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  'Completed': 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  'Rejected': 'bg-rose-500/20 text-rose-300 border-rose-500/30',
  'Unassigned': 'bg-amber-500/20 text-amber-300 border-amber-500/30',
};

const formatSecs = (sec) => {
  const s = parseInt(sec, 10) || 0;
  if (s <= 0) return '0m';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

export default function TeamTaskDrawer({
  task,
  isOpen,
  onClose,
  currentUser,
  onEditTask,
  onReviewTask,
}) {
  const navigate = useNavigate();
  const API_BASE = getApiBase();
  const [activeTab, setActiveTab] = useState('overview');
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);

  const taskId = task?.task_id || task?.id;

  useEffect(() => {
    if (!isOpen || !taskId) return;
    setActiveTab('overview');
    setNewComment('');
    setLightboxImage(null);
    setLoadingComments(true);
    setLoadingLogs(true);
    axios.post(`${API_BASE}api/tasks/task_comments.php`, {
      action: 'get',
      task_id: taskId,
    })
      .then((res) => {
        if (res.data?.status === 'success') {
          setComments(res.data.comments || []);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingComments(false));

    axios.get(`${API_BASE}api/admin/tasks/get_task_logs.php?task_id=${taskId}`)
      .then((res) => {
        if (res.data?.status === 'success') setLogs(res.data.data || []);
        else setLogs([]);
      })
      .catch(() => setLogs([]))
      .finally(() => setLoadingLogs(false));
  }, [isOpen, taskId, API_BASE]);

  const handleSendComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !taskId || !currentUser?.id) return;
    setSendingComment(true);
    try {
      const res = await axios.post(`${API_BASE}api/tasks/task_comments.php`, {
        action: 'add',
        task_id: taskId,
        user_id: currentUser.id,
        comment: newComment.trim(),
      });
      if (res.data?.status === 'success') {
        setNewComment('');
        const listRes = await axios.post(`${API_BASE}api/tasks/task_comments.php`, {
          action: 'get',
          task_id: taskId,
        });
        if (listRes.data?.status === 'success') {
          setComments(listRes.data.comments || []);
        }
      } else {
        toast.error(res.data?.message || 'Could not post comment.');
      }
    } catch {
      toast.error('Failed to post comment.');
    } finally {
      setSendingComment(false);
    }
  };

  if (!isOpen || !task) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9998] bg-black/70 backdrop-blur-sm flex justify-end">
      <div className="glass-card w-full max-w-2xl h-full border-l border-white/15 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="p-5 border-b border-white/10 flex items-start justify-between gap-4 bg-white/[0.03] shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="text-xs font-mono text-white/40">#{taskId}</span>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${STATUS_BADGE[task.status] || STATUS_BADGE['To-Do']}`}>
                {task.status}
              </span>
              {task.priority && (
                <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[11px] font-semibold text-white/70">
                  {task.priority}
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-[11px] font-bold text-amber-300">
                {task.credit || 5} Credits
              </span>
            </div>
            <h2 className="text-lg font-extrabold text-white leading-snug break-words">{task.title}</h2>
            <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-white/50">
              <span className="flex items-center gap-1"><FiUser size={12} /> {task.staff_name}</span>
              {task.category && <span>• {task.category}</span>}
              {task.deadline && (
                <span className="flex items-center gap-1">
                  • <FiCalendar size={12} /> Due: {task.deadline} {task.deadline_time ? String(task.deadline_time).slice(0, 5) : ''}
                </span>
              )}
              <span className="flex items-center gap-1">• <FiClock size={12} /> Tracked: {formatSecs(task.total_time_spent)}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <FiX size={18} />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="px-5 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-white/[0.02] shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'deliverables', label: `Submissions (${task.submissions?.length || 0})` },
              { id: 'credits', label: 'Credits' },
              { id: 'comments', label: `Comments (${comments.length})` },
              { id: 'marketplace', label: `Marketplace (${task.marketplace_summary?.total || 0})` },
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

          <div className="flex items-center gap-2">
            {task.can_edit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditTask && onEditTask(task);
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <FiEdit2 size={12} /> Edit / Reassign
              </button>
            )}
            {task.status === 'In Review' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onReviewTask) onReviewTask(task);
                  else navigate(`/pending?taskId=${taskId}`);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <FiCheckCircle size={13} /> Review &amp; Deliver
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
          {activeTab === 'overview' && (
            <>
              {task.status === 'Rejected' && (task.rejection_reason || task.rejection_image) && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-rose-400 uppercase tracking-wider text-[11px]">Revision Reason</div>
                    {task.rejected_by_name && (
                      <span className="text-[11px] text-rose-300/80">Rejected by {task.rejected_by_name}</span>
                    )}
                  </div>
                  {task.rejection_reason && <p className="whitespace-pre-wrap leading-relaxed">{task.rejection_reason}</p>}
                  {task.rejection_image && (() => {
                    const rejImgUrl = toAssetUrl(task.rejection_image, API_BASE);
                    if (!rejImgUrl) return null;
                    return (
                      <div className="pt-1">
                        <img
                          src={rejImgUrl}
                          alt="Rejection Screenshot"
                          onClick={() => setLightboxImage(rejImgUrl)}
                          className="max-h-56 rounded-xl border border-rose-500/30 object-contain cursor-pointer hover:opacity-90 transition"
                        />
                      </div>
                    );
                  })()}
                </div>
              )}

              {task.status === 'Completed' && (task.review_rating || task.review_feedback || (Array.isArray(task.review_tags) && task.review_tags.length > 0)) && (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-emerald-400 font-bold">
                      <FiStar size={14} className="fill-amber-400 text-amber-400" />
                      <span>Rating: {task.review_rating || 5}/5</span>
                    </div>
                    {task.reviewed_by_name && (
                      <span className="text-white/60 text-[11px]">Approved by <strong className="text-emerald-300">{task.reviewed_by_name}</strong></span>
                    )}
                  </div>
                  {task.review_feedback && (
                    <p className="text-white/85 italic leading-relaxed">&ldquo;{task.review_feedback}&rdquo;</p>
                  )}
                  {Array.isArray(task.review_tags) && task.review_tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {task.review_tags.map((tag, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-bold">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(task.final_file_url || task.final_image_url) && (
                <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-950/40 via-indigo-950/30 to-dark-900 border border-blue-500/30 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-blue-500/20 border border-blue-500/30 text-amber-300 flex items-center justify-center">
                        <HiSparkles size={15} />
                      </span>
                      <div>
                        <div className="text-white font-black text-xs flex items-center gap-2">
                          Reviewer Corrected Stock Version
                          <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[9px] font-bold">
                            Stock-Ready
                          </span>
                        </div>
                        <p className="text-white/45 text-[10px]">Corrected by {task.reviewed_by_name || 'Reviewer'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {task.final_image_url && (
                        <button
                          type="button"
                          onClick={() => downloadFile(toAssetUrl(task.final_image_url, API_BASE), `${taskId}_preview.jpg`)}
                          className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <FiDownload size={12} /> Preview JPG
                        </button>
                      )}
                      {task.final_file_url && (
                        <button
                          type="button"
                          onClick={() => downloadFile(toAssetUrl(task.final_file_url, API_BASE))}
                          className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <FiDownload size={12} /> Final Stock File
                        </button>
                      )}
                    </div>
                  </div>
                  {task.delivery_fix_notes && (
                    <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white/80">
                      <span className="text-[10px] uppercase font-bold text-white/45 block mb-0.5">Correction Remarks</span>
                      {task.delivery_fix_notes}
                    </div>
                  )}
                  {task.final_image_url && (() => {
                    const finalImg = toAssetUrl(task.final_image_url, API_BASE);
                    if (!finalImg) return null;
                    return (
                      <img
                        src={finalImg}
                        alt="Final Stock Preview"
                        onClick={() => setLightboxImage(finalImg)}
                        className="max-h-52 rounded-xl border border-blue-500/25 object-contain cursor-pointer hover:opacity-90 transition bg-black/40"
                      />
                    );
                  })()}
                </div>
              )}

              {Array.isArray(task.blueprint_variants) && task.blueprint_variants.length > 0 ? (
                <AgenticBlueprintViewer variants={task.blueprint_variants} />
              ) : (
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white/50">Instructions &amp; Brief</h4>
                  <div className="text-sm text-white/85 whitespace-pre-wrap leading-relaxed">
                    {task.description || 'No description provided.'}
                  </div>
                </div>
              )}

              {Array.isArray(task.checklists) && task.checklists.length > 0 && (
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white/50 flex items-center gap-1.5">
                    <FiCheckSquare size={13} /> Checklists
                  </h4>
                  <ul className="space-y-1.5">
                    {task.checklists.map((c, idx) => {
                      const done = Boolean(c?.is_completed || c?.completed || c?.done || c?.checked);
                      return (
                        <li key={idx} className={`text-xs flex items-center gap-2 ${done ? 'text-emerald-400 line-through' : 'text-white/80'}`}>
                          <span>{done ? '☑' : '☐'}</span>
                          <span>{typeof c === 'string' ? c : (c.title || c.text || c.label)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {Array.isArray(task.ref_links) && task.ref_links.length > 0 && (
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white/50">Reference Links</h4>
                  <div className="space-y-1">
                    {task.ref_links.map((lnk, idx) => (
                      <a
                        key={idx}
                        href={lnk}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1.5 text-xs text-sky-400 hover:underline break-all"
                      >
                        <FiExternalLink size={12} /> {lnk}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(task.visual_image) && task.visual_image.length > 0 && (
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <FiImage size={13} /> Work Preview Images ({task.visual_image.length})
                  </h4>
                  <div className="flex flex-wrap gap-2.5">
                    {task.visual_image.map((imgUrl, idx) => {
                      const fullUrl = toAssetUrl(imgUrl, API_BASE);
                      if (!fullUrl) return null;
                      return (
                        <img
                          key={idx}
                          src={fullUrl}
                          alt={`Visual ${idx + 1}`}
                          onClick={() => setLightboxImage(fullUrl)}
                          className="w-28 h-24 rounded-xl overflow-hidden border border-white/15 object-cover cursor-pointer hover:border-emerald-400 transition"
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {Array.isArray(task.ref_image) && task.ref_image.length > 0 && (
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white/50">Reference Images ({task.ref_image.length})</h4>
                  <div className="flex flex-wrap gap-2">
                    {task.ref_image.map((imgUrl, idx) => {
                      const fullUrl = toAssetUrl(imgUrl, API_BASE);
                      if (!fullUrl) return null;
                      return (
                        <img
                          key={idx}
                          src={fullUrl}
                          alt="Reference"
                          onClick={() => setLightboxImage(fullUrl)}
                          className="w-24 h-24 rounded-xl overflow-hidden border border-white/15 object-cover cursor-pointer hover:border-brand-400 transition"
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              <TaskTimeline logs={logs} loading={loadingLogs} />
            </>
          )}

          {activeTab === 'credits' && (
            <TaskCreditsTab task={task} />
          )}

          {activeTab === 'deliverables' && (
            <div className="space-y-3">
              {task.submission_link && (
                <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 text-xs">
                  <span className="text-white/50 block mb-1">External Submission Link:</span>
                  <a href={task.submission_link} target="_blank" rel="noreferrer" className="text-brand-400 underline break-all">
                    {task.submission_link}
                  </a>
                </div>
              )}
              {Array.isArray(task.submissions) && task.submissions.length > 0 ? (
                <TaskDeliverablesViewer
                  submissions={task.submissions}
                  submissionLink={task.submission_link || ''}
                  totalTimeSpent={task.total_time_spent}
                  submittedAt={task.submitted_at}
                  onImageClick={(url) => setLightboxImage(url)}
                />
              ) : (
                <div className="p-10 text-center text-white/40 text-xs glass rounded-2xl border border-white/5">
                  <FiPackage size={28} className="mx-auto mb-2 opacity-40" />
                  No files submitted yet by staff.
                </div>
              )}
            </div>
          )}

          {activeTab === 'comments' && (
            <div className="flex flex-col h-full space-y-4">
              <div className="space-y-3">
                {loadingComments ? (
                  <p className="text-xs text-white/40 text-center py-6">Loading comments...</p>
                ) : comments.length === 0 ? (
                  <p className="text-xs text-white/40 text-center py-6 glass rounded-2xl border border-white/5">
                    No comments yet. Send instructions or feedback below.
                  </p>
                ) : (
                  comments.map((cm) => (
                    <div key={cm.id} className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-white flex items-center gap-1.5">
                          {cm.user_name}
                          <span className="px-1.5 py-0.5 rounded bg-brand-500/15 text-brand-400 uppercase text-[9px] font-black">
                            {cm.user_role || 'staff'}
                          </span>
                        </span>
                        <span className="text-white/40">{cm.created_at}</span>
                      </div>
                      <p className="text-xs text-white/85 whitespace-pre-wrap">{cm.comment}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendComment} className="flex gap-2 pt-2 border-t border-white/10">
                <input
                  type="text"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Write guidance or feedback for your team member..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
                />
                <button
                  type="submit"
                  disabled={sendingComment || !newComment.trim()}
                  className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <FiSend size={13} /> Send
                </button>
              </form>
            </div>
          )}

          {activeTab === 'marketplace' && (
            <div className="space-y-2">
              {task.status === 'Completed' ? (
                <MarketplaceSubmissions
                  taskId={taskId}
                  userId={task.user_id || task.staff_user_id}
                  employeeId={task.employee_id}
                  addedBy={currentUser?.id}
                  addedByRole={currentUser?.roles?.includes('developer') ? 'developer' : (currentUser?.roles?.[0] || 'reviewer')}
                  canManage={true}
                />
              ) : (
                <div className="p-10 text-center text-white/40 text-xs glass rounded-2xl border border-white/5">
                  <FiGlobe size={28} className="mx-auto mb-2 opacity-40" />
                  Marketplace submissions appear once the task is completed.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {lightboxImage && createPortal(
        <div
          className="fixed inset-0 z-[10000] bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-6 right-6 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <FiX size={22} />
          </button>
          <div className="max-w-5xl max-h-[90vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <img src={lightboxImage} alt="Preview" className="max-w-full max-h-[82vh] object-contain rounded-2xl border border-white/15" />
            <div className="mt-4 flex items-center gap-3">
              <a href={lightboxImage} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-2">
                <FiExternalLink size={14} /> Open in New Tab
              </a>
              <button
                type="button"
                onClick={() => downloadFile(lightboxImage)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <FiDownload size={14} /> Download Original
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>,
    document.body
  );
}
