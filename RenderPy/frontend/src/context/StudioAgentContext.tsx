import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AgentAction } from '../services/api';

export type StudioTab = 'studio' | 'videos';
export type CreationMode = 'ai' | 'svg' | 'icon_animator' | 'script';

export interface StudioSpecs {
  duration: number;
  width: number;
  height: number;
  fps: number;
  format: string;
  preset: string;
}

export interface StudioSummary {
  activeTab: StudioTab;
  mode: CreationMode;
  specs: StudioSpecs;
  selectedLayerKey: string;
  selectedLayerLabel?: string;
  hasSvg: boolean;
  hasStage: boolean;
  hasScript: boolean;
  isRendering: boolean;
  isGenerating: boolean;
  errorText: string | null;
  assetKey: string;
  iconName?: string;
  preferredModel?: string;
  strictModel?: boolean;
}

export interface UndoEntry {
  messageId: string;
  assetKey: string;
  domain: 'unified' | 'icon';
  snapshot: any;
}

export interface TurnExecutionResult {
  appliedCount: number;
  notice?: string;
}

export interface UnifiedStudioAdapter {
  getContext: () => Record<string, any>;
  captureSnapshot: () => any;
  restoreSnapshot: (snapshot: any) => void;
  applyImmediateActions: (
    actions: AgentAction[],
    effectiveMode?: CreationMode
  ) => Promise<{ notice?: string; assetKey?: string }>;
  executeConfirmedAction: (action: AgentAction) => Promise<{ ok: boolean; notice?: string }>;
}

export interface IconLabAdapter {
  getContext: () => Record<string, any>;
  captureSnapshot: () => any;
  restoreSnapshot: (snapshot: any) => void;
  applyImmediateActions: (
    actions: AgentAction[]
  ) => Promise<{ notice?: string; assetKey?: string }> | { notice?: string; assetKey?: string };
  executeConfirmedAction: (action: AgentAction) => Promise<{ ok: boolean; notice?: string }>;
}

export interface GlobalRenderState {
  active: boolean;
  percent: number;
  mode: CreationMode;
  label: string;
}

interface StudioAgentContextValue {
  summary: StudioSummary;
  updateSummary: (partial: Partial<StudioSummary>) => void;
  registerUnifiedAdapter: (adapter: UnifiedStudioAdapter | null) => void;
  registerIconAdapter: (adapter: IconLabAdapter | null) => void;
  registerNavigationHandler: (fn: (tab?: StudioTab, mode?: CreationMode) => void) => void;
  getAgentRequestContext: () => Record<string, any>;
  applyAgentResponseActions: (
    messageId: string,
    actions: AgentAction[]
  ) => Promise<TurnExecutionResult>;
  executeConfirmedAction: (action: AgentAction, messageId: string) => Promise<{ ok: boolean; notice?: string }>;
  canUndoMessage: (messageId: string) => boolean;
  undoTopTurn: () => boolean;
  clearUndoStack: () => void;
  undoCount: number;
  composerDraftRequest: { text: string; autoSend: boolean; seq: number } | null;
  requestAgentAssist: (text: string, autoSend?: boolean) => void;
  onOpenChatRequested?: () => void;
  registerOpenChatHandler: (fn: () => void) => void;
  globalRender: GlobalRenderState | null;
  setGlobalRender: (state: GlobalRenderState | null) => void;
  navigateToStudio: (tab?: StudioTab, mode?: CreationMode) => void;
}

const DEFAULT_SUMMARY: StudioSummary = {
  activeTab: 'studio',
  mode: 'ai',
  specs: { duration: 5.0, width: 1920, height: 1080, fps: 30, format: 'mp4', preset: 'ultrafast' },
  selectedLayerKey: '__scene__',
  hasSvg: false,
  hasStage: false,
  hasScript: false,
  isRendering: false,
  isGenerating: false,
  errorText: null,
  assetKey: 'default',
  preferredModel: 'gemini-4-hydrogen',
  strictModel: true,
};

const StudioAgentContext = createContext<StudioAgentContextValue | null>(null);

