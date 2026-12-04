import { useEffect, useState } from 'react';
import { Settings, Save, Loader2, CheckCircle2, Sparkles, LayoutTemplate } from 'lucide-react';
import { apiFetch } from '../utils/api';
import SiteContentEditor from './SiteContentEditor';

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
  const [siteContent, setSiteContent] = useState(null);
  const [defaultSiteContent, setDefaultSiteContent] = useState(null);
  const [subTab, setSubTab] = useState('content');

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
      setSiteContent(s.site_content || null);
      setDefaultSiteContent(s.default_site_content || null);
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
    return <p className="text-sm text-slate-500">সেটিংস লোড হচ্ছে...</p>;
  }

  const inputCls =
    'w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-sm w-fit">
        <button
          type="button"
          onClick={() => setSubTab('content')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
            subTab === 'content'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <LayoutTemplate className={`h-3.5 w-3.5 ${subTab === 'content' ? 'text-amber-300' : 'text-slate-400'}`} />
          <span>সাইট কনটেন্ট ও ব্যানার এডিট</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('general')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
            subTab === 'general'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Settings className={`h-3.5 w-3.5 ${subTab === 'general' ? 'text-amber-300' : 'text-slate-400'}`} />
          <span>পেমেন্ট, টার্গেট ও Gemini AI</span>
        </button>
      </div>

      {subTab === 'content' ? (
        <SiteContentEditor
          initialContent={siteContent}
          defaultContent={defaultSiteContent}
          onSaved={(updated) => {
            setSiteContent(updated || null);
            if (onUpdated) onUpdated();
          }}
        />
      ) : (
        <form
          onSubmit={handleSave}
          className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 space-y-6"
        >
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <Settings className="h-5 w-5" />
        </div>
        <h3 className="text-lg font-bold text-slate-900">সাইট কন্ট্রোল, পেমেন্ট নম্বর ও Gemini AI সেটিংস</h3>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          {err}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">
            পাবলিক রেজিস্ট্রেশন ফর্ম স্ট্যাটাস
          </label>
          <div className="flex gap-3">
            {['open', 'closed'].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setRegStatus(val)}
                className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-bold uppercase transition-colors ${
                  regStatus === val
                    ? val === 'open'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-rose-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {val === 'open' ? 'OPEN (চালু)' : 'CLOSED (বন্ধ)'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">
            প্রতি নরমাল অ্যাডমিনের দৈনিক বেস টার্গেট (লিড/দিন)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={500}
              value={dailyLeadTarget}
              onChange={(e) => setDailyLeadTarget(e.target.value)}
              className="w-28 min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono font-bold text-amber-700"
            />
            <span className="text-xs text-slate-500">লিড/দিন (ডিফল্ট ১০)</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">ব্যাংকের নাম</label>
          <input
            type="text"
            value={bankInfo.bank_name}
            onChange={(e) => setBankInfo({ ...bankInfo, bank_name: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">শাখা (Branch)</label>
          <input
            type="text"
            value={bankInfo.branch}
            onChange={(e) => setBankInfo({ ...bankInfo, branch: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">অ্যাকাউন্টের নাম</label>
          <input
            type="text"
            value={bankInfo.account_name}
            onChange={(e) => setBankInfo({ ...bankInfo, account_name: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">ব্যাংক অ্যাকাউন্ট নম্বর</label>
          <input
            type="text"
            value={bankInfo.account_number}
            onChange={(e) => setBankInfo({ ...bankInfo, account_number: e.target.value })}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">রাউটিং নম্বর</label>
          <input
            type="text"
            value={bankInfo.routing_number}
            onChange={(e) => setBankInfo({ ...bankInfo, routing_number: e.target.value })}
            className={`${inputCls} font-mono`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">bKash Merchant নম্বর</label>
          <input
            type="text"
            value={bkashInfo.bkash_merchant}
            onChange={(e) => setBkashInfo({ ...bkashInfo, bkash_merchant: e.target.value })}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Nagad Merchant নম্বর</label>
          <input
            type="text"
            value={bkashInfo.nagad_merchant}
            onChange={(e) => setBkashInfo({ ...bkashInfo, nagad_merchant: e.target.value })}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">রেফারেন্স নোট</label>
          <input
            type="text"
            value={bkashInfo.reference_note}
            onChange={(e) => setBkashInfo({ ...bkashInfo, reference_note: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>

      {/* Gemini DB Key Config */}
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900">
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            Gemini AI Key (ডাটাবেস `settings` টেবিল থেকে ব্যবহৃত)
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              hasGeminiKey
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {hasGeminiKey ? `সেট করা আছে (${geminiKeyMask})` : 'এখনো সেট করা হয়নি'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              নতুন Gemini API Key (পরিবর্তন না করলে খালি রাখুন)
            </label>
            <input
              type="password"
              value={newGeminiKey}
              onChange={(e) => setNewGeminiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Gemini Model</label>
            <input
              type="text"
              value={geminiModel}
              onChange={(e) => setGeminiModel(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-60"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        সেটিংস সংরক্ষণ করুন
      </button>
    </form>
      )}
    </div>
  );
}
