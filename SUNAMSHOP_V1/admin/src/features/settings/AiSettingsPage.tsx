import { FormEvent, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, KeyRound, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface ApiKeyPreview {
  index: number;
  preview: string;
}

interface AiSettingsData {
  provider: string;
  model_name: string;
  is_enabled: boolean;
  has_api_key: boolean;
  key_count: number;
  api_keys: ApiKeyPreview[];
  updated_at: string | null;
}

const GEMINI_MODELS = [
  // Gemini 4
  { value: 'gemini-4-carbon', label: 'Gemini 4 Carbon (Latest Flagship)' },
  { value: 'gemini-4-neon', label: 'Gemini 4 Neon' },
  { value: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
  { value: 'gemini-4-argon', label: 'Gemini 4 Argon' },
  // Gemini 3
  { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Fast & Capable)' },
  { value: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash' },
  { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Recommended for OCR / Parsing)' },
  { value: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite' },
  { value: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro (Preview)' },
  { value: 'gemini-3-flash-preview', label: 'Gemini 3 Flash (Preview)' },
  // Gemini Image / Passport Photo Models
  { value: 'gemini-nano-banana-2.1', label: 'Nano Banana 2.1 (Passport Photo / Image Edit)' },
  { value: 'gemini-3.1-flash-image', label: 'Nano Banana 2 / Gemini 3.1 Flash Image' },
  { value: 'gemini-3.1-flash-lite-image', label: 'Nano Banana 2 Lite (Fast Image Edit)' },
  { value: 'gemini-3-pro-image', label: 'Nano Banana Pro (High Quality Image Edit)' },
  { value: 'gemini-2.5-flash-image', label: 'Gemini 2.5 Flash Image' },
  // Gemini 2.x
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
  { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
];

export function AiSettingsPage() {
  const qc = useQueryClient();
  const [provider, setProvider] = useState('gemini');
  const [modelName, setModelName] = useState('gemini-3.5-flash-lite');
  const [apiKeysText, setApiKeysText] = useState('');
  const [isEnabled, setIsEnabled] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-ai-settings'],
    queryFn: () => apiRequest<AiSettingsData>('/settings/ai.php'),
  });

  useEffect(() => {
    if (data) {
      setProvider(data.provider || 'gemini');
      setModelName(data.model_name || 'gemini-3.5-flash-lite');
      setIsEnabled(Boolean(data.is_enabled));
    }
  }, [data]);

  const saveMut = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest<{ message: string }>('/settings/ai.php', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setApiKeysText('');
      setMsg(res.message);
      qc.invalidateQueries({ queryKey: ['admin-ai-settings'] });
    },
    onError: (err) => {
      setMsg(err instanceof Error ? err.message : 'Failed to save AI settings.');
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    saveMut.mutate({
      provider,
      model_name: modelName.trim(),
      api_keys_text: apiKeysText.trim(),
      is_enabled: isEnabled,
    });
  };

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading AI settings...</div>;
  }

  return (
    <div className="w-full space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">AI Model & Multi-Key Settings</h1>
              <p className="text-xs text-slate-500">
                সব Gemini মডেল থেকে সিলেক্ট করুন এবং একসাথে একাধিক API Key দিন (একটা শেষ হলে অটো পরেরটা কাজ করবে)।
              </p>
            </div>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              isEnabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {isEnabled ? `Active · ${data?.key_count ?? 0} Key(s)` : 'Disabled'}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 text-sm">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5">
            <div>
              <div className="font-semibold text-slate-800">Enable AI Document Reader</div>
              <div className="text-xs text-slate-500">
                চালু থাকলে প্রতিটি ছবি আপলোডের পাশে AI Scan বাটন ব্যবহার করতে পারবেন; না চাইলে সাধারণভাবেই আপলোড হবে।
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isEnabled}
              onClick={() => setIsEnabled((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                isEnabled ? 'bg-indigo-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                  isEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">AI Provider</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="gemini">Google Gemini</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Gemini Model (All Models)
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <select
                  value={GEMINI_MODELS.some((p) => p.value === modelName) ? modelName : 'custom'}
                  onChange={(e) => {
                    if (e.target.value !== 'custom') setModelName(e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {GEMINI_MODELS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                  <option value="custom">Custom Model ID...</option>
                </select>
                <input
                  type="text"
                  required
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  placeholder="gemini-3.5-flash-lite"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                />
              </div>
            </div>
          </div>

          {/* Saved API Keys List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <KeyRound className="h-3.5 w-3.5 text-slate-400" />
                Saved API Keys ({data?.api_keys.length ?? 0})
              </label>
              {(data?.api_keys.length ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    saveMut.mutate({
                      provider,
                      model_name: modelName,
                      is_enabled: false,
                      clear_api_key: true,
                    })
                  }
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Clear All Keys
                </button>
              )}
            </div>

            {(data?.api_keys.length ?? 0) > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data?.api_keys.map((k) => (
                  <div
                    key={k.index}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-slate-400">
                        Key #{k.index + 1}
                      </div>
                      <div className="font-mono text-xs font-medium text-slate-800">
                        {k.preview}
                      </div>
                    </div>
                    <button
                      type="button"
                      title="Remove key"
                      onClick={() =>
                        saveMut.mutate({
                          provider,
                          model_name: modelName,
                          is_enabled: isEnabled,
                          remove_index: k.index,
                        })
                      }
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div>
              <label className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                <Plus className="h-3.5 w-3.5" />
                Add One or Multiple API Keys (প্রতি লাইনে একটি করে Key পেস্ট করুন)
              </label>
              <textarea
                rows={3}
                value={apiKeysText}
                onChange={(e) => setApiKeysText(e.target.value)}
                placeholder={'AIzaSyFirstKey...\nAIzaSySecondKey...\nAIzaSyThirdKey...'}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {msg && (
            <div className="flex items-center gap-2 rounded-xl bg-indigo-50 px-3.5 py-2.5 text-xs font-semibold text-indigo-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{msg}</span>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saveMut.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saveMut.isPending ? 'Saving...' : 'Save AI Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
