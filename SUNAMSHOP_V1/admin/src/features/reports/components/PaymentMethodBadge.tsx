import {
  Banknote,
  CreditCard,
  FileText,
  Landmark,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { paymentMethodLabel } from '../../../lib/sales-constants';

export function PaymentMethodBadge({ method }: { method: string }) {
  const m = (method ?? '').toLowerCase();
  const label = paymentMethodLabel(method);

  if (m === 'cash') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 border border-emerald-500/25 text-[11px] font-semibold">
        <Banknote className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (m === 'bank_transfer') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/12 text-sky-700 border border-sky-500/25 text-[11px] font-semibold">
        <Landmark className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (m === 'card') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/12 text-indigo-700 border border-indigo-500/25 text-[11px] font-semibold">
        <CreditCard className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (m === 'cheque') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/12 text-amber-700 border border-amber-500/25 text-[11px] font-semibold">
        <FileText className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (m === 'advance') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-500/12 text-teal-700 border border-teal-500/25 text-[11px] font-semibold">
        <Wallet className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-500/12 text-purple-700 border border-purple-500/25 text-[11px] font-semibold">
      <Smartphone className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
