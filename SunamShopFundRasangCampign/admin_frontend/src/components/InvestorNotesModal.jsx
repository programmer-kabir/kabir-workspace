import { useCallback, useEffect, useState } from 'react';
import {
  X,
  PhoneCall,
  CalendarClock,
  MessageSquarePlus,
  Loader2,
  CheckCircle2,
  Clock,
  AlertCircle,
  Users,
} from 'lucide-react';
import { apiFetch } from '../utils/api';

const NOTE_TYPE_META = {
  call: { label: 'ফোন কল', cls: 'bg-indigo-500/20 text-indigo-300' },
  face_to_face: { label: 'সরাসরি সাক্ষাৎ', cls: 'bg-emerald-500/20 text-emerald-300' },
  callback: { label: 'কল-ব্যাক', cls: 'bg-amber-500/20 text-amber-300' },
  note: { label: 'নোট', cls: 'bg-slate-800 text-slate-300' },
};

const OUTCOME_OPTIONS = [
  { key: 'none', label: 'সাধারণ নোট' },
  { key: 'interested', label: 'আগ্রহী (Interested)' },
  { key: 'will_pay', label: 'টাকা পাঠাবে' },
  { key: 'busy', label: 'ব্যস্ত / পরে ধরবে' },
  { key: 'no_answer', label: 'কল রিসিভ করেনি' },
  { key: 'not_interested', label: 'আগ্রহী নয়' },
];

const OUTCOME_BADGE = {
  interested: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  will_pay: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  busy: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  no_answer: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  not_interested: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  none: 'bg-slate-800 text-slate-300 border-slate-700',
};

