import { RotateCcw, X } from 'lucide-react';
import { THEME_PRESETS, type ThemeConfig } from '../../lib/theme-context';

export function ThemeQuickPopover({
  theme,
  applyPreset,
  patchTheme,
  resetTheme,
  onClose,
  onOpenSettings,
}: {
  theme: ThemeConfig;
  applyPreset: (k: string) => void;
  patchTheme: (p: Partial<ThemeConfig>) => void;
  resetTheme: () => void;
  onClose: () => void;
  onOpenSettings: () => void;
}) {
  const colorFields: [keyof ThemeConfig, string][] = [
    ['sidebarBg', 'Sidebar ব্যাকগ্রাউন্ড'],
    ['sidebarText', 'Sidebar টেক্সট'],
    ['sidebarActiveBg', 'Sidebar অ্যাক্টিভ'],
    ['topbarBg', 'Topbar ব্যাকগ্রাউন্ড'],
    ['layoutBg', 'লেআউট ব্যাকগ্রাউন্ড'],
    ['cardBg', 'কার্ড ব্যাকগ্রাউন্ড'],
    ['textPrimary', 'মূল টেক্সট কালার'],
  ];

  return (
    <div className="absolute right-0 mt-2 w-72 bg-white text-slate-800 rounded-xl border border-slate-200 shadow-2xl p-3.5 z-50 space-y-3 text-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <span className="font-bold text-slate-800">লাইভ থিম প্রিভিউ</span>
        <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {Object.entries(THEME_PRESETS).map(([key, p]) => (
          <button
            key={key}
            type="button"
            onClick={() => applyPreset(key)}
            className={`px-2 py-1.5 rounded-lg border text-left font-medium flex items-center gap-1.5 ${
              theme.preset === key
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span
              style={{ backgroundColor: p.config.sidebarBg }}
              className="w-3 h-3 rounded-full border border-slate-300 shrink-0"
            />
            <span className="truncate text-[11px]">{p.label}</span>
          </button>
        ))}
      </div>

      <div className="space-y-1.5 border-t border-slate-100 pt-2">
        {colorFields.map(([field, label]) => (
          <label key={field} className="flex items-center justify-between gap-2">
            <span className="text-slate-600">{label}</span>
            <input
              type="color"
              value={String(theme[field])}
              onChange={(e) => patchTheme({ [field]: e.target.value })}
              className="w-7 h-5 p-0 border border-slate-300 rounded cursor-pointer"
            />
          </label>
        ))}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={resetTheme}
          className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"
        >
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold"
        >
          Settings-এ সেভ করুন
        </button>
      </div>
    </div>
  );
}
