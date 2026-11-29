import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Wand2,
  Cpu,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Film,
  Zap,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { studioApi } from '../services/api';
import { ScriptMetadata } from '../types/pywebview';

interface AiPromptGeneratorProps {
  onScriptGenerated: (meta: ScriptMetadata, autoStartRender?: boolean) => void;
  currentMetadata: ScriptMetadata | null;
}

const INSPIRATION_PROMPTS = [
  {
    title: 'Neon Cyber Galaxy',
    prompt: 'Spinning neon cyber galaxy with glowing spiral arms, pulsating star core, and drifting cosmic dust particles.',
    duration: 5,
  },
  {
    title: 'Synthwave Sunset',
    prompt: 'Retro 80s synthwave sunset with glowing neon grid floor moving forward, purple mountains, and giant striped sun.',
    duration: 6,
  },
  {
    title: 'Sacred Mandala',
    prompt: 'Intricate golden and cyan sacred geometry mandala rotating with breathing concentric rings and flower of life patterns.',
    duration: 6,
  },
  {
    title: 'Deep Ocean Waves',
    prompt: 'Bioluminescent deep sea abstract flowing ribbon waves with vibrant turquoise and violet gradients shifting smoothly.',
    duration: 4,
  },
  {
    title: 'Quantum Atomic Core',
    prompt: 'Quantum atomic orbital rings spinning in 3D perspective around a pulsating plasma nucleus with particle trails.',
    duration: 5,
  },
];