function toLocalDatetimeInput(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export default function InvestorNotesModal({ investor, onClose, onSaved }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notes, setNotes] = useState([]);
  const [invInfo, setInvInfo] = useState(investor);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const [noteType, setNoteType] = useState('call');
  const [callOutcome, setCallOutcome] = useState('interested');
  const [noteText, setNoteText] = useState('');
  const [callbackAt, setCallbackAt] = useState('');

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const res = await apiFetch(`/api/admin/notes.php?investor_id=${investor.id}`);
      setNotes(res.notes || []);
      if (res.investor) {
        setInvInfo((prev) => ({ ...prev, ...res.investor }));
      }
    } catch (e) {
      setErr(e.message || 'নোট লোড করা যায়নি।');
    } finally {
      setLoading(false);
    }
  }, [investor.id]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const applyPreset = (type) => {
    const now = new Date();
    if (type === '+1h') {
      now.setHours(now.getHours() + 1);
      now.setMinutes(0, 0, 0);
    } else if (type === 'evening') {
      now.setHours(19, 0, 0, 0);
      if (now.getTime() <= Date.now()) {
        now.setDate(now.getDate() + 1);
      }
    } else if (type === 'tomorrow_am') {
      now.setDate(now.getDate() + 1);
      now.setHours(11, 0, 0, 0);
    } else if (type === 'tomorrow_pm') {
      now.setDate(now.getDate() + 1);
      now.setHours(16, 0, 0, 0);
    }
    setCallbackAt(toLocalDatetimeInput(now));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSaving(true);
    setErr('');
    setMsg('');
    try {
      const res = await apiFetch('/api/admin/notes.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investor_id: investor.id,
          note_type: noteType,
          call_outcome: callOutcome,
          note_text: noteText.trim(),
          callback_at: callbackAt,
        }),
      });
      setMsg(res.message);
      setNoteText('');
      setCallbackAt('');
      await loadNotes();
      if (onSaved) onSaved();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCallbackAction = async (action) => {
    setSaving(true);
    setErr('');
    setMsg('');
    try {
      const res = await apiFetch('/api/admin/callback.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investor_id: investor.id,
          action,
        }),
      });
      setMsg(res.message);
      await loadNotes();
      if (onSaved) onSaved();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  const isResolved = invInfo?.status === 'approved' || invInfo?.status === 'rejected';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 text-indigo-400" />
              ইনভেস্টর নোট ও কল-ব্যাক — {invInfo?.full_name}
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              মোবাইল: <span className="font-mono text-slate-200">{invInfo?.phone}</span> • স্ট্যাটাস:{' '}
              <span className="uppercase font-semibold text-emerald-300">{invInfo?.status}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Active Callback Status Banner */}
          {invInfo?.callback_status === 'scheduled' && invInfo?.callback_at && !isResolved && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs">
              <div className="flex items-center gap-2 text-amber-200">
                <CalendarClock className="h-4 w-4 text-amber-400 shrink-0" />
                <span>
                  নির্ধারিত কল-ব্যাক:{' '}
                  <strong className="font-mono text-white">{invInfo.callback_at}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleCallbackAction('done')}
                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  কল সম্পন্ন (Done)
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleCallbackAction('cancel')}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white disabled:opacity-50"
                >
                  বাতিল
                </button>
              </div>
            </div>
          )}

          {err && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{err}</span>
            </div>
          )}
          {msg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{msg}</span>
            </div>
          )}

          {/* Add Note / Call / Face-to-Face Form */}
          <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                {noteType === 'face_to_face' ? (
                  <Users className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <PhoneCall className="h-3.5 w-3.5 text-indigo-400" />
                )}
                নতুন নোট / কথাবার্তার লগ যোগ করুন
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: 'call', label: 'ফোন কল', active: 'bg-indigo-600 text-white' },
                  { key: 'face_to_face', label: 'সরাসরি সাক্ষাৎ (Face-to-Face)', active: 'bg-emerald-600 text-white' },
                  { key: 'note', label: 'সাধারণ নোট', active: 'bg-slate-700 text-white' },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setNoteType(t.key)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      noteType === t.key
                        ? t.active
                        : 'border border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[11px] text-slate-400 mb-1.5">
                {noteType === 'face_to_face'
                  ? 'সাক্ষাতের ফলাফল / ডিল স্ট্যাটাস:'
                  : 'কলের ফলাফল / স্ট্যাটাস ট্যাগ:'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {OUTCOME_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setCallOutcome(opt.key)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      callOutcome === opt.key
                        ? 'border-indigo-400 bg-indigo-600 text-white'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <textarea
                required
                rows={2}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={
                  noteType === 'face_to_face'
                    ? 'সরাসরি সাক্ষাতে কী কথা হলো (যেমন: সামনাসামনি বসে কথা হয়েছে, কাল টাকা ও NID দিবেন)...'
                    : 'যেমন: ফোনে কথা হয়েছে, কাল দুপুর ২টায় বিকাশে ২০,০০০ টাকা পাঠাবেন...'
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {!isResolved && (
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[11px] font-semibold text-amber-300 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    পরবর্তী Call Back সময় সেট করুন (ঐচ্ছিক)
                  </label>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { k: '+1h', label: '+১ ঘণ্টা' },
                      { k: 'evening', label: 'আজ সন্ধ্যা ৭টা' },
                      { k: 'tomorrow_am', label: 'কাল সকাল ১১টা' },
                      { k: 'tomorrow_pm', label: 'কাল বিকাল ৪টা' },
                    ].map((p) => (
                      <button
                        key={p.k}
                        type="button"
                        onClick={() => applyPreset(p.k)}
                        className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-amber-500/50 hover:text-amber-300"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="datetime-local"
                    value={callbackAt}
                    onChange={(e) => setCallbackAt(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-mono text-white"
                  />
                  {callbackAt && (
                    <button
                      type="button"
                      onClick={() => setCallbackAt('')}
                      className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-400 hover:text-white"
                    >
                      মুছুন
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                নোট সংরক্ষণ করুন
              </button>
            </div>
          </form>

          {/* Notes Timeline */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold text-slate-300">
              পূর্ববর্তী নোট ও কল হিস্ট্রি ({notes.length})
            </p>
            {loading ? (
              <p className="text-xs text-slate-500">লোড হচ্ছে...</p>
            ) : notes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
                এখনো কোনো নোট বা কল লগ যুক্ত করা হয়নি।
              </p>
            ) : (
              notes.map((n) => (
                <div
                  key={n.id}
                  className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          (NOTE_TYPE_META[n.note_type] || NOTE_TYPE_META.note).cls
                        }`}
                      >
                        {(NOTE_TYPE_META[n.note_type] || NOTE_TYPE_META.note).label}
                      </span>
                      {n.call_outcome && n.call_outcome !== 'none' && (
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                            OUTCOME_BADGE[n.call_outcome] || OUTCOME_BADGE.none
                          }`}
                        >
                          {OUTCOME_OPTIONS.find((o) => o.key === n.call_outcome)?.label || n.call_outcome}
                        </span>
                      )}
                      <span className="text-[11px] font-semibold text-slate-300">
                        {n.admin_name || 'System / Website'}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-slate-500">{n.created_at}</span>
                  </div>
                  <p className="text-slate-200 whitespace-pre-line">{n.note_text}</p>
                  {n.callback_at && (
                    <p className="text-[11px] font-mono text-amber-300">
                      Callback scheduled: {n.callback_at}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
