import { useEffect, useState } from 'react';
import { Keyboard, RotateCcw, Save, X } from 'lucide-react';
import {
  DEFAULT_SHORTCUTS,
  formatKeyEvent,
  SHORTCUT_META,
  ShortcutAction,
  ShortcutMap,
  useShortcuts,
} from '../lib/shortcuts';

interface ShortcutSettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function ShortcutSettingsModal({ open, onClose }: ShortcutSettingsModalProps) {
  const { shortcuts, saveShortcuts, resetShortcuts } = useShortcuts();
  const [draft, setDraft] = useState<ShortcutMap>(shortcuts);
  const [capturing, setCapturing] = useState<ShortcutAction | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(shortcuts);
      setCapturing(null);
      setMessage(null);
    }
  }, [open, shortcuts]);

  useEffect(() => {
    if (!open || !capturing) return;

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        setCapturing(null);
        return;
      }

      const combo = formatKeyEvent(e);
      if (!combo) return;

      setDraft((prev) => ({ ...prev, [capturing]: combo }));
      setCapturing(null);
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, capturing]);

  if (!open) return null;

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await saveShortcuts(draft);
      setMessage('Shortcuts saved to your profile.');
      setTimeout(() => onClose(), 600);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save shortcuts.';
      setMessage(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setMessage(null);
    try {
      setDraft(DEFAULT_SHORTCUTS);
      await resetShortcuts();
      setMessage('Reset to default shortcuts.');
    } catch {
      setMessage('Failed to reset shortcuts.');
    } finally {
      setSaving(false);
    }
  };

  const actions = Object.keys(SHORTCUT_META) as ShortcutAction[];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-xl dark:bg-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Keyboard className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold">Keyboard Shortcuts (Per User)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any shortcut button, then press your desired key or combination (e.g. F2, Ctrl+K, Alt+N). Saved directly to your database profile.
          </p>

          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {actions.map((action) => {
              const meta = SHORTCUT_META[action];
              const isCapturing = capturing === action;
              return (
                <div key={action} className="flex items-center justify-between px-4 py-2.5">
                  <div>
                    <div className="text-sm font-medium">{meta.label}</div>
                    <div className="text-xs text-slate-400">{meta.group}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCapturing(isCapturing ? null : action)}
                    className={`min-w-[110px] rounded-md border px-3 py-1.5 text-xs font-mono font-semibold transition ${
                      isCapturing
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 animate-pulse dark:bg-indigo-950 dark:text-indigo-300'
                        : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {isCapturing ? 'Press key...' : draft[action]}
                  </button>
                </div>
              );
            })}
          </div>

          {message && (
            <div className="rounded-md bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              {message}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Shortcuts'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
