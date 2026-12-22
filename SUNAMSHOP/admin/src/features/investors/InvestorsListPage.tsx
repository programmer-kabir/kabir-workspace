import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  Edit2,
  Eye,
  FileText,
  Landmark,
  Loader2,
  MapPin,
  MessageSquarePlus,
  Phone,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { API_BASE, apiRequest, getStoredToken } from '../../lib/api';
import { Can } from '../../lib/permissions';
import { formatBDT, formatBDDateTime } from '../../lib/formatters';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';

interface InvestorRow {
  id: number;
  slot_number: number | null;
  slot_code: string | null;
  full_name: string;
  guardian_name: string;
  phone: string;
  email: string | null;
  address: string;
  lead_note: string | null;
  callback_at: string | null;
  callback_status: string;
  last_contacted_at: string | null;
  last_note_preview: string;
  notes_count: number;
  is_callback_overdue: boolean;
  source: 'website' | 'admin';
  added_by_name: string | null;
  approved_by_name: string | null;
  nid_number: string;
  nominee_name: string;
  nominee_relation: string;
  nominee_nid_phone: string;
  verification_hash: string | null;
  status: 'lead' | 'pending' | 'approved' | 'rejected' | 'expired';
  reject_reason: string | null;
  expires_at: string;
  created_at: string;
  approved_at: string | null;
  rejected_at: string | null;
  seconds_remaining: number;
  payment_id: number | null;
  paid_amount: string | null;
  payment_method: string | null;
  payment_bank_name: string | null;
  transaction_id: string | null;
  payment_status: string | null;
  refund_note: string | null;
  has_nid_front: boolean;
  has_nid_back: boolean;
  has_investor_photo: boolean;
  has_slip: boolean;
  has_signature: boolean;
}

interface SummaryData {
  target_amount: number;
  total_slots: number;
  per_slot_amount: number;
  daily_lead_target: number;
  approved_slots: number;
  active_pending_slots: number;
  lead_count: number;
  rejected_count: number;
  expired_count: number;
  available_slots: number;
  confirmed_amount: number;
  reserved_amount: number;
  registration_status: 'open' | 'closed';
  bank_info: Record<string, string>;
  bkash_info: Record<string, string>;
}

interface NoteItem {
  id: number;
  note_type: string;
  call_outcome: string;
  note_text: string;
  callback_at: string | null;
  created_at: string;
  admin_name: string | null;
}

function AuthDocImage({
  investorId,
  docType,
  label,
}: {
  investorId: number;
  docType: 'nid_front' | 'nid_back' | 'investor_photo' | 'slip' | 'signature';
  label: string;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    const token = getStoredToken();

    fetch(`${API_BASE}/investors/doc?investor_id=${investorId}&doc_type=${docType}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed');
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (active) setErr(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [investorId, docType]);

  return (
    <div className="rounded-xl border border-slate-500/15 bg-slate-500/4 p-2 space-y-1.5">
      <div className="text-[11px] font-semibold text-slate-600">{label}</div>
      {err ? (
        <div className="h-28 flex items-center justify-center text-[11px] text-slate-400">
          Failed to load image
        </div>
      ) : !blobUrl ? (
        <div className="h-28 flex items-center justify-center text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" />
        </div>
      ) : (
        <a href={blobUrl} target="_blank" rel="noreferrer" className="block">
          <img
            src={blobUrl}
            alt={label}
            className="w-full h-28 object-contain rounded-lg bg-white border border-slate-500/10"
          />
        </a>
      )}
    </div>
  );
}

function InvestorAvatar({
  investorId,
  hasPhoto,
  initial,
  name,
  version,
}: {
  investorId: number;
  hasPhoto: boolean;
  initial: string;
  name: string;
  version: number;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    if (!hasPhoto) {
      setBlobUrl(null);
      setErr(false);
      return;
    }
    let active = true;
    let objectUrl: string | null = null;
    setErr(false);
    const token = getStoredToken();

    fetch(`${API_BASE}/investors/doc?investor_id=${investorId}&doc_type=investor_photo&v=${version}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed');
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (active) setErr(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [investorId, hasPhoto, version]);

  if (hasPhoto && blobUrl && !err) {
    return (
      <img
        src={blobUrl}
        alt={name}
        className="w-9 h-9 rounded-lg object-cover object-top border border-slate-500/20 bg-white shrink-0"
      />
    );
  }

  return (
    <span
      className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
        color: 'var(--ss-accent)',
      }}
    >
      {initial}
    </span>
  );
}

const STATUS_BADGE: Record<InvestorRow['status'], { bn: string; en: string; cls: string }> = {
  approved: {
    bn: 'কনফার্মড (১০০)',
    en: 'Approved',
    cls: 'bg-emerald-500/12 text-emerald-700',
  },
  pending: {
    bn: 'যাচাই বাকি',
    en: 'Pending',
    cls: 'bg-amber-500/15 text-amber-800',
  },
  lead: {
    bn: 'ওয়েটলিস্ট / আগ্রহী',
    en: 'Waitlist / Lead',
    cls: 'bg-sky-500/12 text-sky-700',
  },
  rejected: {
    bn: 'বাতিল',
    en: 'Rejected',
    cls: 'bg-rose-500/12 text-rose-700',
  },
  expired: {
    bn: 'মেয়াদোত্তীর্ণ',
    en: 'Expired',
    cls: 'bg-slate-500/12 text-slate-600',
  },
};

