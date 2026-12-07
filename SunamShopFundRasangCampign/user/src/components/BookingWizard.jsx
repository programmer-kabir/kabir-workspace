import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Copy,
  Check,
  ChevronRight,
  ChevronLeft,
  Upload,
  Lock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Landmark,
  Smartphone,
  ShieldCheck,
} from 'lucide-react';
import SignaturePad from './SignaturePad';
import { apiFetch, compressImageFile } from '../utils/api';
import { formatBdt, formatFileSize } from '../utils/formatters';

const STEPS = [
  { id: 1, title: 'ব্যক্তিগত' },
  { id: 2, title: 'নমিনি' },
  { id: 3, title: 'ডকুমেন্ট ও পেমেন্ট' },
  { id: 4, title: 'স্বাক্ষর ও সম্মতি' },
];

function CopyButton({ text, label }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-brass/40 bg-obsidian px-2.5 py-1 text-[11px] font-semibold text-brass-light hover:bg-obsidian-soft transition-colors"
      title={`${label} কপি করুন`}
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      <span>{copied ? 'কপি হয়েছে' : 'কপি'}</span>
    </button>
  );
}

export default function BookingWizard({ summary, onBooked }) {
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorCode, setErrorCode] = useState(null);
  const [successData, setSuccessData] = useState(null);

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
    payment_method: 'bkash',
    transaction_id: '',
    signature_data: '',
    terms_accepted: false,
  });

  const [files, setFiles] = useState({
    nid_front: null,
    nid_back: null,
    payment_slip: null,
  });

  const [previews, setPreviews] = useState({
    nid_front: '',
    nid_back: '',
    payment_slip: '',
  });

  const [compressingKey, setCompressingKey] = useState('');

  useEffect(() => {
    return () => {
      Object.values(previews).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [previews]);

  const isBookingOpen = summary?.is_booking_open ?? true;
  const bankInfo = summary?.bank_info || {};
  const bkashInfo = summary?.bkash_info || {};

  const updateField = (name, val) => {
    setForm((prev) => ({ ...prev, [name]: val }));
  };

  const handleFileChange = async (fieldKey, rawFile) => {
    if (!rawFile) return;
    setErrorMsg('');
    setCompressingKey(fieldKey);
    try {
      const compressed = await compressImageFile(rawFile);
      const nextUrl = URL.createObjectURL(compressed);
      setFiles((prev) => ({ ...prev, [fieldKey]: compressed }));
      setPreviews((prev) => {
        if (prev[fieldKey]) URL.revokeObjectURL(prev[fieldKey]);
        return { ...prev, [fieldKey]: nextUrl };
      });
    } catch (err) {
      setErrorMsg(err.message || 'ছবি প্রসেস করতে সমস্যা হয়েছে।');
    } finally {
      setCompressingKey('');
    }
  };

  const validateStep = (targetStep) => {
    setErrorMsg('');
    setErrorCode(null);

    if (targetStep === 1) {
      if (form.full_name.trim().length < 2) return 'পূর্ণ নাম (NID অনুযায়ী) লিখুন।';
      if (form.guardian_name.trim().length < 2) return 'পিতা বা স্বামীর নাম লিখুন।';
      if (!/^01[3-9][0-9]{8}$/.test(form.phone.trim())) {
        return 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।';
      }
      if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        return 'সঠিক ইমেইল ঠিকানা দিন অথবা খালি রাখুন।';
      }
      if (form.address.trim().length < 5) return 'বর্তমান ঠিকানা বিস্তারিত লিখুন।';
      if (!/^(?:\d{10}|\d{13}|\d{17})$/.test(form.nid_number.trim())) {
        return 'এনআইডি নম্বর অবশ্যই ১০, ১৩ বা ১৭ ডিজিটের হতে হবে।';
      }
      if (form.password.length < 8) {
        return 'পাসওয়ার্ড কমপক্ষে ৮ ক্যারেক্টারের হতে হবে।';
      }
    }

    if (targetStep === 2) {
      if (form.nominee_name.trim().length < 2) return 'নমিনির পূর্ণ নাম লিখুন।';
      if (form.nominee_relation.trim().length < 2) return 'নমিনির সাথে সম্পর্ক লিখুন।';
      if (form.nominee_nid_phone.trim().length < 6) {
        return 'নমিনির মোবাইল অথবা এনআইডি নম্বর দিন।';
      }
    }

    if (targetStep === 3) {
      if (!files.nid_front) return 'এনআইডি সামনের অংশের ছবি আপলোড করুন।';
      if (!files.nid_back) return 'এনআইডি পেছনের অংশের ছবি আপলোড করুন।';
      if (form.transaction_id.trim().length < 4) {
        return 'সঠিক ট্রানজেকশন আইডি বা ব্যাংক রেফারেন্স লিখুন।';
      }
      if (!files.payment_slip) return 'পেমেন্ট স্লিপ বা স্ক্রিনশট আপলোড করুন।';
    }

    if (targetStep === 4) {
      if (!form.signature_data) return 'স্বাক্ষর প্যাডে আপনার ডিজিটাল স্বাক্ষর দিন।';
      if (!form.terms_accepted) return 'চুক্তির শর্তাবলিতে সম্মতি দিয়ে চেকবক্সে টিক দিন।';
    }

    return '';
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = validateStep(4);
    if (err) {
      setErrorMsg(err);
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    setErrorCode(null);

    try {
      const payload = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (k === 'terms_accepted') {
          payload.append(k, v ? '1' : '0');
        } else {
          payload.append(k, v);
        }
      });
      payload.append('nid_front', files.nid_front);
      payload.append('nid_back', files.nid_back);
      payload.append('payment_slip', files.payment_slip);

      const res = await apiFetch('/api/public/book-slot.php', {
        method: 'POST',
        body: payload,
      });

      setSuccessData(res);
      if (onBooked) onBooked();
    } catch (err) {
      setErrorMsg(err.message || 'আবেদন জমা দিতে সমস্যা হয়েছে।');
      setErrorCode(err.code || null);
    } finally {
      setSubmitting(false);
    }
  };

  if (successData) {
    return (
      <section id="book-slot" className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="rounded-3xl border border-emerald-300 bg-white p-8 text-center shadow-md sm:p-12">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h3 className="mt-5 font-serif text-2xl font-bold text-[#0B1915] sm:text-3xl">
            আবেদন সফলভাবে জমা হয়েছে!
          </h3>
          <p className="mt-2 text-sm text-[#4B5E58] max-w-md mx-auto">
            {successData.message}
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 font-mono text-xs font-bold text-amber-900">
            রিজার্ভেশন মেয়াদ: {successData.expires_at}
          </div>
          <div className="mt-7 flex justify-center">
            <Link
              to="/dashboard"
              className="inline-flex min-h-[46px] items-center rounded-xl bg-obsidian px-7 py-3 text-sm font-semibold text-white hover:bg-obsidian-soft transition-colors"
            >
              ইনভেস্টর ড্যাশবোর্ডে প্রবেশ করুন
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="book-slot" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="mb-7">
        <p className="text-xs font-semibold text-emerald-800">
          ফাউন্ডার স্লট বুকিং পোর্টাল
        </p>
        <h2 className="mt-1 font-serif text-2xl font-bold text-[#0B1915] sm:text-3xl">
          আপনার পরিবারের স্লট বুক করুন ({formatBdt(summary?.per_slot_amount ?? 20000)})
        </h2>
        <p className="mt-1.5 text-sm text-[#4B5E58]">
          বাম দিকের ব্যাংক বা মার্চেন্ট নম্বরে টাকা পাঠিয়ে ডান দিকের ৪টি ধাপ সম্পন্ন করুন।
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Left Sticky Sidebar: Payment Instructions Ledger */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="rounded-3xl border border-obsidian-border bg-obsidian p-6 text-white shadow-lg">
            <p className="text-xs font-semibold text-brass-light">
              পেমেন্ট নির্দেশনা (৳ ২০,০০০)
            </p>
            <h3 className="mt-1 text-lg font-bold">টাকা পাঠানোর মাধ্যমসমূহ</h3>

            <div className="mt-5 space-y-4">
              {/* Bank */}
              <div className="rounded-2xl border border-obsidian-border bg-obsidian-soft/80 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                  <Landmark className="h-4 w-4" />
                  <span>ব্যাংক অ্যাকাউন্ট</span>
                </div>
                <p className="text-sm font-semibold text-white">
                  {bankInfo.bank_name || 'ব্যাংকের নাম'} — {bankInfo.branch || 'শাখা'}
                </p>
                <p className="text-xs text-emerald-100/75">
                  {bankInfo.account_name || 'Supplylink Bangladesh Ltd.'}
                </p>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="font-mono text-xs font-bold text-brass-light">
                    {bankInfo.account_number || '—'}
                  </span>
                  {bankInfo.account_number && (
                    <CopyButton text={bankInfo.account_number} label="অ্যাকাউন্ট নম্বর" />
                  )}
                </div>
                {bankInfo.routing_number && (
                  <p className="font-mono text-[11px] text-emerald-100/60">
                    Routing: {bankInfo.routing_number}
                  </p>
                )}
              </div>

              {/* bKash & Nagad */}
              <div className="rounded-2xl border border-obsidian-border bg-obsidian-soft/80 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                  <Smartphone className="h-4 w-4" />
                  <span>মোবাইল ব্যাংকিং (Merchant)</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span>
                    bKash: <strong className="font-mono text-brass-light">{bkashInfo.bkash_merchant || '—'}</strong>
                  </span>
                  {bkashInfo.bkash_merchant && (
                    <CopyButton text={bkashInfo.bkash_merchant} label="বিকাশ" />
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span>
                    Nagad: <strong className="font-mono text-brass-light">{bkashInfo.nagad_merchant || '—'}</strong>
                  </span>
                  {bkashInfo.nagad_merchant && (
                    <CopyButton text={bkashInfo.nagad_merchant} label="নগদ" />
                  )}
                </div>
                <p className="text-[11px] leading-relaxed text-emerald-100/70">
                  {bkashInfo.reference_note || 'রেফারেন্সে আপনার এনআইডির শেষ ৪ ডিজিট উল্লেখ করুন।'}
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-white/5 p-3.5 text-[11px] leading-relaxed text-emerald-100/80">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
              <span>
                ফর্ম সাবমিট করলে স্লট ২৪ ঘণ্টার জন্য লক থাকবে। সকল ছবি ও NID প্রাইভেট ভল্টে এনক্রিপ্টেড নিরাপত্তায় সংরক্ষিত হয়।
              </span>
            </div>
          </div>
        </aside>

        {/* Right Main 4-Step Form */}
        <div className="lg:col-span-8 rounded-3xl border border-[#DFDBD0] bg-white p-6 shadow-sm sm:p-8">
          {!isBookingOpen ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-10 text-center">
              <Lock className="mx-auto h-10 w-10 text-rose-600" />
              <h3 className="mt-3 font-serif text-xl font-bold text-rose-950">
                {summary?.registration_status === 'closed'
                  ? 'রেজিস্ট্রেশন বর্তমানে বন্ধ রয়েছে'
                  : 'সকল ১০০টি স্লট বুকড হয়ে গেছে'}
              </h3>
              <p className="mt-2 text-sm text-rose-800 max-w-md mx-auto">
                কোনো পেন্ডিং আবেদন ২৪ ঘণ্টার মধ্যে ভেরিফাই না হলে বা বাতিল হলে ফর্মটি পুনরায় স্বয়ংক্রিয়ভাবে উন্মুক্ত হবে।
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              {/* Stepped Header */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 mb-7">
                {STEPS.map((s) => {
                  const active = step === s.id;
                  const done = step > s.id;
                  return (
                    <div
                      key={s.id}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-obsidian bg-obsidian text-white shadow-sm'
                          : done
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-[#ECE9E0] bg-[#FAF9F6] text-[#6C7C76]'
                      }`}
                    >
                      <span className="font-mono opacity-75">০{s.id}.</span> {s.title}
                    </div>
                  );
                })}
              </div>

              {errorMsg && (
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                    <span>{errorMsg}</span>
                  </div>
                  {errorCode === 'EXISTING_ACCOUNT_RESUBMIT' && (
                    <Link
                      to="/login"
                      className="rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
                    >
                      লগইন করে রি-সাবমিট করুন
                    </Link>
                  )}
                </div>
              )}

              {/* Step 1: Personal Info */}
              {step === 1 && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                      পূর্ণ নাম (NID অনুযায়ী) *
                    </label>
                    <input
                      type="text"
                      value={form.full_name}
                      onChange={(e) => updateField('full_name', e.target.value)}
                      placeholder="যেমন: মো: আব্দুর রহমান"
                      className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                      পিতা / স্বামীর নাম *
                    </label>
                    <input
                      type="text"
                      value={form.guardian_name}
                      onChange={(e) => updateField('guardian_name', e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                      মোবাইল নম্বর (১১ ডিজিট) *
                    </label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 font-mono text-sm focus:bg-white focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                      ইমেইল (ঐচ্ছিক)
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => updateField('email', e.target.value)}
                      placeholder="example@email.com"
                      className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                      এনআইডি নম্বর (১০/১৩/১৭ ডিজিট) *
                    </label>
                    <input
                      type="text"
                      value={form.nid_number}
                      onChange={(e) => updateField('nid_number', e.target.value)}
                      placeholder="NID নম্বর লিখুন"
                      className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 font-mono text-sm focus:bg-white focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                      ড্যাশবোর্ড পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর) *
                    </label>
                    <input
                      type="password"
                      value={form.password}
                      onChange={(e) => updateField('password', e.target.value)}
                      placeholder="নিরাপদ পাসওয়ার্ড দিন"
                      className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                      বর্তমান ঠিকানা *
                    </label>
                    <textarea
                      rows={2}
                      value={form.address}
                      onChange={(e) => updateField('address', e.target.value)}
                      placeholder="বাসা/গ্রাম, ডাকঘর, থানা, জেলা"
                      className="w-full rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                    />
                  </div>
                </div>
              )}

              {/* Step 2: Nominee Info */}
              {step === 2 && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                      নমিনির পূর্ণ নাম *
                    </label>
                    <input
                      type="text"
                      value={form.nominee_name}
                      onChange={(e) => updateField('nominee_name', e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                      ইনভেস্টরের সাথে সম্পর্ক *
                    </label>
                    <select
                      value={
                        ['স্ত্রী', 'স্বামী', 'পিতা', 'মাতা', 'পুত্র', 'কন্যা', 'ভাই', 'বোন'].includes(form.nominee_relation)
                          ? form.nominee_relation
                          : form.nominee_relation === ''
                          ? ''
                          : '__custom__'
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        updateField('nominee_relation', val === '__custom__' ? ' ' : val);
                      }}
                      className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                    >
                      <option value="">-- সম্পর্ক নির্বাচন করুন --</option>
                      {['স্ত্রী', 'স্বামী', 'পিতা', 'মাতা', 'পুত্র', 'কন্যা', 'ভাই', 'বোন'].map((rel) => (
                        <option key={rel} value={rel}>
                          {rel}
                        </option>
                      ))}
                      <option value="__custom__">অন্যান্য (নিজে লিখুন)</option>
                    </select>
                    {form.nominee_relation !== '' &&
                      !['স্ত্রী', 'স্বামী', 'পিতা', 'মাতা', 'পুত্র', 'কন্যা', 'ভাই', 'বোন'].includes(form.nominee_relation) && (
                        <input
                          type="text"
                          value={form.nominee_relation.trimStart()}
                          onChange={(e) => updateField('nominee_relation', e.target.value)}
                          placeholder="সম্পর্ক লিখুন (যেমন: চাচা / ভাগ্নে)"
                          className="mt-2 w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                        />
                      )}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                      নমিনির মোবাইল নম্বর অথবা এনআইডি নম্বর *
                    </label>
                    <input
                      type="text"
                      value={form.nominee_nid_phone}
                      onChange={(e) => updateField('nominee_nid_phone', e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 font-mono text-sm focus:bg-white focus:border-emerald-700"
                    />
                  </div>
                </div>
              )}

              {/* Step 3: Documents & Payment with Image Preview Thumbnails */}
              {step === 3 && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {[
                      { key: 'nid_front', label: 'এনআইডি সামনের ছবি (Front) *' },
                      { key: 'nid_back', label: 'এনআইডি পেছনের ছবি (Back) *' },
                    ].map(({ key, label }) => (
                      <label
                        key={key}
                        className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#C5BFB2] bg-[#FAF9F6] p-4 text-center hover:border-emerald-700 transition-colors"
                      >
                        {previews[key] ? (
                          <img
                            src={previews[key]}
                            alt={label}
                            className="h-28 w-full rounded-xl object-cover border border-[#DFDBD0]"
                          />
                        ) : (
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-900/10 text-emerald-800">
                            <Upload className="h-5 w-5" />
                          </div>
                        )}
                        <span className="mt-2.5 text-xs font-bold text-[#0B1915]">{label}</span>
                        <span className="mt-1 text-[11px] text-[#4B5E58]">
                          {compressingKey === key
                            ? 'ছবি কমপ্রেস হচ্ছে...'
                            : files[key]
                            ? `${files[key].name} (${formatFileSize(files[key].size)})`
                            : 'JPG / PNG / WEBP (অটো-কমপ্রেস)'}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => handleFileChange(key, e.target.files?.[0])}
                        />
                      </label>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                        পেমেন্ট মেথড *
                      </label>
                      <select
                        value={form.payment_method}
                        onChange={(e) => updateField('payment_method', e.target.value)}
                        className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                      >
                        <option value="bkash">bKash Merchant</option>
                        <option value="nagad">Nagad Merchant</option>
                        <option value="bank_transfer">Bank Transfer (BEFTN/NPSB/RTGS)</option>
                        <option value="bank_deposit">Bank Cash Deposit Slip</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                        ট্রানজেকশন আইডি / জমা স্লিপ নম্বর *
                      </label>
                      <input
                        type="text"
                        value={form.transaction_id}
                        onChange={(e) => updateField('transaction_id', e.target.value)}
                        placeholder="যেমন: BKA8X92K10"
                        className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 font-mono text-sm uppercase focus:bg-white focus:border-emerald-700"
                      />
                    </div>
                  </div>

                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#C5BFB2] bg-[#FAF9F6] p-5 text-center hover:border-emerald-700 transition-colors">
                    {previews.payment_slip ? (
                      <img
                        src={previews.payment_slip}
                        alt="Payment Slip"
                        className="h-36 max-w-xs rounded-xl object-contain border border-[#DFDBD0] bg-white"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-900/10 text-emerald-800">
                        <Upload className="h-5 w-5" />
                      </div>
                    )}
                    <span className="mt-2.5 text-xs font-bold text-[#0B1915]">
                      পেমেন্ট স্লিপ / ট্রানজেকশন স্ক্রিনশট আপলোড করুন *
                    </span>
                    <span className="mt-1 text-[11px] text-[#4B5E58]">
                      {compressingKey === 'payment_slip'
                        ? 'ছবি কমপ্রেস হচ্ছে...'
                        : files.payment_slip
                        ? `${files.payment_slip.name} (${formatFileSize(files.payment_slip.size)})`
                        : 'ব্যাংক জমা স্লিপ বা বিকাশ/নগদ স্ক্রিনশট'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handleFileChange('payment_slip', e.target.files?.[0])}
                    />
                  </label>
                </div>
              )}

              {/* Step 4: Signature & Consent */}
              {step === 4 && (
                <div className="space-y-5">
                  <SignaturePad
                    value={form.signature_data}
                    onChange={(dataUrl) => updateField('signature_data', dataUrl)}
                  />

                  <label className="flex items-start gap-3.5 rounded-2xl border border-[#DFDBD0] bg-[#FAF9F6] p-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.terms_accepted}
                      onChange={(e) => updateField('terms_accepted', e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-slate-400 text-emerald-700"
                    />
                    <span className="text-xs leading-relaxed text-[#354842]">
                      আমি ঘোষণা করছি যে, প্রদত্ত সকল তথ্য ও ডকুমেন্টস সঠিক। আমি সাপ্লাইলিংক বাংলাদেশ লিমিটেডের
                      <strong> ২ বছর লক-ইন পিরিয়ড, নিট লাভের ০.৬% শেয়ার এবং আজীবন ২% ডিসকাউন্ট</strong>-সহ
                      চুক্তির সকল শর্তাবলি পড়ে ও বুঝে সম্মতি প্রদান করছি।
                    </span>
                  </label>
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="mt-8 flex items-center justify-between gap-3 border-t border-[#ECE9E0] pt-5">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      setStep((s) => Math.max(1, s - 1));
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4CFC3] bg-white px-4 py-2.5 text-sm font-semibold text-[#0B1915] hover:bg-[#FAF9F6]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    পূর্বের ধাপ
                  </button>
                ) : (
                  <div />
                )}

                {step < 4 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={Boolean(compressingKey)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-obsidian px-6 py-2.5 text-sm font-semibold text-white hover:bg-obsidian-soft disabled:opacity-60 transition-colors"
                  >
                    পরবর্তী ধাপ
                    <ChevronRight className="h-4 w-4 text-brass-light" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-emerald-700 px-7 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-60 transition-colors"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {submitting ? 'সাবমিট হচ্ছে...' : 'আবেদন সম্পন্ন ও স্লট বুক করুন'}
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
