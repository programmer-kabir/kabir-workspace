import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Phone,
  Printer,
  Receipt,
  Users,
  Wallet,
} from 'lucide-react';
import { API_ORIGIN } from '../../../lib/api';
import { formatBDT } from '../../../lib/formatters';
import type { ContactRow } from '../ContactsListPage';
import type { ContactLedgerSummary } from './contactViewTypes';

interface ContactViewHeaderAndKpisProps {
  isBn: boolean;
  contact: ContactRow;
  isSupplier: boolean;
  ledger: ContactLedgerSummary;
  onBack: () => void;
}

export function ContactViewHeaderAndKpis({
  isBn,
  contact: c,
  isSupplier,
  ledger,
  onBack,
}: ContactViewHeaderAndKpisProps) {
  const initial = (c.name || c.first_name || '?').trim().charAt(0).toUpperCase();
  const hasDue = Number(ledger.balance_due) > 0.009;

  const rec = c as unknown as Record<string, unknown>;
  let imgPath = typeof rec.image === 'string' ? rec.image : '';
  if (!imgPath) {
    try {
      const rawCf = rec.custom_fields_json;
      const cf = typeof rawCf === 'string' ? JSON.parse(rawCf) : rawCf;
      if (cf && typeof cf === 'object' && typeof (cf as Record<string, unknown>).image === 'string') {
        imgPath = (cf as Record<string, unknown>).image as string;
      }
    } catch {
      imgPath = '';
    }
  }

  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          {imgPath ? (
            <img
              src={imgPath.startsWith('http') ? imgPath : `${API_ORIGIN}/${imgPath.replace(/^\/+/, '')}`}
              alt={c.name}
              className="w-12 h-12 rounded-2xl object-cover shrink-0 shadow-xs border border-slate-300"
            />
          ) : (
            <div
              style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-base font-extrabold shrink-0 shadow-xs"
            >
              {initial}
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">{c.name}</h1>
              <code className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px] font-bold">
                {c.contact_id}
              </code>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                  isSupplier
                    ? 'bg-amber-500/12 text-amber-700 border-amber-500/20'
                    : 'bg-sky-500/12 text-sky-700 border-sky-500/20'
                }`}
              >
                {c.type}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs opacity-65 mt-0.5 ss-num">
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3 h-3" /> {c.mobile || (isBn ? 'ফোন নেই' : 'No phone')}
              </span>
              {c.supplier_business_name && (
                <span className="inline-flex items-center gap-1">
                  <Building2 className="w-3 h-3" /> {c.supplier_business_name}
                </span>
              )}
              {c.customer_group_name && (
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3 h-3" /> {c.customer_group_name}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isBn ? 'প্রিন্ট' : 'Print'}</span>
          </button>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isBn ? 'ফিরে যান' : 'Back'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'ওপেনিং ব্যালেন্স' : 'Opening Balance'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(ledger.opening_balance)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-500/10 opacity-75 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ইনভয়েস / বিল' : 'Total Invoiced'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(ledger.total_invoiced)}</p>
            {Number(ledger.total_returns ?? 0) > 0 && (
              <p className="text-[11px] opacity-55 mt-0.5 ss-num">
                {isBn ? 'ফেরত:' : 'Returns:'} {formatBDT(Number(ledger.total_returns))}
              </p>
            )}
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট পরিশোধ' : 'Total Paid'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">{formatBDT(ledger.total_paid)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div
          className={`bg-white rounded-2xl border p-4 shadow-2xs flex items-center justify-between gap-3 ${
            hasDue ? 'border-rose-500/25' : 'border-emerald-500/25'
          }`}
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'নিট বাকি (Balance Due)' : 'Balance Due'}
            </p>
            <p className={`text-xl font-bold mt-1 ss-num ${hasDue ? 'text-rose-600' : 'text-emerald-600'}`}>
              {formatBDT(ledger.balance_due)}
            </p>
          </div>
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              hasDue ? 'bg-rose-500/12 text-rose-600' : 'bg-emerald-500/12 text-emerald-600'
            }`}
          >
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>
    </>
  );
}
