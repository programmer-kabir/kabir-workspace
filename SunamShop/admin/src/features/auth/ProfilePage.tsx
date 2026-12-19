import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';

export function ProfilePage() {
  const { t } = useTranslation();
  const { user, refreshMe } = useAuth();

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Profile form state (mirrors all observed sections on /user/profile)
  const [prefix, setPrefix] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [language, setLanguage] = useState<'bn' | 'en'>('bn');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [moreInfo, setMoreInfo] = useState<Record<string, string>>({});
  const [bankDetails, setBankDetails] = useState<Record<string, string>>({});
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    setPrefix(user.prefix ?? '');
    setFirstName(user.first_name ?? '');
    setLastName(user.last_name ?? '');
    setEmail(user.email ?? '');
    setLanguage(user.language === 'en' ? 'en' : 'bn');
    setMoreInfo(user.more_info_json ?? {});
    setBankDetails(user.bank_details_json ?? {});
  }, [user]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdMsg({ type: 'ok', text: 'Password updated successfully.' });
    } catch (err) {
      setPwdMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update password.',
      });
    }
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    try {
      if (photoFile) {
        const fd = new FormData();
        fd.append('prefix', prefix);
        fd.append('first_name', firstName);
        fd.append('last_name', lastName);
        fd.append('email', email);
        fd.append('language', language);
        fd.append('profile_photo', photoFile);
        Object.entries(moreInfo).forEach(([k, v]) => fd.append(`more_info[${k}]`, v));
        Object.entries(bankDetails).forEach(([k, v]) => fd.append(`bank_details[${k}]`, v));
        await apiRequest('/auth/profile', { method: 'POST', body: fd });
      } else {
        await apiRequest('/auth/profile', {
          method: 'POST',
          body: JSON.stringify({
            prefix,
            first_name: firstName,
            last_name: lastName,
            email,
            language,
            more_info: moreInfo,
            bank_details: bankDetails,
          }),
        });
      }
      await refreshMe();
      setProfileMsg({ type: 'ok', text: 'Profile updated successfully.' });
    } catch (err) {
      setProfileMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update profile.',
      });
    }
  };

  const updateMore = (key: string, val: string) =>
    setMoreInfo((prev) => ({ ...prev, [key]: val }));
  const updateBank = (key: string, val: string) =>
    setBankDetails((prev) => ({ ...prev, [key]: val }));

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <h1 className="text-xl font-bold text-slate-800">{t('auth.profile_title')}</h1>

      {/* 1. Change Password */}
      <form
        onSubmit={(e) => void handlePasswordSubmit(e)}
        className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">
          {t('auth.change_password')}
        </h2>
        {pwdMsg && (
          <div
            className={`p-2.5 rounded-lg text-xs ${
              pwdMsg.type === 'ok'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            {pwdMsg.text}
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <InputField
            label="Current password *"
            type="password"
            value={currentPassword}
            onChange={setCurrentPassword}
            required
          />
          <InputField
            label="New password *"
            type="password"
            value={newPassword}
            onChange={setNewPassword}
            required
          />
          <InputField
            label="Confirm new password *"
            type="password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            required
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#123b57] hover:bg-[#0e2d42] text-white text-xs font-medium"
          >
            {t('auth.update')}
          </button>
        </div>
      </form>

      {/* 2. Edit Profile + Photo + More Info + Bank Details */}
      <form
        onSubmit={(e) => void handleProfileSubmit(e)}
        className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-6"
      >
        <h2 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">
          {t('auth.edit_profile')}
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
          <InputField label="Prefix" value={prefix} onChange={setPrefix} />
          <InputField label="প্রথম নাম *" value={firstName} onChange={setFirstName} required />
          <InputField label="শেষ নাম" value={lastName} onChange={setLastName} />
          <InputField label="ইমেইল" type="email" value={email} onChange={setEmail} />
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

        {/* More Informations */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            More Informations
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <InputField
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
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Marital Status
              </label>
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
            <InputField
              label="Blood Group"
              value={moreInfo.blood_group ?? ''}
              onChange={(v) => updateMore('blood_group', v)}
            />
            <InputField
              label="মোবাইল নম্বর"
              value={moreInfo.contact_number ?? ''}
              onChange={(v) => updateMore('contact_number', v)}
            />
            <InputField
              label="অন্য ফোন নম্বর"
              value={moreInfo.alt_number ?? ''}
              onChange={(v) => updateMore('alt_number', v)}
            />
            <InputField
              label="Family contact number"
              value={moreInfo.family_number ?? ''}
              onChange={(v) => updateMore('family_number', v)}
            />
            <InputField
              label="Guardian Name"
              value={moreInfo.guardian_name ?? ''}
              onChange={(v) => updateMore('guardian_name', v)}
            />
            <InputField
              label="Facebook Link"
              value={moreInfo.fb_link ?? ''}
              onChange={(v) => updateMore('fb_link', v)}
            />
            <InputField
              label="Twitter Link"
              value={moreInfo.twitter_link ?? ''}
              onChange={(v) => updateMore('twitter_link', v)}
            />
            <InputField
              label="Social Media 1"
              value={moreInfo.social_media_1 ?? ''}
              onChange={(v) => updateMore('social_media_1', v)}
            />
            <InputField
              label="Social Media 2"
              value={moreInfo.social_media_2 ?? ''}
              onChange={(v) => updateMore('social_media_2', v)}
            />
            <InputField
              label="ID proof name"
              value={moreInfo.id_proof_name ?? ''}
              onChange={(v) => updateMore('id_proof_name', v)}
            />
            <InputField
              label="ID proof number"
              value={moreInfo.id_proof_number ?? ''}
              onChange={(v) => updateMore('id_proof_number', v)}
            />
            <InputField
              label="Custom field 1"
              value={moreInfo.custom_field_1 ?? ''}
              onChange={(v) => updateMore('custom_field_1', v)}
            />
            <InputField
              label="Custom field 2"
              value={moreInfo.custom_field_2 ?? ''}
              onChange={(v) => updateMore('custom_field_2', v)}
            />
            <InputField
              label="Custom field 3"
              value={moreInfo.custom_field_3 ?? ''}
              onChange={(v) => updateMore('custom_field_3', v)}
            />
            <InputField
              label="Custom field 4"
              value={moreInfo.custom_field_4 ?? ''}
              onChange={(v) => updateMore('custom_field_4', v)}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <InputField
              label="Permanent Address"
              value={moreInfo.permanent_address ?? ''}
              onChange={(v) => updateMore('permanent_address', v)}
            />
            <InputField
              label="Current Address"
              value={moreInfo.current_address ?? ''}
              onChange={(v) => updateMore('current_address', v)}
            />
          </div>
        </div>

        {/* Bank Details */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Bank Details
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <InputField
              label="Account Holder's Name"
              value={bankDetails.account_holder_name ?? ''}
              onChange={(v) => updateBank('account_holder_name', v)}
            />
            <InputField
              label="হিসাব নম্বর"
              value={bankDetails.account_number ?? ''}
              onChange={(v) => updateBank('account_number', v)}
            />
            <InputField
              label="Bank Name"
              value={bankDetails.bank_name ?? ''}
              onChange={(v) => updateBank('bank_name', v)}
            />
            <InputField
              label="Bank Identifier Code"
              value={bankDetails.bank_code ?? ''}
              onChange={(v) => updateBank('bank_code', v)}
            />
            <InputField
              label="Branch"
              value={bankDetails.branch ?? ''}
              onChange={(v) => updateBank('branch', v)}
            />
            <InputField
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
            {t('auth.update')}
          </button>
        </div>
      </form>
    </div>
  );
}

function InputField({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-700 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
      />
    </div>
  );
}
