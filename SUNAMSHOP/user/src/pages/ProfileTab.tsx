import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { Camera, Eye, EyeOff, KeyRound, Save, Trash2, X } from 'lucide-react';
import { UserAvatar, computeInitials } from '../components/UserAvatar';
import { userApi } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useLang } from '../lib/i18n';
import { useToast } from '../lib/toast';

export function ProfileTab() {
  const { user, roles, refresh } = useAuth();
  const { lang, setLang } = useLang();
  const { showToast } = useToast();
  const bn = lang === 'bn';

  const [firstName, setFirstName] = useState(user?.first_name ?? '');
  const [lastName, setLastName] = useState(user?.last_name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [language, setLanguage] = useState<'bn' | 'en'>(user?.language ?? 'bn');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFirstName(user.first_name ?? '');
    setLastName(user.last_name ?? '');
    setPhone(user.phone ?? '');
    setEmail(user.email ?? '');
    setLanguage(user.language === 'en' ? 'en' : 'bn');
    setRemovePhoto(false);
  }, [user]);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setProfileMsg({
        type: 'err',
        text: bn ? 'শুধু JPG, PNG বা WEBP ছবি আপলোড করুন।' : 'Only JPG, PNG, or WEBP images are allowed.',
      });
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setProfileMsg({
        type: 'err',
        text: bn ? 'ছবির সাইজ সর্বোচ্চ 3 MB হতে পারবে।' : 'Photo must be 3 MB or smaller.',
      });
      return;
    }
    setProfileMsg(null);
    setRemovePhoto(false);
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const clearSelectedPhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      if (photoFile) {
        const fd = new FormData();
        fd.append('first_name', firstName);
        fd.append('last_name', lastName);
        fd.append('phone', phone);
        fd.append('email', email);
        fd.append('language', language);
        fd.append('profile_photo', photoFile);
        await userApi('/portal/profile.php', {
          method: 'POST',
          body: fd,
        });
      } else {
        await userApi('/portal/profile.php', {
          method: 'POST',
          body: JSON.stringify({
            first_name: firstName,
            last_name: lastName,
            phone,
            email,
            language,
            ...(removePhoto ? { remove_photo: 1 } : {}),
          }),
        });
      }
      setLang(language);
      setRemovePhoto(false);
      clearSelectedPhoto();
      await refresh();
      setProfileMsg({
        type: 'ok',
        text: bn ? 'প্রোফাইল ও ছবি সফলভাবে আপডেট হয়েছে।' : 'Profile updated successfully.',
      });
      showToast(bn ? 'প্রোফাইল আপডেট হয়েছে!' : 'Profile updated!', { tone: 'success' });
    } catch (err) {
      setProfileMsg({
        type: 'err',
        text: err instanceof Error ? err.message : bn ? 'আপডেট করা যায়নি।' : 'Failed to update profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPwdMsg({
        type: 'err',
        text: bn ? 'নতুন পাসওয়ার্ড ও কনফার্ম পাসওয়ার্ড মেলেনি।' : 'New password and confirmation do not match.',
      });
      return;
    }
    setSavingPwd(true);
    setPwdMsg(null);
    try {
      await userApi('/portal/change-password.php', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdMsg({
        type: 'ok',
        text: bn ? 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।' : 'Password changed successfully.',
      });
      showToast(bn ? 'পাসওয়ার্ড পরিবর্তন হয়েছে!' : 'Password changed!', { tone: 'success' });
    } catch (err) {
      setPwdMsg({
        type: 'err',
        text: err instanceof Error ? err.message : bn ? 'পাসওয়ার্ড পরিবর্তন করা যায়নি।' : 'Failed to change password.',
      });
    } finally {
      setSavingPwd(false);
    }
  };

  const initials = computeInitials(user?.first_name, user?.last_name);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <form
        onSubmit={handleProfileSave}
        className="ss-card-3d space-y-4 rounded-3xl p-5 sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-bold text-slate-900">
            {bn ? 'প্রোফাইল তথ্য' : 'Profile Information'}
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {roles.map((r) => (
              <span
                key={r}
                className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-700"
              >
                {r}
              </span>
            ))}
          </div>
        </div>

        {/* Profile Photo Uploader */}
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5">
          <div className="relative">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt={firstName || 'Preview'}
                className="h-20 w-20 rounded-2xl bg-white object-cover object-top ring-2 ring-indigo-500/30"
              />
            ) : (
              <UserAvatar
                photoName={removePhoto ? null : user?.profile_photo}
                initials={initials}
                name={user?.first_name || 'User'}
                className="h-20 w-20 rounded-2xl text-xl"
                fallbackClassName="bg-indigo-100 text-indigo-700 ring-1 ring-indigo-200"
              />
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={bn ? 'ছবি নির্বাচন করুন' : 'Choose photo'}
              className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-white shadow-sm ring-2 ring-white transition hover:bg-indigo-700"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="text-xs font-bold text-slate-800">
              {bn ? 'প্রোফাইল ছবি' : 'Profile Photo'}
            </div>
            <div className="text-[11px] text-slate-500">
              {bn
                ? 'JPG, PNG বা WEBP (সর্বোচ্চ 3 MB)। ছবি বেছে নিয়ে নিচে সেভ করুন।'
                : 'JPG, PNG or WEBP (max 3 MB). Select a photo and click Save.'}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50"
              >
                <Camera className="h-3.5 w-3.5" />
                {photoFile
                  ? bn
                    ? 'অন্য ছবি নিন'
                    : 'Choose Another'
                  : user?.profile_photo
                    ? bn
                      ? 'ছবি বদলান'
                      : 'Change Photo'
                    : bn
                      ? 'ছবি আপলোড করুন'
                      : 'Upload Photo'}
              </button>
              {photoFile && (
                <button
                  type="button"
                  onClick={clearSelectedPhoto}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  <X className="h-3.5 w-3.5" />
                  {bn ? 'বাতিল' : 'Clear'}
                </button>
              )}
              {!photoFile && user?.profile_photo && !removePhoto && (
                <button
                  type="button"
                  onClick={() => setRemovePhoto(true)}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {bn ? 'ছবি মুছুন' : 'Remove Photo'}
                </button>
              )}
              {removePhoto && (
                <button
                  type="button"
                  onClick={() => setRemovePhoto(false)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  {bn ? 'বাতিল (ছবি রাখুন)' : 'Keep Photo'}
                </button>
              )}
            </div>
            {photoFile && (
              <div className="truncate text-[10px] font-medium text-emerald-700">
                {bn ? 'নতুন ছবি নির্বাচিত: ' : 'Selected: '}
                {photoFile.name}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {bn ? 'ইউজারনেম (পরিবর্তনযোগ্য নয়)' : 'Username (read-only)'}
            </label>
            <input
              type="text"
              readOnly
              value={user?.username ?? ''}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-500 outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {bn ? 'নামের প্রথম অংশ *' : 'First Name *'}
            </label>
            <input
              type="text"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {bn ? 'নামের শেষ অংশ' : 'Last Name'}
            </label>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {bn ? 'মোবাইল নম্বর' : 'Phone'}
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {bn ? 'ইমেইল' : 'Email'}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            {bn ? 'ভাষা' : 'Language'}
          </label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value === 'en' ? 'en' : 'bn')}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
          >
            <option value="bn">বাংলা (Bangla)</option>
            <option value="en">English</option>
          </select>
        </div>

        {profileMsg && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
              profileMsg.type === 'ok'
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {profileMsg.text}
          </div>
        )}

        <button
          type="submit"
          disabled={savingProfile}
          className="ss-btn-3d inline-flex items-center gap-1.5 rounded-2xl px-5 py-2.5 text-sm font-bold disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {savingProfile
            ? bn
              ? 'সেভ হচ্ছে...'
              : 'Saving...'
            : bn
              ? 'প্রোফাইল সেভ করুন'
              : 'Save Profile'}
        </button>
      </form>

      <form
        onSubmit={handlePasswordChange}
        className="ss-card-3d space-y-4 rounded-3xl p-5 sm:p-6"
      >
        <div className="border-b border-slate-100 pb-3">
          <h3 className="font-bold text-slate-900">
            {bn ? 'পাসওয়ার্ড পরিবর্তন' : 'Change Password'}
          </h3>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            {bn ? 'বর্তমান পাসওয়ার্ড *' : 'Current Password *'}
          </label>
          <div className="relative">
            <input
              type={showCurrentPwd ? 'text' : 'password'}
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 pr-10 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
            <button
              type="button"
              onClick={() => setShowCurrentPwd((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              aria-label="Toggle password visibility"
            >
              {showCurrentPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            {bn ? 'নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর) *' : 'New Password (min 8 chars) *'}
          </label>
          <div className="relative">
            <input
              type={showNewPwd ? 'text' : 'password'}
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 pr-10 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
            <button
              type="button"
              onClick={() => setShowNewPwd((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              aria-label="Toggle password visibility"
            >
              {showNewPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="profile-confirm-password" className="mb-1 block text-xs font-semibold text-slate-600">
            {bn ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন *' : 'Confirm New Password *'}
          </label>
          <div className="relative">
            <input
              id="profile-confirm-password"
              type={showConfirmPwd ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 pr-10 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPwd((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              aria-label={showConfirmPwd ? 'Hide confirm password' : 'Show confirm password'}
            >
              {showConfirmPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {confirmPassword.length > 0 && (
            <div
              className={`mt-1 text-[11px] font-semibold ${
                confirmPassword === newPassword ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {confirmPassword === newPassword
                ? bn ? '✓ পাসওয়ার্ড মিলেছে' : '✓ Passwords match'
                : bn ? 'পাসওয়ার্ড মেলেনি' : 'Passwords do not match'}
            </div>
          )}
        </div>

        {pwdMsg && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
              pwdMsg.type === 'ok'
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {pwdMsg.text}
          </div>
        )}

        <button
          type="submit"
          disabled={savingPwd}
          className="ss-btn-dark-3d inline-flex items-center gap-1.5 rounded-2xl px-5 py-2.5 text-sm font-bold disabled:opacity-60"
        >
          <KeyRound className="h-4 w-4" />
          {savingPwd
            ? bn
              ? 'আপডেট হচ্ছে...'
              : 'Updating...'
            : bn
              ? 'পাসওয়ার্ড আপডেট করুন'
              : 'Update Password'}
        </button>
      </form>
    </div>
  );
}
