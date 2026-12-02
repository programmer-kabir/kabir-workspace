import { useState } from 'react';
import { UserPlus, Loader2, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';
import { apiFetch, compressImageFile } from '../utils/api';

export default function OfflineEntryForm({ onSuccess }) {
  const [submitting, setSubmitting] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [aiMsg, setAiMsg] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    guardian_name: '',
    phone: '',
    email: '',
    address: '',
    nid_number: '',
    password: '',
    nominee_name: '',
    nominee_relation: '',
    nominee_nid_phone: '',
    payment_method: 'cash',
    transaction_id: '',
  });

  const [files, setFiles] = useState({
    nid_front: null,
    nid_back: null,
    payment_slip: null,
  });

  const update = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const handleFile = async (key, raw) => {
    if (!raw) return;
    setErrorMsg('');
    try {
      const compressed = await compressImageFile(raw);
      setFiles((p) => ({ ...p, [key]: compressed }));
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleExtractNid = async () => {
    if (!files.nid_front && !files.nid_back) {
      setErrorMsg('আগে NID ফ্রন্ট অথবা ব্যাক ছবি নির্বাচন করুন।');
      return;
    }
    setErrorMsg('');
    setAiMsg('');
    setExtracting(true);
    try {
      const payload = new FormData();
      if (files.nid_front) payload.append('nid_front', files.nid_front);
      if (files.nid_back) payload.append('nid_back', files.nid_back);

      const res = await apiFetch('/api/admin/extract_nid.php', {
        method: 'POST',
        body: payload,
      });

      const ext = res.extracted || {};
      setForm((prev) => ({
        ...prev,
        full_name: ext.full_name || prev.full_name,
        guardian_name: ext.guardian_name || prev.guardian_name,
        nid_number: ext.nid_number || prev.nid_number,
        address: ext.address || prev.address,
      }));
      setAiMsg(res.message || 'NID থেকে তথ্য বসানো হয়েছে। প্রয়োজনে এডিট করুন।');
    } catch (err) {
      setErrorMsg(err.message || 'NID থেকে তথ্য পড়া যায়নি।');
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const payload = new FormData();
      Object.entries(form).forEach(([k, v]) => payload.append(k, v));
      if (files.nid_front) payload.append('nid_front', files.nid_front);
      if (files.nid_back) payload.append('nid_back', files.nid_back);
      if (files.payment_slip) payload.append('payment_slip', files.payment_slip);

      const res = await apiFetch('/api/admin/offline_entry.php', {
        method: 'POST',
        body: payload,
      });

      setSuccessMsg(`${res.message} (TX Ref: ${res.transaction_id})`);
      setAiMsg('');
      setForm({
        full_name: '',
        guardian_name: '',
        phone: '',
        email: '',
        address: '',
        nid_number: '',
        password: '',
        nominee_name: '',
        nominee_relation: '',
        nominee_nid_phone: '',
        payment_method: 'cash',
        transaction_id: '',
      });
      setFiles({ nid_front: null, nid_back: null, payment_slip: null });
      if (onSuccess) onSuccess();
    } catch (err) {
      setErrorMsg(err.message || 'অফলাইন এন্ট্রি ব্যর্থ হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
      <div className="flex items-center gap-2.5 mb-2">
        <UserPlus className="h-5 w-5 text-emerald-400" />
        <h3 className="text-lg font-bold text-white">অফলাইন / ম্যানুয়াল ইনভেস্টর এন্ট্রি</h3>
      </div>
      <p className="text-xs text-slate-400 mb-5">
        অফিসে সরাসরি নগদ বা ব্যাংক স্লিপ নিয়ে আসলে এখান থেকে এন্ট্রি করলে সাথে সাথে <strong>Approved</strong> স্লট তৈরি হবে।
        NID ফ্রন্ট/ব্যাক দিলে <strong>Gemini AI</strong> দিয়ে নাম, পিতা/স্বামী, NID ও ঠিকানা অটো-ফিল করতে পারবেন।
      </p>

      {errorMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {aiMsg && (
        <div className="mb-4 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-xs text-indigo-200">
          {aiMsg}
        </div>
      )}

      {successMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* NID Upload + AI Auto-Fill Box */}
        <div className="rounded-2xl border border-indigo-500/30 bg-slate-950/80 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              NID ও স্লিপ আপলোড (ঐচ্ছিক) + Gemini AI অটো-ফিল
            </span>
            <button
              type="button"
              onClick={handleExtractNid}
              disabled={extracting || (!files.nid_front && !files.nid_back)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-40"
            >
              {extracting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {extracting ? 'NID পড়া হচ্ছে...' : 'AI দিয়ে NID তথ্য বসান'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">NID ফ্রন্ট (ঐচ্ছিক)</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFile('nid_front', e.target.files?.[0])}
                className="w-full text-xs text-slate-300"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">NID ব্যাক (ঐচ্ছিক)</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFile('nid_back', e.target.files?.[0])}
                className="w-full text-xs text-slate-300"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">রসিদ / স্লিপ (ঐচ্ছিক)</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFile('payment_slip', e.target.files?.[0])}
                className="w-full text-xs text-slate-300"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">পূর্ণ নাম *</label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => update('full_name', e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">পিতা/স্বামীর নাম *</label>
            <input
              type="text"
              required
              value={form.guardian_name}
              onChange={(e) => update('guardian_name', e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">মোবাইল নম্বর (১১ ডিজিট) *</label>
            <input
              type="tel"
              required
              value={form.phone}
              onChange={(e) => update('phone', e.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">NID নম্বর (১০/১৩/১৭ ডিজিট) *</label>
            <input
              type="text"
              required
              value={form.nid_number}
              onChange={(e) => update('nid_number', e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">ইমেইল (ঐচ্ছিক)</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">ড্যাশবোর্ড পাসওয়ার্ড (ঐচ্ছিক)</label>
            <input
              type="text"
              value={form.password}
              onChange={(e) => update('password', e.target.value)}
              placeholder="খালি রাখলে অটো তৈরি হবে"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs text-slate-400 mb-1">ঠিকানা *</label>
            <input
              type="text"
              required
              value={form.address}
              onChange={(e) => update('address', e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">নমিনির নাম *</label>
            <input
              type="text"
              required
              value={form.nominee_name}
              onChange={(e) => update('nominee_name', e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">নমিনির সম্পর্ক *</label>
            <input
              type="text"
              required
              value={form.nominee_relation}
              onChange={(e) => update('nominee_relation', e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">নমিনির NID / মোবাইল *</label>
            <input
              type="text"
              required
              value={form.nominee_nid_phone}
              onChange={(e) => update('nominee_nid_phone', e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">পেমেন্ট মেথড *</label>
            <select
              value={form.payment_method}
              onChange={(e) => update('payment_method', e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              <option value="cash">অফিস ক্যাশ (Cash)</option>
              <option value="bank_deposit">Bank Cash Deposit</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="bkash">bKash</option>
              <option value="nagad">Nagad</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">
              ট্রানজেকশন আইডি / রসিদ নম্বর (খালি রাখলে অটো-জেনারেট হবে)
            </label>
            <input
              type="text"
              value={form.transaction_id}
              onChange={(e) => update('transaction_id', e.target.value)}
              placeholder="OFFLINE-YYYYMMDD-..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? 'সংরক্ষণ হচ্ছে...' : 'সরাসরি Approved স্লট তৈরি করুন'}
        </button>
      </form>
    </div>
  );
}
