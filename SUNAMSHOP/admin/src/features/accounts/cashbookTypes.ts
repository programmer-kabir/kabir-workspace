export type CashDirection = 'in' | 'out';
export type CashApprovalStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface CashLedgerRow {
  id: number;
  direction: CashDirection;
  category: string;
  account_id: number;
  account_name: string;
  account_tx_id?: number | null;
  reversal_of_id?: number | null;
  reversed_by_id?: number | null;
  transfer_group_uuid?: string | null;
  transaction_id?: number | null;
  transaction_payment_id?: number | null;
  source_ref?: string | null;
  party_type?: string | null;
  party_id?: number | null;
  party_name?: string | null;
  party_phone?: string | null;
  amount: number;
  fee_amount?: number;
  fee_mode?: 'from_source' | 'from_received' | null;
  entry_date: string;
  due_date?: string | null;
  payment_method?: string | null;
  location_name?: string | null;
  running_balance?: number | null;
  note?: string | null;
  has_receipt: boolean;
  approval_status: CashApprovalStatus;
  created_by?: number | null;
  created_by_name?: string | null;
  approved_by?: number | null;
  approved_by_name?: string | null;
  approved_at?: string | null;
  reject_reason?: string | null;
}

export interface FundSnapshot {
  total_cash_bank: number;
  closing_stock: number;
  investor_net_capital: number;
  investor_dividends: number;
  owner_net_capital: number;
  hawlat_payable: number;
  total_expenses_out: number;
  today_in: number;
  today_out: number;
  pending_in: number;
  pending_out: number;
  pending_count: number;
}

export interface HawlatPartyRow {
  party_name: string;
  party_phone: string;
  total_taken: number;
  total_repaid: number;
  balance: number;
  pending_taken: number;
  pending_repaid: number;
  earliest_due_date: string | null;
  is_overdue: boolean;
  last_entry_date: string;
}

export interface CashApprovalSettings {
  expense_mode: 'auto' | 'above_threshold' | 'all';
  expense_threshold: number;
  maker_checker: boolean;
  block_negative_cash: boolean;
  require_account_for_investor: boolean;
  lock_closed_dates?: boolean;
}

export interface IntegrityAccountRow {
  id: number;
  name: string;
  ledger_balance: number;
  account_balance: number;
  diff: number;
  matched: boolean;
}

export interface IntegrityReport {
  checked_at: string;
  matched: boolean;
  approved_ledger_count: number;
  account_tx_count: number;
  count_diff: number;
  orphan_ledger_ids: number[];
  orphan_account_tx_ids: number[];
  duplicate_link_count: number;
  mismatch_row_ids: number[];
  total_balance_diff: number;
  accounts: IntegrityAccountRow[];
  pending_cash_count: number;
  pending_closing_count: number;
  last_closed_date: string | null;
  last_closed_variance: number | null;
}

export const REVERSIBLE_CATEGORIES = new Set<string>([
  'hawlat_in', 'hawlat_repay', 'owner_in', 'owner_out', 'security_deposit',
  'deposit', 'withdrawal', 'transfer_in', 'transfer_out',
  'other_in', 'other_out', 'adjustment',
]);

export interface CashClosingRow {
  id: number;
  account_id: number;
  account_name: string;
  closing_date: string;
  system_balance: number;
  physical_balance: number;
  variance: number;
  denominations?: Record<string, number> | null;
  status: 'pending' | 'approved' | 'rejected';
  note?: string | null;
  submitted_by_name?: string | null;
  approved_by_name?: string | null;
  approved_at?: string | null;
}

export interface RecurringBillRow {
  id: number;
  location_id: number;
  location_name?: string | null;
  expense_category_id: number | null;
  category_name?: string | null;
  account_id: number;
  account_name: string;
  title: string;
  default_amount: number;
  due_day: number;
  party_name?: string | null;
  note?: string | null;
  is_active: boolean;
  last_paid_month?: string | null;
  last_tx_id?: number | null;
  status_this_month: 'paid' | 'overdue' | 'due_soon' | 'upcoming' | 'paused';
}

