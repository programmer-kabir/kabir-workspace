import { paymentMethodLabel } from '../../../lib/sales-constants';

export interface ContactTxRow {
  id: number;
  type: string;
  status?: string;
  invoice_no: string | null;
  ref_no: string | null;
  transaction_date: string;
  final_total: string;
  payment_status: string;
}

export interface ContactPayRow {
  id: number;
  transaction_id?: number;
  amount: string;
  method: string;
  payment_ref_no?: string | null;
  paid_on: string;
  note: string | null;
  is_return?: number;
  tx_type?: string | null;
}

export interface LedgerEntry {
  key: string;
  date: string;
  particulars: string;
  ref: string;
  debit: number;
  credit: number;
  balance: number;
  kind: 'opening' | 'debit' | 'credit';
}

export interface ContactLedgerSummary {
  opening_balance: number;
  total_invoiced: number;
  total_returns?: number;
  total_paid: number;
  balance_due: number;
}

export function payStatusBadge(status: string): string {
  switch (status.toLowerCase()) {
    case 'paid':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20';
    case 'partial':
      return 'bg-amber-500/12 text-amber-700 border-amber-500/20';
    default:
      return 'bg-rose-500/12 text-rose-700 border-rose-500/20';
  }
}

export function docStatusBadge(status?: string): string {
  switch ((status ?? '').toLowerCase()) {
    case 'final':
    case 'received':
      return 'bg-emerald-500/10 text-emerald-700';
    case 'draft':
      return 'bg-amber-500/12 text-amber-700';
    case 'quotation':
      return 'bg-indigo-500/12 text-indigo-700';
    default:
      return 'bg-slate-500/10 opacity-75';
  }
}

export function buildLedgerStatement(
  isBn: boolean,
  isSupplier: boolean,
  createdAt: string,
  opening: number,
  transactions: ContactTxRow[],
  payments: ContactPayRow[]
): LedgerEntry[] {
  type RawEvent = {
    key: string;
    date: string;
    particulars: string;
    ref: string;
    debit: number;
    credit: number;
    kind: 'opening' | 'debit' | 'credit';
  };

  const events: RawEvent[] = [];

  for (const t of transactions) {
    const amt = Number(t.final_total || 0);
    const st = (t.status ?? '').toLowerCase();
    if (t.type === 'sell' && st !== 'final') continue;
    if (t.type === 'purchase' && st !== 'received') continue;

    const isDebit = isSupplier ? t.type === 'purchase_return' : t.type === 'sell';
    const label =
      t.type === 'sell'
        ? isBn ? 'বিক্রয় ইনভয়েস' : 'Sales Invoice'
        : t.type === 'sell_return'
          ? isBn ? 'বিক্রয় ফেরত' : 'Sell Return'
          : t.type === 'purchase'
            ? isBn ? 'ক্রয় বিল' : 'Purchase Bill'
            : isBn ? 'ক্রয় ফেরত' : 'Purchase Return';

    events.push({
      key: `tx-${t.id}`,
      date: t.transaction_date,
      particulars: label,
      ref: t.invoice_no || t.ref_no || `#${t.id}`,
      debit: isDebit ? amt : 0,
      credit: isDebit ? 0 : amt,
      kind: isDebit ? 'debit' : 'credit',
    });
  }

  for (const p of payments) {
    const amt = Number(p.amount || 0);
    const isReturn = p.tx_type === 'sell_return' || p.tx_type === 'purchase_return' || p.is_return === 1;
    const isDebit = isSupplier ? !isReturn : isReturn;
    events.push({
      key: `pay-${p.id}`,
      date: p.paid_on,
      particulars: `${isBn ? 'পেমেন্ট' : 'Payment'} (${paymentMethodLabel(p.method)})`,
      ref: p.payment_ref_no || `PAY-${p.id}`,
      debit: isDebit ? amt : 0,
      credit: isDebit ? 0 : amt,
      kind: isDebit ? 'debit' : 'credit',
    });
  }

  events.sort((a, b) => a.date.localeCompare(b.date));

  let running = opening;
  const out: LedgerEntry[] = [
    {
      key: 'opening',
      date: createdAt,
      particulars: isBn ? 'প্রারম্ভিক জের (Opening Balance)' : 'Opening Balance',
      ref: 'OPENING',
      debit: opening > 0 ? opening : 0,
      credit: opening < 0 ? Math.abs(opening) : 0,
      balance: running,
      kind: 'opening',
    },
  ];

  for (const ev of events) {
    running = running + ev.debit - ev.credit;
    out.push({ ...ev, balance: running });
  }
  return out;
}
