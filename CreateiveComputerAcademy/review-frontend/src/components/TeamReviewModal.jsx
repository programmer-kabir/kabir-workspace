import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import confetti from 'canvas-confetti';
import {
  FiCheck, FiX, FiMaximize, FiMinimize, FiPackage, FiFileText, FiLink,
  FiExternalLink, FiCalendar, FiClock, FiImage, FiDownload, FiSend,
  FiStar, FiTag, FiCheckSquare, FiCode, FiCopy
} from 'react-icons/fi';
import { FaCoins } from 'react-icons/fa6';
import { HiSparkles } from 'react-icons/hi';
import { toast } from 'sonner';
import TaskDeliverablesViewer from './TaskDeliverablesViewer';
import TaskCreditsTab from './TaskCreditsTab';
import TaskTimeline from './TaskTimeline';
import AgenticBlueprintViewer from './AgenticBlueprintViewer';
import ApprovalRatingModal from './ApprovalRatingModal';
import { downloadFile } from '../utils/fileDownloader';
import { getApiBase } from '../utils/teamLeadApi';

const DELIVERY_STAR_LABELS = {
  1: { label: 'Needs Improvement' },
  2: { label: 'Below Average' },
  3: { label: 'Good' },
  4: { label: 'Very Good' },
  5: { label: 'Outstanding!' },
};

const DELIVERY_SUGGESTED_TAGS = [
  '⚡ Fast Delivery',
  '🎯 High Accuracy',
  '🎨 Creative Design',
  '🧹 Clean Layers & Files',
  '💡 Followed Instructions',
  '✨ Great Typography',
  '🔥 Pixel Perfect',
];

const SMART_MACROS = [
  { icon: '📐', label: 'Wrong Dimensions / Size', text: 'Dimensions or aspect ratio does not match the project requirements. Please adjust to the specified dimensions.' },
  { icon: '🎨', label: 'Color / Palette Mismatch', text: 'Colors do not follow the brand guidelines or provided color palette. Please update color scheme.' },
  { icon: '🔤', label: 'Typography / Font Issue', text: 'Font family, hierarchy, or typography formatting needs correction. Please refer to the design brief.' },
  { icon: '🔍', label: 'Low Resolution / Blurry', text: 'Images or export quality is low resolution/blurry. Please re-export at 300 DPI / high resolution.' },
  { icon: '🧹', label: 'Messy Layers / Assets', text: 'File organization and layer structure needs cleanup. Please name and group layers properly.' },
  { icon: '📋', label: 'Incomplete Checklist', text: 'Not all requirements from the brief/checklist have been met. Please review the checklist items.' },
  { icon: '⚠️', label: 'Spelling / Content Error', text: 'There are typos or grammatical errors in the text content. Please proofread and correct.' },
  { icon: '📦', label: 'Missing Deliverables', text: 'Required source files or export formats are missing. Please attach all required deliverables.' },
  { icon: '↔️', label: 'Alignment / Spacing Issue', text: 'Elements are not properly aligned or spacing is inconsistent. Please adjust alignment, margins, spacing, and positioning for a clean and balanced layout.' },
];

const isColorHex = (str) => typeof str === 'string' && /^#([0-9A-F]{3}){1,2}$/i.test(str);

const toAssetUrl = (path, base) => {
  if (!path || typeof path !== 'string') return '';
  const trimmed = path.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${base}${trimmed.replace(/^\/+/, '')}`;
};

const parseMediaList = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((v) => typeof v === 'string' && v.trim());
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.filter((v) => typeof v === 'string' && v.trim());
        }
      } catch {
        // fallback below
      }
    }
    return [trimmed];
  }
  return [];
};

const fmtTimeSpent = (sec) => {
  const s = parseInt(sec, 10) || 0;
  if (s <= 0) return '0m';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m || 1}m`;
};