export interface RecurringBillsResponse {
  rows: RecurringBillRow[];
  current_month: string;
  due_count: number;
  paid_count: number;
  monthly_total: number;
  pending_total: number;
}

export const CATEGORY_LABELS: Record<string, { en: string; bn: string; cls: string }> = {
  sale:              { en: 'Sale', bn: 'বিক্রয়', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  online_order:      { en: 'Online Order', bn: 'অনলাইন অর্ডার', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  due_collection:    { en: 'Due Collection', bn: 'বকেয়া আদায়', cls: 'bg-teal-50 text-teal-700 border-teal-200' },
  customer_advance:  { en: 'Customer Advance', bn: 'কাস্টমার অ্যাডভান্স', cls: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  purchase:          { en: 'Purchase', bn: 'পণ্য ক্রয়', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  supplier_payment:  { en: 'Supplier Pay', bn: 'সাপ্লায়ার পেমেন্ট', cls: 'bg-orange-50 text-orange-700 border-orange-200' },
  purchase_return:   { en: 'Purchase Return', bn: 'ক্রয় ফেরত', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  sell_return:       { en: 'Sell Return', bn: 'বিক্রয় ফেরত', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  expense:           { en: 'Expense', bn: 'খরচ', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  damage_recovery:   { en: 'Damage Recovery', bn: 'ক্ষতিপূরণ আদায়', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  opening_balance:   { en: 'Opening Balance', bn: 'শুরুর ব্যালেন্স', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  investor_capital:  { en: 'Investor Capital', bn: 'ইনভেস্টর মূলধন', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  investor_refund:   { en: 'Investor Refund', bn: 'ইনভেস্টর রিফান্ড', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  investor_dividend: { en: 'Investor Dividend', bn: 'লভ্যাংশ পেআউট', cls: 'bg-purple-50 text-purple-700 border-purple-200' },
  owner_in:          { en: 'Owner Deposit', bn: 'মালিক জমা', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  owner_out:         { en: 'Owner Withdrawal', bn: 'মালিক উত্তোলন', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  security_deposit:  { en: 'Security Deposit', bn: 'সিকিউরিটি জামানত', cls: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
  hawlat_in:         { en: 'Hawlat Taken', bn: 'হাওলাত গ্রহণ', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  hawlat_repay:      { en: 'Hawlat Repay', bn: 'হাওলাত ফেরত', cls: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200' },
  deposit:           { en: 'Deposit', bn: 'জমা (Deposit)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  withdrawal:        { en: 'Withdrawal', bn: 'উত্তোলন', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  transfer_in:       { en: 'Transfer In', bn: 'ট্রান্সফার ইন', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  transfer_out:      { en: 'Transfer Out', bn: 'ট্রান্সফার আউট', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  mfs_charge:        { en: 'MFS/Bank Charge', bn: 'বিকাশ/নগদ চার্জ', cls: 'bg-orange-50 text-orange-700 border-orange-200' },
  adjustment:        { en: 'Adjustment', bn: 'সমন্বয়', cls: 'bg-yellow-50 text-yellow-800 border-yellow-200' },
  other_in:          { en: 'Other In', bn: 'অন্যান্য জমা', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  other_out:         { en: 'Other Out', bn: 'অন্যান্য খরচ', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export function getCategoryMeta(cat: string, isBn: boolean): { label: string; cls: string } {
  const m = CATEGORY_LABELS[cat];
  if (!m) return { label: cat, cls: 'bg-slate-100 text-slate-700 border-slate-200' };
  return { label: isBn ? m.bn : m.en, cls: m.cls };
}

export function getStatusBadge(status: CashApprovalStatus, isBn: boolean): { label: string; cls: string } {
  switch (status) {
    case 'approved':
      return { label: isBn ? 'অনুমোদিত' : 'Approved', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'pending':
      return { label: isBn ? 'অপেক্ষমাণ' : 'Pending', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
    case 'rejected':
      return { label: isBn ? 'বাতিলকৃত' : 'Rejected', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
    default:
      return { label: isBn ? 'বাতিল' : 'Cancelled', cls: 'bg-slate-100 text-slate-600 border-slate-200' };
  }
}
