import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api';

export interface ActivePaymentAccount {
  id: number;
  name: string;
  account_number: string;
  account_type_id: number | null;
  is_closed?: number;
  balance?: number;
}

const METHOD_KEYWORDS: Record<string, string[]> = {
  cash: ['cash', 'ক্যাশ', 'নগদ টাকা', 'drawer'],
  bkash: ['bkash', 'b-kash', 'বিকাশ'],
  nagad: ['nagad', 'নগদ'],
  rocket: ['rocket', 'রকেট'],
  bank_transfer: ['bank', 'ব্যাংক'],
  card: ['card', 'pos', 'bank', 'কার্ড'],
  cheque: ['bank', 'cheque', 'ব্যাংক'],
};

/**
 * Safely match a payment method to a single unambiguous active payment account.
 * Returns '' if 0 or >1 accounts match (so user chooses explicitly when ambiguous).
 */
export function matchPaymentAccountId(accounts: ActivePaymentAccount[], method: string): string {
  const m = method.toLowerCase().trim();
  if (!m || m === 'advance' || m === 'return_credit' || accounts.length === 0) return '';
  const keywords = METHOD_KEYWORDS[m] ?? [m];
  for (const kw of keywords) {
    const matches = accounts.filter((a) => {
      const name = String(a.name || '').toLowerCase();
      // Avoid matching 'nagad' when searching for 'cash' inside 'cash/nagad'
      if (m === 'cash' && (name.includes('bkash') || name.includes('nagad') || name.includes('rocket'))) {
        return false;
      }
      return name.includes(kw);
    });
    if (matches.length === 1) return String(matches[0].id);
    if (matches.length > 1) return '';
  }
  return '';
}

export function usePaymentAccounts(includeClosed = false) {
  return useQuery({
    queryKey: [includeClosed ? 'admin-payment-accounts-all-lite' : 'admin-payment-accounts-active'],
    queryFn: async (): Promise<ActivePaymentAccount[]> => {
      try {
        const res = await apiRequest<{ accounts: ActivePaymentAccount[] }>(
          includeClosed ? '/account/accounts' : '/account/accounts?active_only=1'
        );
        return res.accounts ?? [];
      } catch {
        return [];
      }
    },
    staleTime: 60_000,
  });
}

export interface PaymentAccountSelectProps {
  isBn: boolean;
  label?: string;
  value: string;
  onChange: (val: string) => void;
  accounts: ActivePaymentAccount[];
  className?: string;
  compact?: boolean;
  allowEmptyLabel?: string;
}

export function PaymentAccountSelect({
  isBn,
  label,
  value,
  onChange,
  accounts,
  className = '',
  compact = false,
  allowEmptyLabel,
}: PaymentAccountSelectProps) {
  if (accounts.length === 0) return null;
  return (
    <div className={className}>
      {label !== '' && (
        <label className={`block font-semibold opacity-75 ${compact ? 'text-[10.5px] mb-1' : 'text-xs mb-1.5'}`}>
          {label ?? (isBn ? 'পেমেন্ট অ্যাকাউন্ট (Account)' : 'Payment Account')}
        </label>
      )}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full border border-slate-500/20 bg-white rounded-xl ${
          compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
        }`}
      >
        <option value="">
          {allowEmptyLabel ?? (isBn ? '— শাখার ডিফল্ট অ্যাকাউন্ট —' : '— Branch Default Account —')}
        </option>
        {accounts.map((a) => (
          <option key={a.id} value={String(a.id)}>
            {a.name}
            {a.account_number ? ` (${a.account_number})` : ''}
          </option>
        ))}
      </select>
    </div>
  );
}
