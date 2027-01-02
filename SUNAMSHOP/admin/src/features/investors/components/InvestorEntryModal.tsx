import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { Modal } from '../../../components/ui/Modal';
import { usePaymentAccounts } from '../../accounts/usePaymentAccounts';
import type { InvestorRow } from '../types';
import {
  InvestorEntryFields,
  type EntryFormState,
  type EntryMode,
} from './InvestorEntryFields';

interface InvestorEntryModalProps {
  open: boolean;
  entryMode: EntryMode;
  activeRow: InvestorRow | null;
  isBn: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
  onRefresh: () => Promise<void>;
}

const EMPTY_FORM: EntryFormState = {
  fullName: '',
  guardianName: '',
  phone: '',
  email: '',
  address: '',
  nidNumber: '',
  nomineeName: '',
  nomineeRelation: '',
  nomineeNidPhone: '',
  paymentMethod: 'cash',
  password: '',
  leadNote: '',
  kycPending: false,
  photoFile: null,
  nidFrontFile: null,
  nidBackFile: null,
  slipFile: null,
};

export function InvestorEntryModal({
  open,
  entryMode,
  activeRow,
  isBn,
  onClose,
  onSaved,
  onRefresh,
}: InvestorEntryModalProps) {
  const { data: accounts = [] } = usePaymentAccounts();
  const [form, setForm] = useState<EntryFormState>(EMPTY_FORM);
  const [accountId, setAccountId] = useState('');
  const [bankName, setBankName] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [aiScanning, setAiScanning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const pickAccountForMethod = (method: string): string => {
    const m = method.toLowerCase();
    const hit = accounts.find((a) => {
      const n = a.name.toLowerCase();
      if (m === 'cash') return !n.includes('bkash') && !n.includes('nagad') && !n.includes('rocket') && (n.includes('cash') || n.includes('drawer') || n.includes('ক্যাশ'));
      if (m === 'bkash') return n.includes('bkash') || n.includes('বিকাশ');
      if (m === 'nagad') return n.includes('nagad') || n.includes('নগদ');
      if (m === 'bank_transfer' || m === 'bank_deposit') return n.includes('bank') || n.includes('ব্যাংক');
      return false;
    });
    return hit ? String(hit.id) : (accounts[0] ? String(accounts[0].id) : '');
  };

  useEffect(() => {
    if (!open) return;
    setModalError(null);
    if ((entryMode === 'edit' || entryMode === 'confirm_lead') && activeRow) {
      setForm({
        ...EMPTY_FORM,
        fullName: activeRow.full_name ?? '',
        guardianName: activeRow.guardian_name ?? '',
        phone: activeRow.phone ?? '',
        email: activeRow.email ?? '',
        address: activeRow.address ?? '',
        nidNumber: activeRow.nid_number ?? '',
        nomineeName: activeRow.nominee_name ?? '',
        nomineeRelation: activeRow.nominee_relation ?? '',
        nomineeNidPhone: activeRow.nominee_nid_phone ?? '',
        leadNote: activeRow.lead_note ?? '',
        paymentMethod: activeRow.payment_method ?? 'cash',
      });
      setBankName(activeRow.payment_bank_name ?? '');
      setTransactionId(entryMode === 'edit' ? (activeRow.transaction_id ?? '') : '');
      setAccountId(pickAccountForMethod(activeRow.payment_method ?? 'cash'));
    } else {
      setForm(EMPTY_FORM);
      setBankName('');
      setTransactionId('');
      setAccountId(pickAccountForMethod('cash'));
    }
  }, [open, entryMode, activeRow, accounts]);

  const setField = <K extends keyof EntryFormState>(key: K, val: EntryFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (key === 'paymentMethod' && typeof val === 'string') {
      setAccountId(pickAccountForMethod(val));
    }
  };

  const handleAiScanDoc = async (file: File) => {
    setModalError(null);
    setAiScanning(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest<{
        extracted: {
          full_name?: string;
          guardian_name?: string;
          nid_number?: string;
          address?: string;
        };
      }>('/investors/ai-scan.php', { method: 'POST', body: fd });
      const ex = res.extracted;
      setForm((prev) => ({
        ...prev,
        fullName: ex.full_name || prev.fullName,
        guardianName: ex.guardian_name || prev.guardianName,
        nidNumber: ex.nid_number || prev.nidNumber,
        address: ex.address || prev.address,
      }));
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'AI scan failed.');
    } finally {
      setAiScanning(false);
    }
  };

  const handleAiPassportPhoto = async (file: File) => {
    setModalError(null);
    setAiScanning(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest<{ image_base64: string; mime_type?: string }>(
        '/investors/ai-passport.php',
        { method: 'POST', body: fd }
      );
      const mime = res.mime_type || 'image/png';
      const byteStr = atob(res.image_base64);
      const bytes = new Uint8Array(byteStr.length);
      for (let i = 0; i < byteStr.length; i++) bytes[i] = byteStr.charCodeAt(i);
      const ext = mime.includes('jpeg') ? 'jpg' : 'png';
      setField('photoFile', new File([bytes], `passport_${Date.now()}.${ext}`, { type: mime }));
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'AI passport conversion failed.');
    } finally {
      setAiScanning(false);
    }
  };

  const handleEntrySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (entryMode !== 'lead' && entryMode !== 'edit' && form.paymentMethod !== 'cash' && !form.slipFile) {
      setModalError(
        isBn
          ? 'bKash/Nagad বা Bank পেমেন্টের জন্য স্টেটমেন্ট বা স্ক্রিনশটের ছবি আপলোড করুন।'
          : 'Please upload the Bank Statement or bKash/Nagad screenshot.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('full_name', form.fullName);
      fd.append('phone', form.phone);
      fd.append('email', form.email);
      fd.append('address', form.address);
      fd.append('lead_note', form.leadNote);

      if (entryMode !== 'lead') {
        fd.append('kyc_pending', form.kycPending ? '1' : '0');
        fd.append('guardian_name', form.guardianName);
        fd.append('nid_number', form.nidNumber);
        fd.append('nominee_name', form.nomineeName);
        fd.append('nominee_relation', form.nomineeRelation);
        fd.append('nominee_nid_phone', form.nomineeNidPhone);
        fd.append('password', form.password);
      }

      if (form.photoFile) fd.append('investor_photo', form.photoFile);
      if (form.nidFrontFile) fd.append('nid_front', form.nidFrontFile);
      if (form.nidBackFile) fd.append('nid_back', form.nidBackFile);
      if (form.slipFile) fd.append('payment_slip', form.slipFile);

      let msg = '';
      if (entryMode === 'lead' || entryMode === 'approved') {
        fd.append('mode', entryMode);
        if (entryMode === 'approved') {
          fd.append('payment_method', form.paymentMethod);
          if (accountId) fd.append('account_id', accountId);
          fd.append('bank_name', bankName);
          fd.append('transaction_id', transactionId);
        }
        const res = await apiRequest<{ message: string }>('/investors/index', { method: 'POST', body: fd });
        msg = res.message;
      } else if (entryMode === 'edit' && activeRow) {
        fd.append('investor_id', String(activeRow.id));
        fd.append('payment_method', form.paymentMethod);
        fd.append('bank_name', bankName);
        fd.append('transaction_id', transactionId);
        const res = await apiRequest<{ message: string }>('/investors/update', { method: 'POST', body: fd });
        msg = res.message;
      } else if (entryMode === 'confirm_lead' && activeRow) {
        fd.append('action', 'confirm_lead');
        fd.append('investor_id', String(activeRow.id));
        fd.append('payment_method', form.paymentMethod);
        if (accountId) fd.append('account_id', accountId);
        fd.append('bank_name', bankName);
        fd.append('transaction_id', transactionId);
        const res = await apiRequest<{ message: string }>('/investors/confirm', { method: 'POST', body: fd });
        msg = res.message;
      }

      onClose();
      onSaved(msg);
      await onRefresh();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to process request.');
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle =
    entryMode === 'lead'
      ? isBn
        ? 'ওয়েটলিস্ট / আগ্রহী পরিবার যোগ করুন'
        : 'Add Waitlist / Interested Family'
      : entryMode === 'approved'
        ? isBn
          ? 'সরাসরি ১টি শেয়ার কনফার্ম করুন (অফলাইন এন্ট্রি)'
          : 'Add & Confirm 1-of-100 Share (Offline)'
        : entryMode === 'confirm_lead'
          ? isBn
            ? `স্লট কনফার্ম করুন — ${activeRow?.full_name ?? ''}`
            : `Confirm into 100-Slot Pool — ${activeRow?.full_name ?? ''}`
          : isBn
            ? `তথ্য এডিট করুন — ${activeRow?.full_name ?? ''}`
            : `Edit Investor — ${activeRow?.full_name ?? ''}`;

  return (
    <Modal open={open} onClose={onClose} title={modalTitle} maxWidth="max-w-2xl">
      <form onSubmit={(e) => void handleEntrySubmit(e)} className="space-y-4 text-xs">
        {modalError && (
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{modalError}</span>
          </div>
        )}

        <InvestorEntryFields
          isBn={isBn}
          entryMode={entryMode}
          form={form}
          accounts={accounts}
          accountId={accountId}
          bankName={bankName}
          transactionId={transactionId}
          aiScanning={aiScanning}
          onField={setField}
          onAccountIdChange={setAccountId}
          onBankNameChange={setBankName}
          onTransactionIdChange={setTransactionId}
          onAiPassport={(f) => void handleAiPassportPhoto(f)}
          onAiScan={(f) => void handleAiScanDoc(f)}
        />

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {submitting ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সংরক্ষণ করুন' : 'Save'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
