export interface ExpenseCategoryRow {
  id: number;
  name: string;
  code: string | null;
  parent_id: number;
  parent_name: string | null;
}

export interface ExpenseRow {
  id: number;
  transaction_date: string;
  ref_no: string;
  is_recurring: number;
  recur_interval: number | null;
  recur_interval_type: string | null;
  recur_repetitions: number | null;
  category_name: string | null;
  sub_category_name: string | null;
  location_name: string;
  payment_status: string;
  tax_amount: string;
  final_total: string;
  paid_amount: string;
  payment_due: number;
  cash_approval_status?: 'pending' | 'approved' | 'rejected' | 'cancelled' | null;
  expense_for_name: string | null;
  contact_name: string | null;
  additional_notes: string | null;
  added_by_name: string;
  lines: {
    id: number;
    category_name: string | null;
    sub_category_name: string | null;
    note: string | null;
    amount: string;
  }[];
}

export interface ExpenseDetailLine {
  expense_category_id: string;
  sub_category_id: string;
  note: string;
  amount: string;
}

export function expenseStatusBadge(status: string): string {
  switch ((status ?? '').toLowerCase()) {
    case 'paid':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20';
    case 'partial':
      return 'bg-amber-500/12 text-amber-700 border-amber-500/20';
    default:
      return 'bg-rose-500/12 text-rose-700 border-rose-500/20';
  }
}
