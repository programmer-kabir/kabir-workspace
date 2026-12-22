import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastPayload {
  id: number;
  variant: ToastVariant;
  title: string;
  message?: string;
  tag?: string;
  duration?: number;
}

const VARIANT_STYLES: Record<
  ToastVariant,
  {
    border: string;
    iconBox: string;
    bar: string;
    tag: string;
    Icon: typeof CheckCircle2;
  }
> = {
  success: {
    border: 'border-emerald-500/40',
    iconBox: 'bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/30',
    bar: 'bg-emerald-500',
    tag: 'bg-emerald-500/12 text-emerald-700 border-emerald-500/25',
    Icon: CheckCircle2,
  },
  error: {
    border: 'border-rose-500/45',
    iconBox: 'bg-rose-500/15 text-rose-600 ring-1 ring-rose-500/30',
    bar: 'bg-rose-500',
    tag: 'bg-rose-500/12 text-rose-700 border-rose-500/25',
    Icon: AlertTriangle,
  },
  warning: {
    border: 'border-amber-500/45',
    iconBox: 'bg-amber-500/15 text-amber-600 ring-1 ring-amber-500/30',
    bar: 'bg-amber-500',
    tag: 'bg-amber-500/12 text-amber-700 border-amber-500/25',
    Icon: XCircle,
  },
  info: {
    border: 'border-indigo-500/45',
    iconBox: 'bg-indigo-500/15 text-indigo-600 ring-1 ring-indigo-500/30',
    bar: 'bg-indigo-500',
    tag: 'bg-indigo-500/12 text-indigo-700 border-indigo-500/25',
    Icon: Info,
  },
};

export function LuxuryToast({
  toast,
  onClose,
}: {
  toast: ToastPayload | null;
  onClose: () => void;
}) {
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    if (!toast) return;
    setProgress(100);
    const duration = toast.duration ?? 3500;
    const start = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.max(0, 100 - (elapsed / duration) * 100);
      setProgress(pct);
      if (pct <= 0) {
        window.clearInterval(timer);
        onClose();
      }
    }, 40);
    return () => window.clearInterval(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  const st = VARIANT_STYLES[toast.variant];
  const Icon = st.Icon;

  return (
    <div className="fixed top-20 right-5 z-50 w-80 sm:w-96 max-w-[calc(100vw-2rem)]">
      <div
        style={{ backgroundColor: 'var(--ss-card-bg)', color: 'var(--ss-text-primary)' }}
        className={`relative overflow-hidden rounded-2xl border ${st.border} p-4 shadow-xl backdrop-blur-md`}
      >
        <div className="flex items-start gap-3">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${st.iconBox}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold leading-snug">{toast.title}</div>
            {toast.message && (
              <div className="mt-0.5 text-xs opacity-70 leading-relaxed">{toast.message}</div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg bg-slate-500/10 p-1.5 opacity-70 transition hover:bg-slate-500/20 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {toast.tag && (
          <div className="mt-3 border-t border-slate-500/15 pt-2.5">
            <span
              className={`inline-block rounded-lg border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${st.tag}`}
            >
              {toast.tag}
            </span>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-1 bg-slate-500/15">
          <div
            className={`h-full ${st.bar} transition-[width] duration-75 ease-linear`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export function useLuxuryToast() {
  const [toast, setToast] = useState<ToastPayload | null>(null);

  const show = useCallback(
    (variant: ToastVariant, title: string, message?: string, tag?: string, duration = 3500) => {
      setToast({ id: Date.now(), variant, title, message, tag, duration });
    },
    []
  );

  const clear = useCallback(() => setToast(null), []);

  return {
    toast,
    clear,
    success: (title: string, message?: string, tag?: string) => show('success', title, message, tag),
    error: (title: string, message?: string, tag?: string) => show('error', title, message, tag),
    warning: (title: string, message?: string, tag?: string) => show('warning', title, message, tag),
    info: (title: string, message?: string, tag?: string) => show('info', title, message, tag),
  };
}
