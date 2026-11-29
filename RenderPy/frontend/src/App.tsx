import React, { useEffect, useState } from 'react';
import { Film, HardDrive, Zap } from 'lucide-react';
import { SystemInfo } from './types/pywebview';
import { studioApi } from './services/api';
import UnifiedStudio from './components/UnifiedStudio';

export default function App() {
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [isReady, setIsReady] = useState(false);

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

  return (
    <div className="studio-mesh-bg min-h-screen w-full flex flex-col font-sans text-slate-100">
      {/* Top Studio Navigation Bar */}
      <header className="sticky top-0 z-50 flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] bg-slate-950/80 px-6 sm:px-10 lg:px-12 backdrop-blur-2xl">
        <div className="flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-500 text-slate-950 shadow-lg shadow-sky-500/20 ring-1 ring-white/20">
            <Film className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold tracking-tight text-white">RenderPy</span>
              <span className="rounded-md bg-white/[0.08] px-2 py-0.5 text-[10px] font-bold text-sky-300 border border-white/10 uppercase tracking-wider">
                Studio
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Next-Gen Python Vector Animation Renderer</p>
          </div>
        </div>

        {/* System Diagnostics Badges */}
        <div className="flex items-center gap-2.5 text-xs">
          {/* FFmpeg Badge */}
          <div className="hidden sm:flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-1.5 backdrop-blur-md">
            <HardDrive className={`h-3.5 w-3.5 ${systemInfo?.ffmpeg_installed ? 'text-emerald-400' : 'text-amber-400'}`} />
            <span className="text-slate-300 font-medium">
              {systemInfo?.ffmpeg_installed ? 'FFmpeg Ready' : 'FFmpeg Missing'}
            </span>
          </div>

          {/* Turbo Multi-core Badge */}
          <div className="flex items-center gap-1.5 rounded-xl border border-sky-500/20 bg-sky-500/10 px-3.5 py-1.5 text-sky-300 font-mono font-medium backdrop-blur-md">
            <Zap className="h-3.5 w-3.5 text-sky-400 fill-current" />
            <span>{systemInfo ? `${systemInfo.cpu_cores} Cores Turbo` : 'Multi-Core'}</span>
          </div>

          {/* Engine Status */}
          <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[11px] backdrop-blur-md">
            <div className={`h-2 w-2 rounded-full ${isReady ? 'bg-emerald-400 shadow-sm shadow-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <span className="text-slate-300 font-medium">
              {isReady ? 'Connected' : 'Connecting...'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 w-full px-4 py-8 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-6xl space-y-8 pb-24">
          <UnifiedStudio systemInfo={systemInfo} isReady={isReady} />
        </div>
      </main>
    </div>
  );
}
