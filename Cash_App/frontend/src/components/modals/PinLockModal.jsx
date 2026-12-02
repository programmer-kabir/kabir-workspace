import { useState } from 'react';
import { Delete, Lock, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function PinLockModal() {
  const { user, unlockPin, logout } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleDigit = (digit) => {
    if (busy || pin.length >= 6) return;
    setPin((p) => p + digit);
    setError('');
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (pin.length < 4 || busy) return;
    setBusy(true);
    setError('');
    try {
      await unlockPin(pin);
      setPin('');
    } catch (err) {
      setError(err.message || 'ভুল PIN!');
      setPin('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/90 backdrop-blur-md flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-xs rounded-3xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 p-6 shadow-elevated text-center space-y-5">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-[#064E3B]/10 dark:bg-emerald-500/15 text-[#064E3B] dark:text-emerald-400 flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold">অ্যাপ লক করা আছে</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{user?.name} — ৪–৬ ডিজিটের PIN দিন</p>
        </div>

        <div className="flex justify-center gap-2.5 py-1">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className={`w-3.5 h-3.5 rounded-full transition ${
                i < pin.length ? 'bg-[#064E3B] dark:bg-emerald-400 scale-110' : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-lg font-bold active:scale-95 transition tabular-nums"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={logout}
            className="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/60 hover:bg-rose-50 dark:hover:bg-rose-500/20 text-slate-500 hover:text-rose-500 flex items-center justify-center transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-lg font-bold active:scale-95 transition tabular-nums"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => setPin((p) => p.slice(0, -1))}
            className="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/60 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 flex items-center justify-center transition"
            aria-label="মুছুন"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          disabled={pin.length < 4 || busy}
          onClick={handleSubmit}
          className="w-full h-12 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-40 text-white dark:text-slate-950 font-bold text-sm transition"
        >
          {busy ? 'যাচাই হচ্ছে...' : 'আনলক করুন'}
        </button>
      </div>
    </div>
  );
}
