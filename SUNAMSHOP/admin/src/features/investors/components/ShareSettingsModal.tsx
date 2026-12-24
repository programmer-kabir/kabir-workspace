import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../../lib/api';
import { Modal } from '../../../components/ui/Modal';
import { SelectField } from '../../../components/ui/SelectField';
import type { SummaryData } from '../types';

interface ShareSettingsModalProps {
  open: boolean;
  isBn: boolean;
  initialData: SummaryData | null;
  onClose: () => void;
  onSaved: (message: string) => void;
  onRefresh: () => Promise<void>;
}

export function ShareSettingsModal({
  open,
  isBn,
  initialData,
  onClose,
  onSaved,
  onRefresh,
}: ShareSettingsModalProps) {
  const [regStatus, setRegStatus] = useState<'open' | 'closed'>('open');
  const [totalSlots, setTotalSlots] = useState('100');
  const [perSlotAmount, setPerSlotAmount] = useState('20000');
  const [bankInfo, setBankInfo] = useState<Record<string, string>>({});
  const [bkashInfo, setBkashInfo] = useState<Record<string, string>>({});
  const [savingSettings, setSavingSettings] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !initialData) return;
    setModalError(null);
    setRegStatus(initialData.registration_status === 'closed' ? 'closed' : 'open');
    setTotalSlots(String(initialData.total_slots ?? 100));
    setPerSlotAmount(String(initialData.per_slot_amount ?? 20000));
    setBankInfo(initialData.bank_info ?? {});
    setBkashInfo(initialData.bkash_info ?? {});
  }, [open, initialData]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setModalError(null);
    try {
      const res = await apiRequest<{ message: string }>('/investors/settings', {
        method: 'PUT',
        body: JSON.stringify({
          registration_status: regStatus,
          total_slots: Number(totalSlots || 100),
          per_slot_amount: Number(perSlotAmount || 20000),
          bank_info: bankInfo,
          bkash_info: bkashInfo,
        }),
      });
      onClose();
      onSaved(res.message);
      await onRefresh();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isBn ? 'শেয়ার ও পোর্টাল সেটিংস (app.sunamshop.com)' : 'Investor Share & Portal Settings'}
      maxWidth="max-w-lg"
    >
      <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-4 text-xs">
        {modalError && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
            {modalError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'রেজিস্ট্রেশন স্ট্যাটাস' : 'Portal Registration'}
            </label>
            <SelectField
              value={regStatus}
              onChange={(v) => setRegStatus(v === 'closed' ? 'closed' : 'open')}
              searchable={false}
              options={[
                { value: 'open', label: isBn ? 'চালু (Open)' : 'Open' },
                { value: 'closed', label: isBn ? 'বন্ধ (Closed)' : 'Closed' },
              ]}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'মোট স্লট (পরিবার)' : 'Total Slots'}
            </label>
            <input
              type="number"
              min={1}
              max={1000}
              value={totalSlots}
              onChange={(e) => setTotalSlots(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'প্রতি শেয়ার (৳)' : 'Per Share Amount'}
            </label>
            <input
              type="number"
              min={100}
              value={perSlotAmount}
              onChange={(e) => setPerSlotAmount(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-500/12">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Bank Name</label>
            <input
              value={bankInfo.bank_name ?? ''}
              onChange={(e) => setBankInfo((p) => ({ ...p, bank_name: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Account Number</label>
            <input
              value={bankInfo.account_number ?? ''}
              onChange={(e) => setBankInfo((p) => ({ ...p, account_number: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">bKash Merchant</label>
            <input
              value={bkashInfo.bkash_merchant ?? ''}
              onChange={(e) => setBkashInfo((p) => ({ ...p, bkash_merchant: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Nagad Merchant</label>
            <input
              value={bkashInfo.nagad_merchant ?? ''}
              onChange={(e) => setBkashInfo((p) => ({ ...p, nagad_merchant: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700"
          >
            {isBn ? 'বন্ধ করুন' : 'Close'}
          </button>
          <button
            type="submit"
            disabled={savingSettings}
            className="px-5 py-2 rounded-xl font-semibold text-white cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
          >
            {savingSettings ? '...' : isBn ? 'সেটিংস সেভ করুন' : 'Save Settings'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
