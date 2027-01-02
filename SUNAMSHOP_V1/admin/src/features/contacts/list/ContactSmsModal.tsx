import React, { useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { Modal } from '../../../components/ui/Modal';

interface ContactSmsModalProps {
  isBn: boolean;
  open: boolean;
  onClose: () => void;
  selectedIds: number[];
  onResultMessage: (msg: string | null) => void;
}

export function ContactSmsModal({
  isBn,
  open,
  onClose,
  selectedIds,
  onResultMessage,
}: ContactSmsModalProps) {
  const [smsText, setSmsText] = useState('');

  const handleSendSms = async (e: React.FormEvent) => {
    e.preventDefault();
    onResultMessage(null);
    try {
      const res = await apiRequest<{ queued_count: number }>('/contacts/send-sms', {
        method: 'POST',
        body: JSON.stringify({ contact_ids: selectedIds, message: smsText }),
      });
      onResultMessage(
        isBn
          ? `${res.queued_count}টি কন্টাক্টে SMS কিউ করা হয়েছে।`
          : `Queued SMS for ${res.queued_count} contact(s).`
      );
      setSmsText('');
      onClose();
    } catch (err) {
      onResultMessage(err instanceof Error ? err.message : 'SMS failed.');
    }
  };

  return (
    <Modal
      open={open}
      title={isBn ? 'প্রোমোশনাল SMS পাঠান' : 'Send Promotional SMS'}
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <form onSubmit={(e) => void handleSendSms(e)} className="space-y-3.5 text-xs">
        <p className="opacity-75 ss-num">
          {isBn ? 'নির্বাচিত প্রাপক:' : 'Selected recipients:'}{' '}
          <strong>{selectedIds.length}</strong>
        </p>
        <textarea
          rows={4}
          required
          value={smsText}
          onChange={(e) => setSmsText(e.target.value)}
          placeholder={isBn ? 'SMS বার্তা লিখুন...' : 'Write promotional SMS message...'}
          className="w-full p-3 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl focus:outline-none"
        />
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
          >
            {isBn ? 'বন্ধ করুন' : 'Cancel'}
          </button>
          <button
            type="submit"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Send SMS</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
