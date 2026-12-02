import { useEffect, useState } from 'react';
import { Settings, Save, Loader2, CheckCircle2, Sparkles } from 'lucide-react';
import { apiFetch } from '../utils/api';

export default function SettingsPanel({ onUpdated }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [regStatus, setRegStatus] = useState('open');
  const [bankInfo, setBankInfo] = useState({
    bank_name: '',
    branch: '',
    account_name: '',
    account_number: '',
    routing_number: '',
  });
  const [bkashInfo, setBkashInfo] = useState({
    bkash_merchant: '',
    nagad_merchant: '',
    reference_note: '',
  });
  const [geminiModel, setGeminiModel] = useState('gemini-3.5-flash-lite');
  const [geminiKeyMask, setGeminiKeyMask] = useState('');
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [newGeminiKey, setNewGeminiKey] = useState('');
  const [dailyLeadTarget, setDailyLeadTarget] = useState('10');

  const loadSettings = async () => {
    try {
      const res = await apiFetch('/api/admin/settings.php');
      const s = res.settings;
      setRegStatus(s.registration_status || 'open');
      setBankInfo((prev) => ({ ...prev, ...(s.bank_info || {}) }));
      setBkashInfo((prev) => ({ ...prev, ...(s.bkash_info || {}) }));
      setGeminiModel(s.gemini_model || 'gemini-3.5-flash-lite');
      setHasGeminiKey(Boolean(s.has_gemini_api_key));
      setGeminiKeyMask(s.gemini_api_key_mask || '');
      setDailyLeadTarget(String(s.daily_lead_target || 10));
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch('/api/admin/settings.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registration_status: regStatus,
          daily_lead_target: Number(dailyLeadTarget) || 10,
          bank_info: bankInfo,
          bkash_info: bkashInfo,
          gemini_api_key: newGeminiKey.trim(),
          gemini_model: geminiModel.trim(),
        }),
      });
      setMsg(res.message);
      setNewGeminiKey('');
      await loadSettings();
      if (onUpdated) onUpdated();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-400">সেটিংস লোড হচ্ছে...</p>;
  }

  return (
    <form
      onSubmit={handleSave}
      className="rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-8 space-y-6"
    >
      <div className="flex items-center gap-2.5">
        <Settings className="h-5 w-5 text-indigo-400" />
        <h3 className="text-lg font-bold text-white">সাইট কন্ট্রোল, পেমেন্ট নম্বর ও Gemini AI সেটিংস</h3>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {err}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-2">
            পাবলিক রেজিস্ট্রেশন ফর্ম স্ট্যাটাস
          </label>
          <div className="flex gap-3">
            {['open', 'closed'].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setRegStatus(val)}
                className={`rounded-xl px-4 py-2 text-xs font-bold uppercase transition-colors ${
                  regStatus === val
                    ? val === 'open'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-rose-600 text-white'
                    : 'border border-slate-700 bg-slate-950 text-slate-400'
                }`}
              >
                {val === 'open' ? 'OPEN (চালু)' : 'CLOSED (বন্ধ)'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-2">
            প্রতি নরমাল অ্যাডমিনের দৈনিক বেস টার্গেট (লিড/দিন — এর বেশিও আনতে পারবে)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={500}
              value={dailyLeadTarget}
              onChange={(e) => setDailyLeadTarget(e.target.value)}
              className="w-28 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono font-bold text-amber-300"
            />
            <span className="text-xs text-slate-400">লিড/দিন (ডিফল্ট ১০ — ফিক্সড নয়, বেস রিকোয়ারমেন্ট)</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="block text-xs text-slate-400 mb-1">ব্যাংকের নাম</label>
          <input
            type="text"
            value={bankInfo.bank_name}
            onChange={(e) => setBankInfo({ ...bankInfo, bank_name: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">শাখা (Branch)</label>
          <input
            type="text"
            value={bankInfo.branch}
            onChange={(e) => setBankInfo({ ...bankInfo, branch: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">অ্যাকাউন্টের নাম</label>
          <input
            type="text"
            value={bankInfo.account_name}
            onChange={(e) => setBankInfo({ ...bankInfo, account_name: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">ব্যাংক অ্যাকাউন্ট নম্বর</label>
          <input
            type="text"
            value={bankInfo.account_number}
            onChange={(e) => setBankInfo({ ...bankInfo, account_number: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">রাউটিং নম্বর</label>
          <input
            type="text"
            value={bankInfo.routing_number}
            onChange={(e) => setBankInfo({ ...bankInfo, routing_number: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs text-slate-400 mb-1">bKash Merchant নম্বর</label>
          <input
            type="text"
            value={bkashInfo.bkash_merchant}
            onChange={(e) => setBkashInfo({ ...bkashInfo, bkash_merchant: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Nagad Merchant নম্বর</label>
          <input
            type="text"
            value={bkashInfo.nagad_merchant}
            onChange={(e) => setBkashInfo({ ...bkashInfo, nagad_merchant: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">রেফারেন্স নোট</label>
          <input
            type="text"
            value={bkashInfo.reference_note}
            onChange={(e) => setBkashInfo({ ...bkashInfo, reference_note: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>
      </div>

      {/* Gemini DB Key Config */}
      <div className="rounded-2xl border border-indigo-500/25 bg-slate-950/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Gemini AI Key (ডাটাবেস `settings` টেবিল থেকে ব্যবহৃত)
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              hasGeminiKey
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            {hasGeminiKey ? `সেট করা আছে (${geminiKeyMask})` : 'এখনো সেট করা হয়নি'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              নতুন Gemini API Key (পরিবর্তন না করলে খালি রাখুন)
            </label>
            <input
              type="password"
              value={newGeminiKey}
              onChange={(e) => setNewGeminiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Gemini Model</label>
            <input
              type="text"
              value={geminiModel}
              onChange={(e) => setGeminiModel(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-mono text-white"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        সেটিংস সংরক্ষণ করুন
      </button>
    </form>
  );
}
