import React from 'react';
import { ProfileInputField } from './ProfileInputField';

interface ChangePasswordFormCardProps {
  title: string;
  updateLabel: string;
  currentPassword: string;
  setCurrentPassword: (v: string) => void;
  newPassword: string;
  setNewPassword: (v: string) => void;
  confirmPassword: string;
  setConfirmPassword: (v: string) => void;
  pwdMsg: { type: 'ok' | 'err'; text: string } | null;
  onSubmit: (e: React.FormEvent) => void;
}

export function ChangePasswordFormCard({
  title,
  updateLabel,
  currentPassword,
  setCurrentPassword,
  newPassword,
  setNewPassword,
  confirmPassword,
  setConfirmPassword,
  pwdMsg,
  onSubmit,
}: ChangePasswordFormCardProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4"
    >
      <h2 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">
        {title}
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
        <ProfileInputField
          label="Current password *"
          type="password"
          value={currentPassword}
          onChange={setCurrentPassword}
          required
        />
        <ProfileInputField
          label="New password *"
          type="password"
          value={newPassword}
          onChange={setNewPassword}
          required
        />
        <ProfileInputField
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
          {updateLabel}
        </button>
      </div>
    </form>
  );
}
