import { useState } from 'react';
import { Sparkles, Wallet } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export default function OnboardingWizardModal() {
  const { setNeedsOnboarding, refreshWallets } = useAuth();
  const [cash, setCash] = useState('');
  const [bkash, setBkash] = useState('');
  const [nagad, setNagad] = useState('');
  const [bank, setBank] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    const wallets = [{ name: 'হাতের নগদ ক্যাশ', wallet_type: 'cash', balance: Number(cash || 0) }];
    if (bkash !== '') wallets.push({ name: 'bKash', wallet_type: 'mfs', balance: Number(bkash), cashout_fee_percent: 1.85 });
    if (nagad !== '') wallets.push({ name: 'Nagad', wallet_type: 'mfs', balance: Number(nagad), cashout_fee_percent: 1.5 });
    if (bank !== '') wallets.push({ name: 'ব্যাংক অ্যাকাউন্ট', wallet_type: 'bank', balance: Number(bank) });

    try {
      await apiRequest('/wallets/onboarding', { method: 'POST', body: JSON.stringify({ wallets }) });
      await refreshWallets();
      setNeedsOnboarding(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleSave}
        className="w-full max-w-md rounded-3xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 p-6 shadow-elevated space-y-4"
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#064E3B]/10 dark:bg-emerald-500/15 text-[#064E3B] dark:text-emerald-400 flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">স্বাগতম! শুরুর ব্যালেন্স দিন</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">এখন হাতে ও অ্যাকাউন্টে কত টাকা আছে লিখুন</p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 p-3 text-xs text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">হাতের নগদ ক্যাশ (৳)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={cash}
              onChange={(e) => setCash(e.target.value)}
              placeholder="যেমন: 5000"
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">bKash (ঐচ্ছিক)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={bkash}
                onChange={(e) => setBkash(e.target.value)}
                placeholder="0"
                className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Nagad (ঐচ্ছিক)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={nagad}
                onChange={(e) => setNagad(e.target.value)}
                placeholder="0"
                className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">ব্যাংক ব্যালেন্স (ঐচ্ছিক)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={bank}
              onChange={(e) => setBank(e.target.value)}
              placeholder="0"
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => setNeedsOnboarding(false)}
            className="flex-1 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm font-semibold"
          >
            পরে করব
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 h-11 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 text-white dark:text-slate-950 font-bold text-sm flex items-center justify-center gap-2"
          >
            <Wallet className="w-4 h-4" />
            {saving ? 'সেভ হচ্ছে...' : 'শুরু করুন'}
          </button>
        </div>
      </form>
    </div>
  );
}
