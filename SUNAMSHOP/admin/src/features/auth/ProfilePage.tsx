import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { ChangePasswordFormCard } from './profile/ChangePasswordFormCard';
import { EditProfileFormCard } from './profile/EditProfileFormCard';

export function ProfilePage() {
  const { t } = useTranslation();
  const { user, refreshMe } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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

      <ChangePasswordFormCard
        title={t('auth.change_password')}
        updateLabel={t('auth.update')}
        currentPassword={currentPassword}
        setCurrentPassword={setCurrentPassword}
        newPassword={newPassword}
        setNewPassword={setNewPassword}
        confirmPassword={confirmPassword}
        setConfirmPassword={setConfirmPassword}
        pwdMsg={pwdMsg}
        onSubmit={(e) => void handlePasswordSubmit(e)}
      />

      <EditProfileFormCard
        title={t('auth.edit_profile')}
        updateLabel={t('auth.update')}
        profileMsg={profileMsg}
        prefix={prefix}
        setPrefix={setPrefix}
        firstName={firstName}
        setFirstName={setFirstName}
        lastName={lastName}
        setLastName={setLastName}
        email={email}
        setEmail={setEmail}
        language={language}
        setLanguage={setLanguage}
        setPhotoFile={setPhotoFile}
        moreInfo={moreInfo}
        updateMore={updateMore}
        bankDetails={bankDetails}
        updateBank={updateBank}
        onSubmit={(e) => void handleProfileSubmit(e)}
      />
    </div>
  );
}
