import { useState } from 'react';
import { UserPlus, Loader2, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import { apiFetch } from '../utils/api';
import ProfilePhotoPicker from './ProfilePhotoPicker';

export default function AddLeadForm({ onAdded, isSuper = false, onQuickConfirm }) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [leadNote, setLeadNote] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [lastCreated, setLastCreated] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setLastCreated(null);
    setSubmitting(true);
    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();
    const trimmedAddress = address.trim();
    const trimmedNote = leadNote.trim();
    try {
      const payload = new FormData();
      payload.append('full_name', trimmedName);
      payload.append('phone', trimmedPhone);
      payload.append('address', trimmedAddress);
      payload.append('lead_note', trimmedNote);
      if (photoFile) {
        payload.append('investor_photo', photoFile);
      }

      const res = await apiFetch('/api/admin/add_lead.php', {
        method: 'POST',
        body: payload,
      });
      setMsg(res.message);
      setLastCreated({
        id: res.lead_id,
        full_name: trimmedName,
        phone: trimmedPhone,
        address: trimmedAddress,
        lead_note: trimmedNote,
        has_investor_photo: Boolean(res.has_investor_photo),
      });
      setFullName('');
      setPhone('');
      setAddress('');
      setLeadNote('');
      setPhotoFile(null);
      if (onAdded) onAdded();
    } catch (error) {
      setErr(error.message || 'এন্ট্রি যোগ করা যায়নি।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <div className="flex items-center gap-2.5 mb-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <UserPlus className="h-5 w-5" />
        </div>
        <h3 className="text-lg font-bold text-slate-900">নতুন আগ্রহী ব্যক্তি অ্যাড করুন (প্রাথমিক তথ্য)</h3>
      </div>
      <p className="text-xs leading-relaxed text-slate-600 mb-6">
        নতুন যুক্ত করার সময় শুধু নাম, মোবাইল, ঠিকানা ও প্রোফাইল ছবি (ঐচ্ছিক) নিন। আপনার অ্যাকাউন্টের অধীনে এন্ট্রিটি যুক্ত হবে—পরবর্তীতে তালিকা থেকে{' '}
        <strong className="text-slate-900">Confirm</strong> করার সময় পিতা/স্বামীর নাম, NID, নমিনি ও পেমেন্টের পূর্ণ তথ্য নেওয়া হবে।
      </p>

      {err && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{err}</span>
        </div>
      )}
      {msg && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{msg}</span>
          </div>
          {isSuper && onQuickConfirm && lastCreated?.id && (
            <button
              type="button"
              onClick={() => onQuickConfirm(lastCreated)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#06241D] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#0B3329]"
            >
              <span>এখনই পূর্ণ তথ্য দিয়ে Confirm করুন</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <ProfilePhotoPicker
            inputId="lead-photo-input"
            file={photoFile}
            onSelectFile={setPhotoFile}
            onRemove={() => setPhotoFile(null)}
            onError={setErr}
            onProcessingChange={setProcessingPhoto}
          />
        </div>

        <div>
          <label htmlFor="lead-full-name" className="block text-xs font-semibold text-slate-700 mb-1">পূর্ণ নাম *</label>
          <input
            id="lead-full-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="ব্যক্তির পূর্ণ নাম"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="lead-phone-input" className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল নম্বর (১১ ডিজিট) *</label>
          <input
            id="lead-phone-input"
            type="tel"
            inputMode="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="017XXXXXXXX"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-base sm:text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="lead-address-input" className="block text-xs font-semibold text-slate-700 mb-1">ঠিকানা *</label>
          <input
            id="lead-address-input"
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="গ্রাম/এলাকা, থানা"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="lead-note-input" className="block text-xs font-semibold text-slate-700 mb-1">নোট / মন্তব্য (ঐচ্ছিক)</label>
          <input
            id="lead-note-input"
            type="text"
            value={leadNote}
            onChange={(e) => setLeadNote(e.target.value)}
            placeholder="যেমন: শুক্রবার টাকা দেবেন"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2 pt-1">
          <button
            type="submit"
            disabled={submitting || processingPhoto}
            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            তালিকায় যুক্ত করুন
          </button>
        </div>
      </form>
    </div>
  );
}
