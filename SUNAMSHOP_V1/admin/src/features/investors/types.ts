export interface InvestorRow {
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

export interface SummaryData {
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

export interface NoteItem {
  id: number;
  note_type: string;
  call_outcome: string;
  note_text: string;
  callback_at: string | null;
  created_at: string;
  admin_name: string | null;
}

export interface AuditLogItem {
  id: number;
  action: string;
  admin_name: string;
  created_at: string;
  parsed_details?: {
    changes?: Record<string, { old: string; new: string }>;
  } | null;
}

export const STATUS_BADGE: Record<InvestorRow['status'], { bn: string; en: string; cls: string }> = {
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