export function StudioAgentProvider({ children }: { children: React.ReactNode }) {
  const [summary, setSummary] = useState<StudioSummary>(DEFAULT_SUMMARY);
  const summaryRef = useRef<StudioSummary>(DEFAULT_SUMMARY);

  const unifiedRef = useRef<UnifiedStudioAdapter | null>(null);
  const iconRef = useRef<IconLabAdapter | null>(null);
  const navHandlerRef = useRef<((tab?: StudioTab, mode?: CreationMode) => void) | null>(null);
  const openChatRef = useRef<(() => void) | null>(null);

  const undoStackRef = useRef<UndoEntry[]>([]);
  const [undoVersion, setUndoVersion] = useState(0);
  const [composerDraftRequest, setComposerDraftRequest] = useState<{
    text: string;
    autoSend: boolean;
    seq: number;
  } | null>(null);
  const [globalRender, setGlobalRender] = useState<GlobalRenderState | null>(null);

  const updateSummary = useCallback((partial: Partial<StudioSummary>) => {
    setSummary((prev) => {
      const next = { ...prev, ...partial };
      summaryRef.current = next;
      return next;
    });
  }, []);

  const registerUnifiedAdapter = useCallback((adapter: UnifiedStudioAdapter | null) => {
    unifiedRef.current = adapter;
  }, []);

  const registerIconAdapter = useCallback((adapter: IconLabAdapter | null) => {
    iconRef.current = adapter;
  }, []);

  const registerNavigationHandler = useCallback(
    (fn: (tab?: StudioTab, mode?: CreationMode) => void) => {
      navHandlerRef.current = fn;
    },
    []
  );

  const registerOpenChatHandler = useCallback((fn: () => void) => {
    openChatRef.current = fn;
  }, []);

  const requestAgentAssist = useCallback((text: string, autoSend = false) => {
    openChatRef.current?.();
    setComposerDraftRequest((prev) => ({ text, autoSend, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const clearUndoStack = useCallback(() => {
    if (undoStackRef.current.length === 0) return;
    undoStackRef.current = [];
    setUndoVersion((v) => v + 1);
  }, []);

  const navigateToStudio = useCallback((tab?: StudioTab, mode?: CreationMode) => {
    navHandlerRef.current?.(tab, mode);
  }, []);

  const getAgentRequestContext = useCallback((): Record<string, any> => {
    const cur = summaryRef.current;
    const base: Record<string, any> = {
      active_tab: cur.activeTab,
      mode: cur.mode,
      specs: cur.specs,
      selected_layer_key: cur.selectedLayerKey,
      has_svg: cur.hasSvg,
      has_stage: cur.hasStage,
      has_script: cur.hasScript,
      is_rendering: cur.isRendering,
      error_text: cur.errorText,
      preferred_model: cur.preferredModel,
      strict_model: cur.strictModel ?? true,
    };
    if (cur.mode === 'icon_animator' && iconRef.current) {
      return { ...base, ...iconRef.current.getContext() };
    }
    if (unifiedRef.current) {
      return { ...base, ...unifiedRef.current.getContext() };
    }
    return base;
  }, []);

  const applyAgentResponseActions = useCallback(
    async (messageId: string, actions: AgentAction[]): Promise<TurnExecutionResult> => {
      if (!actions || actions.length === 0) {
        return { appliedCount: 0 };
      }

      // First process any mode/tab switches synchronously
      let targetMode = summaryRef.current.mode;
      for (const act of actions) {
        if (act.type === 'switch_mode') {
          const nextTab = act.payload?.tab as StudioTab | undefined;
          const nextMode = act.payload?.mode as CreationMode | undefined;
          navHandlerRef.current?.(nextTab, nextMode);
          if (nextMode) targetMode = nextMode;
        }
      }

      // Filter immediate non-confirmation actions
      const immediate = actions.filter(
        (a) => a.type !== 'switch_mode' && a.type !== 'start_render' && !a.requires_confirmation
      );
      if (immediate.length === 0) {
        return { appliedCount: 0 };
      }

      const createSvgAction = immediate.find((a) => a.type === 'create_svg_asset');
      if (createSvgAction) {
        const assetTarget: CreationMode =
          createSvgAction.payload?.target === 'svg' ? 'svg' : 'icon_animator';
        if (targetMode !== assetTarget) {
          navHandlerRef.current?.('studio', assetTarget);
          targetMode = assetTarget;
        }
      }

      const iconActionTypes = new Set(['update_icon_style', 'update_icon_seo']);
      const isIconTurn =
        targetMode === 'icon_animator' ||
        immediate.some((a) => iconActionTypes.has(a.type)) ||
        (createSvgAction ? createSvgAction.payload?.target !== 'svg' : false);

      if (isIconTurn && iconRef.current) {
        const snap = iconRef.current.captureSnapshot();
        const res = await iconRef.current.applyImmediateActions(immediate);
        const resolvedAssetKey = res.assetKey || summaryRef.current.assetKey;
        summaryRef.current = {
          ...summaryRef.current,
          mode: 'icon_animator',
          assetKey: resolvedAssetKey,
        };
        undoStackRef.current.push({
          messageId,
          assetKey: resolvedAssetKey,
          domain: 'icon',
          snapshot: snap,
        });
        setUndoVersion((v) => v + 1);
        return { appliedCount: immediate.length, notice: res.notice };
      }

      if (unifiedRef.current) {
        const snap = unifiedRef.current.captureSnapshot();
        const res = await unifiedRef.current.applyImmediateActions(immediate, targetMode);
        const resolvedAssetKey = res.assetKey || summaryRef.current.assetKey;
        summaryRef.current = {
          ...summaryRef.current,
          mode: targetMode,
          assetKey: resolvedAssetKey,
        };
        undoStackRef.current.push({
          messageId,
          assetKey: resolvedAssetKey,
          domain: 'unified',
          snapshot: snap,
        });
        setUndoVersion((v) => v + 1);
        return { appliedCount: immediate.length, notice: res.notice };
      }

      return { appliedCount: 0 };
    },
    []
  );

  const executeConfirmedAction = useCallback(
    async (action: AgentAction, messageId: string): Promise<{ ok: boolean; notice?: string }> => {
      const mode = summaryRef.current.mode;
      if (mode === 'icon_animator' && iconRef.current) {
        if (action.type === 'update_icon_style' || action.type === 'update_icon_seo' || action.type === 'start_render') {
          return iconRef.current.executeConfirmedAction(action);
        }
      }
      if (unifiedRef.current) {
        if (action.type === 'update_script' || action.type === 'fix_script') {
          const snap = unifiedRef.current.captureSnapshot();
          undoStackRef.current.push({
            messageId,
            assetKey: summaryRef.current.assetKey,
            domain: 'unified',
            snapshot: snap,
          });
          setUndoVersion((v) => v + 1);
        }
        return unifiedRef.current.executeConfirmedAction(action);
      }
      return { ok: false, notice: 'Workspace adapter is not active.' };
    },
    []
  );

  const canUndoMessage = useCallback(
    (messageId: string): boolean => {
      const top = undoStackRef.current[undoStackRef.current.length - 1];
      if (!top) return false;
      return top.messageId === messageId && top.assetKey === summaryRef.current.assetKey;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [undoVersion, summary.assetKey]
  );

  const undoTopTurn = useCallback((): boolean => {
    const top = undoStackRef.current.pop();
    if (!top) return false;
    setUndoVersion((v) => v + 1);
    if (top.domain === 'icon' && iconRef.current) {
      iconRef.current.restoreSnapshot(top.snapshot);
      return true;
    }
    if (top.domain === 'unified' && unifiedRef.current) {
      unifiedRef.current.restoreSnapshot(top.snapshot);
      return true;
    }
    return false;
  }, []);

  return (
    <StudioAgentContext.Provider
      value={{
        summary,
        updateSummary,
        registerUnifiedAdapter,
        registerIconAdapter,
        registerNavigationHandler,
        getAgentRequestContext,
        applyAgentResponseActions,
        executeConfirmedAction,
        canUndoMessage,
        undoTopTurn,
        clearUndoStack,
        undoCount: undoStackRef.current.length,
        composerDraftRequest,
        requestAgentAssist,
        registerOpenChatHandler,
        globalRender,
        setGlobalRender,
        navigateToStudio,
      }}
    >
      {children}
    </StudioAgentContext.Provider>
  );
}

export function useStudioAgent(): StudioAgentContextValue {
  const ctx = useContext(StudioAgentContext);
  if (!ctx) {
    throw new Error('useStudioAgent must be used within a StudioAgentProvider');
  }
  return ctx;
}
