import React, { useState } from 'react';
import { apiRequest } from '../../../lib/api';
import { Modal } from '../../../components/ui/Modal';
import type { InvestorRow } from '../types';

interface InvestorActionModalsProps {
  isBn: boolean;
  rejectRow: InvestorRow | null;
  deleteRow: InvestorRow | null;
  revertRow: InvestorRow | null;
  onCloseReject: () => void;
  onCloseDelete: () => void;
  onCloseRevert: () => void;
  onSuccess: (message: string) => void;
  onError: (message: string | null) => void;
  onRefresh: () => Promise<void>;
}

export function InvestorActionModals({
  isBn,
  rejectRow,
  deleteRow,
  revertRow,
  onCloseReject,
  onCloseDelete,
  onCloseRevert,
  onSuccess,
  onError,
  onRefresh,
}: InvestorActionModalsProps) {
  const [rejectReason, setRejectReason] = useState('');
  const [refundNote, setRefundNote] = useState('');
  const [revertReason, setRevertReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const handleRejectConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectRow) return;
    setActionLoading(true);
    setModalError(null);
    try {
      const res = await apiRequest<{ message: string }>('/investors/confirm', {
        method: 'POST',
        body: JSON.stringify({
          action: 'reject',
          investor_id: rejectRow.id,
          reject_reason: rejectReason,
          refund_note: refundNote,
        }),
      });
      setRejectReason('');
      setRefundNote('');
      onCloseReject();
      onSuccess(res.message);
      await onRefresh();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to reject.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteRow) return;
    setActionLoading(true);
    onError(null);
    try {
      const res = await apiRequest<{ message: string }>('/investors/confirm', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete', investor_id: deleteRow.id }),
      });
      onCloseDelete();
      onSuccess(res.message);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete record.');
      onCloseDelete();
    } finally {
      setActionLoading(false);
    }
  };

  const handleRevertConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revertRow) return;
    setActionLoading(true);
    setModalError(null);
    try {
      const res = await apiRequest<{ message: string }>('/investors/confirm', {
        method: 'POST',
        body: JSON.stringify({
          action: 'revert_to_lead',
          investor_id: revertRow.id,
          revert_reason: revertReason,
        }),
      });
      setRevertReason('');
      onCloseRevert();
      onSuccess(res.message);
      await onRefresh();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to revert slot.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <>
      <Modal
        open={Boolean(rejectRow)}
        onClose={() => {
          if (!actionLoading) {
            setModalError(null);
            onCloseReject();
          }
        }}
        title={isBn ? 'আবেদন বাতিল (Reject) করুন' : 'Reject Application'}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void handleRejectConfirm(e)} className="space-y-3 text-xs">
          {modalError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
              {modalError}
            </div>
          )}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'বাতিলের কারণ *' : 'Rejection Reason *'}
            </label>
            <textarea
              required
              rows={2}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'রিফান্ড নোট (যদি টাকা ফেরত দেওয়া হয়)' : 'Refund Note (Optional)'}
            </label>
            <input
              value={refundNote}
              onChange={(e) => setRefundNote(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => {
                setModalError(null);
                onCloseReject();
              }}
              className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700"
            >
              {isBn ? 'বন্ধ করুন' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={actionLoading}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold"
            >
              {actionLoading ? '...' : isBn ? 'বাতিল নিশ্চিত করুন' : 'Confirm Reject'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteRow)}
        onClose={() => !actionLoading && onCloseDelete()}
        title={isBn ? 'রেকর্ড ডিলিট করুন' : 'Delete Record'}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600">
            {isBn
              ? `আপনি কি নিশ্চিতভাবে "${deleteRow?.full_name ?? ''}" রেকর্ডটি ডিলিট করতে চান?`
              : `Are you sure you want to delete "${deleteRow?.full_name ?? ''}"?`}
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button"
              onClick={onCloseDelete}
              className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={actionLoading}
              onClick={() => void handleDeleteConfirm()}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold"
            >
              {actionLoading ? '...' : isBn ? 'ডিলিট করুন' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(revertRow)}
        onClose={() => {
          if (!actionLoading) {
            setRevertReason('');
            setModalError(null);
            onCloseRevert();
          }
        }}
        title={isBn ? 'স্লট বাতিল করে ওয়েটলিস্টে ফেরত' : 'Revert Slot to Waitlist'}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void handleRevertConfirm(e)} className="space-y-3 text-xs">
          {modalError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
              {modalError}
            </div>
          )}
          <p className="text-slate-600">
            {isBn
              ? `"${revertRow?.full_name ?? ''}"-এর [${revertRow?.slot_code ?? ''}] স্লটটি খালি করে তাকে আবার ওয়েটলিস্টে ফেরত পাঠানো হবে। এই পরিবর্তনের পূর্ণাঙ্গ রেকর্ড অডিট হিস্ট্রিতে সেভ থাকবে।`
              : `This will release slot [${revertRow?.slot_code ?? ''}] for "${revertRow?.full_name ?? ''}" and move them back to Waitlist. A full audit record will be kept.`}
          </p>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {isBn ? 'কেন ফেরত পাঠানো হচ্ছে? *' : 'Reason for Revert *'}
            </label>
            <textarea
              required
              minLength={3}
              rows={2}
              value={revertReason}
              onChange={(e) => setRevertReason(e.target.value)}
              placeholder={isBn ? 'যেমন: ভুলবশত অন্যজনের নাম কনফার্ম হয়েছিল...' : 'e.g., Confirmed wrong person by mistake'}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => {
                setRevertReason('');
                setModalError(null);
                onCloseRevert();
              }}
              className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={actionLoading}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold"
            >
              {actionLoading ? '...' : isBn ? 'ওয়েটলিস্টে ফেরত পাঠান' : 'Revert to Waitlist'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
