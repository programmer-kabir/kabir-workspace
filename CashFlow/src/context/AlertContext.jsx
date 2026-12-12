import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  X,
  ShieldAlert
} from 'lucide-react';
import sounds from '../utils/soundEffects';

const AlertContext = createContext();

export const useAlert = () => useContext(AlertContext);

const TYPE_CONFIG = {
  success: {
    icon: CheckCircle2,
    iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-500/30',
    btn: 'bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 shadow-emerald-600/25',
    toastBg: 'bg-emerald-50/95 dark:bg-[#0d1f1c]/95 border-emerald-300/80 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-200'
  },
  warning: {
    icon: AlertTriangle,
    iconBg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    border: 'border-amber-500/30',
    btn: 'bg-gradient-to-r from-amber-600 to-orange-500 hover:from-amber-500 hover:to-orange-400 shadow-amber-600/25',
    toastBg: 'bg-amber-50/95 dark:bg-[#1f1a0d]/95 border-amber-300/80 dark:border-amber-500/35 text-amber-900 dark:text-amber-200'
  },
  danger: {
    icon: ShieldAlert,
    iconBg: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
    border: 'border-rose-500/30',
    btn: 'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 shadow-rose-600/25',
    toastBg: 'bg-rose-50/95 dark:bg-[#230e16]/95 border-rose-300/80 dark:border-rose-500/35 text-rose-900 dark:text-rose-200'
  },
  error: {
    icon: AlertCircle,
    iconBg: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
    border: 'border-rose-500/30',
    btn: 'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 shadow-rose-600/25',
    toastBg: 'bg-rose-50/95 dark:bg-[#230e16]/95 border-rose-300/80 dark:border-rose-500/35 text-rose-900 dark:text-rose-200'
  },
  info: {
    icon: Info,
    iconBg: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
    border: 'border-sky-500/30',
    btn: 'bg-gradient-to-r from-sky-600 to-indigo-500 hover:from-sky-500 hover:to-indigo-400 shadow-sky-600/25',
    toastBg: 'bg-sky-50/95 dark:bg-[#0e1928]/95 border-sky-300/80 dark:border-sky-500/35 text-sky-900 dark:text-sky-200'
  }
};

export const AlertProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'success', duration = 3500) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    if (type === 'warning' || type === 'error' || type === 'danger') {
      sounds.playWarning();
    } else {
      sounds.playClick();
    }
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
  }, []);

  const closeDialog = useCallback((result) => {
    setDialog(null);
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
  }, []);

  const showAlert = useCallback(({ title, message, type = 'info', confirmText = 'ঠিক আছে' }) => {
    if (type === 'warning' || type === 'error' || type === 'danger') {
      sounds.playWarning();
    } else {
      sounds.playClick();
    }
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setDialog({
        mode: 'alert',
        title,
        message,
        type,
        confirmText
      });
    });
  }, []);

  const showConfirm = useCallback(
    ({
      title,
      message,
      type = 'warning',
      confirmText = 'হ্যাঁ, নিশ্চিত',
      cancelText = 'বাতিল করুন'
    }) => {
      sounds.playClick();
      return new Promise((resolve) => {
        resolverRef.current = resolve;
        setDialog({
          mode: 'confirm',
          title,
          message,
          type,
          confirmText,
          cancelText
        });
      });
    },
    []
  );

  const cfg = dialog ? TYPE_CONFIG[dialog.type] || TYPE_CONFIG.info : null;
  const DialogIcon = cfg?.icon || Info;

  return (
    <AlertContext.Provider value={{ showToast, showAlert, showConfirm }}>
      {children}

      {/* Floating Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed top-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none">
          {toasts.map((t) => {
            const tCfg = TYPE_CONFIG[t.type] || TYPE_CONFIG.success;
            const TIcon = tCfg.icon;
            return (
              <div
                key={t.id}
                className={`pointer-events-auto flex items-center gap-3 p-3.5 rounded-2xl border backdrop-blur-xl shadow-2xl animate-slide-up ${tCfg.toastBg}`}
              >
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${tCfg.iconBg}`}>
                  <TIcon className="w-4.5 h-4.5" />
                </div>
                <p className="text-xs sm:text-sm font-semibold flex-1 leading-snug">{t.message}</p>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="p-1 rounded-lg opacity-60 hover:opacity-100 transition-opacity cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Custom Stylish Alert / Confirm Dialog */}
      {dialog && cfg && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn"
          onClick={() => closeDialog(false)}
        >
          <div
            className={`w-full max-w-md bg-white dark:bg-[#0d1424] border ${cfg.border} rounded-3xl p-6 shadow-2xl relative card-3d`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${cfg.iconBg}`}>
                <DialogIcon className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-heading font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">
                  {dialog.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {dialog.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => closeDialog(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              {dialog.mode === 'confirm' && (
                <button
                  type="button"
                  onClick={() => closeDialog(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  {dialog.cancelText}
                </button>
              )}
              <button
                type="button"
                autoFocus
                onClick={() => closeDialog(true)}
                className={`px-5 py-2.5 rounded-xl text-white text-xs sm:text-sm font-bold shadow-lg transition-all cursor-pointer active:scale-95 btn-shimmer ${cfg.btn}`}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </AlertContext.Provider>
  );
};
