import { useState } from 'react';
import { Send, CheckCircle2, AlertCircle, Loader2, PhoneCall, Lock } from 'lucide-react';
import { apiFetch } from '../utils/api';

export default function LeadForm({ summary, onSubmitted }) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [leadNote, setLeadNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const isClosed = summary?.registration_status === 'closed' || (summary && summary.available_slots <= 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (fullName.trim().length < 2) {
      setErrorMsg('অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।');
      return;
    }
    if (!/^01[3-9][0-9]{8}$/.test(phone.trim())) {
      setErrorMsg('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
      return;
    }
    if (address.trim().length < 3) {
      setErrorMsg('আপনার ঠিকানা লিখুন।');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch('/api/public/lead.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          lead_note: leadNote.trim(),
        }),
      });
      setSuccessMsg(res.message);
      setFullName('');
      setPhone('');
      setAddress('');
      setLeadNote('');
      if (onSubmitted) onSubmitted();
    } catch (err) {
      setErrorMsg(err.message || 'তথ্য জমা দেওয়া যায়নি।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="interest-form" className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="overflow-hidden rounded-3xl border border-[#DFDBD0] bg-white shadow-md">
        <div className="bg-obsidian px-6 py-6 text-white sm:px-9">
          <p className="text-xs font-semibold text-brass-light">
            আগ্রহী বিনিয়োগকারী নিবন্ধন ফর্ম
          </p>
          <h2 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">
            অংশ নিতে চাইলে আপনার নাম ও নম্বর দিন
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-emerald-100/80 sm:text-sm">
            এখন কোনো টাকা বা ডকুমেন্ট লাগবে না। ফর্ম পূরণ করলে আমাদের প্রতিনিধি ফোনে বিস্তারিত কথা বলে কনফার্ম করবেন।
          </p>
        </div>

        <div className="p-6 sm:p-9">
          {isClosed ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
              <Lock className="mx-auto h-9 w-9 text-rose-600" />
              <h3 className="mt-3 font-serif text-lg font-bold text-rose-950">
                আবেদন গ্রহণ বর্তমানে বন্ধ রয়েছে
              </h3>
              <p className="mt-1 text-xs text-rose-800">
                সকল ১০০টি স্লট কনফার্ম হয়ে গেছে অথবা রেজিস্ট্রেশন সাময়িকভাবে বন্ধ রয়েছে।
              </p>
            </div>
          ) : successMsg ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 className="mt-4 font-serif text-xl font-bold text-[#0B1915]">
                আপনার তথ্য সফলভাবে জমা হয়েছে!
              </h3>
              <p className="mt-2 text-sm text-[#354842] max-w-md mx-auto">
                {successMsg}
              </p>
              <button
                type="button"
                onClick={() => setSuccessMsg('')}
                className="mt-6 rounded-xl border border-emerald-700 bg-white px-5 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
              >
                অন্য আরেকজনের তথ্য দিন
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {errorMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                    আপনার পূর্ণ নাম *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="যেমন: মো: আব্দুর রহমান"
                    className="w-full min-h-[46px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-4 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                    মোবাইল নম্বর (১১ ডিজিট) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full min-h-[46px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-4 py-2.5 font-mono text-sm focus:bg-white focus:border-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                  বর্তমান ঠিকানা *
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="গ্রাম/বাসা, এলাকা, থানা, জেলা"
                  className="w-full min-h-[46px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-4 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                  কিছু জানার বা বলার থাকলে লিখুন (ঐচ্ছিক)
                </label>
                <textarea
                  rows={2}
                  value={leadNote}
                  onChange={(e) => setLeadNote(e.target.value)}
                  placeholder="যেমন: কখন কল করলে সুবিধা হবে"
                  className="w-full rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-4 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#4B5E58]">
                  <PhoneCall className="h-3.5 w-3.5 text-emerald-700" />
                  অ্যাডমিন টিম সরাসরি আপনার নম্বরে যোগাযোগ করবেন
                </span>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-obsidian px-7 py-3 text-sm font-bold text-white shadow-sm hover:bg-obsidian-soft disabled:opacity-60 transition-colors"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4 text-brass-light" />
                  )}
                  {submitting ? 'জমা হচ্ছে...' : 'তথ্য জমা দিন'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
