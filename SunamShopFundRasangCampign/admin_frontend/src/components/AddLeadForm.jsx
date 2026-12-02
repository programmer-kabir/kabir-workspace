import { useState } from 'react';
import { UserPlus, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiFetch } from '../utils/api';

export default function AddLeadForm({ onAdded }) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [leadNote, setLeadNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/admin/add_lead.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          lead_note: leadNote.trim(),
        }),
      });
      setMsg(res.message);
      setFullName('');
      setPhone('');
      setAddress('');
      setLeadNote('');
      if (onAdded) onAdded();
    } catch (error) {
      setErr(error.message || 'এন্ট্রি যোগ করা যায়নি।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
      <div className="flex items-center gap-2.5 mb-2">
        <UserPlus className="h-5 w-5 text-emerald-400" />
        <h3 className="text-lg font-bold text-white">নতুন আগ্রহী ব্যক্তি অ্যাড করুন</h3>
      </div>
      <p className="text-xs text-slate-400 mb-6">
        আপনি অফিসে বা ফিল্ডে কারও সাথে কথা বললে তার নাম, মোবাইল ও ঠিকানা এখান থেকে যুক্ত করুন।
        আপনার অ্যাকাউন্টের অধীনে এই এন্ট্রিটি কাউন্ট হবে।
      </p>

      {err && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{err}</span>
        </div>
      )}
      {msg && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs text-slate-400 mb-1">পূর্ণ নাম *</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="ব্যক্তির পূর্ণ নাম"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">মোবাইল নম্বর (১১ ডিজিট) *</label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="017XXXXXXXX"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">ঠিকানা *</label>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="গ্রাম/এলাকা, থানা"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">নোট / মন্তব্য (ঐচ্ছিক)</label>
          <input
            type="text"
            value={leadNote}
            onChange={(e) => setLeadNote(e.target.value)}
            placeholder="যেমন: শুক্রবার টাকা দেবেন"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          />
        </div>

        <div className="sm:col-span-2 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            তালিকায় যুক্ত করুন
          </button>
        </div>
      </form>
    </div>
  );
}