export default function AiPromptGenerator({
  onScriptGenerated,
  currentMetadata,
}: AiPromptGeneratorProps) {
  const [prompt, setPrompt] = useState('');
  const [duration, setDuration] = useState(5);
  const [resolution, setResolution] = useState<{ width: number; height: number; label: string }>({
    width: 1920,
    height: 1080,
    label: '1080p FHD (16:9)',
  });
  const [fps, setFps] = useState(30);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<{ ready: boolean; masked_key?: string } | null>(null);

  useEffect(() => {
    studioApi.get_ai_status().then(setAiStatus).catch(() => {});
  }, []);

  const handleGenerate = async (autoRender = false) => {
    if (!prompt.trim()) {
      setError('Please enter a description for your animation.');
      return;
    }

    setError(null);
    setIsGenerating(true);
    setGenerationStep('Analyzing your prompt with Gemini AI...');

    try {
      setTimeout(() => {
        setGenerationStep('Synthesizing PyCairo vector curves and math animations...');
      }, 1500);

      setTimeout(() => {
        setGenerationStep('Verifying frame renderer & compiling contract...');
      }, 3500);

      const res = await studioApi.generate_ai_script({
        prompt: prompt.trim(),
        duration,
        width: resolution.width,
        height: resolution.height,
        fps,
      });

      if (!res.success) {
        throw new Error(res.error || 'Failed to generate animation script.');
      }

      setGenerationStep('Animation ready! Loading into Studio pipeline...');

      if (res.inspection) {
        onScriptGenerated(res.inspection, autoRender);
      } else if (res.script_path) {
        const meta = await studioApi.inspect_script(res.script_path);
        onScriptGenerated(meta, autoRender);
      }
    } catch (err: any) {
      setError(err?.message || 'AI script generation failed.');
    } finally {
      setIsGenerating(false);
      setGenerationStep('');
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-6 sm:p-7 relative overflow-hidden transition-all duration-300 border border-white/10 hover:border-white/15">
      {/* Background ambient glow */}
      <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gradient-to-br from-indigo-500/15 via-sky-500/10 to-transparent blur-3xl" />
      <div className="pointer-events-none absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-gradient-to-tr from-sky-500/15 to-transparent blur-3xl" />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-white/[0.08]">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-500 text-slate-950 shadow-lg shadow-sky-500/20 ring-1 ring-white/20">
            <Wand2 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-white tracking-tight">
                AI Text-to-Video Engine
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300 border border-sky-500/30">
                <Sparkles className="h-3 w-3" /> Gemini Powered
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Type what you want to see. AI writes the PyCairo math and generates your video.
            </p>
          </div>
        </div>

        {/* AI Engine Status Pill */}
        <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs backdrop-blur-md">
          <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-slate-300 font-medium font-mono text-[11px]">
            {aiStatus?.masked_key ? `Gemini Active (${aiStatus.masked_key})` : 'Gemini AI Ready'}
          </span>
        </div>
      </div>

      {/* Prompt Input Box */}
      <div className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
            Describe Your Animation
          </label>
          <div className="relative">
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Glowing cybernetic mandala with pulsing neon rings, or A futuristic sports car racing through neon Tokyo highway at night..."
              className="w-full rounded-xl border border-white/10 bg-slate-900/60 p-4 text-sm text-slate-100 placeholder-slate-500 transition focus:border-sky-400 focus:bg-slate-900/90 focus:outline-none focus:ring-2 focus:ring-sky-500/20 resize-none shadow-inner"
              disabled={isGenerating}
            />
          </div>
        </div>

        {/* Inspiration Preset Pills */}
        <div>
          <span className="text-[11px] font-medium text-slate-400 block mb-2">
            💡 Quick Ideas (Click to load):
          </span>
          <div className="flex flex-wrap gap-2">
            {INSPIRATION_PROMPTS.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setPrompt(item.prompt);
                  setDuration(item.duration);
                }}
                disabled={isGenerating}
                className="group inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-slate-300 transition hover:bg-sky-500/15 hover:border-sky-500/40 hover:text-white disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3 text-sky-400 group-hover:scale-110 transition" />
                <span>{item.title}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Target Settings Bar */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-2">
          {/* Target Duration */}
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <label className="text-[11px] font-semibold text-slate-400 block mb-1.5">
              Animation Duration
            </label>
            <div className="flex items-center gap-1.5">
              {[3, 5, 6, 10].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDuration(d)}
                  disabled={isGenerating}
                  className={`flex-1 rounded-lg py-1 text-xs font-mono font-medium transition ${
                    duration === d
                      ? 'bg-sky-500 text-slate-950 font-bold shadow-md shadow-sky-500/20'
                      : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {d}s
                </button>
              ))}
            </div>
          </div>

          {/* Target Resolution */}
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <label className="text-[11px] font-semibold text-slate-400 block mb-1.5">
              Aspect Ratio & Format
            </label>
            <select
              value={`${resolution.width}x${resolution.height}`}
              onChange={(e) => {
                const val = e.target.value;
                if (val === '3840x2160') setResolution({ width: 3840, height: 2160, label: '4K Ultra HD' });
                else if (val === '1080x1920') setResolution({ width: 1080, height: 1920, label: '9:16 Shorts/Reels' });
                else if (val === '1080x1080') setResolution({ width: 1080, height: 1080, label: '1:1 Square' });
                else setResolution({ width: 1920, height: 1080, label: '1080p Full HD' });
              }}
              disabled={isGenerating}
              className="w-full rounded-lg border border-white/10 bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-slate-200 focus:border-sky-400 focus:outline-none"
            >
              <option value="1920x1080">1080p FHD (16:9 Landscape)</option>
              <option value="3840x2160">4K UHD (16:9 Cinema)</option>
              <option value="1080x1920">1080x1920 (9:16 Reels/TikTok)</option>
              <option value="1080x1080">1080x1080 (1:1 Square Post)</option>
            </select>
          </div>

          {/* Framerate */}
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <label className="text-[11px] font-semibold text-slate-400 block mb-1.5">
              Frame Rate
            </label>
            <div className="flex items-center gap-1.5">
              {[24, 30, 60].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFps(f)}
                  disabled={isGenerating}
                  className={`flex-1 rounded-lg py-1 text-xs font-mono font-medium transition ${
                    fps === f
                      ? 'bg-indigo-500 text-white font-bold shadow-md shadow-indigo-500/20'
                      : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {f} fps
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Error Notification */}
        {error && (
          <div className="flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-950/30 p-3.5 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span className="flex-1">{error}</span>
          </div>
        )}

        {/* Loading Progress State */}
        {isGenerating && (
          <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 p-4 text-center">
            <div className="flex items-center justify-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
              <span className="text-sm font-semibold text-sky-200">
                {generationStep || 'Generating vector animation...'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Gemini is creating pure PyCairo math functions and validating frame rendering.
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {/* Option A: Create Script & Review */}
          <button
            type="button"
            onClick={() => handleGenerate(false)}
            disabled={isGenerating || !prompt.trim()}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-5 py-3 text-xs font-bold text-slate-200 transition hover:bg-white/[0.08] hover:text-white disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 text-sky-400" />
            <span>Create Script</span>
          </button>

          {/* Option B: Direct One-Click Text-to-Video */}
          <button
            type="button"
            onClick={() => handleGenerate(true)}
            disabled={isGenerating || !prompt.trim()}
            className="group relative flex items-center gap-2.5 overflow-hidden rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-sky-400 px-6 py-3 text-xs font-extrabold text-slate-950 shadow-lg shadow-sky-500/25 transition-all duration-300 hover:scale-[1.02] hover:shadow-sky-500/40 active:scale-[0.98] disabled:opacity-50"
          >
            <Wand2 className="h-4 w-4" />
            <span>Generate & Render Video</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      </div>
    </div>
  );
}
