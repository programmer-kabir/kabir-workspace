import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Bot,
  CheckCircle2,
  History,
  Layers,
  Loader2,
  PanelRightClose,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  AgentAction,
  AgentChatMessage,
  AgentThreadSummary,
  studioApi,
} from '../services/api';
import { CreationMode, useStudioAgent } from '../context/StudioAgentContext';

interface AiAgentChatSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeContextLabel?: string;
}

const MODE_SUGGESTIONS: Record<CreationMode, string[]> = {
  svg: [
    'Animate cards left-to-right with soft halo pulse',
    'Switch backdrop to midnight blue & soften camera zoom',
    'Export final MP4 video now',
  ],
  ai: [
    'Create a glowing animated battery charging icon SVG with preview',
    'Create glowing cosmic portal rings at 60 FPS',
    'Start rendering this animation',
  ],
  icon_animator: [
    'Create a green charging battery SVG icon and animate it',
    'Switch to dark backdrop with neon cyan primary fill',
    'Write 48 microstock SEO keywords & title',
  ],
  script: [
    'Upgrade visuals & smooth motion easing cleanly',
    'Set output specs to 1080p 60 FPS for 6s',
    'Render Python script to MP4',
  ],
};

function makeThreadId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `thread_${Date.now()}_${rand}`;
}

function summarizeActionBadge(action: AgentAction): string {
  switch (action.type) {
    case 'patch_choreography':
      return 'Patched Live Stage';
    case 'generate_svg_choreography':
      return 'Generated SVG Stage';
    case 'update_script':
      return 'Updated Script';
    case 'fix_script':
      return 'Fixed Script';
    case 'set_specs':
      return 'Updated Output Specs';
    case 'update_icon_style':
      return 'Updated Icon Style';
    case 'update_icon_seo':
      return 'Updated SEO Copy';
    case 'create_svg_asset':
      return 'Created SVG Asset';
    case 'switch_mode':
      return `Switched View`;
    case 'start_render':
      return 'Render Action';
    default:
      return action.type;
  }
}

