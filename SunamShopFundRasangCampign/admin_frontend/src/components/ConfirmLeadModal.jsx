import { useEffect, useState } from 'react';
import { X, CheckCircle2, Loader2, Copy, Check, QrCode, Sparkles } from 'lucide-react';
import { apiFetch, apiUrl, compressImageFile } from '../utils/api';

const NOMINEE_RELATIONS = ['স্ত্রী', 'স্বামী', 'পিতা', 'মাতা', 'পুত্র', 'কন্যা', 'ভাই', 'বোন'];

export default function ConfirmLeadModal({ investor, onClose, onConfirmed }) {
  const [submitting, setSubmitting] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [err, setErr] = useState('');
  const [aiMsg, setAiMsg] = useState('');
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [customRelation, setCustomRelation] = useState(
    Boolean(investor?.nominee_relation && !NOMINEE_RELATIONS.includes(investor.nominee_relation))
  );

  const [form, setForm] = useState({
    full_name: investor?.full_name || '',
    guardian_name: investor?.guardian_name || '',
    phone: investor?.phone || '',
    nid_number: investor?.nid_number || '',
    email: investor?.email || '',
    password: '123456',
    address: investor?.address || '',
    nominee_name: investor?.nominee_name || '',
    nominee_relation: investor?.nominee_relation || '',
    nominee_nid_phone: investor?.nominee_nid_phone || '',
    payment_method: 'cash',
    transaction_id: '',
    lead_note: investor?.lead_note || '',
  });

  const [files, setFiles] = useState({
    nid_front: null,
    nid_back: null,
    investor_photo: null,
    payment_slip: null,
  });
  const [photoPreview, setPhotoPreview] = useState('');

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  if (!investor) return null;

  const update = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const handleFile = async (key, rawFile) => {
    if (!rawFile) return;
    setErr('');
    try {
      const compressed = await compressImageFile(rawFile);
      setFiles((p) => ({ ...p, [key]: compressed }));
      if (key === 'investor_photo') {
        setPhotoPreview(URL.createObjectURL(compressed));
      }
    } catch (error) {
      setErr(error.message || 'ছবি প্রসেস করা যায়নি।');
    }
  };

  const handleExtractNid = async () => {
    if (!files.nid_front && !files.nid_back) {
      setErr('আগে NID ফ্রন্ট অথবা ব্যাক ছবি নির্বাচন করুন।');
      return;
    }
    setErr('');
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
    } catch (error) {
      setErr(error.message || 'NID থেকে তথ্য পড়া যায়নি।');
    } finally {
      setExtracting(false);
    }
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    setErr('');

    if (form.full_name.trim().length < 2 || form.guardian_name.trim().length < 2) {
      setErr('পূর্ণ নাম এবং পিতা/স্বামীর নাম অবশ্যই দিতে হবে।');
      return;
    }
    if (!/^01[3-9][0-9]{8}$/.test(form.phone.trim())) {
      setErr('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।');
      return;
    }
    if (!/^(?:\d{10}|\d{13}|\d{17})$/.test(form.nid_number.trim())) {
      setErr('এনআইডি নম্বর অবশ্যই ১০, ১৩ বা ১৭ ডিজিটের হতে হবে।');
      return;
    }
    if (form.address.trim().length < 3) {
      setErr('বর্তমান ঠিকানা অবশ্যই দিতে হবে।');
      return;
    }
    if (
      form.nominee_name.trim().length < 2 ||
      form.nominee_relation.trim().length < 2 ||
      form.nominee_nid_phone.trim().length < 6
    ) {
      setErr('নমিনির নাম, সম্পর্ক এবং মোবাইল/NID অবশ্যই দিতে হবে।');
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('investor_id', String(investor.id));
      Object.entries(form).forEach(([k, v]) => payload.append(k, String(v)));
      if (files.nid_front) payload.append('nid_front', files.nid_front);
      if (files.nid_back) payload.append('nid_back', files.nid_back);
      if (files.investor_photo) payload.append('investor_photo', files.investor_photo);
      if (files.payment_slip) payload.append('payment_slip', files.payment_slip);

      const res = await apiFetch('/api/admin/confirm_lead.php', {
        method: 'POST',
        body: payload,
      });
      setResult(res);
      if (onConfirmed) onConfirmed();
    } catch (error) {
      setErr(error.message || 'কনফার্ম করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyMessage = async () => {
    if (!result) return;
    const pinLine = result.access_pin
      ? `লগইন পাসওয়ার্ড/পিন: ${result.access_pin}\n`
      : '';
    const text = `অভিনন্দন ${result.investor_name}! Sunamshop.com-এ আপনার ৳২০,০০০ বিনিয়োগ কনফার্ম হয়েছে।\nফাউন্ডার স্লট আইডি: ${result.slot_code}\nমোবাইল: ${result.investor_phone}\n${pinLine}QR ভেরিফিকেশন লিংক: ${result.verify_url}\nওয়েবসাইটে লগইন করে আপনার QR কার্ড ও চুক্তিপত্র ডাউনলোড করুন।`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const inputCls =
    'w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4 backdrop-blur-sm">
      <div className="w-full max-w-4xl overflow-hidden rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-slate-900">
              {result
                ? 'ইনভেস্টর কনফার্ম সম্পন্ন!'
                : `Confirm Investor — ${investor.full_name}`}
            </h3>
            <p className="text-xs text-slate-500">
              NID ফ্রন্ট ও ব্যাক দিয়ে Gemini AI-এর মাধ্যমে অটো-ফিল করতে পারবেন (পরে যেকোনো তথ্য এডিটযোগ্য)।
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {result ? (
          <div className="p-6 space-y-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <div>
              <p className="text-sm text-emerald-700 font-semibold">{result.message}</p>
              <p className="mt-2 font-mono text-3xl font-extrabold text-slate-900">
                {result.slot_code}
              </p>
            </div>

            {result.access_pin && (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 max-w-md mx-auto">
                <p className="text-xs text-slate-600">
                  ওয়েবসাইট লগইনের জন্য ইনভেস্টরের পিন/পাসওয়ার্ড (ইনভেস্টরকে দিন):
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tracking-widest text-indigo-900">
                  {result.access_pin}
                </p>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-xs break-all">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 mb-1">
                <QrCode className="h-3.5 w-3.5" />
                সক্রিয় QR ভেরিফিকেশন লিংক:
              </span>
              <p className="font-mono text-slate-700">{result.verify_url}</p>
            </div>

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleCopyMessage}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'কপি হয়েছে!' : 'WhatsApp/SMS মেসেজ কপি করুন'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                সম্পন্ন
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto">
            {err && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
                {err}
              </div>
            )}
            {aiMsg && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-800">
                {aiMsg}
              </div>
            )}

            {/* Optional Document Uploads + Gemini AI Auto-Fill Bar */}
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                    NID ছবি থেকে অটো-ফিল (ঐচ্ছিক — Gemini AI)
                  </p>
                  <p className="text-[11px] text-slate-600">
                    NID ফ্রন্ট ও ব্যাক সিলেক্ট করে বাটনে চাপলে নাম, পিতা/স্বামী, NID নম্বর ও ঠিকানা বসে যাবে।
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleExtractNid}
                  disabled={extracting || (!files.nid_front && !files.nid_back)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-40"
                >
                  {extracting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {extracting ? 'NID পড়া হচ্ছে...' : 'AI দিয়ে NID তথ্য বসান'}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">NID ফ্রন্ট (ঐচ্ছিক)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFile('nid_front', e.target.files?.[0])}
                    className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">NID ব্যাক (ঐচ্ছিক)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFile('nid_back', e.target.files?.[0])}
                    className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">ইনভেস্টরের ছবি (ঐচ্ছিক)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFile('investor_photo', e.target.files?.[0])}
                      className="w-full min-w-0 rounded-xl border border-slate-200 bg-white p-2 text-xs text-slate-700"
                    />
                    {(photoPreview || investor?.has_investor_photo) && (
                      <img
                        src={
                          photoPreview ||
                          apiUrl(
                            `/api/admin/view_doc.php?investor_id=${encodeURIComponent(
                              investor.id
                            )}&doc_type=investor_photo`
                          )
                        }
                        alt="ইনভেস্টরের ছবি"
                        className="h-9 w-9 shrink-0 rounded-lg border border-slate-200 object-cover"
                      />
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">রসিদ / স্লিপ (ঐচ্ছিক)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFile('payment_slip', e.target.files?.[0])}
                    className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs text-slate-700"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">পূর্ণ নাম *</label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => update('full_name', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">পিতা/স্বামীর নাম *</label>
                <input
                  type="text"
                  required
                  value={form.guardian_name}
                  onChange={(e) => update('guardian_name', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল নম্বর (১১ ডিজিট) *</label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  placeholder="017XXXXXXXX"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NID নম্বর (১০/১৩/১৭ ডিজিট) *</label>
                <input
                  type="text"
                  required
                  value={form.nid_number}
                  onChange={(e) => update('nid_number', e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ইমেইল (ঐচ্ছিক)</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => update('email', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ড্যাশবোর্ড পাসওয়ার্ড (ডিফল্ট: 123456)</label>
                <input
                  type="text"
                  value={form.password}
                  onChange={(e) => update('password', e.target.value)}
                  placeholder="খালি রাখলে 123456 সেট হবে"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">ঠিকানা *</label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => update('address', e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">নমিনির নাম *</label>
                <input
                  type="text"
                  required
                  value={form.nominee_name}
                  onChange={(e) => update('nominee_name', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">নমিনির সম্পর্ক *</label>
                <select
                  required={!customRelation}
                  value={customRelation ? '__custom__' : form.nominee_relation}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__custom__') {
                      setCustomRelation(true);
                      update('nominee_relation', '');
                    } else {
                      setCustomRelation(false);
                      update('nominee_relation', val);
                    }
                  }}
                  className={inputCls}
                >
                  <option value="">-- সম্পর্ক নির্বাচন করুন --</option>
                  {NOMINEE_RELATIONS.map((rel) => (
                    <option key={rel} value={rel}>
                      {rel}
                    </option>
                  ))}
                  <option value="__custom__">অন্যান্য (নিজে লিখুন)</option>
                </select>
                {customRelation && (
                  <input
                    type="text"
                    required
                    value={form.nominee_relation}
                    onChange={(e) => update('nominee_relation', e.target.value)}
                    placeholder="সম্পর্ক লিখুন (যেমন: চাচা / ভাগ্নে)"
                    className={`${inputCls} mt-2`}
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">নমিনির NID / মোবাইল *</label>
                <input
                  type="text"
                  required
                  value={form.nominee_nid_phone}
                  onChange={(e) => update('nominee_nid_phone', e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">পেমেন্ট মেথড *</label>
                <select
                  value={form.payment_method}
                  onChange={(e) => update('payment_method', e.target.value)}
                  className={inputCls}
                >
                  <option value="cash">অফিস ক্যাশ (Cash)</option>
                  <option value="bank_deposit">Bank Cash Deposit</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ট্রানজেকশন আইডি / রসিদ নম্বর (খালি রাখলে অটো-জেনারেট হবে)
                </label>
                <input
                  type="text"
                  value={form.transaction_id}
                  onChange={(e) => update('transaction_id', e.target.value)}
                  placeholder="CONF-YYYYMMDD-..."
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm ও QR অ্যাক্টিভ করুন
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
