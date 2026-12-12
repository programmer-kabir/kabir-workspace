import React, { useState, useEffect } from 'react';
import { X, KeyRound, Eye, EyeOff, Check, AlertCircle } from 'lucide-react';

const PinSetupModal = ({ isOpen, onClose, onSavePin, hasExistingPin = false }) => {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setConfirmPin('');
      setError('');
      setShowPin(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin)) {
      setError('পিন কোডটি অবশ্যই ঠিক ৪টি সংখ্যার (0-9) হতে হবে।');
      return;
    }
    if (pin !== confirmPin) {
      setError('দুটি পিন কোড মেলেনি! অনুগ্রহ করে আবার লিখুন।');
      return;
    }
    onSavePin(pin);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[105] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-xs animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-white/[0.09] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl pb-safe card-3d animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">
                {hasExistingPin ? '৪-ডিজিট পিন পরিবর্তন করুন' : 'নতুন ৪-ডিজিট পিন সেট করুন'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                অ্যাপ আনলক করার জন্য ৪টি সংখ্যার নিরাপদ পিন দিন
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2 animate-fadeIn">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
              নতুন ৪-ডিজিট পিন কোড *
            </label>
            <div className="relative">
              <input
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={4}
                autoFocus
                required
                placeholder="••••"
                value={pin}
                onChange={(e) => {
                  setError('');
                  setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                }}
                className="w-full px-4 py-3 pr-11 bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.09] rounded-2xl text-xl font-mono font-black tracking-[0.6em] text-center text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
              <button
                type="button"
                onClick={() => setShowPin((p) => !p)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
              পিনটি আবার লিখুন (Confirm PIN) *
            </label>
            <input
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              maxLength={4}
              required
              placeholder="••••"
              value={confirmPin}
              onChange={(e) => {
                setError('');
                setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4));
              }}
              className="w-full px-4 py-3 bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.09] rounded-2xl text-xl font-mono font-black tracking-[0.6em] text-center text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-xs sm:text-sm font-semibold cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={pin.length !== 4 || confirmPin.length !== 4}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-600/25 transition-all cursor-pointer disabled:opacity-40 flex items-center gap-1.5 btn-shimmer"
            >
              <Check className="w-4 h-4 stroke-[2.8]" />
              <span>পিন সেভ করুন</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PinSetupModal;
