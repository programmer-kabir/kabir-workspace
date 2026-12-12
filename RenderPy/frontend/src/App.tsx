import React, { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  FileCode2,
  FileVideo,
  Film,
  HardDrive,
  KeyRound,
  Layers,
  Loader2,
  LogOut,
  Sparkles,
  User,
  Wand2,
  Zap,
} from 'lucide-react';
import { SystemInfo } from './types/pywebview';
import { AiStatusResponse, studioApi, VideoDetailRecord } from './services/api';
import { AuthProvider, useAuth } from './context/AuthContext';
import { StudioAgentProvider, StudioTab, useStudioAgent } from './context/StudioAgentContext';
import AiAgentChatSidebar from './components/AiAgentChatSidebar';
import ApiKeyManagerModal from './components/ApiKeyManagerModal';
import AuthPage from './components/AuthPage';
import MyVideosGallery from './components/MyVideosGallery';
import UnifiedStudio, { StudioCreationMode } from './components/UnifiedStudio';

function StudioShell() {
  const { user, loading, logout } = useAuth();
  const {
    summary,
    registerNavigationHandler,
    registerOpenChatHandler,
    clearUndoStack,
    updateSummary,
    globalRender,
    navigateToStudio,
  } = useStudioAgent();
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [isReady, setIsReady] = useState(false);

  const [activeTab, setActiveTab] = useState<'studio' | 'videos'>('studio');
  const [creationMode, setCreationMode] = useState<StudioCreationMode>('ai');
  const [isAgentChatOpen, setIsAgentChatOpen] = useState(true);
  const [isApiKeysOpen, setIsApiKeysOpen] = useState(false);
  const [aiKeyStatus, setAiKeyStatus] = useState<AiStatusResponse | null>(null);
  const [videosRefreshSignal, setVideosRefreshSignal] = useState(0);
  const [videoCount, setVideoCount] = useState<number | null>(null);
  const [reopenRequest, setReopenRequest] = useState<{ video: VideoDetailRecord; seq: number } | null>(null);

  useEffect(() => {
    const init = async () => {
      try {
        const info = await studioApi.get_system_info();
        setSystemInfo(info);
        setIsReady(true);
      } catch (e) {
        console.error('Failed to load system info:', e);
      }
    };

    init();
    window.addEventListener('pywebviewready', init);
    return () => window.removeEventListener('pywebviewready', init);
  }, []);

  useEffect(() => {
    const onVideoSaved = () => setVideosRefreshSignal((n) => n + 1);
    window.addEventListener('renderpy:video-saved', onVideoSaved);
    return () => window.removeEventListener('renderpy:video-saved', onVideoSaved);
  }, []);

  useEffect(() => {
    if (!user) {
      setVideoCount(null);
      setAiKeyStatus(null);
      setIsApiKeysOpen(false);
      setReopenRequest(null);
      setActiveTab('studio');
      setCreationMode('ai');
      return;
    }
    studioApi.listVideos({ limit: 1 }).then((res) => {
      if (res.success) {
        setVideoCount(res.total);
      }
    });
    studioApi.get_ai_status().then((st) => setAiKeyStatus(st)).catch(() => {});
  }, [user, videosRefreshSignal]);

  useEffect(() => {
    const onOpenKeys = () => setIsApiKeysOpen(true);
    const onKeysUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<AiStatusResponse>)?.detail;
      if (detail) setAiKeyStatus(detail);
    };
    window.addEventListener('renderpy:open-api-keys', onOpenKeys);
    window.addEventListener('renderpy:ai-keys-updated', onKeysUpdated);
    return () => {
      window.removeEventListener('renderpy:open-api-keys', onOpenKeys);
      window.removeEventListener('renderpy:ai-keys-updated', onKeysUpdated);
    };
  }, []);

  const handleVideoSaved = useCallback(() => {
    setVideosRefreshSignal((n) => n + 1);
  }, []);

  const handleOpenInStudio = useCallback((video: VideoDetailRecord) => {
    if (video.source_mode === 'icon') {
      setCreationMode('icon_animator');
    } else if (video.svg_content) {
      setCreationMode('svg');
    } else if (video.script_code) {
      setCreationMode(video.source_mode === 'ai' ? 'ai' : 'script');
    }
    setReopenRequest((prev) => ({ video, seq: (prev?.seq ?? 0) + 1 }));
    setActiveTab('studio');
  }, []);

  useEffect(() => {
    registerNavigationHandler((tab?: StudioTab, mode?: StudioCreationMode) => {
      if (mode) setCreationMode(mode);
      if (tab) setActiveTab(tab);
    });
    registerOpenChatHandler(() => setIsAgentChatOpen(true));
  }, [registerNavigationHandler, registerOpenChatHandler]);

  useEffect(() => {
    updateSummary({ activeTab });
  }, [activeTab, updateSummary]);

  useEffect(() => {
    clearUndoStack();
  }, [user?.id, clearUndoStack]);

  const railModes: Array<{
    id: StudioCreationMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'ai', label: 'AI Prompt', icon: Wand2 },
    { id: 'svg', label: 'SVG Motion', icon: Layers },
    { id: 'icon_animator', label: 'Icon Lab', icon: Sparkles },
    { id: 'script', label: 'Script', icon: FileCode2 },
  ];

  return (
    <div className="studio-mesh-bg min-h-screen w-full flex flex-col font-sans text-slate-100">
      {/* Slim Top Header Bar */}
      <header className="sticky top-0 z-50 flex h-14 shrink-0 items-center justify-between border-b border-white/[0.08] bg-slate-950/90 px-4 sm:px-6 backdrop-blur-2xl">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-500 text-slate-950 shadow-lg shadow-sky-500/20 ring-1 ring-white/20">
            <Film className="h-4 w-4" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-extrabold tracking-tight text-white">RenderPy</span>
            <span className="rounded-md bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-bold text-sky-300 border border-white/10 uppercase tracking-wider">
              Studio
            </span>
          </div>
          <span className="hidden xl:inline-block text-[11px] text-slate-500 border-l border-white/10 pl-3">
            Python Vector Motion Workspace
          </span>
        </div>

        {/* Right Diagnostics + Account Pill */}
        <div className="flex items-center gap-2 text-xs">
          {globalRender?.active && (
            <button
              type="button"
              onClick={() => navigateToStudio('studio', globalRender.mode)}
              title={`Active render: ${globalRender.label}`}
              className="flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25 transition"
            >
              <Loader2 className="h-3 w-3 animate-spin text-sky-300" />
              <span className="truncate max-w-[130px]">Rendering {globalRender.percent}%</span>
            </button>
          )}
          <div className="hidden lg:flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px]">
            <HardDrive
              className={`h-3 w-3 ${systemInfo?.ffmpeg_installed ? 'text-emerald-400' : 'text-amber-400'}`}
            />
            <span className="text-slate-300 font-medium">
              {systemInfo?.ffmpeg_installed ? 'FFmpeg Ready' : 'FFmpeg Missing'}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-1 rounded-lg border border-sky-500/20 bg-sky-500/10 px-2.5 py-1 text-[11px] text-sky-300 font-mono font-medium">
            <Zap className="h-3 w-3 text-sky-400 fill-current" />
            <span>{systemInfo ? `${systemInfo.cpu_cores} Cores` : 'Multi-Core'}</span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px]">
            <div
              className={`h-1.5 w-1.5 rounded-full ${
                isReady ? 'bg-emerald-400 shadow-sm shadow-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            <span className="text-slate-300 font-medium">{isReady ? 'Connected' : 'Connecting...'}</span>
          </div>

          {user && (
            <div className="flex items-center gap-1.5 pl-1">
              <button
                type="button"
                onClick={() => setIsApiKeysOpen(true)}
                title="Manage Gemini API keys & automatic rotation pool (min 3 keys)"
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  aiKeyStatus && (aiKeyStatus.active_keys_count ?? 0) === 0
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    : aiKeyStatus?.source === 'custom'
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                    : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <KeyRound
                  className={`h-3.5 w-3.5 ${
                    aiKeyStatus && (aiKeyStatus.active_keys_count ?? 0) === 0
                      ? 'text-amber-400'
                      : aiKeyStatus?.source === 'custom'
                      ? 'text-emerald-400'
                      : 'text-sky-400'
                  }`}
                />
                <span className="hidden sm:inline">
                  {aiKeyStatus
                    ? (aiKeyStatus.active_keys_count ?? 0) > 0
                      ? `API Keys (${aiKeyStatus.active_keys_count})`
                      : 'Add 3+ Keys'
                    : 'API Keys'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsAgentChatOpen((prev) => !prev)}
                title={isAgentChatOpen ? 'Hide AI Agent panel' : 'Show AI Agent panel'}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  isAgentChatOpen
                    ? 'border-sky-400/40 bg-sky-500/15 text-sky-200 shadow-sm'
                    : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <Bot className="h-3.5 w-3.5 text-sky-400" />
                <span className="hidden sm:inline">AI Agent</span>
              </button>

              <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-200">
                <User className="h-3.5 w-3.5 text-sky-400" />
                <span>@{user.username}</span>
              </div>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-200 transition"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Body */}
      {loading ? (
        <main className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-400 p-6">
          <Loader2 className="h-7 w-7 animate-spin text-sky-400" />
          <p className="text-xs font-medium">Checking session...</p>
        </main>
      ) : !user ? (
        <main className="flex-1 w-full px-4 py-6">
          <AuthPage />
        </main>
      ) : (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0">
          {/* Far-Left Workspace Navigation Rail */}
          <nav
            aria-label="Workspace Navigation"
            className="flex lg:flex-col items-center justify-between lg:justify-start gap-1.5 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-slate-950/80 px-3 py-2 lg:px-2 lg:py-4 lg:w-[82px] lg:shrink-0 lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] overflow-x-auto backdrop-blur-2xl z-40"
          >
            <div className="flex lg:flex-col items-center gap-1.5 w-auto lg:w-full">
              {railModes.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === 'studio' && creationMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setCreationMode(item.id);
                      setActiveTab('studio');
                      window.scrollTo({ top: 0, behavior: 'auto' });
                    }}
                    className={`group flex lg:flex-col items-center justify-center gap-1.5 lg:gap-1 rounded-xl px-3 py-2 lg:px-1.5 lg:py-2.5 lg:w-full text-[11px] lg:text-[10px] font-semibold transition shrink-0 ${
                      isActive
                        ? 'bg-gradient-to-br from-sky-500/25 to-indigo-500/25 text-white border border-sky-400/40 shadow-md shadow-sky-500/10'
                        : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100 border border-transparent'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 transition ${
                        isActive ? 'text-sky-300' : 'text-slate-400 group-hover:text-sky-300'
                      }`}
                    />
                    <span className="leading-tight whitespace-nowrap">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="hidden lg:block w-10 border-t border-white/[0.08] my-1.5" />

            <button
              type="button"
              onClick={() => {
                setActiveTab('videos');
                setVideosRefreshSignal((n) => n + 1);
              }}
              className={`relative flex lg:flex-col items-center justify-center gap-1.5 lg:gap-1 rounded-xl px-3 py-2 lg:px-1.5 lg:py-2.5 lg:w-full text-[11px] lg:text-[10px] font-semibold transition shrink-0 ${
                activeTab === 'videos'
                  ? 'bg-gradient-to-br from-sky-500 to-indigo-500 text-slate-950 font-bold shadow-md shadow-sky-500/20'
                  : 'text-slate-300 hover:bg-white/[0.06] hover:text-white border border-white/[0.08] bg-white/[0.02]'
              }`}
            >
              <FileVideo className="h-4 w-4" />
              <span className="leading-tight whitespace-nowrap">My Videos</span>
              {videoCount !== null && (
                <span
                  className={`lg:absolute lg:top-1 lg:right-1 rounded-full px-1.5 py-0 text-[9px] font-bold ${
                    activeTab === 'videos'
                      ? 'bg-slate-950/25 text-slate-950'
                      : 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                  }`}
                >
                  {videoCount}
                </span>
              )}
            </button>
          </nav>

          {/* Center & Options Workspace */}
          <div className="flex-1 min-w-0">
            <div className={activeTab === 'studio' ? 'block' : 'hidden'}>
              <UnifiedStudio
                key={user.id}
                systemInfo={systemInfo}
                isReady={isReady}
                creationMode={creationMode}
                onCreationModeChange={setCreationMode}
                reopenRequest={reopenRequest}
                onVideoSaved={handleVideoSaved}
                isAgentChatOpen={isAgentChatOpen}
              />
            </div>

            {activeTab === 'videos' && (
              <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
                <MyVideosGallery
                  refreshSignal={videosRefreshSignal}
                  onGoToStudio={() => setActiveTab('studio')}
                  onOpenInStudio={handleOpenInStudio}
                  onTotalCountChange={setVideoCount}
                />
              </div>
            )}
          </div>

          {/* Right-Side Live AI Agent Copilot */}
          <AiAgentChatSidebar
            key={user.id}
            isOpen={isAgentChatOpen}
            onClose={() => setIsAgentChatOpen(false)}
            activeContextLabel={
              activeTab === 'videos'
                ? 'My Videos'
                : creationMode === 'svg'
                ? 'SVG Motion'
                : creationMode === 'icon_animator'
                ? 'Icon Lab'
                : creationMode === 'script'
                ? 'Python Script'
                : 'AI Prompt'
            }
          />

          <ApiKeyManagerModal
            isOpen={isApiKeysOpen}
            onClose={() => setIsApiKeysOpen(false)}
            onUpdated={(nextStatus) => setAiKeyStatus(nextStatus)}
            focusModel={summary.preferredModel || 'gemini-4-hydrogen'}
          />
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <StudioAgentProvider>
        <StudioShell />
      </StudioAgentProvider>
    </AuthProvider>
  );
}
