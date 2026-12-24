import React from 'react';
import { ProfileInputField } from './ProfileInputField';

interface EditProfileFormCardProps {
  title: string;
  updateLabel: string;
  profileMsg: { type: 'ok' | 'err'; text: string } | null;
  prefix: string;
  setPrefix: (v: string) => void;
  firstName: string;
  setFirstName: (v: string) => void;
  lastName: string;
  setLastName: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  language: 'bn' | 'en';
  setLanguage: (v: 'bn' | 'en') => void;
  setPhotoFile: (f: File | null) => void;
  moreInfo: Record<string, string>;
  updateMore: (key: string, val: string) => void;
  bankDetails: Record<string, string>;
  updateBank: (key: string, val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function EditProfileFormCard({
  title,
  updateLabel,
  profileMsg,
  prefix,
  setPrefix,
  firstName,
  setFirstName,
  lastName,
  setLastName,
  email,
  setEmail,
  language,
  setLanguage,
  setPhotoFile,
  moreInfo,
  updateMore,
  bankDetails,
  updateBank,
  onSubmit,
}: EditProfileFormCardProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-6"
    >
      <h2 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">
        {title}
      </h2>
      {profileMsg && (
        <div
          className={`p-2.5 rounded-lg text-xs ${
            profileMsg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {profileMsg.text}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <ProfileInputField label="Prefix" value={prefix} onChange={setPrefix} />
        <ProfileInputField label="প্রথম নাম *" value={firstName} onChange={setFirstName} required />
        <ProfileInputField label="শেষ নাম" value={lastName} onChange={setLastName} />
        <ProfileInputField label="ইমেইল" type="email" value={email} onChange={setEmail} />
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">ভাষা</label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value === 'en' ? 'en' : 'bn')}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="bn">বাংলা (Bengali)</option>
            <option value="en">English</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Profile Photo (Max 20 MB)
          </label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
            className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700"
          />
        </div>
      </div>

      <div className="space-y-3 pt-2 border-t border-slate-100">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          More Informations
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <ProfileInputField
            label="Date of birth"
            type="date"
            value={moreInfo.dob ?? ''}
            onChange={(v) => updateMore('dob', v)}
          />
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
            <select
              value={moreInfo.gender ?? ''}
              onChange={(e) => updateMore('gender', e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">বাছাই করুন</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">অন্যান্য</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Marital Status</label>
            <select
              value={moreInfo.marital_status ?? ''}
              onChange={(e) => updateMore('marital_status', e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">বাছাই করুন</option>
              <option value="married">Married</option>
              <option value="unmarried">Unmarried</option>
              <option value="divorced">Divorced</option>
            </select>
          </div>
          <ProfileInputField
            label="Blood Group"
            value={moreInfo.blood_group ?? ''}
            onChange={(v) => updateMore('blood_group', v)}
          />
          <ProfileInputField
            label="মোবাইল নম্বর"
            value={moreInfo.contact_number ?? ''}
            onChange={(v) => updateMore('contact_number', v)}
          />
          <ProfileInputField
            label="অন্য ফোন নম্বর"
            value={moreInfo.alt_number ?? ''}
            onChange={(v) => updateMore('alt_number', v)}
          />
          <ProfileInputField
            label="Family contact number"
            value={moreInfo.family_number ?? ''}
            onChange={(v) => updateMore('family_number', v)}
          />
          <ProfileInputField
            label="Guardian Name"
            value={moreInfo.guardian_name ?? ''}
            onChange={(v) => updateMore('guardian_name', v)}
          />
          <ProfileInputField
            label="Facebook Link"
            value={moreInfo.fb_link ?? ''}
            onChange={(v) => updateMore('fb_link', v)}
          />
          <ProfileInputField
            label="Twitter Link"
            value={moreInfo.twitter_link ?? ''}
            onChange={(v) => updateMore('twitter_link', v)}
          />
          <ProfileInputField
            label="Social Media 1"
            value={moreInfo.social_media_1 ?? ''}
            onChange={(v) => updateMore('social_media_1', v)}
          />
          <ProfileInputField
            label="Social Media 2"
            value={moreInfo.social_media_2 ?? ''}
            onChange={(v) => updateMore('social_media_2', v)}
          />
          <ProfileInputField
            label="ID proof name"
            value={moreInfo.id_proof_name ?? ''}
            onChange={(v) => updateMore('id_proof_name', v)}
          />
          <ProfileInputField
            label="ID proof number"
            value={moreInfo.id_proof_number ?? ''}
            onChange={(v) => updateMore('id_proof_number', v)}
          />
          <ProfileInputField
            label="Custom field 1"
            value={moreInfo.custom_field_1 ?? ''}
            onChange={(v) => updateMore('custom_field_1', v)}
          />
          <ProfileInputField
            label="Custom field 2"
            value={moreInfo.custom_field_2 ?? ''}
            onChange={(v) => updateMore('custom_field_2', v)}
          />
          <ProfileInputField
            label="Custom field 3"
            value={moreInfo.custom_field_3 ?? ''}
            onChange={(v) => updateMore('custom_field_3', v)}
          />
          <ProfileInputField
            label="Custom field 4"
            value={moreInfo.custom_field_4 ?? ''}
            onChange={(v) => updateMore('custom_field_4', v)}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ProfileInputField
            label="Permanent Address"
            value={moreInfo.permanent_address ?? ''}
            onChange={(v) => updateMore('permanent_address', v)}
          />
          <ProfileInputField
            label="Current Address"
            value={moreInfo.current_address ?? ''}
            onChange={(v) => updateMore('current_address', v)}
          />
        </div>
      </div>

      <div className="space-y-3 pt-2 border-t border-slate-100">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Bank Details
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ProfileInputField
            label="Account Holder's Name"
            value={bankDetails.account_holder_name ?? ''}
            onChange={(v) => updateBank('account_holder_name', v)}
          />
          <ProfileInputField
            label="হিসাব নম্বর"
            value={bankDetails.account_number ?? ''}
            onChange={(v) => updateBank('account_number', v)}
          />
          <ProfileInputField
            label="Bank Name"
            value={bankDetails.bank_name ?? ''}
            onChange={(v) => updateBank('bank_name', v)}
          />
          <ProfileInputField
            label="Bank Identifier Code"
            value={bankDetails.bank_code ?? ''}
            onChange={(v) => updateBank('bank_code', v)}
          />
          <ProfileInputField
            label="Branch"
            value={bankDetails.branch ?? ''}
            onChange={(v) => updateBank('branch', v)}
          />
          <ProfileInputField
            label="Tax Payer ID"
            value={bankDetails.tax_payer_id ?? ''}
            onChange={(v) => updateBank('tax_payer_id', v)}
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          className="px-5 py-2 rounded-lg bg-[#123b57] hover:bg-[#0e2d42] text-white text-xs font-medium"
        >
          {updateLabel}
        </button>
      </div>
    </form>
  );
}
