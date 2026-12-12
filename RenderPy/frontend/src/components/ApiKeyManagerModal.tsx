import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  AiStatusResponse,
  KeyModelQuotaStat,
  studioApi,
  UserApiKeyItem,
} from '../services/api';

interface DraftKeySlot {
  uid: string;
  label: string;
  value: string;
  visible: boolean;
}

interface ApiKeyManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdated?: (status: AiStatusResponse) => void;
  focusModel?: string;
}

function shortModelTag(modelId: string): string {
  return modelId
    .replace(/^gemini-/, '')
    .replace(/-preview$/, '')
    .replace(/-latest$/, '★')
    .replace('hydrogen', 'H4')
    .replace('flash-lite', 'F-Lite')
    .replace('flash', 'F');
}

function formatStatBadge(stat?: KeyModelQuotaStat | null, defaultLimit?: number | null): {
  tone: 'emerald' | 'amber' | 'rose' | 'slate';
  label: string;
  sub: string;
} {
  if (!stat || stat.last_status === 0) {
    return {
      tone: 'slate',
      label: defaultLimit != null ? `Untested • ~${defaultLimit}/day max` : 'Untested',
      sub: 'Click Check Limits to verify live quota',
    };
  }
  if (stat.last_status === 200) {
    if (stat.daily_limit != null && stat.daily_limit > 0) {
      const rem = stat.remaining_est ?? Math.max(0, stat.daily_limit - stat.requests_ok);
      return {
        tone: rem > 0 ? 'emerald' : 'amber',
        label: `Active • ${rem}/${stat.daily_limit} left`,
        sub: `Used ${stat.requests_ok} ok today (tracked locally)`,
      };
    }
    return {
      tone: 'emerald',
      label: `Active (200 OK) • ${stat.requests_ok} used today`,
      sub: 'Free tier limit not capped at 20/day',
    };
  }
  if (stat.last_status === 429) {
    if (stat.daily_limit === 0) {
      return {
        tone: 'rose',
        label: 'Limit: 0 (Billing Req)',
        sub: stat.last_error || 'Unavailable on Free Tier',
      };
    }
    const limTxt = stat.daily_limit != null ? `${stat.daily_limit}/${stat.daily_limit}` : '429';
    return {
      tone: 'amber',
      label: `Quota Full (${limTxt}) • 0 left`,
      sub: stat.reset_in_text ? `Resets in ${stat.reset_in_text}` : stat.last_error,
    };
  }
  if (stat.last_status === 401 || stat.last_status === 403) {
    return {
      tone: 'rose',
      label: `Blocked (${stat.last_status})`,
      sub: stat.last_error || 'Free tier disabled / invalid key',
    };
  }
  if (stat.last_status === 503) {
    return {
      tone: 'amber',
      label: 'Busy (503)',
      sub: 'Google server high demand',
    };
  }
  return {
    tone: 'slate',
    label: `HTTP ${stat.last_status}`,
    sub: stat.last_error || '',
  };
}

const MIN_REQUIRED_KEYS = 3;

function makeSlot(index: number, value = '', label = ''): DraftKeySlot {
  return {
    uid: `slot_${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${index}`,
    label,
    value,
    visible: false,
  };
}

function makeSlots(count: number, startIdx = 1): DraftKeySlot[] {
  return Array.from({ length: count }, (_, idx) => makeSlot(startIdx + idx));
}

