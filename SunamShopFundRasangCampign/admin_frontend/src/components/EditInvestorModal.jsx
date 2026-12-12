import { useState } from 'react';
import { X, Save, Loader2, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { apiFetch, apiUrl } from '../utils/api';
import ProfilePhotoPicker from './ProfilePhotoPicker';

const NOMINEE_RELATIONS = ['স্ত্রী', 'স্বামী', 'পিতা', 'মাতা', 'পুত্র', 'কন্যা', 'ভাই', 'বোন'];

/**
 * Modal for editing an existing lead or investor record (including profile photo).
 */
export default function EditInvestorModal({ investor, isSuper = false, onClose, onSaved }) {
  const [form, setForm] = useState({
    full_name: investor?.full_name || '',
    phone: investor?.phone || '',
    address: investor?.address || '',
    lead_note: investor?.lead_note || '',
    guardian_name: investor?.guardian_name || '',
    nid_number: investor?.nid_number || '',
    email: investor?.email || '',
    nominee_name: investor?.nominee_name || '',
    nominee_relation: investor?.nominee_relation || '',
    nominee_nid_phone: investor?.nominee_nid_phone || '',
  });
  const [customRelation, setCustomRelation] = useState(
    Boolean(investor?.nominee_relation && !NOMINEE_RELATIONS.includes(investor.nominee_relation))
  );
  const [showExtended, setShowExtended] = useState(
    Boolean(
      investor?.status !== 'lead' ||
        investor?.guardian_name ||
        investor?.nid_number ||
        investor?.nominee_name
    )
  );
  const [photoFile, setPhotoFile] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  if (!investor) return null;

  const isApproved = investor.status === 'approved';
  const existingPhotoUrl = investor.has_investor_photo
    ? apiUrl(
        `/api/admin/view_doc.php?investor_id=${encodeURIComponent(
          investor.id
        )}&doc_type=investor_photo`
      )
    : '';

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');

    if (form.full_name.trim().length < 2) {
      setErr('পূর্ণ নাম সঠিকভাবে লিখুন।');
      return;
    }
    if (!/^01[3-9][0-9]{8}$/.test(form.phone.trim())) {
      setErr('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।');
      return;
    }
    if (form.address.trim().length < 3) {
      setErr('ঠিকানা দেওয়া আবশ্যক।');
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('investor_id', String(investor.id));
      Object.entries(form).forEach(([k, v]) => payload.append(k, String(v ?? '').trim()));
      if (photoFile) {
        payload.append('investor_photo', photoFile);
      } else if (removePhoto) {
        payload.append('remove_photo', '1');
      }

      const res = await apiFetch('/api/admin/update_investor.php', {
        method: 'POST',
        body: payload,
      });

      if (onSaved) await onSaved(res.message);
      onClose();
    } catch (error) {
      setErr(error.message || 'তথ্য আপডেট করা যায়নি।');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-slate-900">
              তথ্য এডিট করুন — {investor.full_name}
            </h3>
            <p className="text-xs text-slate-500">
              {investor.slot_code ? `স্লট: ${investor.slot_code} • ` : ''}
              প্রোফাইল ছবি, নাম, মোবাইল, ঠিকানা ও অন্যান্য তথ্য আপডেট করুন
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[84vh] overflow-y-auto p-5 sm:p-6 space-y-4">
          {err && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{err}</span>
            </div>
          )}

          <ProfilePhotoPicker
            inputId={`edit-photo-${investor.id}`}
            label="প্রোফাইল ছবি"
            helperText="নতুন ছবি দিলে তালিকার নামের পাশে প্রোফাইল ছবি আপডেট হয়ে যাবে।"
            existingUrl={existingPhotoUrl}
            removed={removePhoto}
            file={photoFile}
            onSelectFile={(compressed) => {
              setPhotoFile(compressed);
              setRemovePhoto(false);
            }}
            onRemove={() => {
              setPhotoFile(null);
              setRemovePhoto(true);
            }}
            onError={setErr}
            onProcessingChange={setProcessingPhoto}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-full-name" className="block text-xs font-semibold text-slate-700 mb-1">
                পূর্ণ নাম *
              </label>
              <input
                id="edit-full-name"
                type="text"
                required
                value={form.full_name}
                onChange={(e) => update('full_name', e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="edit-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                মোবাইল নম্বর (১১ ডিজিট) *
              </label>
              <input
                id="edit-phone"
                type="tel"
                inputMode="tel"
                required
                value={form.phone}
                onChange={(e) => update('phone', e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="edit-address" className="block text-xs font-semibold text-slate-700 mb-1">
                বর্তমান ঠিকানা *
              </label>
              <input
                id="edit-address"
                type="text"
                required
                value={form.address}
                onChange={(e) => update('address', e.target.value)}
                className={inputCls}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="edit-lead-note" className="block text-xs font-semibold text-slate-700 mb-1">
                নোট / মন্তব্য (ঐচ্ছিক)
              </label>
              <input
                id="edit-lead-note"
                type="text"
                value={form.lead_note}
                onChange={(e) => update('lead_note', e.target.value)}
                placeholder="প্রাথমিক নোট লিখুন"
                className={inputCls}
              />
            </div>
          </div>

          {/* Extended KYC & Nominee Fields */}
          {!isApproved && (
            <button
              type="button"
              onClick={() => setShowExtended((v) => !v)}
              className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <span>পিতা/স্বামী, NID ও নমিনি তথ্য {showExtended ? '(লুকান)' : '(ঐচ্ছিক — যোগ করুন)'}</span>
              {showExtended ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          )}

          {showExtended && (
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-4 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-guardian-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  পিতা / স্বামীর নাম {isApproved ? '*' : ''}
                </label>
                <input
                  id="edit-guardian-name"
                  type="text"
                  required={isApproved}
                  value={form.guardian_name}
                  onChange={(e) => update('guardian_name', e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="edit-nid-number" className="block text-xs font-semibold text-slate-700 mb-1">
                  এনআইডি নম্বর (১০/১৩/১৭ ডিজিট) {isApproved ? '*' : ''}
                </label>
                <input
                  id="edit-nid-number"
                  type="text"
                  inputMode="numeric"
                  required={isApproved}
                  value={form.nid_number}
                  onChange={(e) => update('nid_number', e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>

              {isSuper && (
                <div className="sm:col-span-2">
                  <label htmlFor="edit-email" className="block text-xs font-semibold text-slate-700 mb-1">
                    ইমেইল (ঐচ্ছিক)
                  </label>
                  <input
                    id="edit-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => update('email', e.target.value)}
                    placeholder="example@email.com"
                    className={inputCls}
                  />
                </div>
              )}

              <div>
                <label htmlFor="edit-nominee-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  নমিনির নাম {isApproved ? '*' : ''}
                </label>
                <input
                  id="edit-nominee-name"
                  type="text"
                  required={isApproved}
                  value={form.nominee_name}
                  onChange={(e) => update('nominee_name', e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="edit-nominee-relation" className="block text-xs font-semibold text-slate-700 mb-1">
                  নমিনির সম্পর্ক {isApproved ? '*' : ''}
                </label>
                <select
                  id="edit-nominee-relation"
                  value={customRelation ? '__other__' : form.nominee_relation}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__other__') {
                      setCustomRelation(true);
                      update('nominee_relation', '');
                    } else {
                      setCustomRelation(false);
                      update('nominee_relation', val);
                    }
                  }}
                  className={inputCls}
                >
                  <option value="">নির্বাচন করুন</option>
                  {NOMINEE_RELATIONS.map((rel) => (
                    <option key={rel} value={rel}>
                      {rel}
                    </option>
                  ))}
                  <option value="__other__">অন্যান্য</option>
                </select>
                {customRelation && (
                  <input
                    type="text"
                    placeholder="সম্পর্ক লিখুন"
                    value={form.nominee_relation}
                    onChange={(e) => update('nominee_relation', e.target.value)}
                    className={`${inputCls} mt-2`}
                  />
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="edit-nominee-nid" className="block text-xs font-semibold text-slate-700 mb-1">
                  নমিনির মোবাইল বা NID {isApproved ? '*' : ''}
                </label>
                <input
                  id="edit-nominee-nid"
                  type="text"
                  required={isApproved}
                  value={form.nominee_nid_phone}
                  onChange={(e) => update('nominee_nid_phone', e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={submitting || processingPhoto}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 text-emerald-400" />}
              {submitting ? 'সেভ হচ্ছে...' : 'পরিবর্তন সেভ করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
