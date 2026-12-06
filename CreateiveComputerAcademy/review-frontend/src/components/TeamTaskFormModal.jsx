import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import {
  FiX, FiPlus, FiTrash2, FiCalendar, FiClock, FiLink,
  FiImage, FiCheckSquare, FiLayers, FiUserCheck, FiLoader
} from 'react-icons/fi';
import { FaCoins } from 'react-icons/fa6';
import { toast } from 'sonner';
import CustomSelect from './CustomSelect';
import { getApiBase, teamLeadPost } from '../utils/teamLeadApi';

const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent', 'Critical'];

const statusBadgeStyle = (liveStatus = '') => {
  const s = liveStatus.toLowerCase();
  if (s.includes('present') || s.includes('completed')) return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
  if (s.includes('break')) return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
  if (s.includes('leave') || s.includes('holiday')) return 'bg-sky-500/15 text-sky-400 border-sky-500/30';
  if (s.includes('late')) return 'bg-orange-500/15 text-orange-400 border-orange-500/30';
  if (s.includes('absent')) return 'bg-rose-500/15 text-rose-400 border-rose-500/30';
  return 'bg-slate-500/15 text-slate-400 border-slate-500/30';
};

export default function TeamTaskFormModal({
  isOpen,
  onClose,
  teamMembers = [],
  initialTask = null,
  preselectedUserId = null,
  onSuccess,
}) {
  const isEditMode = Boolean(initialTask?.task_id || initialTask?.id);
  const API_BASE = getApiBase();

  const [categories, setCategories] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  const [assignedTo, setAssignedTo] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [childCategoryId, setChildCategoryId] = useState('');
  const [customCredit, setCustomCredit] = useState('');
  const [deadline, setDeadline] = useState('');
  const [deadlineTime, setDeadlineTime] = useState('');
  const [checklists, setChecklists] = useState([]);
  const [newChecklistText, setNewChecklistText] = useState('');
  const [refLinks, setRefLinks] = useState([]);
  const [newRefLink, setNewRefLink] = useState('');
  const [refImages, setRefImages] = useState([]);

  // Load categories once
  useEffect(() => {
    if (!isOpen) return;
    axios.get(`${API_BASE}api/categories/get_categories.php`)
      .then((res) => {
        if (res.data?.status === 'success') {
          const payload = res.data.data;
          const list =
            (Array.isArray(res.data.raw) && res.data.raw) ||
            (Array.isArray(payload?.raw) && payload.raw) ||
            (Array.isArray(payload?.tree) && payload.tree) ||
            (Array.isArray(res.data.flat) && res.data.flat) ||
            (Array.isArray(payload) && payload) ||
            (Array.isArray(res.data.categories) && res.data.categories) ||
            [];
          setCategories(list);
        }
      })
      .catch(() => {});
  }, [isOpen, API_BASE]);

  // Populate fields when modal opens
  useEffect(() => {
    if (!isOpen) return;
    if (initialTask) {
      setAssignedTo(String(initialTask.user_id || ''));
      setTitle(initialTask.title || '');
      setDescription(initialTask.description || '');
      setPriority(initialTask.priority || 'Medium');
      setCategoryId(initialTask.category_id ? String(initialTask.category_id) : '');
      setSubcategoryId(initialTask.subcategory_id ? String(initialTask.subcategory_id) : '');
      setChildCategoryId(initialTask.child_category_id ? String(initialTask.child_category_id) : '');
      setCustomCredit(initialTask.custom_credit ? String(initialTask.custom_credit) : '');
      setDeadline(initialTask.deadline || '');
      setDeadlineTime(initialTask.deadline_time ? String(initialTask.deadline_time).slice(0, 5) : '');
      setChecklists(
        Array.isArray(initialTask.checklists)
          ? initialTask.checklists.map((c, idx) => {
              const txt = typeof c === 'string' ? c : (c.title || c.text || c.label || '');
              const done = typeof c === 'object' && c !== null
                ? Boolean(c.is_completed || c.completed || c.done || c.checked)
                : false;
              return {
                id: c?.id || `chk_${idx + 1}`,
                title: txt,
                text: txt,
                is_completed: done,
                completed: done,
              };
            }).filter(c => c.text)
          : []
      );
      setRefLinks(Array.isArray(initialTask.ref_links) ? initialTask.ref_links : []);
      setRefImages(Array.isArray(initialTask.ref_image) ? initialTask.ref_image : []);
    } else {
      setAssignedTo(preselectedUserId ? String(preselectedUserId) : (teamMembers[0]?.user_id ? String(teamMembers[0].user_id) : ''));
      setTitle('');
      setDescription('');
      setPriority('Medium');
      setCategoryId('');
      setSubcategoryId('');
      setChildCategoryId('');
      setCustomCredit('');
      setDeadline(new Date().toISOString().split('T')[0]);
      setDeadlineTime('');
      setChecklists([]);
      setRefLinks([]);
      setRefImages([]);
    }
    setNewChecklistText('');
    setNewRefLink('');
  }, [isOpen, initialTask, preselectedUserId, teamMembers]);

  // Flatten helper if nested categories are returned (deduped by id+level)
  const flatCategories = useMemo(() => {
    const out = [];
    const seen = new Set();
    const walk = (list) => {
      if (!Array.isArray(list)) return;
      for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const key = `${item.level || ''}_${item.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push(item);
        }
        if (Array.isArray(item.children)) walk(item.children);
        if (Array.isArray(item.subcategories)) walk(item.subcategories);
      }
    };
    walk(categories);
    return out;
  }, [categories]);

  const mainCategories = useMemo(
    () => flatCategories.filter(c => c.level === 'category' || (!c.parent_id && c.level !== 'subcategory' && c.level !== 'child')),
    [flatCategories]
  );
  const subCategories = useMemo(
    () => flatCategories.filter(c => String(c.parent_id) === String(categoryId) && (c.level === 'subcategory' || !c.level)),
    [flatCategories, categoryId]
  );
  const childCategories = useMemo(
    () => flatCategories.filter(c =>
      (String(c.parent_id) === String(subcategoryId) && (c.level === 'child' || !c.level)) ||
      (!subcategoryId && String(c.parent_id) === String(categoryId) && c.level === 'child')
    ),
    [flatCategories, categoryId, subcategoryId]
  );

  const normalizeDefaultChecklists = (list) =>
    list.map((txt, idx) => {
      const label = typeof txt === 'string' ? txt : (txt.title || txt.text || txt.label || '');
      return {
        id: `chk_${idx + 1}`,
        title: label,
        text: label,
        is_completed: false,
        completed: false,
      };
    }).filter(c => c.text);

  // Auto-fill checklist & default credit when choosing category in Create mode
  const handleSelectMainCategory = (val) => {
    setCategoryId(String(val || ''));
    setSubcategoryId('');
    setChildCategoryId('');
    if (!isEditMode) {
      const cat = flatCategories.find(c => String(c.id) === String(val));
      if (cat && Array.isArray(cat.default_checklists) && cat.default_checklists.length > 0) {
        setChecklists(normalizeDefaultChecklists(cat.default_checklists));
      }
    }
  };

  const handleSelectSubCategory = (val) => {
    setSubcategoryId(String(val || ''));
    setChildCategoryId('');
    if (!isEditMode) {
      const cat = flatCategories.find(c => String(c.id) === String(val));
      if (cat && Array.isArray(cat.default_checklists) && cat.default_checklists.length > 0) {
        setChecklists(normalizeDefaultChecklists(cat.default_checklists));
      }
    }
  };

  const handleSelectChildCategory = (val) => {
    setChildCategoryId(String(val || ''));
    if (!isEditMode) {
      const cat = flatCategories.find(c => String(c.id) === String(val));
      if (cat && Array.isArray(cat.default_checklists) && cat.default_checklists.length > 0) {
        setChecklists(normalizeDefaultChecklists(cat.default_checklists));
      }
    }
  };

  const derivedCategoryCredit = useMemo(() => {
    const child = flatCategories.find(c => String(c.id) === String(childCategoryId));
    const sub = flatCategories.find(c => String(c.id) === String(subcategoryId));
    const main = flatCategories.find(c => String(c.id) === String(categoryId));
    return Number(child?.credit) || Number(sub?.credit) || Number(main?.credit) || 5;
  }, [flatCategories, categoryId, subcategoryId, childCategoryId]);

  const memberOptions = useMemo(() => teamMembers.map(m => ({
    value: String(m.user_id),
    label: m.name,
    subtext: `${m.designation || 'Staff'} • ${m.live_status || 'Unknown'}`,
    badge: `${m.active_tasks_count ?? 0} active`,
    member: m
  })), [teamMembers]);

  const selectedMember = useMemo(
    () => teamMembers.find(m => String(m.user_id) === String(assignedTo)) || null,
    [teamMembers, assignedTo]
  );

  const handleAddChecklist = () => {
    const t = newChecklistText.trim();
    if (!t) return;
    setChecklists(prev => [...prev, { id: `chk_${Date.now()}`, title: t, text: t, is_completed: false, completed: false }]);
    setNewChecklistText('');
  };

  const handleAddRefLink = () => {
    const l = newRefLink.trim();
    if (!l) return;
    setRefLinks(prev => [...prev, l]);
    setNewRefLink('');
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      files.forEach(f => fd.append('files[]', f));
      const res = await axios.post(`${API_BASE}api/admin/tasks/task_image_upload.php`, fd);
      const uploaded = res.data?.urls || res.data?.files || (res.data?.url ? [res.data.url] : []);
      if (Array.isArray(uploaded) && uploaded.length > 0) {
        setRefImages(prev => [...prev, ...uploaded]);
        toast.success(`${uploaded.length} reference image(s) uploaded.`);
      } else {
        toast.error(res.data?.error || res.data?.message || 'Image upload returned no URLs.');
      }
    } catch {
      toast.error('Failed to upload reference image.');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Task title is required.');
      return;
    }
    if (!assignedTo) {
      toast.error('Please select a team member.');
      return;
    }

    setSubmitting(true);
    try {
      const childObj = flatCategories.find(c => String(c.id) === String(childCategoryId));
      const subObj = flatCategories.find(c => String(c.id) === String(subcategoryId));
      const mainObj = flatCategories.find(c => String(c.id) === String(categoryId));
      const catLabel = childObj?.name || subObj?.name || mainObj?.name || 'General';

      const payload = {
        ...(isEditMode ? { task_id: initialTask.task_id || initialTask.id } : {}),
        title: title.trim(),
        description,
        assigned_to: Number(assignedTo),
        priority,
        category_id: categoryId ? Number(categoryId) : null,
        subcategory_id: subcategoryId ? Number(subcategoryId) : null,
        child_category_id: childCategoryId ? Number(childCategoryId) : null,
        category: catLabel,
        custom_credit: customCredit && Number(customCredit) > 0 ? Number(customCredit) : null,
        deadline: deadline || null,
        deadline_time: deadlineTime || null,
        checklists,
        ref_links: refLinks,
        ref_image: refImages,
      };

      const endpoint = isEditMode
        ? 'api/reviewer/edit_team_task.php'
        : 'api/reviewer/create_team_task.php';

      const res = await teamLeadPost(endpoint, payload);
      if (res.data?.status === 'success') {
        toast.success(res.data.message || (isEditMode ? 'Task updated!' : 'Task assigned!'));
        onSuccess && onSuccess();
        onClose();
      } else {
        toast.error(res.data?.message || 'Operation failed.');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Network or permission error.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="glass-card w-full max-w-3xl rounded-3xl border border-white/15 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/[0.03]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-500/20 text-brand-400 flex items-center justify-center border border-brand-500/30">
              <FiUserCheck size={19} />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">
                {isEditMode ? 'Edit Team Task' : 'Assign Task to Team Member'}
              </h2>
              <p className="text-xs text-white/50">
                {isEditMode
                  ? `Task #${initialTask.task_id || initialTask.id} • Only your assigned team members`
                  : 'Assign directly to a member of your team with instant notification'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <FiX size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto custom-scrollbar">
          {/* Team Member Picker */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-white/60 mb-1.5">
              Assign To Team Member *
            </label>
            <CustomSelect
              value={assignedTo}
              onChange={(val) => setAssignedTo(String(val))}
              options={memberOptions}
              placeholder="Select team member..."
              renderOption={(opt) => (
                <div className="flex items-center justify-between w-full gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{opt.label}</div>
                    <div className="text-[11px] opacity-65 truncate">{opt.subtext}</div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-500/15 text-brand-400 border border-brand-500/30 shrink-0">
                    {opt.badge}
                  </span>
                </div>
              )}
            />
            {selectedMember && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                <span className={`px-2.5 py-0.5 rounded-full border font-semibold ${statusBadgeStyle(selectedMember.live_status)}`}>
                  {selectedMember.live_status}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-white/70 font-semibold">
                  Active Workload: {selectedMember.active_tasks_count ?? 0} task(s)
                </span>
              </div>
            )}
          </div>

          {/* Task Title */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-white/60 mb-1.5">
              Task Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Corporate Minimalist Business Card Set (10 Variations)"
              required
              className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm outline-none focus:border-brand-500 transition"
            />
          </div>

          {/* 3-Level Category Hierarchy */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-white/50 mb-1 flex items-center gap-1">
                <FiLayers size={11} /> Main Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => handleSelectMainCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
              >
                <option value="">-- Select Category --</option>
                {mainCategories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-white/50 mb-1">
                Subcategory
              </label>
              <select
                value={subcategoryId}
                onChange={(e) => handleSelectSubCategory(e.target.value)}
                disabled={!categoryId}
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500 disabled:opacity-40"
              >
                <option value="">-- Optional --</option>
                {subCategories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-white/50 mb-1">
                Niche / Child
              </label>
              <select
                value={childCategoryId}
                onChange={(e) => handleSelectChildCategory(e.target.value)}
                disabled={!subcategoryId && childCategories.length === 0}
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500 disabled:opacity-40"
              >
                <option value="">-- Optional --</option>
                {childCategories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Priority, Deadline, Time, Credit */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-white/50 mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
              >
                {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-white/50 mb-1 flex items-center gap-1">
                <FiCalendar size={11} /> Deadline Date
              </label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-white/50 mb-1 flex items-center gap-1">
                <FiClock size={11} /> Deadline Time
              </label>
              <input
                type="time"
                value={deadlineTime}
                onChange={(e) => setDeadlineTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-white/50 mb-1 flex items-center gap-1">
                <FaCoins size={11} className="text-amber-400" /> Credit ({derivedCategoryCredit} def)
              </label>
              <input
                type="number"
                min="1"
                value={customCredit}
                onChange={(e) => setCustomCredit(e.target.value)}
                placeholder={`${derivedCategoryCredit}`}
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
              />
            </div>
          </div>

          {/* Description / Brief */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-white/60 mb-1.5">
              Task Brief &amp; Instructions
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write detailed creative/technical instructions, dimensions, colors, references..."
              className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm outline-none focus:border-brand-500 transition resize-y"
            />
          </div>

          {/* Checklists Builder */}
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
              <FiCheckSquare size={13} className="text-brand-400" /> Task Checklists ({checklists.length})
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newChecklistText}
                onChange={(e) => setNewChecklistText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddChecklist();
                  }
                }}
                placeholder="Add checklist requirement and press Enter..."
                className="flex-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
              />
              <button
                type="button"
                onClick={handleAddChecklist}
                className="px-3 py-2 rounded-xl bg-brand-500/20 text-brand-400 hover:bg-brand-500/30 border border-brand-500/30 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <FiPlus size={14} /> Add
              </button>
            </div>
            {checklists.length > 0 && (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {checklists.map((chk, idx) => (
                  <div key={chk.id || idx} className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/5 text-xs">
                    <span className={`truncate ${(chk.is_completed || chk.completed) ? 'line-through text-emerald-400' : 'text-white/80'}`}>
                      {(chk.is_completed || chk.completed) ? '✓ ' : `${idx + 1}. `}{chk.title || chk.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => setChecklists(prev => prev.filter((_, i) => i !== idx))}
                      className="text-rose-400/70 hover:text-rose-400 cursor-pointer shrink-0"
                    >
                      <FiTrash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reference Links & Images */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                <FiLink size={13} className="text-sky-400" /> Reference Links ({refLinks.length})
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={newRefLink}
                  onChange={(e) => setNewRefLink(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs outline-none focus:border-brand-500"
                />
                <button
                  type="button"
                  onClick={handleAddRefLink}
                  className="px-2.5 py-1.5 rounded-xl bg-sky-500/20 text-sky-400 border border-sky-500/30 text-xs font-bold cursor-pointer"
                >
                  <FiPlus size={13} />
                </button>
              </div>
              {refLinks.map((lnk, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-white/5 text-[11px] text-sky-300">
                  <span className="truncate">{lnk}</span>
                  <button
                    type="button"
                    onClick={() => setRefLinks(prev => prev.filter((_, i) => i !== idx))}
                    className="text-rose-400 shrink-0 cursor-pointer"
                  >
                    <FiX size={12} />
                  </button>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                <FiImage size={13} className="text-purple-400" /> Reference Images ({refImages.length})
              </label>
              <label className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-dashed border-white/20 hover:border-brand-400 text-xs text-white/60 hover:text-white cursor-pointer transition">
                {uploadingImg ? <FiLoader size={14} className="animate-spin" /> : <FiImage size={14} />}
                <span>{uploadingImg ? 'Uploading...' : 'Upload Reference Images'}</span>
                <input type="file" accept="image/*" multiple onChange={handleImageUpload} className="hidden" />
              </label>
              {refImages.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {refImages.map((imgUrl, idx) => (
                    <div key={idx} className="relative w-14 h-14 rounded-lg overflow-hidden border border-white/15 group">
                      <img
                        src={imgUrl.startsWith('http') ? imgUrl : `${API_BASE}${imgUrl.replace(/^\/+/, '')}`}
                        alt="Ref"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setRefImages(prev => prev.filter((_, i) => i !== idx))}
                        className="absolute top-0.5 right-0.5 bg-rose-600 text-white rounded-full p-0.5 opacity-90 cursor-pointer"
                      >
                        <FiX size={10} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white/70 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-extrabold shadow-lg shadow-brand-500/25 flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {submitting && <FiLoader size={14} className="animate-spin" />}
              <span>{isEditMode ? 'Save Changes' : 'Assign Task Now'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
