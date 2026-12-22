import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Loader2,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Wrench,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';

export function StockRepairPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ checked: number; repaired: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const runRepair = async () => {
    setRunning(true);
    setErr(null);
    setResult(null);
    try {
      const res = await apiRequest<{ checked: number; repaired: number }>('/stock/repair', {
        method: 'POST',
      });
      setResult(res);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Stock repair failed.');
    } finally {
      setRunning(false);
    }
  };

  const ledgerSources = [
    {
      icon: ShoppingBag,
      color: 'bg-amber-500/12 text-amber-600',
      title: isBn ? 'ক্রয় ও ওপেনিং স্টক (+)' : 'Purchases & Opening Stock (+)',
      desc: isBn ? 'গৃহীত ক্রয় চালান ও প্রাথমিক স্টক এন্ট্রি' : 'Received purchase invoices and opening stock',
    },
    {
      icon: RotateCcw,
      color: 'bg-rose-500/12 text-rose-600',
      title: isBn ? 'ক্রয় ফেরত (-)' : 'Purchase Returns (-)',
      desc: isBn ? 'সাপ্লায়ারকে ফেরত দেওয়া পণ্যের হিসাব' : 'Stock returned back to suppliers',
    },
    {
      icon: ArrowLeftRight,
      color: 'bg-indigo-500/12 text-indigo-600',
      title: isBn ? 'স্টক ট্রান্সফার (+/-)' : 'Stock Transfers (+/-)',
      desc: isBn ? 'শাখাগুলোর মধ্যে সম্পন্ন হওয়া স্থানান্তর' : 'Completed inter-branch stock transfers',
    },
    {
      icon: SlidersHorizontal,
      color: 'bg-sky-500/12 text-sky-600',
      title: isBn ? 'স্টক অ্যাডজাস্টমেন্ট (+/-)' : 'Stock Adjustments (+/-)',
      desc: isBn ? 'ড্যামেজ, মেয়াদোত্তীর্ণ ও ম্যানুয়াল সমন্বয়' : 'Damage, expiry & manual count corrections',
    },
    {
      icon: ShoppingCart,
      color: 'bg-emerald-500/12 text-emerald-600',
      title: isBn ? 'বিক্রয় ও বিক্রয় ফেরত (- / +)' : 'Sales & Sell Returns (- / +)',
      desc: isBn ? 'ফাইনাল POS/বিক্রয় ইনভয়েস ও কাস্টমার রিটার্ন' : 'Finalized sales, POS bills & customer returns',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-600 border border-sky-500/20 flex items-center justify-center shrink-0">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'স্টক রিপেয়ার ও লেজার সিঙ্ক (Stock Repair)' : 'Stock Repair & Ledger Audit'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'সকল ক্রয়, বিক্রয়, ফেরত, ট্রান্সফার ও অ্যাডজাস্টমেন্ট থেকে লাইভ স্টক পুনর্গণনা ও সিঙ্ক করুন'
                : 'Recalculate and verify true inventory parity across all transaction ledgers'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={running}
          onClick={() => void runRepair()}
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl hover:brightness-110 disabled:opacity-50 text-xs font-bold shadow-xs transition-all cursor-pointer"
        >
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wrench className="w-4 h-4" />}
          <span>
            {running
              ? isBn
                ? 'স্ক্যান ও রিপেয়ার চলছে...'
                : 'Scanning & Repairing...'
              : isBn
                ? 'স্টক রিপেয়ার চালু করুন'
                : 'Run Stock Repair'}
          </span>
        </button>
      </div>

      {/* 2-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Action & Scan Result Card */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold">
                {isBn ? 'অন-ডিমান্ড স্টক সিঙ্ক ইঞ্জিন' : 'On-Demand Stock Reconciliation'}
              </h2>
              <p className="text-xs opacity-65 mt-1 leading-relaxed">
                {isBn
                  ? 'শুধু এই পেজ থেকে বাটনে ক্লিক করলে স্ক্যান চলবে; ব্যাকগ্রাউন্ডে কোনো লোড তৈরি করবে না। প্রতিটি SKU ও শাখার ক্রয়, ফেরত, ট্রান্সফার, অ্যাডজাস্টমেন্ট এবং বিক্রয় লেজার মিলিয়ে আসল স্টক সিঙ্ক করা হবে।'
                  : 'Runs only when manually triggered—zero background overhead. Recomputes exact stock for every SKU across each location by replaying purchases, returns, transfers, adjustments, and finalized sales.'}
              </p>
            </div>
          </div>

          {err && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{err}</span>
            </div>
          )}

          {result ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {isBn
                    ? `স্ক্যান সম্পন্ন: ${result.checked}টি SKU-শাখা রেকর্ড যাচাই করা হয়েছে এবং ${result.repaired}টি গরমিল ঠিক করা হয়েছে।`
                    : `Audit complete: Checked ${result.checked} SKU-location records and repaired ${result.repaired} mismatch(es).`}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-500/6 border border-slate-500/12 p-3.5">
                  <p className="text-[11px] uppercase font-semibold opacity-55">
                    {isBn ? 'যাচাইকৃত রেকর্ড' : 'Records Checked'}
                  </p>
                  <p className="text-xl font-bold mt-1 ss-num">{result.checked}</p>
                </div>
                <div className="rounded-xl bg-slate-500/6 border border-slate-500/12 p-3.5">
                  <p className="text-[11px] uppercase font-semibold opacity-55">
                    {isBn ? 'সমাধানকৃত গরমিল' : 'Repaired'}
                  </p>
                  <p className="text-xl font-bold mt-1 ss-num text-amber-600">{result.repaired}</p>
                </div>
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3.5">
                  <p className="text-[11px] uppercase font-semibold text-emerald-700 opacity-80">
                    {isBn ? 'অবস্থা' : 'Parity Status'}
                  </p>
                  <p className="text-sm font-bold mt-1.5 text-emerald-700">
                    {isBn ? '১০০% সিঙ্কড' : '100% Synced'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-500/25 bg-slate-500/[0.03] p-6 text-center space-y-2">
              <p className="text-xs font-semibold opacity-75">
                {isBn ? 'স্ক্যান শুরু করতে প্রস্তুত' : 'Ready to audit inventory ledgers'}
              </p>
              <p className="text-[11px] opacity-55">
                {isBn
                  ? 'নিচের বাটনে ক্লিক করে সব শাখার স্টক মিলিয়ে নিন'
                  : 'Click the button below to verify and repair stock balances'}
              </p>
            </div>
          )}

          <div className="pt-1">
            <button
              type="button"
              disabled={running}
              onClick={() => void runRepair()}
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-50 text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              {running ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Wrench className="w-4 h-4" />
              )}
              <span>
                {running
                  ? isBn
                    ? 'স্ক্যান ও রিপেয়ার চলছে...'
                    : 'Scanning & Repairing...'
                  : isBn
                    ? 'Activate Stock Repair for this business'
                    : 'Activate Stock Repair for this business'}
              </span>
            </button>
          </div>
        </div>

        {/* Right: Ledger Sources Checklist */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-3.5">
          <div>
            <h2 className="text-sm font-bold">
              {isBn ? 'যেসব লেজার যাচাই করা হয়' : 'Audited Ledger Sources'}
            </h2>
            <p className="text-[11px] opacity-55">
              {isBn
                ? 'এই ৫টি উৎস থেকে নিট স্টক গণনা করা হয়'
                : 'Net stock is computed from these 5 transaction streams'}
            </p>
          </div>

          <div className="space-y-2.5">
            {ledgerSources.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 p-3 rounded-xl bg-slate-500/[0.04] border border-slate-500/10"
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${item.color}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold">{item.title}</p>
                    <p className="text-[11px] opacity-60 mt-0.5">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