export default function AiAgentChatSidebar({
  isOpen,
  onClose,
  activeContextLabel = 'Canvas Stage',
}: AiAgentChatSidebarProps) {
  const {
    summary,
    getAgentRequestContext,
    applyAgentResponseActions,
    executeConfirmedAction,
    canUndoMessage,
    undoTopTurn,
    clearUndoStack,
    composerDraftRequest,
  } = useStudioAgent();

  const [threadId, setThreadId] = useState<string>(() => makeThreadId());
  const [threads, setThreads] = useState<AgentThreadSummary[]>([]);
  const [showThreads, setShowThreads] = useState(false);
  const [messages, setMessages] = useState<AgentChatMessage[]>([]);
  const [draftPrompt, setDraftPrompt] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [confirmedMap, setConfirmedMap] = useState<Record<string, string>>({});
  const [confirmingKey, setConfirmingKey] = useState<string | null>(null);
  const [noticeMap, setNoticeMap] = useState<Record<string, string>>({});
  const [confirmOriginMap, setConfirmOriginMap] = useState<
    Record<string, { targetMode: CreationMode; assetKey: string }>
  >({});

  const inFlightRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const lastDraftSeqRef = useRef<number>(0);
  const liveTurnIdsRef = useRef<Set<string>>(new Set());
  const latestSummaryRef = useRef(summary);
  latestSummaryRef.current = summary;
  const latchRef = useRef<{ messageId: string; targetMode: CreationMode; expiresAt: number } | null>(
    null
  );

  const suggestions = useMemo(() => {
    return MODE_SUGGESTIONS[summary.mode] || MODE_SUGGESTIONS.ai;
  }, [summary.mode]);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
  }, []);

  const refreshThreads = useCallback(async () => {
    const res = await studioApi.listAgentThreads();
    if (res.success && Array.isArray(res.threads)) {
      setThreads(res.threads);
      return res.threads;
    }
    return [];
  }, []);

  const loadThreadMessages = useCallback(
    async (tid: string) => {
      setIsLoadingHistory(true);
      setErrorBanner(null);
      try {
        const res = await studioApi.listAgentMessages(tid);
        if (res.success && Array.isArray(res.messages)) {
          setThreadId(tid);
          setMessages(res.messages);
          scrollToBottom();
        }
      } finally {
        setIsLoadingHistory(false);
      }
    },
    [scrollToBottom]
  );

  // Initial load for the current authenticated user
  useEffect(() => {
    let active = true;
    (async () => {
      const list = await refreshThreads();
      if (!active) return;
      if (list.length > 0) {
        await loadThreadMessages(list[0].thread_id);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshThreads, loadThreadMessages]);

  // Latch settled assetKey shortly after immediate turn actions update mode/asset
  useEffect(() => {
    const pending = latchRef.current;
    if (!pending) return;
    if (Date.now() > pending.expiresAt) {
      latchRef.current = null;
      return;
    }
    if (summary.mode === pending.targetMode) {
      setConfirmOriginMap((prev) => ({
        ...prev,
        [pending.messageId]: {
          targetMode: summary.mode,
          assetKey: summary.assetKey,
        },
      }));
      latchRef.current = null;
    }
  }, [summary.mode, summary.assetKey]);

  const handleNewChat = () => {
    if (inFlightRef.current) return;
    clearUndoStack();
    const freshId = makeThreadId();
    setThreadId(freshId);
    setMessages([]);
    setErrorBanner(null);
    setNoticeMap({});
    setConfirmedMap({});
    setConfirmOriginMap({});
    setShowThreads(false);
  };

  const handleSelectThread = async (tid: string) => {
    if (inFlightRef.current) return;
    clearUndoStack();
    setShowThreads(false);
    await loadThreadMessages(tid);
  };

  const handleDeleteThread = async (tid: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (inFlightRef.current) return;
    const res = await studioApi.deleteAgentThread(tid);
    if (!res.success) return;
    const remaining = await refreshThreads();
    if (tid === threadId) {
      clearUndoStack();
      if (remaining.length > 0) {
        await loadThreadMessages(remaining[0].thread_id);
      } else {
        setThreadId(makeThreadId());
        setMessages([]);
      }
    }
  };

  const sendMessage = useCallback(
    async (explicitText?: string) => {
      const rawText = explicitText !== undefined ? explicitText : draftPrompt;
      const clean = rawText.trim();
      if (!clean || inFlightRef.current) return;

      inFlightRef.current = true;
      setIsSending(true);
      setErrorBanner(null);
      if (explicitText === undefined) {
        setDraftPrompt('');
      }

      const tempUserId = `temp_user_${Date.now()}`;
      const optimisticUser: AgentChatMessage = {
        id: tempUserId,
        thread_id: threadId,
        role: 'user',
        content: clean,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUser]);
      scrollToBottom();

      try {
        const ctx = getAgentRequestContext();
        const res = await studioApi.sendAgentChat({
          thread_id: threadId,
          message: clean,
          context: ctx,
          strict_model: Boolean(latestSummaryRef.current.strictModel ?? true),
        });

        if (!res.success || !res.assistant_message) {
          throw new Error(res.error || 'Agent did not return a response.');
        }

        const assistantMsg = res.assistant_message;
        const persistedUser = res.user_message || optimisticUser;
        liveTurnIdsRef.current.add(assistantMsg.id);

        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempUserId),
          persistedUser,
          assistantMsg,
        ]);

        const actions = Array.isArray(assistantMsg.actions) ? assistantMsg.actions : [];
        let targetMode: CreationMode = latestSummaryRef.current.mode;
        for (const a of actions) {
          if (a.type === 'switch_mode' && a.payload?.mode) {
            targetMode = a.payload.mode as CreationMode;
          }
        }

        if (actions.some((a) => a.requires_confirmation)) {
          setConfirmOriginMap((prev) => ({
            ...prev,
            [assistantMsg.id]: {
              targetMode,
              assetKey: latestSummaryRef.current.assetKey,
            },
          }));
        }

        const execResult = await applyAgentResponseActions(assistantMsg.id, actions);
        if (actions.some((a) => a.requires_confirmation) && execResult.appliedCount > 0) {
          latchRef.current = {
            messageId: assistantMsg.id,
            targetMode,
            expiresAt: Date.now() + 900,
          };
        }

        if (execResult.notice) {
          setNoticeMap((prev) => ({ ...prev, [assistantMsg.id]: execResult.notice! }));
        }

        await refreshThreads();
        scrollToBottom();
      } catch (err: any) {
        setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
        if (explicitText === undefined) {
          setDraftPrompt(clean);
        }
        setErrorBanner(err?.message || 'Unable to reach AI Copilot right now.');
      } finally {
        inFlightRef.current = false;
        setIsSending(false);
      }
    },
    [
      draftPrompt,
      threadId,
      getAgentRequestContext,
      applyAgentResponseActions,
      refreshThreads,
      scrollToBottom,
    ]
  );

  // Handle external assist triggers such as "Fix with AI Agent"
  useEffect(() => {
    if (!composerDraftRequest) return;
    if (composerDraftRequest.seq === lastDraftSeqRef.current) return;
    lastDraftSeqRef.current = composerDraftRequest.seq;

    if (composerDraftRequest.autoSend && !inFlightRef.current) {
      sendMessage(composerDraftRequest.text);
    } else {
      setDraftPrompt(composerDraftRequest.text);
      composerRef.current?.focus();
    }
  }, [composerDraftRequest, sendMessage]);

  const handleConfirm = async (msgId: string, actionIdx: number, action: AgentAction) => {
    const key = `${msgId}:${actionIdx}`;
    if (confirmingKey || confirmedMap[key]) return;
    setConfirmingKey(key);
    try {
      const res = await executeConfirmedAction(action, msgId);
      if (res.ok) {
        setConfirmedMap((prev) => ({ ...prev, [key]: res.notice || 'Executed.' }));
      } else {
        setErrorBanner(res.notice || 'Action could not be completed.');
      }
    } finally {
      setConfirmingKey(null);
    }
  };

  const handleUndo = (msgId: string) => {
    const didUndo = undoTopTurn();
    if (didUndo) {
      setNoticeMap((prev) => ({ ...prev, [msgId]: 'Reverted changes from this turn.' }));
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <aside
      aria-label="AI Agent Chat Sidebar"
      className="w-full lg:w-[300px] xl:w-[356px] shrink-0 border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-slate-950/80 backdrop-blur-2xl flex flex-col lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)]"
    >
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3 relative">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-500 text-slate-950 shadow-md shadow-sky-500/20 ring-1 ring-white/20">
            <Bot className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-xs font-extrabold text-white truncate">RenderPy Copilot</h2>
              <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-1.5 py-0 text-[9px] font-bold text-emerald-300 uppercase tracking-wide">
                Live
              </span>
            </div>
            <p className="text-[10px] text-slate-400 flex items-center gap-1 truncate">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isSending ? 'bg-amber-400 animate-ping' : 'bg-emerald-400 animate-pulse'
                }`}
              />
              <span>{isSending ? 'Analyzing & Editing...' : 'Studio Copilot Ready'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowThreads((prev) => !prev)}
            title="Switch conversation thread"
            aria-label="Conversation history"
            className={`rounded-lg border px-1.5 py-1.5 transition ${
              showThreads
                ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                : 'border-white/10 bg-white/[0.04] text-slate-400 hover:bg-white/10 hover:text-white'
            }`}
          >
            <History className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleNewChat}
            title="New conversation"
            aria-label="New conversation"
            className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Hide AI Agent panel"
            aria-label="Hide AI Agent panel"
            className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <PanelRightClose className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Thread Switcher Dropdown */}
        {showThreads && (
          <div className="absolute left-3 right-3 top-full mt-1.5 z-30 rounded-2xl border border-white/15 bg-slate-900/95 p-2 shadow-2xl backdrop-blur-xl max-h-60 overflow-y-auto space-y-1">
            <div className="flex items-center justify-between px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <span>Saved Threads ({threads.length})</span>
              <button
                type="button"
                onClick={() => setShowThreads(false)}
                className="text-slate-400 hover:text-white"
              >
                Close
              </button>
            </div>
            {threads.length === 0 ? (
              <p className="px-2 py-3 text-[11px] text-slate-400 text-center">
                No previous conversations yet.
              </p>
            ) : (
              threads.map((t) => (
                <div
                  key={t.thread_id}
                  onClick={() => handleSelectThread(t.thread_id)}
                  className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-[11px] cursor-pointer transition ${
                    t.thread_id === threadId
                      ? 'bg-sky-500/20 border border-sky-400/35 text-white'
                      : 'hover:bg-white/[0.06] text-slate-300 border border-transparent'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold truncate">{t.title || 'Studio Chat'}</p>
                    <p className="text-[10px] text-slate-500">{t.message_count} messages</p>
                  </div>
                  <button
                    type="button"
                    title="Delete thread"
                    onClick={(e) => handleDeleteThread(t.thread_id, e)}
                    className="rounded-md p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 transition shrink-0"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Live Active Scene Context Pills */}
      <div className="shrink-0 flex flex-wrap items-center gap-1.5 border-b border-white/[0.06] bg-white/[0.015] px-3.5 py-2">
        <span
          title={`${activeContextLabel}${
            summary.mode === 'svg' && summary.selectedLayerLabel
              ? ` • ${summary.selectedLayerLabel}`
              : summary.mode === 'icon_animator' && summary.iconName
              ? ` • ${summary.iconName}`
              : ''
          }`}
          className="inline-flex items-center gap-1 rounded-md border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300 max-w-[220px] truncate"
        >
          <Layers className="h-2.5 w-2.5 shrink-0" />
          <span className="truncate">
            @{activeContextLabel}
            {summary.mode === 'svg' && summary.selectedLayerLabel
              ? ` • ${summary.selectedLayerLabel}`
              : summary.mode === 'icon_animator' && summary.iconName
              ? ` • ${summary.iconName}`
              : ''}
          </span>
        </span>
        <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] font-mono text-slate-400">
          {summary.specs.width}×{summary.specs.height}
        </span>
        <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] font-mono text-slate-400">
          {summary.specs.fps} FPS • {summary.specs.duration}s
        </span>
        {summary.errorText && (
          <span className="rounded-md border border-rose-500/30 bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold text-rose-300">
            Error Active
          </span>
        )}
      </div>

      {/* Error Alert */}
      {errorBanner && (
        <div className="mx-3 mt-2.5 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-950/40 px-3 py-2 text-[11px] text-rose-200">
          <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 space-y-1.5">
            <span className="leading-snug break-words block">{errorBanner}</span>
            {/(api key|quota|429|401|403|gemini)/i.test(errorBanner) && (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('renderpy:open-api-keys'))}
                className="rounded-lg border border-amber-400/40 bg-amber-500/20 px-2.5 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-500/30 transition"
              >
                Add / Rotate API Keys
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="text-[10px] font-bold text-rose-300 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Conversation History Stream */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {isLoadingHistory ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
            <span>Loading thread history...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="space-y-3 pt-2">
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                <span>Action Copilot Connected</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Ask me to animate SVG layers, edit easing &amp; camera zoom, adjust Icon Lab colors/SEO, fix broken Python scripts, or configure render specs.
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Try on {activeContextLabel}
              </span>
              <div className="flex flex-col gap-1.5">
                {suggestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => sendMessage(item)}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[11px] text-slate-200 hover:border-sky-400/40 hover:bg-sky-500/10 hover:text-white transition text-left"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[88%] rounded-2xl rounded-tr-sm border border-sky-400/25 bg-gradient-to-br from-sky-500/20 to-indigo-500/15 px-3.5 py-2.5 text-xs text-slate-100 leading-relaxed shadow-sm whitespace-pre-wrap break-words">
                    {msg.content}
                  </div>
                </div>
              );
            }

            const steps = Array.isArray(msg.steps) ? msg.steps : [];
            const actions = Array.isArray(msg.actions) ? msg.actions : [];
            const immediateBadges = actions.filter((a) => !a.requires_confirmation);
            const confirmActions = actions
              .map((a, idx) => ({ action: a, idx }))
              .filter(({ action }) => Boolean(action.requires_confirmation));
            const undoEligible = canUndoMessage(msg.id);
            const isLiveSessionMsg = liveTurnIdsRef.current.has(msg.id);
            const origin = confirmOriginMap[msg.id];
            const isStaleOrigin = Boolean(
              origin && (origin.targetMode !== summary.mode || origin.assetKey !== summary.assetKey)
            );
            const turnNotice = noticeMap[msg.id];

            return (
              <div key={msg.id} className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="h-3 w-3 text-sky-400" />
                    <span className="text-slate-200">RenderPy Copilot</span>
                  </div>
                  {undoEligible && (
                    <button
                      type="button"
                      onClick={() => handleUndo(msg.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25 transition"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      <span>Undo</span>
                    </button>
                  )}
                </div>

                {steps.length > 0 && (
                  <div className="rounded-xl border border-white/[0.08] bg-slate-900/80 p-2.5 space-y-1.5 text-[11px]">
                    {steps.map((st, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-slate-300">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span className="leading-snug break-words">{st}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="rounded-2xl rounded-tl-sm border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 space-y-2.5 text-xs text-slate-200 leading-relaxed">
                  <p className="whitespace-pre-wrap break-words">{msg.content}</p>

                  {immediateBadges.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {immediateBadges.map((act, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-200"
                        >
                          <Wand2 className="h-2.5 w-2.5" />
                          <span>{summarizeActionBadge(act)}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {turnNotice && (
                    <p className="text-[10px] font-medium text-emerald-300/90 border-t border-white/[0.06] pt-1.5">
                      {turnNotice}
                    </p>
                  )}

                  {confirmActions.map(({ action, idx }) => {
                    const key = `${msg.id}:${idx}`;
                    const doneMsg = confirmedMap[key];
                    const busy = confirmingKey === key;
                    const label =
                      action.type === 'start_render'
                        ? action.payload?.reason || 'Start final video render'
                        : `Apply script ${action.payload?.inspection?.filename || ''}`;

                    return (
                      <div
                        key={key}
                        className="rounded-xl border border-indigo-400/30 bg-indigo-950/30 p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                            Requires Confirmation
                          </span>
                          <span className="block text-[11px] text-slate-200 truncate">{label}</span>
                        </div>
                        {doneMsg ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-1 text-[10px] font-bold text-emerald-300 shrink-0">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Confirmed</span>
                          </span>
                        ) : !isLiveSessionMsg ? (
                          <span className="rounded-lg bg-white/[0.05] px-2 py-1 text-[10px] text-slate-400 shrink-0">
                            Archived
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy || isStaleOrigin}
                            title={
                              isStaleOrigin
                                ? 'Return to original mode/asset to confirm this action'
                                : 'Confirm and execute action'
                            }
                            onClick={() => handleConfirm(msg.id, idx, action)}
                            className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-sky-400 to-indigo-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 shadow hover:brightness-110 transition disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                          >
                            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                            <span>Confirm</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}

        {isSending && (
          <div className="flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 text-xs text-slate-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
            <span>Copilot is planning studio actions...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Bottom Prompt Composer */}
      <div className="shrink-0 border-t border-white/[0.08] bg-slate-950/90 p-3 space-y-2">
        {messages.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {suggestions.slice(0, 2).map((item) => (
              <button
                key={item}
                type="button"
                disabled={isSending}
                onClick={() => sendMessage(item)}
                className="rounded-lg border border-white/[0.07] bg-white/[0.025] px-2 py-0.5 text-[10px] text-slate-400 hover:border-sky-400/40 hover:text-sky-200 transition truncate max-w-full"
              >
                {item}
              </button>
            ))}
          </div>
        )}

        <div className="rounded-2xl border border-white/10 bg-slate-900/90 p-2.5 focus-within:border-sky-400/60 transition shadow-inner">
          <label htmlFor="ai-agent-composer" className="sr-only">
            Message RenderPy Copilot
          </label>
          <textarea
            ref={composerRef}
            id="ai-agent-composer"
            name="agentPrompt"
            rows={2}
            value={draftPrompt}
            disabled={isSending}
            onChange={(e) => setDraftPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !(e.nativeEvent as any).isComposing) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder={`Ask Copilot about ${activeContextLabel}...`}
            className="w-full resize-none bg-transparent text-xs text-slate-100 placeholder-slate-500 focus:outline-none leading-relaxed disabled:opacity-60"
          />

          <div className="mt-2 flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
              <span className="rounded-md bg-indigo-500/15 border border-indigo-400/25 px-1.5 py-0.5 text-[9px] font-mono text-indigo-300">
                Gemini 4 Copilot
              </span>
              <span className="hidden xl:inline text-[10px] text-slate-500">Enter to send</span>
            </div>

            <button
              type="button"
              disabled={isSending || !draftPrompt.trim()}
              onClick={() => sendMessage()}
              title="Send message"
              aria-label="Send message"
              className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-tr from-sky-400 to-indigo-500 text-slate-950 shadow-md shadow-sky-500/25 hover:brightness-110 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isSending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ArrowUp className="h-3.5 w-3.5 stroke-[2.5]" />
              )}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