export function InvestorsListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [pageError, setPageError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [aiScanning, setAiScanning] = useState(false);
  const [photoVersion, setPhotoVersion] = useState(0);

  const handleAiScanDoc = async (file: File | null) => {
    if (!file) return;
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
          notes?: string;
        };
      }>('/investors/ai-scan.php', {
        method: 'POST',
        body: fd,
      });
      const ex = res.extracted;
      if (ex.full_name) setFullName(ex.full_name);
      if (ex.guardian_name) setGuardianName(ex.guardian_name);
      if (ex.nid_number) setNidNumber(ex.nid_number);
      if (ex.address) setAddress(ex.address);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'AI scan failed.');
    } finally {
      setAiScanning(false);
    }
  };

  const handleAiPassportPhoto = async (file: File | null) => {
    if (!file) return;
    setModalError(null);
    setAiScanning(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest<{
        image_base64: string;
        mime_type?: string;
      }>('/investors/ai-passport.php', {
        method: 'POST',
        body: fd,
      });
      const mime = res.mime_type || 'image/png';
      const byteStr = atob(res.image_base64);
      const bytes = new Uint8Array(byteStr.length);
      for (let i = 0; i < byteStr.length; i++) {
        bytes[i] = byteStr.charCodeAt(i);
      }
      const ext = mime.includes('jpeg') ? 'jpg' : 'png';
      const passportFile = new File([bytes], `passport_${Date.now()}.${ext}`, { type: mime });
      setPhotoFile(passportFile);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'AI passport conversion failed.');
    } finally {
      setAiScanning(false);
    }
  };

  // Add Lead / Add Approved / Edit / Confirm Modal states
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryMode, setEntryMode] = useState<'lead' | 'approved' | 'edit' | 'confirm_lead'>('lead');
  const [activeRow, setActiveRow] = useState<InvestorRow | null>(null);

  const [fullName, setFullName] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [nidNumber, setNidNumber] = useState('');
  const [nomineeName, setNomineeName] = useState('');
  const [nomineeRelation, setNomineeRelation] = useState('');
  const [nomineeNidPhone, setNomineeNidPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [bankName, setBankName] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [password, setPassword] = useState('');
  const [leadNote, setLeadNote] = useState('');
  const [kycPending, setKycPending] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [nidFrontFile, setNidFrontFile] = useState<File | null>(null);
  const [nidBackFile, setNidBackFile] = useState<File | null>(null);
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Detail & Notes Drawer/Modal
  const [detailRow, setDetailRow] = useState<InvestorRow | null>(null);
  const [noteType, setNoteType] = useState('call');
  const [callOutcome, setCallOutcome] = useState('interested');
  const [noteText, setNoteText] = useState('');
  const [callbackAt, setCallbackAt] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Reject / Delete Confirmation Modal
  const [rejectRow, setRejectRow] = useState<InvestorRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [refundNote, setRefundNote] = useState('');
  const [deleteRow, setDeleteRow] = useState<InvestorRow | null>(null);
  const [revertRow, setRevertRow] = useState<InvestorRow | null>(null);
  const [revertReason, setRevertReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Share Settings Modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [regStatus, setRegStatus] = useState<'open' | 'closed'>('open');
  const [totalSlots, setTotalSlots] = useState('100');
  const [perSlotAmount, setPerSlotAmount] = useState('20000');
  const [bankInfo, setBankInfo] = useState<Record<string, string>>({});
  const [bkashInfo, setBkashInfo] = useState<Record<string, string>>({});
  const [savingSettings, setSavingSettings] = useState(false);

  const {
    pageSize,
    setPageSize,
    page,
    setPage,
    hiddenCols,
    toggleColumn,
    isColVisible,
    paginateRows,
  } = useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-investors', statusFilter, search],
    queryFn: () =>
      apiRequest<{ summary: SummaryData; investors: InvestorRow[] }>(
        `/investors/index?status=${encodeURIComponent(statusFilter)}&q=${encodeURIComponent(search)}`
      ),
  });

  const { data: notesRes, isLoading: notesLoading } = useQuery({
    queryKey: ['admin-investor-notes', detailRow?.id],
    queryFn: () =>
      apiRequest<{
        investor: InvestorRow;
        notes: NoteItem[];
        audit_logs?: Array<{
          id: number;
          action: string;
          admin_name: string;
          created_at: string;
          parsed_details?: {
            changes?: Record<string, { old: string; new: string }>;
          } | null;
        }>;
      }>(`/investors/notes?investor_id=${detailRow?.id}`),
    enabled: Boolean(detailRow?.id),
  });

  const summary = data?.summary;
  const investors = data?.investors ?? [];
  const paginatedRows = paginateRows(investors);

  const columns = [
    { key: 'slot', label: isBn ? 'স্লট / আইডি' : 'Slot' },
    { key: 'investor', label: isBn ? 'বিনিয়োগকারীর নাম' : 'Investor / Family' },
    { key: 'contact', label: isBn ? 'ফোন ও ঠিকানা' : 'Contact & Address' },
    { key: 'nid', label: 'NID / Nominee' },
    { key: 'payment', label: isBn ? 'পেমেন্ট' : 'Payment' },
    { key: 'notes', label: isBn ? 'ফলো-আপ' : 'Notes' },
    { key: 'status', label: isBn ? 'অবস্থা' : 'Status' },
  ];

  const resetEntryForm = () => {
    setFullName('');
    setGuardianName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setNidNumber('');
    setNomineeName('');
    setNomineeRelation('');
    setNomineeNidPhone('');
    setPaymentMethod('cash');
    setBankName('');
    setTransactionId('');
    setPassword('');
    setLeadNote('');
    setKycPending(false);
    setPhotoFile(null);
    setNidFrontFile(null);
    setNidBackFile(null);
    setSlipFile(null);
    setModalError(null);
  };

  const openAddModal = (mode: 'lead' | 'approved') => {
    resetEntryForm();
    setActiveRow(null);
    setEntryMode(mode);
    setEntryModalOpen(true);
  };

  const openEditOrConfirmModal = (row: InvestorRow, mode: 'edit' | 'confirm_lead') => {
    resetEntryForm();
    setActiveRow(row);
    setEntryMode(mode);
    setFullName(row.full_name ?? '');
    setGuardianName(row.guardian_name ?? '');
    setPhone(row.phone ?? '');
    setEmail(row.email ?? '');
    setAddress(row.address ?? '');
    setNidNumber(row.nid_number ?? '');
    setNomineeName(row.nominee_name ?? '');
    setNomineeRelation(row.nominee_relation ?? '');
    setNomineeNidPhone(row.nominee_nid_phone ?? '');
    setLeadNote(row.lead_note ?? '');
    setPaymentMethod(row.payment_method ?? 'cash');
    setBankName(row.payment_bank_name ?? '');
    setTransactionId(mode === 'edit' ? (row.transaction_id ?? '') : '');
    setEntryModalOpen(true);
  };

  const openSettingsModal = async () => {
    setModalError(null);
    try {
      const s = await apiRequest<SummaryData>('/investors/settings');
      setRegStatus(s.registration_status === 'closed' ? 'closed' : 'open');
      setTotalSlots(String(s.total_slots ?? 100));
      setPerSlotAmount(String(s.per_slot_amount ?? 20000));
      setBankInfo(s.bank_info ?? {});
      setBkashInfo(s.bkash_info ?? {});
      setSettingsOpen(true);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to load settings.');
    }
  };

  const handleEntrySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (entryMode !== 'lead' && entryMode !== 'edit' && paymentMethod !== 'cash' && !slipFile) {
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
      fd.append('full_name', fullName);
      fd.append('phone', phone);
      fd.append('email', email);
      fd.append('address', address);
      fd.append('lead_note', leadNote);

      if (entryMode !== 'lead') {
        fd.append('kyc_pending', kycPending ? '1' : '0');
        fd.append('guardian_name', guardianName);
        fd.append('nid_number', nidNumber);
        fd.append('nominee_name', nomineeName);
        fd.append('nominee_relation', nomineeRelation);
        fd.append('nominee_nid_phone', nomineeNidPhone);
        fd.append('password', password);
      }

      if (photoFile) fd.append('investor_photo', photoFile);
      if (nidFrontFile) fd.append('nid_front', nidFrontFile);
      if (nidBackFile) fd.append('nid_back', nidBackFile);
      if (slipFile) fd.append('payment_slip', slipFile);

      if (entryMode === 'lead' || entryMode === 'approved') {
        fd.append('mode', entryMode);
        if (entryMode === 'approved') {
          fd.append('payment_method', paymentMethod);
          fd.append('bank_name', bankName);
          fd.append('transaction_id', transactionId);
        }
        const res = await apiRequest<{ message: string }>('/investors/index', {
          method: 'POST',
          body: fd,
        });
        setSuccessMsg(res.message);
      } else if (entryMode === 'edit' && activeRow) {
        fd.append('investor_id', String(activeRow.id));
        fd.append('payment_method', paymentMethod);
        fd.append('bank_name', bankName);
        fd.append('transaction_id', transactionId);
        const res = await apiRequest<{ message: string }>('/investors/update', {
          method: 'POST',
          body: fd,
        });
        setSuccessMsg(res.message);
      } else if (entryMode === 'confirm_lead' && activeRow) {
        fd.append('action', 'confirm_lead');
        fd.append('investor_id', String(activeRow.id));
        fd.append('payment_method', paymentMethod);
        fd.append('bank_name', bankName);
        fd.append('transaction_id', transactionId);
        const res = await apiRequest<{ message: string }>('/investors/confirm', {
          method: 'POST',
          body: fd,
        });
        setSuccessMsg(res.message);
      }

      setEntryModalOpen(false);
      setPhotoVersion((v) => v + 1);
      await qc.invalidateQueries({ queryKey: ['admin-investors'] });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to process request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprovePending = async (row: InvestorRow) => {
    setPageError(null);
    setSuccessMsg(null);
    setActionLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/investors/confirm', {
        method: 'POST',
        body: JSON.stringify({ action: 'approve_pending', investor_id: row.id }),
      });
      setSuccessMsg(res.message);
      await qc.invalidateQueries({ queryKey: ['admin-investors'] });
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to approve investor.');
    } finally {
      setActionLoading(false);
    }
  };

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
      setRejectRow(null);
      setRejectReason('');
      setRefundNote('');
      setSuccessMsg(res.message);
      await qc.invalidateQueries({ queryKey: ['admin-investors'] });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to reject.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteRow) return;
    setActionLoading(true);
    setPageError(null);
    try {
      const res = await apiRequest<{ message: string }>('/investors/confirm', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete', investor_id: deleteRow.id }),
      });
      setDeleteRow(null);
      setSuccessMsg(res.message);
      await qc.invalidateQueries({ queryKey: ['admin-investors'] });
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to delete record.');
      setDeleteRow(null);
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
      setRevertRow(null);
      setRevertReason('');
      setSuccessMsg(res.message);
      await qc.invalidateQueries({ queryKey: ['admin-investors'] });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to revert slot.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailRow) return;
    setSavingNote(true);
    try {
      await apiRequest('/investors/notes', {
        method: 'POST',
        body: JSON.stringify({
          investor_id: detailRow.id,
          note_type: noteType,
          call_outcome: callOutcome,
          note_text: noteText,
          callback_at: callbackAt,
        }),
      });
      setNoteText('');
      setCallbackAt('');
      await qc.invalidateQueries({ queryKey: ['admin-investor-notes', detailRow.id] });
      await qc.invalidateQueries({ queryKey: ['admin-investors'] });
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to add note.');
    } finally {
      setSavingNote(false);
    }
  };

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
      setSettingsOpen(false);
      setSuccessMsg(res.message);
      await qc.invalidateQueries({ queryKey: ['admin-investors'] });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const statusTabs = useMemo(
    () => [
      { key: 'all', label: isBn ? 'সব' : 'All' },
      {
        key: 'approved',
        label: isBn
          ? `কনফার্মড (${summary?.approved_slots ?? 0}/${summary?.total_slots ?? 100})`
          : `Approved (${summary?.approved_slots ?? 0}/${summary?.total_slots ?? 100})`,
      },
      {
        key: 'pending',
        label: isBn
          ? `পেন্ডিং (${summary?.active_pending_slots ?? 0})`
          : `Pending (${summary?.active_pending_slots ?? 0})`,
      },
      {
        key: 'lead',
        label: isBn
          ? `ওয়েটলিস্ট / আগ্রহী (${summary?.lead_count ?? 0})`
          : `Waitlist (${summary?.lead_count ?? 0})`,
      },
      {
        key: 'rejected',
        label: isBn ? `বাতিল (${summary?.rejected_count ?? 0})` : `Rejected (${summary?.rejected_count ?? 0})`,
      },
      {
        key: 'expired',
        label: isBn ? `মেয়াদোত্তীর্ণ (${summary?.expired_count ?? 0})` : `Expired (${summary?.expired_count ?? 0})`,
      },
    ],
    [isBn, summary]
  );

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900">
                {isBn
                  ? 'ইনভেস্টর ও ১০০ পরিবার শেয়ার (Investors)'
                  : 'Investors & 100-Family Shares'}
              </h1>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  summary?.registration_status === 'closed'
                    ? 'bg-rose-500/12 text-rose-700'
                    : 'bg-emerald-500/12 text-emerald-700'
                }`}
              >
                {summary?.registration_status === 'closed'
                  ? isBn
                    ? 'পাবলিক আবেদন বন্ধ'
                    : 'Registration Closed'
                  : isBn
                    ? 'পাবলিক আবেদন চালু'
                    : 'Registration Open'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? '১ জন = ১টি শেয়ার (৳২০,০০০) • সর্বোচ্চ ১০০ ফ্যামিলি কনফার্ম ও অতিরিক্ত আগ্রহী ওয়েটলিস্ট ব্যবস্থাপনা'
                : '1 Person = 1 Share • Manage 100 confirmed family slots, KYC documents & interested waitlist'}
            </p>
          </div>
        </div>

        <Can permission="investor.manage">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void openSettingsModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-500/20 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {isBn ? 'শেয়ার সেটিংস' : 'Share Settings'}
            </button>
            <button
              type="button"
              onClick={() => openAddModal('lead')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 text-xs font-semibold text-sky-700 hover:bg-sky-500/20 transition cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {isBn ? 'ওয়েটলিস্টে রাখুন' : 'Add Waitlist Lead'}
            </button>
            <button
              type="button"
              onClick={() => openAddModal('approved')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition cursor-pointer"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
            >
              <Plus className="w-4 h-4" />
              {isBn ? 'সরাসরি শেয়ার কনফার্ম করুন' : 'Add Confirmed Share'}
            </button>
          </div>
        </Can>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'কনফার্মড শেয়ার (১০০-তে)' : 'Confirmed Shares'}
            </div>
            <div className="text-xl font-bold text-emerald-600 mt-0.5">
              {summary?.approved_slots ?? 0} / {summary?.total_slots ?? 100}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {formatBDT(summary?.confirmed_amount ?? 0)}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <Award className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'খালি স্লট বাকি' : 'Available Slots'}
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">
              {summary?.available_slots ?? 100}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {isBn ? `প্রতি শেয়ার ${formatBDT(summary?.per_slot_amount ?? 20000)}` : `Per share ${formatBDT(summary?.per_slot_amount ?? 20000)}`}
            </div>
          </div>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <ShieldCheck className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'যাচাই অপেক্ষমাণ (Pending)' : 'Pending Verification'}
            </div>
            <div className="text-xl font-bold text-amber-600 mt-0.5">
              {summary?.active_pending_slots ?? 0}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {formatBDT(summary?.reserved_amount ?? 0)}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'ওয়েটলিস্ট / আগ্রহী পরিবার' : 'Waitlist / Interested'}
            </div>
            <div className="text-xl font-bold text-sky-600 mt-0.5">
              {summary?.lead_count ?? 0}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {isBn ? 'অতিরিক্ত অনুরোধ সংরক্ষিত' : 'Queued outside 100 cap'}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {pageError && (
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4">
        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-500/12 pb-3">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-500/8 p-1">
            {statusTabs.map((pill) => {
              const active = statusFilter === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(pill.key);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    active ? 'shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--ss-accent)',
                          color: 'var(--ss-sidebar-active-text)',
                        }
                      : undefined
                  }
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          pageSize={pageSize}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
          columns={columns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          searchPlaceholder={
            isBn
              ? 'নাম, মোবাইল, NID, SSM-কোড বা TX আইডি খুঁজুন...'
              : 'Search name, mobile, NID, slot code or TX...'
          }
          exportConfig={{
            filename: 'sunamshop-investors',
            title: 'Investors & 100-Family Shares',
            headers: ['Slot Code', 'Name', 'Phone', 'NID', 'Address', 'Nominee', 'Payment', 'Status'],
            rows: investors.map((r) => [
              r.slot_code ?? 'WAITLIST',
              r.full_name,
              r.phone,
              r.nid_number || '-',
              r.address,
              r.nominee_name ? `${r.nominee_name} (${r.nominee_relation})` : '-',
              r.transaction_id ? `${r.payment_method} (${r.transaction_id})` : '-',
              r.status,
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-500/15 bg-slate-500/8 text-slate-600 uppercase tracking-wider text-[10px]">
                {isColVisible('slot') && (
                  <th className="py-3 px-3.5 font-semibold">{isBn ? 'স্লট / আইডি' : 'Slot ID'}</th>
                )}
                {isColVisible('investor') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'বিনিয়োগকারী' : 'Investor'}</th>
                )}
                {isColVisible('contact') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'ফোন ও ঠিকানা' : 'Contact'}</th>
                )}
                {isColVisible('nid') && (
                  <th className="py-3 px-3 font-semibold">NID / Nominee</th>
                )}
                {isColVisible('payment') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'পেমেন্ট' : 'Payment'}</th>
                )}
                {isColVisible('notes') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'ফলো-আপ' : 'Notes'}</th>
                )}
                {isColVisible('status') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'অবস্থা' : 'Status'}</th>
                )}
                <th className="py-3 px-3.5 font-semibold text-right no-print">
                  {isBn ? 'অ্যাকশন' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isBn ? 'লোড হচ্ছে...' : 'Loading investors...'}</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Landmark className="w-7 h-7 text-slate-300" />
                      <div className="text-slate-600 font-medium">
                        {isBn ? 'কোনো ইনভেস্টর বা ওয়েটলিস্ট পাওয়া যায়নি।' : 'No investors or waitlist entries found.'}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row) => {
                  const badge = STATUS_BADGE[row.status];
                  const initial = (row.full_name || 'I').trim().charAt(0).toUpperCase();
                  return (
                    <tr key={row.id} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('slot') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          {row.slot_code ? (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 font-mono text-[11px] font-bold">
                              {row.slot_code}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-600 font-mono text-[10px] font-semibold">
                              #{row.id} · {row.source === 'website' ? 'WEB' : 'ADM'}
                            </span>
                          )}
                        </td>
                      )}

                      {isColVisible('investor') && (
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <InvestorAvatar
                              investorId={row.id}
                              hasPhoto={row.has_investor_photo}
                              initial={initial}
                              name={row.full_name}
                              version={photoVersion}
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">
                                {row.full_name}
                              </div>
                              {row.guardian_name && (
                                <div className="text-[11px] text-slate-500 truncate">
                                  {row.guardian_name}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      )}

                      {isColVisible('contact') && (
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1 font-medium text-slate-800">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{row.phone}</span>
                          </div>
                          <div
                            className="flex items-center gap-1 text-[11px] text-slate-500 max-w-[180px] truncate mt-0.5"
                            title={row.address}
                          >
                            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate">{row.address}</span>
                          </div>
                        </td>
                      )}

                      {isColVisible('nid') && (
                        <td className="py-3 px-3">
                          <div className="font-mono text-[11px] text-slate-800">
                            {row.nid_number ? (
                              row.nid_number
                            ) : row.status === 'approved' ? (
                              <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 font-sans text-[10px] font-semibold text-amber-800">
                                {isBn ? 'KYC বাকি (Pending)' : 'KYC Pending'}
                              </span>
                            ) : (
                              '—'
                            )}
                          </div>
                          {row.nominee_name && (
                            <div className="text-[11px] text-slate-500 truncate max-w-[150px]">
                              {row.nominee_name} ({row.nominee_relation})
                            </div>
                          )}
                        </td>
                      )}

                      {isColVisible('payment') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {row.transaction_id ? (
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-md font-semibold text-[10px] uppercase ${
                                  row.payment_status === 'refunded' || row.payment_status === 'rejected'
                                    ? 'bg-slate-200 text-slate-600'
                                    : 'bg-indigo-500/10 text-indigo-700'
                                }`}>
                                  {row.payment_method}
                                </span>
                                {row.payment_status && (
                                  <span className={`inline-flex items-center px-1.5 py-0.5 rounded font-bold text-[9px] uppercase ${
                                    row.payment_status === 'verified'
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : row.payment_status === 'pending_verification'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-rose-100 text-rose-700'
                                  }`}>
                                    {row.payment_status === 'refunded'
                                      ? 'Refunded'
                                      : row.payment_status === 'verified'
                                        ? 'Verified'
                                        : row.payment_status === 'pending_verification'
                                          ? 'Pending'
                                          : row.payment_status}
                                  </span>
                                )}
                              </div>
                              <div className={`font-mono text-[11px] mt-0.5 ${
                                row.payment_status === 'refunded' || row.payment_status === 'rejected'
                                  ? 'text-slate-400 line-through'
                                  : 'text-slate-700'
                              }`}>
                                {row.transaction_id}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      )}

                      {isColVisible('notes') && (
                        <td className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() => setDetailRow(row)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-500/8 hover:bg-slate-500/15 text-slate-700 text-[11px] font-medium cursor-pointer"
                          >
                            <FileText className="w-3 h-3" />
                            <span>{row.notes_count}</span>
                            {row.is_callback_overdue && (
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            )}
                          </button>
                        </td>
                      )}

                      {isColVisible('status') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${badge.cls}`}
                          >
                            {isBn ? badge.bn : badge.en}
                          </span>
                        </td>
                      )}

                      <td className="py-3 px-3.5 text-right no-print whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailRow(row)}
                            title={isBn ? 'বিস্তারিত, ডকুমেন্ট ও নোট' : 'View Details & Docs'}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-500/10 text-slate-700 hover:bg-slate-500/20 font-medium transition cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>{isBn ? 'দেখুন' : 'View'}</span>
                          </button>

                          <Can permission="investor.manage">
                            {row.status === 'pending' && (
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => void handleApprovePending(row)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 font-semibold transition cursor-pointer"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>{isBn ? 'কনফার্ম' : 'Approve'}</span>
                              </button>
                            )}

                            {(row.status === 'lead' || row.status === 'expired' || row.status === 'rejected') && (
                              <button
                                type="button"
                                onClick={() => openEditOrConfirmModal(row, 'confirm_lead')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 font-semibold transition cursor-pointer"
                              >
                                <UserCheck className="w-3 h-3" />
                                <span>{isBn ? 'স্লট কনফার্ম' : 'Confirm Slot'}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => openEditOrConfirmModal(row, 'edit')}
                              title={isBn ? 'এডিট' : 'Edit'}
                              className="p-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 transition cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {(row.status === 'lead' || row.status === 'pending') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setModalError(null);
                                  setRejectRow(row);
                                }}
                                title={isBn ? 'বাতিল করুন' : 'Reject'}
                                className="p-1.5 rounded-lg bg-amber-500/12 text-amber-700 hover:bg-amber-500/22 transition cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {row.status === 'approved' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setModalError(null);
                                  setRevertReason('');
                                  setRevertRow(row);
                                }}
                                title={isBn ? 'ওয়েটলিস্টে ফেরত পাঠান (স্লট খালি করুন)' : 'Revert to Waitlist (Unconfirm Slot)'}
                                className="p-1.5 rounded-lg bg-amber-500/12 text-amber-700 hover:bg-amber-500/22 transition cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {row.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() => setDeleteRow(row)}
                                title={isBn ? 'ডিলিট' : 'Delete'}
                                className="p-1.5 rounded-lg bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </Can>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <DataTablePagination
          total={investors.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Add / Edit / Confirm Modal */}
      <Modal
        open={entryModalOpen}
        onClose={() => setEntryModalOpen(false)}
        title={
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
                  : `Edit Investor — ${activeRow?.full_name ?? ''}`
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={(e) => void handleEntrySubmit(e)} className="space-y-4 text-xs">
          {modalError && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          {(entryMode === 'approved' || entryMode === 'confirm_lead') && (
            <label className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-amber-900">
                  {isBn
                    ? 'কাগজপত্র পরে জমা দিবে (KYC Pending)'
                    : 'Submit Documents Later (KYC Pending)'}
                </div>
                <div className="text-[11px] text-amber-700">
                  {isBn
                    ? 'টিক দিলে NID ও নমিনি ছাড়াই টাকা নিয়ে স্লট কনফার্ম হবে; পরে Edit করে কাগজ যোগ করতে পারবেন।'
                    : 'Confirm slot with payment now and upload NID/Nominee details later via Edit.'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={kycPending}
                onChange={(e) => setKycPending(e.target.checked)}
                className="h-4 w-4 accent-amber-600"
              />
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isBn ? 'পূর্ণ নাম *' : 'Full Name *'}
              </label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isBn ? 'মোবাইল নম্বর (১১ ডিজিট) *' : 'Mobile Number (11 digits) *'}
              </label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>

            {entryMode !== 'lead' && (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {isBn
                      ? `পিতা / স্বামীর নাম ${(entryMode === 'approved' || entryMode === 'confirm_lead') && !kycPending ? '*' : ''}`
                      : 'Father / Husband Name'}
                  </label>
                  <input
                    required={(entryMode === 'approved' || entryMode === 'confirm_lead') && !kycPending}
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {isBn
                      ? `NID নম্বর (১০/১৩/১৭ ডিজিট) ${(entryMode === 'approved' || entryMode === 'confirm_lead') && !kycPending ? '*' : ''}`
                      : 'NID Number (10/13/17 digits)'}
                  </label>
                  <input
                    required={(entryMode === 'approved' || entryMode === 'confirm_lead') && !kycPending}
                    value={nidNumber}
                    onChange={(e) => setNidNumber(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isBn ? 'বর্তমান ঠিকানা *' : 'Address *'}
              </label>
              <input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>

            <div className={entryMode === 'lead' ? 'sm:col-span-2' : ''}>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {entryMode === 'lead'
                  ? isBn
                    ? 'ইমেইল *'
                    : 'Email *'
                  : isBn
                    ? 'ইমেইল (ঐচ্ছিক)'
                    : 'Email (Optional)'}
              </label>
              <input
                type="email"
                required={entryMode === 'lead'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@email.com"
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>

            {entryMode !== 'lead' && (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {entryMode === 'edit'
                      ? isBn
                        ? 'নতুন পোর্টাল পাসওয়ার্ড (পরিবর্তন না করলে খালি রাখুন)'
                        : 'New Portal Password (Optional)'
                      : isBn
                        ? 'পোর্টাল লগইন পাসওয়ার্ড/পিন (খালি রাখলে 123456)'
                        : 'Portal Login PIN (default 123456)'}
                  </label>
                  <input
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={entryMode === 'edit' ? '••••••' : '123456'}
                    className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {isBn
                      ? `নমিনির নাম ${(entryMode === 'approved' || entryMode === 'confirm_lead') && !kycPending ? '*' : ''}`
                      : 'Nominee Name'}
                  </label>
                  <input
                    required={(entryMode === 'approved' || entryMode === 'confirm_lead') && !kycPending}
                    value={nomineeName}
                    onChange={(e) => setNomineeName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {isBn ? 'সম্পর্ক' : 'Relation'}
                    </label>
                    <input
                      required={(entryMode === 'approved' || entryMode === 'confirm_lead') && !kycPending}
                      value={nomineeRelation}
                      onChange={(e) => setNomineeRelation(e.target.value)}
                      placeholder="স্ত্রী / পুত্র / ভাই"
                      className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {isBn ? 'নমিনি ফোন/NID' : 'Nominee Phone/NID'}
                    </label>
                    <input
                      required={(entryMode === 'approved' || entryMode === 'confirm_lead') && !kycPending}
                      value={nomineeNidPhone}
                      onChange={(e) => setNomineeNidPhone(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
                    />
                  </div>
                </div>
              </>
            )}

            {entryMode !== 'lead' && (
              <div className={paymentMethod === 'cash' ? 'sm:col-span-2' : ''}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isBn ? 'পেমেন্ট মাধ্যম *' : 'Payment Method *'}
                </label>
                <SelectField
                  value={paymentMethod}
                  onChange={setPaymentMethod}
                  searchable={false}
                  options={[
                    { value: 'cash', label: 'Cash (নগদ)' },
                    { value: 'bkash', label: 'bKash' },
                    { value: 'nagad', label: 'Nagad' },
                    { value: 'bank_transfer', label: 'Bank Transfer' },
                    { value: 'bank_deposit', label: 'Bank Deposit' },
                  ]}
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isBn ? 'নোট / মন্তব্য' : 'Note / Remarks'}
              </label>
              <input
                value={leadNote}
                onChange={(e) => setLeadNote(e.target.value)}
                placeholder={isBn ? 'যেমন: আগামী সপ্তাহে কনফার্ম করবে...' : 'Optional remarks...'}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>

            {/* File Uploads */}
            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-500/12">
              <FilePick
                label={isBn ? 'ইনভেস্টরের ছবি (ঐচ্ছিক)' : 'Investor Photo (Optional)'}
                file={photoFile}
                onPick={setPhotoFile}
                onAiPassport={(f) => void handleAiPassportPhoto(f)}
                scanning={aiScanning}
              />
              {entryMode !== 'lead' && (
                <>
                  <FilePick
                    label={isBn ? 'NID সামনের ছবি' : 'NID Front Image'}
                    file={nidFrontFile}
                    onPick={setNidFrontFile}
                    onAiScan={(f) => void handleAiScanDoc(f)}
                    scanning={aiScanning}
                  />
                  <FilePick
                    label={isBn ? 'NID পেছনের ছবি' : 'NID Back Image'}
                    file={nidBackFile}
                    onPick={setNidBackFile}
                    onAiScan={(f) => void handleAiScanDoc(f)}
                    scanning={aiScanning}
                  />
                  {paymentMethod !== 'cash' && (
                    <FilePick
                      label={
                        isBn
                          ? `বিকাশ স্ক্রিনশট / ব্যাংক স্টেটমেন্ট ${entryMode !== 'edit' ? '*' : ''}`
                          : `bKash Screenshot / Bank Statement ${entryMode !== 'edit' ? '*' : ''}`
                      }
                      file={slipFile}
                      onPick={setSlipFile}
                      onAiScan={(f) => void handleAiScanDoc(f)}
                      scanning={aiScanning}
                    />
                  )}
                </>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => setEntryModalOpen(false)}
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

      {/* View Investor Details, Docs & Notes Modal */}
      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        title={
          detailRow
            ? `${detailRow.slot_code ? `[${detailRow.slot_code}] ` : ''}${detailRow.full_name}`
            : ''
        }
        maxWidth="max-w-3xl"
      >
        {detailRow && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <InfoCard label={isBn ? 'মোবাইল' : 'Phone'} value={detailRow.phone} />
              <InfoCard
                label={isBn ? 'পিতা/স্বামী' : 'Guardian'}
                value={detailRow.guardian_name || '—'}
              />
              <InfoCard label="NID" value={detailRow.nid_number || '—'} />
              <InfoCard
                label={isBn ? 'নমিনি' : 'Nominee'}
                value={
                  detailRow.nominee_name
                    ? `${detailRow.nominee_name} (${detailRow.nominee_relation})`
                    : '—'
                }
              />
              <InfoCard
                label={isBn ? 'পেমেন্ট ও TX' : 'Payment'}
                value={
                  detailRow.transaction_id || detailRow.payment_method
                    ? `${detailRow.payment_method ?? ''}${detailRow.payment_bank_name ? ` (${detailRow.payment_bank_name})` : ''} · ${detailRow.transaction_id ?? ''}`
                    : '—'
                }
              />
              <InfoCard
                label={isBn ? 'অ্যাপ্রুভাল তারিখ' : 'Approved At'}
                value={detailRow.approved_at ? formatBDDateTime(detailRow.approved_at).full : '—'}
              />
              <div className="sm:col-span-3">
                <InfoCard label={isBn ? 'ঠিকানা' : 'Address'} value={detailRow.address} />
              </div>
            </div>

            {/* Uploaded KYC Docs & Photos */}
            {(detailRow.has_investor_photo ||
              detailRow.has_nid_front ||
              detailRow.has_nid_back ||
              detailRow.has_slip ||
              detailRow.has_signature) && (
              <div className="space-y-2 pt-3 border-t border-slate-500/15">
                <div className="font-bold text-slate-800">
                  {isBn ? 'সংযুক্ত ডকুমেন্ট ও ছবি' : 'Uploaded KYC Documents & Photo'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {detailRow.has_investor_photo && (
                    <AuthDocImage
                      investorId={detailRow.id}
                      docType="investor_photo"
                      label={isBn ? 'ইনভেস্টরের ছবি' : 'Investor Photo'}
                    />
                  )}
                  {detailRow.has_nid_front && (
                    <AuthDocImage
                      investorId={detailRow.id}
                      docType="nid_front"
                      label="NID Front"
                    />
                  )}
                  {detailRow.has_nid_back && (
                    <AuthDocImage
                      investorId={detailRow.id}
                      docType="nid_back"
                      label="NID Back"
                    />
                  )}
                  {detailRow.has_slip && (
                    <AuthDocImage
                      investorId={detailRow.id}
                      docType="slip"
                      label={isBn ? 'পেমেন্ট স্লিপ' : 'Payment Slip'}
                    />
                  )}
                  {detailRow.has_signature && (
                    <AuthDocImage
                      investorId={detailRow.id}
                      docType="signature"
                      label={isBn ? 'স্বাক্ষর' : 'Digital Signature'}
                    />
                  )}
                </div>
              </div>
            )}

            {/* Follow-up Notes & Callbacks */}
            <div className="space-y-3 pt-3 border-t border-slate-500/15">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <MessageSquarePlus className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
                <span>
                  {isBn
                    ? `কল ও ফলো-আপ নোট (${notesRes?.notes?.length ?? detailRow.notes_count})`
                    : `Follow-up Notes & Callbacks (${notesRes?.notes?.length ?? detailRow.notes_count})`}
                </span>
              </div>

              <Can permission="investor.manage">
                <form
                  onSubmit={(e) => void handleAddNote(e)}
                  className="rounded-xl border border-slate-500/15 bg-slate-500/4 p-3 space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <SelectField
                      value={noteType}
                      onChange={setNoteType}
                      searchable={false}
                      size="sm"
                      options={[
                        { value: 'call', label: isBn ? 'ফোন কল' : 'Phone Call' },
                        { value: 'face_to_face', label: isBn ? 'সরাসরি সাক্ষাৎ' : 'Face to Face' },
                        { value: 'callback', label: isBn ? 'কল-ব্যাক সিডিউল' : 'Callback' },
                        { value: 'note', label: isBn ? 'সাধারণ নোট' : 'General Note' },
                      ]}
                    />
                    <SelectField
                      value={callOutcome}
                      onChange={setCallOutcome}
                      searchable={false}
                      size="sm"
                      options={[
                        { value: 'interested', label: isBn ? 'আগ্রহী' : 'Interested' },
                        { value: 'will_pay', label: isBn ? 'টাকা দেবে' : 'Will Pay' },
                        { value: 'busy', label: isBn ? 'ব্যস্ত' : 'Busy' },
                        { value: 'no_answer', label: isBn ? 'রিসিভ করেনি' : 'No Answer' },
                        { value: 'not_interested', label: isBn ? 'অনাগ্রহী' : 'Not Interested' },
                        { value: 'none', label: isBn ? 'সাধারণ' : 'General' },
                      ]}
                    />
                    <input
                      type="datetime-local"
                      value={callbackAt}
                      onChange={(e) => setCallbackAt(e.target.value)}
                      title={isBn ? 'পরবর্তী কল-ব্যাক তারিখ' : 'Next callback date/time'}
                      className="px-2.5 py-1.5 border border-slate-500/20 rounded-xl bg-white"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      required
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder={
                        isBn ? 'কথাবার্তার সারসংক্ষেপ লিখুন...' : 'Write call/meeting note...'
                      }
                      className="flex-1 px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
                    />
                    <button
                      type="submit"
                      disabled={savingNote}
                      className="px-4 py-2 rounded-xl font-semibold text-white cursor-pointer disabled:opacity-60"
                      style={{
                        backgroundColor: 'var(--ss-accent)',
                        color: 'var(--ss-sidebar-active-text)',
                      }}
                    >
                      {savingNote ? '...' : isBn ? 'যোগ করুন' : 'Add Note'}
                    </button>
                  </div>
                </form>
              </Can>

              <div className="max-h-48 overflow-y-auto space-y-2">
                {notesLoading ? (
                  <div className="text-center py-4 text-slate-400">Loading notes...</div>
                ) : (notesRes?.notes ?? []).length === 0 ? (
                  <div className="text-center py-4 text-slate-400">
                    {isBn ? 'কোনো ফলো-আপ নোট নেই।' : 'No follow-up notes yet.'}
                  </div>
                ) : (
                  (notesRes?.notes ?? []).map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-slate-500/12 bg-white px-3 py-2 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-700">
                          {n.note_type.toUpperCase()} · {n.call_outcome}
                          {n.admin_name ? ` — ${n.admin_name}` : ''}
                        </span>
                        <span>{formatBDDateTime(n.created_at).full}</span>
                      </div>
                      <div className="text-slate-800">{n.note_text}</div>
                      {n.callback_at && (
                        <div className="text-[11px] text-amber-700 font-medium">
                          Callback: {formatBDDateTime(n.callback_at).full}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Edit & Audit History */}
            <div className="space-y-2 pt-3 border-t border-slate-500/15">
              <div className="font-bold text-slate-800">
                {isBn ? 'এডিট ও অ্যাক্টিভিটি হিস্ট্রি (Audit History)' : 'Edit & Audit History'}
              </div>
              <div className="max-h-52 overflow-y-auto space-y-2">
                {(notesRes?.audit_logs ?? []).length === 0 ? (
                  <div className="text-center py-3 text-slate-400">
                    {isBn ? 'কোনো এডিট হিস্ট্রি নেই।' : 'No audit history yet.'}
                  </div>
                ) : (
                  (notesRes?.audit_logs ?? []).map((log) => {
                    const changes = log.parsed_details?.changes ?? {};
                    const entries = Object.entries(changes);
                    return (
                      <div
                        key={log.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="font-semibold text-slate-800">
                            {log.action.replace(/_/g, ' ').toUpperCase()} — {log.admin_name}
                          </span>
                          <span>{formatBDDateTime(log.created_at).full}</span>
                        </div>
                        {entries.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1 border-t border-slate-200/70">
                            {entries.map(([field, diff]) => (
                              <div key={field} className="text-[11px]">
                                <span className="font-semibold text-slate-700">{field}:</span>{' '}
                                <span className="text-rose-600 line-through">{diff.old}</span>{' '}
                                <span className="text-slate-400">→</span>{' '}
                                <span className="font-semibold text-emerald-700">{diff.new}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Reject Modal */}
      <Modal
        open={Boolean(rejectRow)}
        onClose={() => !actionLoading && setRejectRow(null)}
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
              onClick={() => setRejectRow(null)}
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

      {/* Delete Modal */}
      <Modal
        open={Boolean(deleteRow)}
        onClose={() => !actionLoading && setDeleteRow(null)}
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
              onClick={() => setDeleteRow(null)}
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

      {/* Revert to Waitlist Modal */}
      <Modal
        open={Boolean(revertRow)}
        onClose={() => !actionLoading && setRevertRow(null)}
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
              onClick={() => setRevertRow(null)}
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

      {/* Share Settings Modal */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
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
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Bank Name
              </label>
              <input
                value={bankInfo.bank_name ?? ''}
                onChange={(e) => setBankInfo((p) => ({ ...p, bank_name: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Account Number
              </label>
              <input
                value={bankInfo.account_number ?? ''}
                onChange={(e) => setBankInfo((p) => ({ ...p, account_number: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                bKash Merchant
              </label>
              <input
                value={bkashInfo.bkash_merchant ?? ''}
                onChange={(e) => setBkashInfo((p) => ({ ...p, bkash_merchant: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Nagad Merchant
              </label>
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
              onClick={() => setSettingsOpen(false)}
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
    </div>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-2.5 rounded-xl bg-slate-500/5 border border-slate-500/12">
      <div className="text-[10px] font-medium text-slate-500">{label}</div>
      <div className="font-semibold text-slate-900 mt-0.5 break-words">{value}</div>
    </div>
  );
}

function FilePick({
  label,
  file,
  onPick,
  onAiScan,
  onAiPassport,
  scanning,
}: {
  label: string;
  file: File | null;
  onPick: (f: File | null) => void;
  onAiScan?: (f: File) => void;
  onAiPassport?: (f: File) => void;
  scanning?: boolean;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[11px] font-semibold text-slate-600">{label}</span>
        <div className="flex items-center gap-1.5">
          {file && onAiPassport && (
            <button
              type="button"
              disabled={scanning}
              onClick={() => onAiPassport(file)}
              className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
            >
              {scanning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
              AI Passport
            </button>
          )}
          {file && onAiScan && (
            <button
              type="button"
              disabled={scanning}
              onClick={() => onAiScan(file)}
              className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100 disabled:opacity-50 cursor-pointer"
            >
              {scanning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
              AI Scan
            </button>
          )}
          {file && (
            <button
              type="button"
              onClick={() => onPick(null)}
              className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 hover:bg-rose-100 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>
      <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-500/30 bg-slate-500/4 hover:bg-slate-500/8 cursor-pointer truncate">
        <Upload className="w-3.5 h-3.5 text-slate-500 shrink-0" />
        <span className="truncate text-slate-700">{file ? file.name : 'Choose JPG / PNG...'}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => onPick(e.target.files?.[0] ?? null)}
        />
      </label>
      {previewUrl && (
        <div className="mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-1">
          <img
            src={previewUrl}
            alt={label}
            className="h-28 w-full rounded-lg object-contain bg-white"
          />
        </div>
      )}
    </div>
  );
}