const fmtRelativeTime = (dateStr) => {
  if (!dateStr) return 'Recently';
  const ts = new Date(String(dateStr).replace(' ', 'T'));
  if (Number.isNaN(ts.getTime())) return String(dateStr);
  const diffMins = Math.floor((Date.now() - ts.getTime()) / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return ts.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const CopyButton = ({ textToCopy }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        const ta = document.createElement('textarea');
        ta.value = textToCopy;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard failures
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="p-1.5 rounded-lg bg-slate-200/60 hover:bg-slate-200 dark:bg-slate-700/50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors flex items-center gap-1 text-xs font-semibold cursor-pointer"
    >
      {copied ? <FiCheck size={13} className="text-emerald-500" /> : <FiCopy size={13} />}
      <span>{copied ? 'Copied!' : 'Copy'}</span>
    </button>
  );
};

const DynamicJsonViewer = React.memo(({ data, level = 0 }) => {
  if (data === null) return <span className="text-slate-400 italic text-sm">null</span>;
  if (typeof data === 'boolean') {
    return (
      <span className={`text-sm font-semibold ${data ? 'text-emerald-500' : 'text-rose-500'}`}>
        {data ? 'True' : 'False'}
      </span>
    );
  }
  if (typeof data === 'number') return <span className="text-blue-400 font-medium text-sm">{data}</span>;
  if (typeof data === 'string') {
    if (isColorHex(data)) {
      return (
        <span className="inline-flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-sm font-mono">
          <span className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0" style={{ backgroundColor: data }} />
          {data}
        </span>
      );
    }
    return <span className="text-slate-700 dark:text-slate-300 text-sm leading-relaxed">{data}</span>;
  }
  if (Array.isArray(data)) {
    return (
      <ul className="flex flex-col gap-1.5 mt-1 list-disc list-inside pl-1">
        {data.map((item, idx) => (
          <li key={idx} className="text-sm">
            <DynamicJsonViewer data={item} level={level + 1} />
          </li>
        ))}
      </ul>
    );
  }
  if (typeof data === 'object') {
    return (
      <div className={`flex flex-col ${level > 0 ? 'gap-2.5 pl-3 border-l border-slate-200 dark:border-slate-800' : 'gap-3'}`}>
        {Object.entries(data).map(([key, val]) => {
          const isComplex = typeof val === 'object' && val !== null;
          return (
            <div key={key} className={`flex ${isComplex ? 'flex-col' : 'items-start gap-3'}`}>
              <span className={`text-xs font-bold text-slate-500 dark:text-slate-400 capitalize shrink-0 ${!isComplex ? 'w-1/3 min-w-[110px] max-w-[150px] pt-0.5' : 'mb-0.5'}`}>
                {key.replace(/_/g, ' ')}
              </span>
              <div className={isComplex ? 'w-full' : 'flex-1 break-words'}>
                <DynamicJsonViewer data={val} level={level + 1} />
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  return null;
});

const DescriptionRenderer = React.memo(({ htmlContent }) => {
  let jsonData = null;
  let plainText = '';
  const raw = htmlContent || '';

  try {
    const temp = document.createElement('div');
    temp.innerHTML = raw;
    plainText = (temp.textContent || temp.innerText || '').replace(/\u00A0/g, ' ').trim();
    const firstBrace = plainText.indexOf('{');
    const lastBrace = plainText.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const candidate = plainText.slice(firstBrace, lastBrace + 1);
      jsonData = JSON.parse(candidate);
    }
  } catch {
    jsonData = null;
  }

  if (jsonData) {
    return (
      <div className="bg-slate-50 dark:bg-white/[0.03] p-4 rounded-2xl border border-slate-200 dark:border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-[11px] font-black text-brand-500 dark:text-brand-400 uppercase tracking-widest flex items-center gap-1.5">
            <FiCode size={14} /> Structured Specifications
          </h4>
          <CopyButton textToCopy={plainText} />
        </div>
        <DynamicJsonViewer data={jsonData} />
      </div>
    );
  }

  return (
    <div
      className="text-slate-700 dark:text-white/80 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10"
      dangerouslySetInnerHTML={{ __html: raw || '<p class="italic opacity-40">No description provided.</p>' }}
    />
  );
});

export default function TeamReviewModal({
  task,
  isOpen,
  onClose,
  currentUser,
  reviewQueue = [],
  onSelectTask,
  onTaskUpdated,
}) {
  const API_BASE = getApiBase();

  const [zenMode, setZenMode] = useState(false);
  const [modalTab, setModalTab] = useState('submission');
  const [selectedImage, setSelectedImage] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const [systemSettings, setSystemSettings] = useState({
    reviewer_delivery_bonus: 5,
    reviewer_approval_credit: 2,
    reviewer_rejection_credit: 1,
    staff_rejection_penalty: 1,
  });

  // Sub-modals
  const [ratingModalTask, setRatingModalTask] = useState(null);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectComment, setRejectComment] = useState('');
  const [rejectScreenshot, setRejectScreenshot] = useState(null);
  const [rejectScreenshotPreview, setRejectScreenshotPreview] = useState(null);
  const [isDraggingReject, setIsDraggingReject] = useState(false);

  const [deliveryModalOpen, setDeliveryModalOpen] = useState(false);
  const [finalFile, setFinalFile] = useState(null);
  const [finalFileLink, setFinalFileLink] = useState('');
  const [finalImage, setFinalImage] = useState(null);
  const [finalImagePreview, setFinalImagePreview] = useState(null);
  const [fixNotes, setFixNotes] = useState('');
  const [deliveryRating, setDeliveryRating] = useState(5);
  const [deliveryHoverRating, setDeliveryHoverRating] = useState(0);
  const [deliveryIncludeRating, setDeliveryIncludeRating] = useState(true);
  const [deliverySelectedTags, setDeliverySelectedTags] = useState(['⚡ Fast Delivery', '🎯 High Accuracy']);
  const [deliveryProgress, setDeliveryProgress] = useState(0);
  const [isSubmittingDelivery, setIsSubmittingDelivery] = useState(false);
  const [isDraggingFinal, setIsDraggingFinal] = useState(false);

  const taskId = task?.task_id || task?.id;

  // Load dynamic credit rules once
  useEffect(() => {
    if (!isOpen) return;
    axios.get(`${API_BASE}api/settings/get_system_settings.php`)
      .then((res) => {
        if (res.data?.status === 'success' && res.data.settings) {
          setSystemSettings((prev) => ({ ...prev, ...res.data.settings }));
        }
      })
      .catch(() => {});
  }, [isOpen, API_BASE]);

  // Reset tab & fetch timeline logs when active task changes
  useEffect(() => {
    if (!isOpen || !taskId) return;
    setModalTab('submission');
    setLoadingLogs(true);
    axios.get(`${API_BASE}api/admin/tasks/get_task_logs.php?task_id=${taskId}`)
      .then((res) => {
        if (res.data?.status === 'success') {
          setLogs(res.data.data || []);
        } else {
          setLogs([]);
        }
      })
      .catch(() => setLogs([]))
      .finally(() => setLoadingLogs(false));
  }, [isOpen, taskId, API_BASE]);

  const advanceOrClose = useCallback((processedTaskId) => {
    const remaining = (reviewQueue || []).filter((t) => (t.task_id || t.id) !== processedTaskId);
    if (remaining.length > 0 && onSelectTask) {
      const idx = (reviewQueue || []).findIndex((t) => (t.task_id || t.id) === processedTaskId);
      const next = idx !== -1 && idx < remaining.length ? remaining[idx] : remaining[0];
      onSelectTask(next);
    } else {
      onClose();
    }
  }, [reviewQueue, onSelectTask, onClose]);

  // Keyboard Escape + Image Paste support
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (selectedImage) setSelectedImage(null);
      else if (ratingModalTask) setRatingModalTask(null);
      else if (rejectModalOpen) setRejectModalOpen(false);
      else if (deliveryModalOpen && !isSubmittingDelivery) setDeliveryModalOpen(false);
      else onClose();
    };

    const handlePaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (!file) continue;
          if (deliveryModalOpen) {
            setFinalImage(file);
            setFinalImagePreview(URL.createObjectURL(file));
            e.preventDefault();
            break;
          } else if (rejectModalOpen) {
            setRejectScreenshot(file);
            setRejectScreenshotPreview(URL.createObjectURL(file));
            e.preventDefault();
            break;
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('paste', handlePaste);
    };
  }, [isOpen, selectedImage, ratingModalTask, rejectModalOpen, deliveryModalOpen, isSubmittingDelivery, onClose]);

  const handleApproveConfirm = async (ratingData) => {
    if (!taskId || !currentUser?.id) return;
    setActionBusy(true);
    try {
      const payload = {
        task_id: taskId,
        status: 'Completed',
        changed_by: currentUser.id,
        ...(ratingData?.rating ? { rating: ratingData.rating } : {}),
        ...(ratingData?.feedback_notes ? { feedback_notes: ratingData.feedback_notes } : {}),
        ...(ratingData?.tags ? { tags: ratingData.tags } : {}),
        ...(ratingData?.reward_credit ? { reward_credit: ratingData.reward_credit } : {}),
      };
      const res = await axios.post(`${API_BASE}api/reviewer/update_task_status.php`, payload);
      if (res.data?.status === 'success') {
        toast.success(`Task #${taskId} approved & rated!`);
        window.dispatchEvent(new Event('credit-updated'));
        onTaskUpdated && onTaskUpdated(taskId, 'Completed');
        advanceOrClose(taskId);
      } else {
        toast.error(res.data?.message || 'Failed to approve task.');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Error approving task.');
    } finally {
      setActionBusy(false);
    }
  };

  const openRejectModal = () => {
    setRejectComment('');
    setRejectScreenshot(null);
    setRejectScreenshotPreview(null);
    setRejectModalOpen(true);
  };

  const handleSubmitRejection = async () => {
    if (!taskId || !currentUser?.id || !rejectComment.trim()) return;
    setActionBusy(true);
    setRejectModalOpen(false);
    try {
      const fd = new FormData();
      fd.append('task_id', taskId);
      fd.append('status', 'Rejected');
      fd.append('changed_by', currentUser.id);
      fd.append('rejection_reason', rejectComment.trim());
      if (rejectScreenshot) {
        fd.append('rejection_image', rejectScreenshot);
      }
      const res = await axios.post(`${API_BASE}api/reviewer/update_task_status.php`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.status === 'success') {
        toast.success(`Revision requested for Task #${taskId}.`);
        window.dispatchEvent(new Event('credit-updated'));
        onTaskUpdated && onTaskUpdated(taskId, 'Rejected');
        advanceOrClose(taskId);
      } else {
        toast.error(res.data?.message || 'Failed to reject task.');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Error submitting rejection.');
    } finally {
      setActionBusy(false);
    }
  };

  const openFinalDeliveryModal = () => {
    setFinalFile(null);
    setFinalFileLink('');
    setFinalImage(null);
    setFinalImagePreview(null);
    setFixNotes('');
    setDeliveryRating(5);
    setDeliveryHoverRating(0);
    setDeliveryIncludeRating(true);
    setDeliverySelectedTags(['⚡ Fast Delivery', '🎯 High Accuracy']);
    setDeliveryProgress(0);
    setDeliveryModalOpen(true);
  };

  const handleSubmitFinalDelivery = async () => {
    if (!taskId || !currentUser?.id) return;
    if (!finalFile && !finalFileLink && !finalImage) {
      toast.error('Please provide the corrected final file (upload or link) or preview image.');
      return;
    }

    setIsSubmittingDelivery(true);
    setDeliveryProgress(5);
    try {
      const fd = new FormData();
      fd.append('task_id', taskId);
      fd.append('reviewer_id', currentUser.id);
      fd.append('fix_notes', fixNotes);
      fd.append('source_type', 'reviewer_corrected');

      const rewardCredit = task.category_credit || task.credit || task.custom_credit || null;
      if (rewardCredit) fd.append('reward_credit', rewardCredit);

      if (deliveryIncludeRating && deliveryRating > 0) {
        fd.append('rating', deliveryRating);
        fd.append('feedback_notes', fixNotes);
        if (deliverySelectedTags.length > 0) {
          fd.append('tags', JSON.stringify(deliverySelectedTags));
        }
      }
      if (finalFile) fd.append('final_file', finalFile);
      else if (finalFileLink) fd.append('final_file_link', finalFileLink);
      if (finalImage) fd.append('final_image', finalImage);

      const res = await axios.post(`${API_BASE}api/reviewer/submit_final_delivery.php`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setDeliveryProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      });

      if (res.data?.status === 'success') {
        try {
          confetti({
            particleCount: 130,
            spread: 80,
            origin: { y: 0.6 },
            colors: ['#38bdf8', '#3b82f6', '#10b981', '#fbbf24', '#a855f7'],
          });
        } catch {
          // ignore confetti errors
        }
        toast.success(`Final corrected version delivered for Task #${taskId}!`);
        window.dispatchEvent(new Event('credit-updated'));
        setDeliveryModalOpen(false);
        onTaskUpdated && onTaskUpdated(taskId, 'Completed');
        advanceOrClose(taskId);
      } else {
        toast.error(res.data?.message || 'Failed to submit final stock delivery.');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Error submitting final delivery.');
    } finally {
      setIsSubmittingDelivery(false);
      setDeliveryProgress(0);
    }
  };

  if (!isOpen || !task) return null;

  const avatarUrl = toAssetUrl(task.staff_avatar, API_BASE);
  const visualImages = parseMediaList(task.visual_image).map((u) => toAssetUrl(u, API_BASE)).filter(Boolean);
  const refImages = parseMediaList(task.ref_image).map((u) => toAssetUrl(u, API_BASE)).filter(Boolean);
  const refLinks = parseMediaList(task.ref_links);
  const checklists = Array.isArray(task.checklists) ? task.checklists : [];

  return (
    <>
      {createPortal(
        <div className={`fixed inset-0 z-[100] flex items-center justify-center animate-fade-in ${zenMode ? 'p-0' : 'p-3 sm:p-5 lg:p-6'}`}>
          <div
            className={`fixed inset-0 transition-colors duration-300 ${zenMode ? 'bg-dark-950' : 'bg-black/75 backdrop-blur-md'}`}
            onClick={onClose}
          />

          <div className={`relative z-10 glass border border-white/10 flex flex-col overflow-hidden shadow-2xl ${zenMode ? 'w-screen h-screen rounded-none border-0' : 'rounded-3xl w-full max-w-[1480px] h-[92vh] max-h-[92vh]'}`}>
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between gap-4 bg-dark-900/60 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-white/10 overflow-hidden shrink-0 border border-white/10">
                  {avatarUrl ? (
                    <img src={avatarUrl} className="w-full h-full object-cover" alt="" />
                  ) : (
                    <span className="w-full h-full flex items-center justify-center text-sm font-bold text-white/60">
                      {task.staff_name?.[0]}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-white font-bold text-sm truncate">{task.staff_name}</h2>
                    <span className="text-[10px] font-mono text-white/40">#{taskId}</span>
                  </div>
                  <p className="text-white/45 text-[11px] truncate">
                    {task.department_name || 'Design Team'} • Submitted {fmtRelativeTime(task.submitted_at)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {(Number(task.is_self_created) === 1 || task.is_self_created === true) && (
                  <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full border text-[10px] font-bold text-rose-400 border-rose-500/30 bg-rose-500/10 items-center gap-1">
                    <HiSparkles size={12} className="text-amber-400" /> Self-Initiative
                  </span>
                )}
                {task.priority && (
                  <span className="px-2.5 py-0.5 rounded-full border border-white/15 bg-white/5 text-[10px] font-bold text-white/80">
                    {task.priority}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setZenMode((z) => !z)}
                  className="text-white/50 hover:text-brand-400 p-1.5 rounded-lg hover:bg-brand-500/10 transition cursor-pointer"
                  title="Toggle Zen Mode"
                >
                  {zenMode ? <FiMinimize size={17} /> : <FiMaximize size={17} />}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-white/50 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
                >
                  <FiX size={19} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto p-5 lg:p-7 space-y-6 overscroll-contain custom-scrollbar">
              <div className="space-y-4">
                <h1 className="text-white font-black text-lg sm:text-xl leading-snug">{task.title}</h1>

                {/* Tabs & Credit Rewards */}
                <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setModalTab('submission')}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${modalTab === 'submission'
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/25'
                        : 'bg-white/5 text-white/70 hover:bg-white/10 border border-white/10'
                        }`}
                    >
                      <FiPackage size={14} />
                      <span>Submitted Deliverables</span>
                      {(task.submissions?.length || 0) > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white/20">
                          {task.submissions.length}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setModalTab('instructions')}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${modalTab === 'instructions'
                        ? 'bg-brand-600 text-white shadow-md shadow-brand-500/25'
                        : 'bg-white/5 text-white/70 hover:bg-white/10 border border-white/10'
                        }`}
                    >
                      <FiFileText size={14} />
                      <span>Task Brief &amp; Instructions</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setModalTab('credits')}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${modalTab === 'credits'
                        ? 'bg-amber-600 text-white shadow-md shadow-amber-500/25'
                        : 'bg-white/5 text-white/70 hover:bg-white/10 border border-white/10'
                        }`}
                    >
                      <FaCoins size={14} />
                      <span>Credits &amp; Rewards</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setModalTab('credits')}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold text-xs cursor-pointer"
                    >
                      <FaCoins size={13} className="text-amber-400" />
                      <span>Reviewer: +{systemSettings.reviewer_approval_credit || 2}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalTab('credits')}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold text-xs cursor-pointer"
                    >
                      <span>Staff: +{task.credit || task.category_credit || 5} Credits</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
                {/* Left 2 Columns */}
                <div className="lg:col-span-2 space-y-6">
                  {modalTab === 'submission' && (
                    <div className="space-y-6">
                      <TaskDeliverablesViewer
                        submissions={task.submissions || []}
                        submissionLink={task.submission_link}
                        totalTimeSpent={task.total_time_spent}
                        submittedAt={task.submitted_at}
                        onImageClick={(url) => setSelectedImage(url)}
                      />

                      {visualImages.length > 0 && (
                        <div className="space-y-2 p-4 rounded-2xl bg-white/[0.03] border border-white/10">
                          <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
                            <FiImage size={14} /> Work Preview Images ({visualImages.length})
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {visualImages.map((imgUrl, idx) => (
                              <div key={idx} className="relative rounded-2xl overflow-hidden border border-white/15 bg-black/40 aspect-video group">
                                <img
                                  src={imgUrl}
                                  alt={`Work preview ${idx + 1}`}
                                  onClick={() => setSelectedImage(imgUrl)}
                                  className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform"
                                />
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); downloadFile(imgUrl); }}
                                  className="absolute top-2 right-2 p-2 rounded-xl bg-black/75 hover:bg-emerald-600 text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                                  title="Download Original"
                                >
                                  <FiDownload size={13} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {modalTab === 'credits' && (
                    <TaskCreditsTab task={task} />
                  )}

                  {modalTab === 'instructions' && (
                    <div className="space-y-6">
                      {task.submission_link && (
                        <div className="bg-emerald-500/10 border border-emerald-500/25 p-4 rounded-2xl flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Submission Folder / Cloud Link</h4>
                            <a href={task.submission_link} target="_blank" rel="noreferrer" className="text-xs text-white/80 hover:underline truncate block mt-0.5 font-mono">
                              {task.submission_link}
                            </a>
                          </div>
                          <a href={task.submission_link} target="_blank" rel="noreferrer" className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300 shrink-0">
                            <FiExternalLink size={15} />
                          </a>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="bg-white/[0.03] border border-white/10 p-4 rounded-2xl">
                          <p className="text-[11px] font-bold text-white/45 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                            <FiCalendar className="text-blue-400" /> Assigned Date
                          </p>
                          <p className="font-semibold text-white text-sm">
                            {new Date(task.assign_date || task.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </p>
                        </div>
                        <div className="bg-white/[0.03] border border-white/10 p-4 rounded-2xl">
                          <p className="text-[11px] font-bold text-white/45 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                            <FiClock className="text-amber-400" /> Deadline
                          </p>
                          <p className="font-semibold text-white text-sm">
                            {task.deadline ? new Date(task.deadline).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'No deadline'}
                            {task.deadline_time && <span className="ml-1.5 text-xs text-white/50">{String(task.deadline_time).slice(0, 5)}</span>}
                          </p>
                        </div>
                        <div className="bg-white/[0.03] border border-white/10 p-4 rounded-2xl">
                          <p className="text-[11px] font-bold text-white/45 uppercase tracking-wider mb-1 flex items-center justify-between">
                            <span className="flex items-center gap-1.5"><FiClock className="text-purple-400" /> Working Time</span>
                            {Number(task.total_time_spent) > 0 && Number(task.total_time_spent) < 120 && (
                              <span className="text-[9px] bg-amber-500/20 text-amber-300 font-bold px-1.5 py-0.5 rounded border border-amber-500/30">
                                ⚡ Fast Submit
                              </span>
                            )}
                          </p>
                          <p className="font-semibold text-white font-mono text-sm">{fmtTimeSpent(task.total_time_spent)}</p>
                        </div>
                      </div>

                      {checklists.length > 0 && (
                        <div className="space-y-2.5">
                          <h4 className="text-xs font-bold text-white/60 uppercase tracking-wider flex items-center gap-2">
                            <FiCheckSquare className="text-blue-400" size={14} /> Sub-tasks &amp; Checklist
                          </h4>
                          <div className="grid gap-2">
                            {checklists.map((cl, idx) => {
                              const done = Boolean(cl?.is_completed || cl?.completed || cl?.done || cl?.checked);
                              const label = typeof cl === 'string' ? cl : (cl.title || cl.text || cl.label || '');
                              return (
                                <div key={idx} className={`flex items-center gap-3 p-3 rounded-2xl border ${done ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300' : 'bg-white/[0.03] border-white/10 text-white/85'}`}>
                                  <span className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-white/20 bg-white/5'}`}>
                                    {done && <FiCheck size={12} />}
                                  </span>
                                  <span className={`text-xs font-medium ${done ? 'line-through opacity-60' : ''}`}>{label}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {Array.isArray(task.blueprint_variants) && task.blueprint_variants.length > 0 ? (
                        <AgenticBlueprintViewer variants={task.blueprint_variants} />
                      ) : (
                        <div className="space-y-2">
                          <h4 className="text-xs font-bold text-white/60 uppercase tracking-wider flex items-center gap-2">
                            <FiFileText className="text-blue-400" size={14} /> Task Description &amp; Specifications
                          </h4>
                          <DescriptionRenderer htmlContent={task.description} />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Right Sidebar */}
                <div className="space-y-6 border-t lg:border-t-0 lg:border-l border-white/10 pt-6 lg:pt-0 lg:pl-6">
                  {modalTab === 'submission' && checklists.length > 0 && (
                    <div>
                      <h4 className="text-white/45 text-xs font-semibold uppercase tracking-wider mb-2">Checklist Status</h4>
                      <div className="flex flex-col gap-2">
                        {checklists.map((item, idx) => {
                          const done = Boolean(item?.is_completed || item?.completed || item?.done || item?.checked);
                          const label = typeof item === 'string' ? item : (item.title || item.text || item.label || '');
                          return (
                            <div key={idx} className="flex items-center gap-2 text-xs text-white/75">
                              <input type="checkbox" checked={done} readOnly className="rounded border-white/15 bg-white/5 accent-emerald-500" />
                              <span className={done ? 'line-through text-white/40' : ''}>{label}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {refImages.length > 0 && (
                    <div>
                      <h4 className="text-white/45 text-xs font-semibold uppercase tracking-wider mb-2">Reference Images ({refImages.length})</h4>
                      <div className="grid grid-cols-2 gap-2">
                        {refImages.map((imgUrl, idx) => (
                          <img
                            key={idx}
                            src={imgUrl}
                            alt={`Ref ${idx + 1}`}
                            onClick={() => setSelectedImage(imgUrl)}
                            className="w-full h-24 object-cover rounded-xl border border-white/15 cursor-pointer hover:border-brand-400 transition"
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {refLinks.length > 0 && (
                    <div>
                      <h4 className="text-white/45 text-xs font-semibold uppercase tracking-wider mb-2">Reference Links</h4>
                      <div className="space-y-1.5">
                        {refLinks.map((lnk, idx) => (
                          <a key={idx} href={lnk} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs text-sky-400 hover:underline break-all">
                            <FiLink size={12} /> <span>{lnk}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  <TaskTimeline logs={logs} loading={loadingLogs} />
                </div>
              </div>
            </div>

            {/* Footer QA Actions */}
            <div className="p-4 sm:p-5 border-t border-white/10 bg-dark-900/90 backdrop-blur-md flex flex-wrap items-center justify-end gap-3 shrink-0">
              {actionBusy ? (
                <div className="py-2 px-6">
                  <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onClose}
                    className="py-2.5 px-5 rounded-xl border border-white/10 bg-dark-800 hover:bg-dark-700 text-white/80 text-xs font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={openRejectModal}
                    className="py-2.5 px-4 rounded-xl bg-rose-500/15 border border-rose-500/35 hover:bg-rose-500/25 text-rose-400 text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <FiX size={15} /> Reject
                  </button>
                  <button
                    type="button"
                    onClick={openFinalDeliveryModal}
                    className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer"
                  >
                    <HiSparkles size={16} className="text-amber-300" /> Upload Stock Final Version
                  </button>
                  <button
                    type="button"
                    onClick={() => setRatingModalTask(task)}
                    className="py-2.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer"
                  >
                    <FiCheck size={15} /> Rate &amp; Approve
                  </button>
                </>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Reject Modal */}
      {rejectModalOpen && createPortal(
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-md" onClick={() => setRejectModalOpen(false)} />
          <div className="relative z-10 glass rounded-3xl border border-rose-500/30 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl bg-dark-900">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-white font-extrabold text-base flex items-center gap-2">
                <FiX className="text-rose-400" size={18} /> Reject Submission
              </h3>
              <button type="button" onClick={() => setRejectModalOpen(false)} className="text-white/50 hover:text-white p-1 cursor-pointer">
                <FiX size={18} />
              </button>
            </div>

            <div>
              <label className="text-white/60 text-[11px] font-bold uppercase tracking-wider block mb-2">Smart Macros / Quick Reasons</label>
              <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
                {SMART_MACROS.map((m) => (
                  <button
                    key={m.label}
                    type="button"
                    onClick={() => setRejectComment((prev) => (prev ? `${prev}\n\n${m.text}` : m.text))}
                    className="text-[11px] font-semibold px-2.5 py-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 flex items-center gap-1 cursor-pointer"
                  >
                    <span>{m.icon}</span> {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-white/60 text-[11px] font-bold uppercase tracking-wider block mb-1.5">
                Rejection Reason <span className="text-rose-400">*</span>
              </label>
              <textarea
                value={rejectComment}
                onChange={(e) => setRejectComment(e.target.value)}
                placeholder="Describe what needs correction..."
                className="w-full h-28 bg-white/5 border border-white/10 text-white rounded-xl p-3 text-xs outline-none focus:border-rose-500 resize-none"
              />
            </div>

            <div>
              <label className="text-white/60 text-[11px] font-bold uppercase tracking-wider block mb-1.5">Screenshot (Optional)</label>
              <div
                className={`border-2 border-dashed rounded-2xl p-3 text-center transition ${isDraggingReject ? 'border-rose-500 bg-rose-500/10' : 'border-white/15 bg-white/[0.03]'}`}
                onDragOver={(e) => { e.preventDefault(); setIsDraggingReject(true); }}
                onDragLeave={(e) => { e.preventDefault(); setIsDraggingReject(false); }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingReject(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file && file.type.startsWith('image/')) {
                    setRejectScreenshot(file);
                    setRejectScreenshotPreview(URL.createObjectURL(file));
                  }
                }}
              >
                {rejectScreenshotPreview ? (
                  <div className="relative h-28">
                    <img src={rejectScreenshotPreview} alt="Screenshot" className="w-full h-full object-contain rounded-xl" />
                    <button
                      type="button"
                      onClick={() => { setRejectScreenshot(null); setRejectScreenshotPreview(null); }}
                      className="absolute top-1 right-1 p-1 bg-rose-600 text-white rounded-lg cursor-pointer"
                    >
                      <FiX size={13} />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center cursor-pointer h-20">
                    <FiImage className="text-white/40 mb-1" size={20} />
                    <span className="text-xs text-white/75 font-semibold">Click, Drop, or Ctrl+V Screenshot</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setRejectScreenshot(file);
                          setRejectScreenshotPreview(URL.createObjectURL(file));
                        }
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-white/10 bg-white/5 text-white/80 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitRejection}
                disabled={!rejectComment.trim() || actionBusy}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <FiSend size={13} /> Submit Rejection
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Final Corrected Stock Delivery Modal */}
      {deliveryModalOpen && createPortal(
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-md"
            onClick={() => { if (!isSubmittingDelivery) setDeliveryModalOpen(false); }}
          />
          <div className="relative z-10 glass rounded-3xl border border-blue-500/30 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl bg-dark-900">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <HiSparkles size={20} className="text-amber-400" />
                <div>
                  <h3 className="text-white font-black text-sm">Upload Corrected Stock Version</h3>
                  <p className="text-white/45 text-[11px]">Preserves staff submission &amp; saves final stock file</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { if (!isSubmittingDelivery) setDeliveryModalOpen(false); }}
                className="text-white/50 hover:text-white p-1 cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-white/70 uppercase tracking-wider mb-1.5">Corrected Final Source File (PSD / ZIP / AI)</label>
                <div className="border-2 border-dashed border-white/15 rounded-2xl p-3 bg-white/[0.03] flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                    <FiDownload size={15} className="text-blue-400 shrink-0" />
                    <span className="text-xs text-white/80 truncate">{finalFile ? finalFile.name : 'Click to choose Final PSD / ZIP / EPS'}</span>
                    <input
                      type="file"
                      accept=".psd,.ai,.eps,.zip,.rar,.7z,.pdf"
                      className="hidden"
                      onChange={(e) => { if (e.target.files?.[0]) setFinalFile(e.target.files[0]); }}
                    />
                  </label>
                  {finalFile && (
                    <button type="button" onClick={() => setFinalFile(null)} className="text-rose-400 p-1 cursor-pointer"><FiX size={14} /></button>
                  )}
                </div>
                <input
                  type="url"
                  placeholder="Or paste Drive / Cloud storage link..."
                  value={finalFileLink}
                  onChange={(e) => setFinalFileLink(e.target.value)}
                  className="mt-2 w-full bg-white/5 border border-white/10 text-white rounded-xl px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-white/70 uppercase tracking-wider mb-1.5">Final Preview Image (JPG/PNG)</label>
                <div
                  className={`border-2 border-dashed rounded-2xl p-3 text-center ${isDraggingFinal ? 'border-blue-500 bg-blue-500/10' : 'border-white/15 bg-white/[0.03]'}`}
                  onDragOver={(e) => { e.preventDefault(); setIsDraggingFinal(true); }}
                  onDragLeave={(e) => { e.preventDefault(); setIsDraggingFinal(false); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingFinal(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file && file.type.startsWith('image/')) {
                      setFinalImage(file);
                      setFinalImagePreview(URL.createObjectURL(file));
                    }
                  }}
                >
                  {finalImagePreview ? (
                    <div className="relative h-24">
                      <img src={finalImagePreview} alt="Final Preview" className="w-full h-full object-contain rounded-xl" />
                      <button
                        type="button"
                        onClick={() => { setFinalImage(null); setFinalImagePreview(null); }}
                        className="absolute top-1 right-1 p-1 bg-rose-600 text-white rounded-lg cursor-pointer"
                      >
                        <FiX size={13} />
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center cursor-pointer h-20">
                      <FiImage className="text-white/40 mb-1" size={18} />
                      <span className="text-xs text-white/75">Click, Drop, or Ctrl+V preview image</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setFinalImage(file);
                            setFinalImagePreview(URL.createObjectURL(file));
                          }
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-3.5 space-y-2.5">
                <label className="flex items-center justify-between cursor-pointer text-xs font-bold text-white">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={deliveryIncludeRating}
                      onChange={(e) => setDeliveryIncludeRating(e.target.checked)}
                      className="accent-indigo-500"
                    />
                    <FiStar className="text-amber-400" size={14} /> Give Staff Rating &amp; Tags
                  </span>
                  <span className="text-[11px] text-emerald-400">{deliveryIncludeRating ? `${deliveryRating} Stars` : 'Skipped'}</span>
                </label>

                {deliveryIncludeRating && (
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <div className="flex items-center justify-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setDeliveryRating(star)}
                          onMouseEnter={() => setDeliveryHoverRating(star)}
                          onMouseLeave={() => setDeliveryHoverRating(0)}
                          className="p-1 cursor-pointer"
                        >
                          <FiStar
                            size={22}
                            className={star <= (deliveryHoverRating || deliveryRating) ? 'fill-amber-400 text-amber-400' : 'text-white/25'}
                          />
                        </button>
                      ))}
                    </div>
                    <div className="text-center text-[11px] text-white/70 font-semibold">
                      {deliveryRating} / 5 • {DELIVERY_STAR_LABELS[deliveryHoverRating || deliveryRating]?.label}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {DELIVERY_SUGGESTED_TAGS.map((tag) => {
                        const sel = deliverySelectedTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => setDeliverySelectedTags((prev) => (sel ? prev.filter((t) => t !== tag) : [...prev, tag]))}
                            className={`text-[10px] px-2 py-1 rounded-lg border font-semibold cursor-pointer ${sel ? 'bg-brand-500/25 border-brand-400 text-brand-300' : 'bg-white/5 border-white/10 text-white/60'}`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <textarea
                rows={2}
                value={fixNotes}
                onChange={(e) => setFixNotes(e.target.value)}
                placeholder="Stock correction notes / feedback (optional)..."
                className="w-full bg-white/5 border border-white/10 text-white rounded-xl p-3 text-xs outline-none focus:border-blue-500 resize-none"
              />

              {isSubmittingDelivery && (
                <div className="p-3 rounded-xl bg-blue-500/15 border border-blue-500/30 text-xs text-blue-300 space-y-1.5">
                  <div className="flex justify-between font-bold">
                    <span>Uploading Final Version...</span>
                    <span>{deliveryProgress}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-blue-500 transition-all" style={{ width: `${deliveryProgress}%` }} />
                  </div>
                </div>
              )}

              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between text-xs text-amber-300">
                <span className="font-semibold flex items-center gap-1.5"><FiTag size={12} /> Super Delivery Bonus: +{systemSettings.reviewer_delivery_bonus || 5} Credits</span>
                <span className="text-[10px] font-bold uppercase">Stock Ready</span>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={isSubmittingDelivery}
                onClick={() => setDeliveryModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-white/10 bg-white/5 text-white/75 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmittingDelivery || (!finalFile && !finalFileLink && !finalImage)}
                onClick={handleSubmitFinalDelivery}
                className="flex-[1.5] py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <FiCheck size={14} />
                <span>{deliveryIncludeRating && deliveryRating > 0 ? `Submit Final & Rate (${deliveryRating} ⭐)` : 'Submit Final Stock'}</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Image Lightbox */}
      {selectedImage && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setSelectedImage(null)}
        >
          <button
            type="button"
            onClick={() => setSelectedImage(null)}
            className="absolute top-6 right-6 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <FiX size={22} />
          </button>
          <div className="max-w-5xl max-h-[90vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <img src={selectedImage} alt="Preview" className="max-w-full max-h-[82vh] object-contain rounded-2xl border border-white/15" />
            <div className="mt-4 flex items-center gap-3">
              <a href={selectedImage} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-2">
                <FiExternalLink size={14} /> Open in New Tab
              </a>
              <button
                type="button"
                onClick={() => downloadFile(selectedImage)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <FiDownload size={14} /> Download Original
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 5-Star Approval & Rating Modal */}
      <ApprovalRatingModal
        isOpen={Boolean(ratingModalTask)}
        task={ratingModalTask}
        onClose={() => setRatingModalTask(null)}
        onConfirm={handleApproveConfirm}
      />
    </>
  );
}
