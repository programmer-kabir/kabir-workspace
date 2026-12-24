import { Palette, RotateCcw } from 'lucide-react';
import { THEME_PRESETS, useTheme, type ThemeConfig } from '../../../lib/theme-context';
import { SelectField } from '../../../components/ui/SelectField';
import { ToggleCard, type GetGroupFieldFn, type SetGroupFieldFn } from './businessSettingsConfig';
import { DemoResetSection } from './DemoResetSection';

interface SystemThemeTabProps {
  isBn: boolean;
  getGroupField: GetGroupFieldFn;
  setGroupField: SetGroupFieldFn;
  onMessage: (msg: string | null) => void;
  onError: (err: string | null) => void;
}

export function SystemThemeTab({
  isBn,
  getGroupField,
  setGroupField,
  onMessage,
  onError,
}: SystemThemeTabProps) {
  const { theme, setTheme, resetTheme } = useTheme();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
        <div>
          <label className="block font-semibold opacity-80 mb-1.5">
            Default Datatable Page Entries
          </label>
          <SelectField
            value={String(getGroupField('system', 'default_datatable_page_entries', 25))}
            onChange={(val) => setGroupField('system', 'default_datatable_page_entries', Number(val))}
            searchable={false}
            options={[25, 50, 100, 200, 500, 1000].map((n) => ({ value: String(n), label: `${n} entries` }))}
          />
        </div>
        <ToggleCard
          checked={Boolean(getGroupField<number>('system', 'enable_tooltip', 1))}
          onChange={(v) => setGroupField('system', 'enable_tooltip', v ? 1 : 0)}
          label={isBn ? 'সাহায্যের লেখা দেখান (Enable Tooltip)' : 'Enable Tooltip'}
        />
      </div>

      <div className="border-t border-slate-500/15 pt-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Palette className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
              <span>
                {isBn
                  ? 'সাইট থিম ও কালার কাস্টমাইজার (Live Theme Preview)'
                  : 'Workspace Theme & Color Customizer'}
              </span>
            </h3>
            <p className="text-[11px] opacity-65 mt-0.5">
              {isBn
                ? 'যেকোনো কালার বদলালে সাথে সাথে লাইভ প্রিভিউ হবে; স্থায়ী করতে "সেটিংস আপডেট" চাপুন।'
                : 'Changes preview instantly; click Save Settings to persist across sessions.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              resetTheme();
              setGroupField('system', 'theme_config', THEME_PRESETS.dark_slate.config);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isBn ? 'ডিফল্ট থিম' : 'Reset Theme'}</span>
          </button>
        </div>

        {/* Preset Themes */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {Object.entries(THEME_PRESETS).map(([key, preset]) => {
            const active = theme.preset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTheme(preset.config);
                  setGroupField('system', 'theme_config', preset.config);
                }}
                style={active ? { borderColor: 'var(--ss-accent)' } : undefined}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-sky-500/8 ring-2 ring-sky-500/20'
                    : 'border-slate-500/15 hover:bg-slate-500/5'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-2">
                  <span style={{ backgroundColor: preset.config.sidebarBg }} className="w-5 h-5 rounded-md border border-slate-500/25" />
                  <span style={{ backgroundColor: preset.config.sidebarActiveBg }} className="w-5 h-5 rounded-md border border-slate-500/25" />
                  <span style={{ backgroundColor: preset.config.layoutBg }} className="w-5 h-5 rounded-md border border-slate-500/25" />
                </div>
                <div className="font-bold text-xs">{preset.label}</div>
              </button>
            );
          })}
        </div>

        {/* Custom Color Pickers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {(
            [
              ['sidebarBg', 'Sidebar ব্যাকগ্রাউন্ড'],
              ['sidebarText', 'Sidebar টেক্সট'],
              ['sidebarActiveBg', 'Sidebar অ্যাক্টিভ ব্যাকগ্রাউন্ড'],
              ['sidebarActiveText', 'Sidebar অ্যাক্টিভ টেক্সট'],
              ['topbarBg', 'Topbar ব্যাকগ্রাউন্ড'],
              ['topbarText', 'Topbar টেক্সট'],
              ['layoutBg', 'লেআউট ব্যাকগ্রাউন্ড'],
              ['cardBg', 'কার্ড ব্যাকগ্রাউন্ড'],
              ['textPrimary', 'মূল টেক্সট কালার'],
              ['accentColor', 'অ্যাকসেন্ট কালার'],
            ] as [keyof ThemeConfig, string][]
          ).map(([field, label]) => (
            <div
              key={field}
              className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-500/15 bg-slate-500/4"
            >
              <div>
                <div className="font-semibold">{label}</div>
                <div className="text-[10px] font-mono opacity-60">{String(theme[field])}</div>
              </div>
              <input
                type="color"
                aria-label={label}
                value={String(theme[field])}
                onChange={(e) => {
                  const next: ThemeConfig = { ...theme, [field]: e.target.value, preset: 'custom' };
                  setTheme(next);
                  setGroupField('system', 'theme_config', next);
                }}
                className="w-9 h-7 p-0.5 rounded-lg border border-slate-500/25 cursor-pointer bg-white"
              />
            </div>
          ))}
        </div>
      </div>

      <DemoResetSection isBn={isBn} onMessage={onMessage} onError={onError} />
    </div>
  );
}
