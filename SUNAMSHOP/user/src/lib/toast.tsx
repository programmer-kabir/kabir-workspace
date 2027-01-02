import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  message?: string;
}

interface ToastContextValue {
  showToast: (title: string, opts?: { tone?: ToastTone; message?: string; durationMs?: number }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Map<number, number>>(new Map());

  const dismiss = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setItems((prev) => prev.filter((it) => it.id !== id));
  }, []);

  const showToast = useCallback(
    (title: string, opts?: { tone?: ToastTone; message?: string; durationMs?: number }) => {
      const id = nextIdRef.current++;
      const tone: ToastTone = opts?.tone ?? 'success';
      const durationMs = opts?.durationMs ?? 3200;
      setItems((prev) => [...prev.slice(-2), { id, tone, title, message: opts?.message }]);
      const timer = window.setTimeout(() => dismiss(id), durationMs);
      timersRef.current.set(id, timer);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {items.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-3 bottom-24 z-[9999] flex flex-col items-end gap-2 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-full sm:max-w-sm"
        >
          {items.map((item) => {
            const cls =
              item.tone === 'error'
                ? 'border-rose-200 bg-white text-rose-800'
                : item.tone === 'info'
                  ? 'border-indigo-200 bg-white text-indigo-800'
                  : 'border-emerald-200 bg-white text-emerald-800';
            const Icon =
              item.tone === 'error' ? AlertCircle : item.tone === 'info' ? Info : CheckCircle2;
            const iconCls =
              item.tone === 'error'
                ? 'text-rose-500'
                : item.tone === 'info'
                  ? 'text-indigo-500'
                  : 'text-emerald-500';
            return (
              <div
                key={item.id}
                className={`ss-toast-in pointer-events-auto flex w-full items-start gap-2.5 rounded-2xl border px-4 py-3 shadow-lg ${cls}`}
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconCls}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold leading-snug">{item.title}</div>
                  {item.message && (
                    <div className="mt-0.5 text-[11px] font-medium text-slate-600">
                      {item.message}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="Dismiss notification"
                  className="rounded-lg p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => undefined,
    };
  }
  return ctx;
}
