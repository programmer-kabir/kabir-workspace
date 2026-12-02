import { useEffect, useState } from 'react';
import { Scale, X } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export default function ReconcileModal({ open, initialWalletId = null, onClose, onSaved }) {
  const { wallets, refreshWallets } = useAuth();
  const activeWallets = wallets.filter((w) => w.is_active);

  const [walletId, setWalletId] = useState('');
  const [actualCounted, setActualCounted] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setNote('');
    const target = initialWalletId
      ? activeWallets.find((w) => String(w.id) === String(initialWalletId))
      : activeWallets[0];
    if (target) {
      setWalletId(String(target.id));
      setActualCounted(String(target.balance));
    }
  }, [open, initialWalletId, activeWallets]);

  if (!open) return null;

  const selectedWallet = activeWallets.find((w) => String(w.id) === String(walletId));
  const expected = Number(selectedWallet?.balance || 0);
  const actual = Number(actualCounted || 0);
  const diff = Number((actual - expected).toFixed(2));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiRequest('/wallets/reconcile', {
        method: 'POST',
        body: JSON.stringify({
          wallet_id: Number(walletId),
          actual_counted: Number(actualCounted),
          note: note || 'হাতের আসল টাকার সাথে মিলানো',
        }),
      });
      await refreshWallets();
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-elevated"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">ব্যালেন্স মিলানো (Reconcile)</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                পকেটের আসল টাকার সাথে অ্যাপের হিসাব মিলান
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">ওয়ালেট নির্বাচন</label>
            <select
              value={walletId}
              onChange={(e) => {
                setWalletId(e.target.value);
                const w = activeWallets.find((x) => String(x.id) === e.target.value);
                if (w) setActualCounted(String(w.balance));
              }}
              className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
            >
              {activeWallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} (অ্যাপে: ৳{w.balance})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">অ্যাপে দেখাচ্ছে</div>
              <div className="text-base font-bold mt-0.5 tabular-nums">৳ {expected.toLocaleString('bn-BD')}</div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">পার্থক্য</div>
              <div className={`text-base font-bold mt-0.5 tabular-nums ${diff === 0 ? 'text-emerald-600 dark:text-emerald-400' : diff > 0 ? 'text-sky-600 dark:text-sky-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {diff > 0 ? '+' : ''}৳ {diff.toLocaleString('bn-BD')}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              এখন আসল কত টাকা আছে (৳)
            </label>
            <input
              type="number"
              required
              min="0"
              step="0.01"
              value={actualCounted}
              onChange={(e) => setActualCounted(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-base font-bold tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">কারণ / নোট (ঐচ্ছিক)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="যেমন: খুচরা চা-নাস্তা লেখা হয়নি"
              className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full h-11 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 text-white dark:text-slate-950 font-bold text-sm"
        >
          {saving ? 'সমন্বয় হচ্ছে...' : diff === 0 ? '১০০% মিলেছে — নিশ্চিত করুন' : 'ব্যালেন্স সমন্বয় করুন'}
        </button>
      </form>
    </div>
  );
}