function splitKeyTokens(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of (raw || '').split(/[\s,;]+/)) {
    const clean = part.trim().replace(/^['"]+|['"]+$/g, '');
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

export default function ApiKeyManagerModal({
  isOpen,
  onClose,
  onUpdated,
  focusModel = 'gemini-4-hydrogen',
}: ApiKeyManagerModalProps) {
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkingScope, setCheckingScope] = useState<'none' | 'focus' | 'all'>('none');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [clearingAll, setClearingAll] = useState(false);

  const [inspectModel, setInspectModel] = useState<string>(focusModel || 'gemini-4-hydrogen');
  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [savedKeys, setSavedKeys] = useState<UserApiKeyItem[]>([]);
  const [formMode, setFormMode] = useState<'append' | 'replace'>('append');
  const [slots, setSlots] = useState<DraftKeySlot[]>(() => makeSlots(MIN_REQUIRED_KEYS));
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [showCodeGuide, setShowCodeGuide] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && focusModel) {
      setInspectModel(focusModel);
    }
  }, [isOpen, focusModel]);

  const syncFromResponse = (res: AiStatusResponse) => {
    setStatus(res);
    const list = res.keys ?? [];
    setSavedKeys(list);
    onUpdated?.(res);
    window.dispatchEvent(new CustomEvent('renderpy:ai-keys-updated', { detail: res }));
    return list;
  };

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setError(null);
    setNotice(null);
    setBulkOpen(false);
    setBulkText('');
    setLoading(true);
    studioApi
      .list_ai_keys(inspectModel)
      .then((res) => {
        if (!active) return;
        const list = res.keys ?? [];
        setStatus(res);
        setSavedKeys(list);
        if (list.length >= MIN_REQUIRED_KEYS) {
          setFormMode('append');
          setSlots(makeSlots(1, list.length + 1));
        } else {
          setFormMode('replace');
          setSlots(makeSlots(MIN_REQUIRED_KEYS, 1));
        }
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [isOpen, inspectModel]);

  const parsedEntries = useMemo(() => {
    const out: Array<{ api_key: string; label: string }> = [];
    const seen = new Set<string>();
    for (const s of slots) {
      const clean = s.value.trim().replace(/^['"]+|['"]+$/g, '');
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      out.push({ api_key: clean, label: s.label.trim() });
    }
    return out;
  }, [slots]);

  const needsMinThreeOnSubmit =
    formMode === 'replace' || savedKeys.length < MIN_REQUIRED_KEYS;
  const requiredMinCount = needsMinThreeOnSubmit ? MIN_REQUIRED_KEYS : 1;
  const minSlotFloor = needsMinThreeOnSubmit ? MIN_REQUIRED_KEYS : 1;

  if (!isOpen) return null;

  const handleSlotChange = (uid: string, nextValue: string) => {
    setError(null);
    // Support pasting 2+ keys (newline or comma separated) directly into a single input slot
    const tokens = splitKeyTokens(nextValue);
    if (tokens.length > 1) {
      setSlots((prev) => {
        const idx = prev.findIndex((item) => item.uid === uid);
        if (idx === -1) return prev;
        const next = [...prev];
        next[idx] = { ...next[idx], value: tokens[0] };
        let cursor = idx + 1;
        for (let t = 1; t < tokens.length; t++) {
          if (cursor < next.length) {
            next[cursor] = { ...next[cursor], value: tokens[t] };
          } else {
            next.push(makeSlot(next.length + 1, tokens[t]));
          }
          cursor += 1;
        }
        return next;
      });
      return;
    }

    setSlots((prev) =>
      prev.map((item) => (item.uid === uid ? { ...item, value: nextValue } : item))
    );
  };

  const handleLabelChange = (uid: string, nextLabel: string) => {
    setSlots((prev) =>
      prev.map((item) => (item.uid === uid ? { ...item, label: nextLabel } : item))
    );
  };

  const toggleSlotVisible = (uid: string) => {
    setSlots((prev) =>
      prev.map((item) => (item.uid === uid ? { ...item, visible: !item.visible } : item))
    );
  };

  const addMoreSlot = () => {
    setSlots((prev) => [...prev, makeSlot(savedKeys.length + prev.length + 1)]);
  };

  const removeSlot = (uid: string) => {
    setSlots((prev) => {
      if (prev.length <= minSlotFloor) return prev;
      return prev.filter((item) => item.uid !== uid);
    });
  };

  const applyBulkFill = () => {
    const tokens = splitKeyTokens(bulkText);
    if (tokens.length === 0) {
      setError('Paste at least one Gemini API key in the bulk box first.');
      return;
    }
    setError(null);
    const existingNonEmpty = slots.filter((s) => s.value.trim().length > 0);
    const merged: DraftKeySlot[] = [...existingNonEmpty];
    const seen = new Set(existingNonEmpty.map((s) => s.value.trim()));
    for (const tok of tokens) {
      if (!seen.has(tok)) {
        seen.add(tok);
        merged.push(makeSlot(merged.length + 1, tok));
      }
    }
    while (merged.length < minSlotFloor) {
      merged.push(makeSlot(merged.length + 1));
    }
    setSlots(merged);
    setBulkText('');
    setBulkOpen(false);
  };

  const switchFormMode = (nextMode: 'append' | 'replace') => {
    setError(null);
    setNotice(null);
    setFormMode(nextMode);
    if (nextMode === 'replace') {
      setSlots(makeSlots(MIN_REQUIRED_KEYS, 1));
    } else {
      setSlots(makeSlots(savedKeys.length >= MIN_REQUIRED_KEYS ? 1 : MIN_REQUIRED_KEYS, savedKeys.length + 1));
    }
  };

  const handleCheckLimits = async (scanAll: boolean) => {
    setError(null);
    setNotice(null);
    setCheckingScope(scanAll ? 'all' : 'focus');
    try {
      const allIds = (status?.available_models || []).map((m) => m.id);
      const models = scanAll && allIds.length > 0 ? allIds : [inspectModel];
      const res = await studioApi.check_ai_keys({ model: inspectModel, models });
      if (!res.success) {
        setError(res.error || 'Could not probe key limits.');
        return;
      }
      syncFromResponse(res);
      const pr = res.probe;
      if (pr) {
        setNotice(
          `Checked ${pr.probed_keys} key(s) across ${pr.probed_models.length} model(s): ${pr.ok_count} OK, ${pr.quota_count} Quota Full (429), ${pr.error_count} Blocked/Busy.`
        );
      }
    } finally {
      setCheckingScope('none');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (parsedEntries.length < requiredMinCount) {
      setError(
        needsMinThreeOnSubmit
          ? `Please enter at least ${MIN_REQUIRED_KEYS} unique Gemini API keys together (you currently have ${parsedEntries.length}).`
          : 'Please enter at least 1 new Gemini API key to add to your pool.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await studioApi.save_ai_keys({
        keys: parsedEntries,
        mode: formMode,
      });
      if (!res.success) {
        setError(res.error || 'Could not save API keys.');
        return;
      }
      const nextList = syncFromResponse(res);
      setFormMode('append');
      setSlots(makeSlots(1, nextList.length + 1));
      setNotice(
        `Saved! Your active rotation pool now has ${nextList.length} Gemini API key${
          nextList.length === 1 ? '' : 's'
        }.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSavedKey = async (keyId: string) => {
    setError(null);
    setNotice(null);
    setDeletingId(keyId);
    try {
      const res = await studioApi.delete_ai_key(keyId);
      if (!res.success) {
        setError(res.error || 'Could not remove API key.');
        return;
      }
      const nextList = syncFromResponse(res);
      setNotice(`Removed key. ${nextList.length} keys remain active in rotation.`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleClearAll = async () => {
    setError(null);
    setNotice(null);
    setClearingAll(true);
    try {
      const res = await studioApi.clear_ai_keys();
      if (!res.success) {
        setError(res.error || 'Failed to reset custom API keys.');
        return;
      }
      syncFromResponse(res);
      setFormMode('replace');
      setSlots(makeSlots(MIN_REQUIRED_KEYS, 1));
      setNotice(
        res.server_keys_count && res.server_keys_count > 0
          ? `Cleared custom keys — reverted to server .env fallback (${res.server_keys_count} key${
              res.server_keys_count === 1 ? '' : 's'
            }).`
          : 'Cleared custom API keys. Add 3+ new keys anytime.'
      );
    } finally {
      setClearingAll(false);
    }
  };

  const activeCount = status?.active_keys_count ?? savedKeys.length;
  const displayKeyRows: UserApiKeyItem[] =
    savedKeys.length > 0 ? savedKeys : status?.env_keys ?? [];
  const poolSum = status?.pool_summary;
  const modelOptions = status?.available_models ?? [
    { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', tag: 'Flagship', desc: '', free_rpd_hint: 20 },
    { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', tag: 'Vision', desc: '', free_rpd_hint: 20 },
    { id: 'gemini-3.5-flash', name: 'Gemini 3.5 Flash', tag: 'Fast', desc: '', free_rpd_hint: 20 },
    { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash Lite', tag: 'Lite', desc: '', free_rpd_hint: null },
    { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash Lite', tag: 'Lite', desc: '', free_rpd_hint: null },
    { id: 'gemini-flash-lite-latest', name: 'Gemini Flash Lite Latest', tag: 'Ultra-Fast', desc: '', free_rpd_hint: null },
  ];
  const modelNameMap = Object.fromEntries(modelOptions.map((m) => [m.id, m.name]));
  const focusBusyCount = displayKeyRows.filter(
    (k) => (k.models_usage?.[inspectModel]?.last_status ?? k.focus_usage?.last_status) === 503
  ).length;
  const sourceLabel =
    status?.source === 'custom'
      ? `Personal Rotation Pool (${savedKeys.length} keys)`
      : status?.source === 'server_env'
      ? `Server .env Pool (${status?.server_keys_count ?? 0} keys)`
      : 'No Active Gemini Keys';

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-keys-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl border border-white/15 bg-slate-950 shadow-2xl shadow-black/70 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-6 py-4 bg-slate-950/90">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-500 text-slate-950 shadow-lg shadow-sky-500/20">
              <KeyRound className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 id="api-keys-modal-title" className="text-sm font-extrabold text-white truncate">
                Gemini API Keys &amp; Auto-Rotation Pool
              </h3>
              <p className="text-[11px] text-slate-400">
                Add at least 3 keys together at setup, then add or rotate as many keys as you want anytime.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close API Keys dialog"
            className="rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Status Banner */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
              activeCount > 0
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
                : 'border-amber-500/35 bg-amber-500/10 text-amber-100'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck
                className={`h-4 w-4 shrink-0 ${
                  activeCount > 0 ? 'text-emerald-400' : 'text-amber-400'
                }`}
              />
              <div>
                <div className="font-bold">{sourceLabel}</div>
                <div className="text-[11px] opacity-80">
                  RenderPy automatically rotates keys and switches instantly on 429/quota limits.
                </div>
              </div>
            </div>
            {savedKeys.length > 0 && (
              <button
                type="button"
                disabled={clearingAll}
                onClick={handleClearAll}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/30 px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-rose-400/50 hover:text-rose-200 transition disabled:opacity-50"
              >
                {clearingAll ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
                <span>Reset to Server .env</span>
              </button>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-10 text-xs text-slate-400 gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
              <span>Loading API key pool...</span>
            </div>
          ) : (
            <>
              {/* Pool Quota & Live Key Telemetry Dashboard */}
              {displayKeyRows.length > 0 && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <label htmlFor="modal-inspect-model" className="text-[11px] font-bold text-slate-300">
                          Inspect Model Quota:
                        </label>
                        <select
                          id="modal-inspect-model"
                          value={inspectModel}
                          onChange={(e) => setInspectModel(e.target.value)}
                          disabled={checkingScope !== 'none'}
                          className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white focus:border-sky-400 focus:outline-none"
                        >
                          {modelOptions.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} {m.free_rpd_hint != null ? `(~${m.free_rpd_hint}/key/day)` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={checkingScope !== 'none'}
                          onClick={() => handleCheckLimits(false)}
                          title="Sends 1 tiny 2-token ping per key on the inspected model to read exact 200 / 429 / 403 limits"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25 transition disabled:opacity-50"
                        >
                          {checkingScope === 'focus' ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3 w-3" />
                          )}
                          <span>Check This Model</span>
                        </button>
                        <button
                          type="button"
                          disabled={checkingScope !== 'none'}
                          onClick={() => handleCheckLimits(true)}
                          title="Probes all 6 sidebar models across every key"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/15 px-3 py-1.5 text-[11px] font-bold text-indigo-200 hover:bg-indigo-500/25 transition disabled:opacity-50"
                        >
                          {checkingScope === 'all' ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3 w-3" />
                          )}
                          <span>Scan All 6</span>
                        </button>
                        <button
                          type="button"
                          aria-expanded={showCodeGuide}
                          onClick={() => setShowCodeGuide((v) => !v)}
                          title="Show meaning of Model Codes (4-H4, 3-F, etc.) and HTTP Status Codes (OK, 503, 429, 403)"
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                            showCodeGuide
                              ? 'border-amber-400/50 bg-amber-500/20 text-amber-100'
                              : 'border-white/15 bg-white/[0.05] text-slate-300 hover:border-white/30 hover:text-white'
                          }`}
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                          <span>Code Guide</span>
                        </button>
                      </div>
                    </div>

                    {showCodeGuide && (
                      <div className="rounded-xl border border-white/15 bg-slate-950/90 p-3 text-[11px] space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-amber-200">
                            Model &amp; Status Code Reference Guide
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowCodeGuide(false)}
                            className="text-[10px] text-slate-400 hover:text-white"
                          >
                            Hide
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Model Short Codes
                            </div>
                            <div className="space-y-1 text-[10px] text-slate-300">
                              {modelOptions.map((m) => (
                                <div key={m.id} className="flex items-center justify-between gap-2">
                                  <span>
                                    <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono font-bold text-sky-300">
                                      {shortModelTag(m.id)}
                                    </code>{' '}
                                    = {m.name}
                                  </span>
                                  {m.free_rpd_hint != null && (
                                    <span className="text-slate-400 shrink-0">~{m.free_rpd_hint}/day</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Status Codes Meaning
                            </div>
                            <div className="space-y-1 text-[10px] text-slate-300">
                              <div>
                                <span className="font-mono font-bold text-emerald-300">OK (N)</span> — Working now (<code className="text-slate-400">200</code>, N calls used today)
                              </div>
                              <div>
                                <span className="font-mono font-bold text-amber-300">429 / Full</span> — Daily free quota finished (wait for Reset timer)
                              </div>
                              <div>
                                <span className="font-mono font-bold text-amber-300">503 / Busy</span> — Google server busy (key is fine, retry shortly)
                              </div>
                              <div>
                                <span className="font-mono font-bold text-rose-300">403 / Off</span> — Project Free Tier disabled (safe to Remove key)
                              </div>
                              <div>
                                <span className="font-mono font-bold text-rose-300">401</span> — Invalid or revoked API key (replace key)
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {poolSum && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1.5">
                          <div className="text-[10px] text-emerald-300/80">Working / Status</div>
                          <div className="font-bold text-white">
                            {poolSum.focus_working} OK • {poolSum.focus_exhausted} Full
                            {focusBusyCount > 0 ? ` • ${focusBusyCount} Busy` : ''}
                            {poolSum.focus_blocked > 0 ? ` • ${poolSum.focus_blocked} Off` : ''}
                          </div>
                        </div>
                        <div className="rounded-xl border border-sky-500/20 bg-sky-500/10 px-2.5 py-1.5">
                          <div className="text-[10px] text-sky-300/80">Per-Key Free Limit</div>
                          <div className="font-bold text-white">
                            {poolSum.focus_daily_limit != null ? `${poolSum.focus_daily_limit} req/day` : 'Standard / Uncapped 20'}
                          </div>
                        </div>
                        <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-1.5">
                          <div className="text-[10px] text-indigo-300/80">Est. Remaining Pool</div>
                          <div className="font-bold text-white">
                            {poolSum.focus_remaining_est != null
                              ? `~${poolSum.focus_remaining_est} calls (~${Math.floor(poolSum.focus_remaining_est / 2)} SVG)`
                              : `${poolSum.total_requests_today} used today`}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
                          <div className="text-[10px] text-slate-400">Next Daily Reset</div>
                          <div className="font-bold text-white">{poolSum.next_reset_in_text || 'Midnight PST'}</div>
                        </div>
                      </div>
                    )}

                    {poolSum?.shared_bucket_suspected && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                        <AlertCircle className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>Shared Project Quota Detected:</strong> Multiple keys returned 429 with the exact same reset clock and 0 local calls today. Keys created inside the same Google Cloud Project share one 20/day limit — create keys under separate Google Cloud Projects to multiply limits.
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                      {savedKeys.length > 0
                        ? `Active Saved Keys (${savedKeys.length})`
                        : `Server .env Keys (${displayKeyRows.length})`}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Per-key quota tracked locally + verified via live probe
                    </span>
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                    {displayKeyRows.map((k, idx) => {
                      const focusStat = k.models_usage?.[inspectModel] ?? k.focus_usage;
                      const badge = formatStatBadge(focusStat, poolSum?.focus_daily_limit);
                      const pillCls =
                        badge.tone === 'emerald'
                          ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200'
                          : badge.tone === 'amber'
                          ? 'border-amber-500/35 bg-amber-500/15 text-amber-200'
                          : badge.tone === 'rose'
                          ? 'border-rose-500/35 bg-rose-500/15 text-rose-200'
                          : 'border-white/10 bg-white/[0.04] text-slate-300';
                      const otherModels = Object.values(k.models_usage || {}).filter(
                        (m) => m.last_status !== 0
                      );

                      return (
                        <div
                          key={k.id}
                          className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-xs space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="rounded-md bg-sky-500/15 border border-sky-500/30 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-300">
                                #{idx + 1}
                              </span>
                              <span className="font-semibold text-white truncate max-w-[110px]">
                                {k.label || `Key ${idx + 1}`}
                              </span>
                              <span className="font-mono text-[11px] text-slate-400 truncate">
                                {k.masked_key}
                              </span>
                              {typeof k.requests_today === 'number' && k.requests_today > 0 && (
                                <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-slate-300">
                                  {k.requests_today} calls today
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <span
                                title={badge.sub}
                                className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold ${pillCls}`}
                              >
                                {badge.label}
                              </span>
                              {savedKeys.length > 0 && (
                                <button
                                  type="button"
                                  disabled={deletingId === k.id || savedKeys.length <= MIN_REQUIRED_KEYS}
                                  onClick={() => handleDeleteSavedKey(k.id)}
                                  title={
                                    savedKeys.length <= MIN_REQUIRED_KEYS
                                      ? 'Minimum 3 active keys required — add another key below first, or Reset to Server .env'
                                      : 'Remove this key from rotation'
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-slate-300 hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-200 transition disabled:opacity-35 disabled:cursor-not-allowed"
                                >
                                  {deletingId === k.id ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-3 w-3" />
                                  )}
                                  <span>Remove</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {(badge.sub || otherModels.length > 0) && (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                              <span className="text-slate-400">{badge.sub}</span>
                              {otherModels.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {otherModels.map((om) => {
                                    const ok = om.last_status === 200;
                                    const qfull = om.last_status === 429;
                                    const busy = om.last_status === 503;
                                    const fullModelName = modelNameMap[om.model] || om.model;
                                    const hoverText = ok
                                      ? `${fullModelName} — 200 OK (${om.requests_ok} calls today)`
                                      : qfull
                                      ? `${fullModelName} — 429 Quota Full${om.reset_in_text ? ` (Resets in ${om.reset_in_text})` : ''}`
                                      : busy
                                      ? `${fullModelName} — 503 Busy (Google server high demand, key is fine)`
                                      : om.last_status === 403
                                      ? `${fullModelName} — 403 Blocked (Free tier disabled on project)`
                                      : `${fullModelName} — HTTP ${om.last_status}`;
                                    return (
                                      <span
                                        key={om.model}
                                        title={hoverText}
                                        className={`rounded px-1.5 py-0.5 font-mono border cursor-help ${
                                          ok
                                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                                            : qfull || busy
                                            ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                                            : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                                        }`}
                                      >
                                        {shortModelTag(om.model)}: {ok ? `OK (${om.requests_ok})` : om.last_status}
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Alerts */}
              {error && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              {/* Mode Switcher when >=3 keys already exist */}
              {savedKeys.length >= MIN_REQUIRED_KEYS && (
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-1">
                  <button
                    type="button"
                    onClick={() => switchFormMode('append')}
                    className={`rounded-xl py-2 text-xs font-bold transition ${
                      formMode === 'append'
                        ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    + Add More Keys Later
                  </button>
                  <button
                    type="button"
                    onClick={() => switchFormMode('replace')}
                    className={`rounded-xl py-2 text-xs font-bold transition ${
                      formMode === 'replace'
                        ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-slate-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Replace Pool (3+ New Keys)
                  </button>
                </div>
              )}

              {/* Key Input Form */}
              <form onSubmit={handleSave} className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-white">
                      {needsMinThreeOnSubmit
                        ? 'Enter Minimum 3 Gemini API Keys (or more)'
                        : 'Add Extra Gemini API Key(s) to Rotation'}
                    </span>
                    <p className="text-[11px] text-slate-400">
                      {needsMinThreeOnSubmit
                        ? `${parsedEntries.length} / ${MIN_REQUIRED_KEYS} minimum entered — paste into any field or click + Add Slot for more`
                        : 'Add 1, 3, or as many extra keys as you want anytime'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setBulkOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/15 px-3 py-1.5 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-500/25 transition"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    <span>{bulkOpen ? 'Hide Bulk Paste' : 'Bulk Paste Keys'}</span>
                  </button>
                </div>

                {bulkOpen && (
                  <div className="rounded-2xl border border-indigo-500/30 bg-indigo-950/25 p-3 space-y-2.5">
                    <label htmlFor="bulk-api-keys-input" className="text-[11px] font-semibold text-indigo-200 block">
                      Paste multiple Gemini API keys (separated by new lines or commas)
                    </label>
                    <textarea
                      id="bulk-api-keys-input"
                      rows={3}
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                      placeholder={'AIzaSy...\nAIzaSy...\nAIzaSy...'}
                      className="w-full rounded-xl border border-white/10 bg-slate-900/90 p-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={applyBulkFill}
                        className="rounded-xl bg-indigo-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-400 transition"
                      >
                        Fill into Slots
                      </button>
                    </div>
                  </div>
                )}

                {/* Dynamic Key Slots */}
                <div className="space-y-2.5">
                  {slots.map((slot, idx) => (
                    <div key={slot.uid} className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                      <input
                        type="text"
                        value={slot.label}
                        onChange={(e) => handleLabelChange(slot.uid, e.target.value)}
                        placeholder={`Label #${idx + 1}`}
                        aria-label={`Label for key slot ${idx + 1}`}
                        className="sm:w-32 rounded-xl border border-white/10 bg-slate-900/90 px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                      />
                      <div className="relative flex-1">
                        <input
                          type={slot.visible ? 'text' : 'password'}
                          value={slot.value}
                          onChange={(e) => handleSlotChange(slot.uid, e.target.value)}
                          placeholder={
                            idx < MIN_REQUIRED_KEYS && needsMinThreeOnSubmit
                              ? `Gemini API Key #${idx + 1} (Required)`
                              : `Gemini API Key #${idx + 1} (Optional extra)`
                          }
                          aria-label={`Gemini API Key ${idx + 1}`}
                          className="w-full rounded-xl border border-white/10 bg-slate-900/90 py-2 pl-3 pr-9 font-mono text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => toggleSlotVisible(slot.uid)}
                          aria-label={slot.visible ? 'Hide key' : 'Show key'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                        >
                          {slot.visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                      {slots.length > minSlotFloor && (
                        <button
                          type="button"
                          onClick={() => removeSlot(slot.uid)}
                          aria-label={`Remove slot ${idx + 1}`}
                          className="rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={addMoreSlot}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/10 px-3.5 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/20 transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Another Key Slot</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10 transition"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-5 py-2 text-xs font-extrabold text-slate-950 shadow-lg shadow-sky-500/20 hover:brightness-110 transition disabled:opacity-50"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <KeyRound className="h-3.5 w-3.5" />
                          <span>
                            {needsMinThreeOnSubmit
                              ? `Save ${Math.max(parsedEntries.length, MIN_REQUIRED_KEYS)}+ Keys`
                              : `Add ${parsedEntries.length || 1} More Key${
                                  parsedEntries.length > 1 ? 's' : ''
                                }`}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
