import { useState } from 'react';
import {
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  PhoneCall,
  Lock,
  ShieldCheck,
  QrCode,
  Banknote,
} from 'lucide-react';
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
    <section id="interest-form" className="scroll-mt-20 relative w-full px-4 py-8 sm:px-8 sm:py-16 lg:px-14 lg:py-20">
      <div className="grid grid-cols-1 overflow-hidden rounded-[1.5rem] sm:rounded-[2rem] border border-slate-200 bg-white shadow-[0_24px_60px_-15px_rgba(15,23,42,0.10)] lg:grid-cols-12">
        {/* Left on Desktop / Below Form on Mobile */}
        <div className="order-2 lg:order-1 flex flex-col justify-between border-t border-slate-200 bg-slate-50 p-6 text-slate-900 sm:p-10 lg:col-span-5 lg:border-t-0 lg:border-r">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-900">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-700" />
              আগ্রহী বিনিয়োগকারী নিবন্ধন ফর্ম
            </span>

            <h2 className="mt-4 font-serif text-2xl font-bold leading-snug text-slate-900 sm:text-3xl">
              অংশ নিতে চাইলে আপনার নাম ও নম্বর দিন
            </h2>

            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              এখন কোনো টাকা বা ডকুমেন্ট লাগবে না। ফর্ম পূরণ করলে আমাদের প্রতিনিধি ফোনে বিস্তারিত কথা বলে কনফার্ম করবেন।
            </p>

            <div className="mt-8 space-y-3.5">
              <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
                  <Banknote className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">এখন কোনো টাকা লাগবে না</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    আগে সব কিছু জেনে বুঝে তারপর কনফার্ম করার সুযোগ
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <PhoneCall className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">সরাসরি ফোনে যোগাযোগ</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    আমাদের টিম কথা বলে সকল শর্ত ও ধাপ পরিষ্কার করবে
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <QrCode className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">অ্যাডমিন কনফার্মের পর QR কার্ড</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    স্থায়ী SSM আইডি, ৩০০ টাকার স্ট্যাম্প চুক্তিপত্র ও সার্টিফিকেট
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
            Powered by <strong className="text-slate-900">Supplylink Bangladesh Ltd.</strong>
          </div>
        </div>

        {/* Right on Desktop / First on Mobile */}
        <div className="order-1 lg:order-2 bg-white p-5 sm:p-10 lg:col-span-7 flex flex-col justify-center">
          {isClosed ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
              <Lock className="mx-auto h-10 w-10 text-rose-600" />
              <h3 className="mt-3 font-serif text-lg font-bold text-rose-950">
                আবেদন গ্রহণ বর্তমানে বন্ধ রয়েছে
              </h3>
              <p className="mt-1 text-xs text-rose-800">
                সকল ১০০টি স্লট কনফার্ম হয়ে গেছে অথবা রেজিস্ট্রেশন সাময়িকভাবে বন্ধ রয়েছে।
              </p>
            </div>
          ) : successMsg ? (
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-8 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-900 text-brass-light shadow-sm">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h3 className="mt-4 font-serif text-xl font-bold text-slate-900">
                আপনার তথ্য সফলভাবে জমা হয়েছে!
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                {successMsg}
              </p>
              <button
                type="button"
                onClick={() => setSuccessMsg('')}
                className="mt-6 rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-xs font-semibold text-slate-800 shadow-sm transition-colors hover:bg-slate-100"
              >
                অন্য আরেকজনের তথ্য দিন
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 lg:hidden">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                  <span>এখন কোনো টাকা বা ডকুমেন্ট লাগবে না</span>
                </div>
                <h3 className="font-serif text-xl font-bold text-[#06241D] sm:text-2xl">
                  আপনার প্রাথমিক তথ্য দিন
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  তারকা (*) চিহ্নিত ঘরগুলো পূরণ করা আবশ্যক — দল সরাসরি কথা বলবে
                </p>
              </div>

              {errorMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    আপনার পূর্ণ নাম *
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="যেমন: মো: আব্দুর রহমান"
                    className="w-full min-h-[48px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#06241D] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    মোবাইল নম্বর (১১ ডিজিট) *
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full min-h-[48px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#06241D] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  বর্তমান ঠিকানা *
                </label>
                <input
                  type="text"
                  required
                  autoComplete="street-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="গ্রাম/বাসা, এলাকা, থানা, জেলা"
                  className="w-full min-h-[48px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#06241D] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  কিছু জানার বা বলার থাকলে লিখুন (ঐচ্ছিক)
                </label>
                <textarea
                  rows={3}
                  value={leadNote}
                  onChange={(e) => setLeadNote(e.target.value)}
                  placeholder="যেমন: কখন কল করলে সুবিধা হবে"
                  className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#06241D] focus:bg-white"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
                <span className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs text-slate-500">
                  <PhoneCall className="h-3.5 w-3.5 text-slate-700" />
                  অ্যাডমিন টিম সরাসরি আপনার নম্বরে যোগাযোগ করবেন
                </span>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[50px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#06241D] px-7 py-3 text-sm font-bold text-white shadow-[0_12px_28px_-10px_rgba(6,36,29,0.5)] transition-all active:scale-[0.98] hover:-translate-y-0.5 hover:bg-[#0B3329] disabled:opacity-60"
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
