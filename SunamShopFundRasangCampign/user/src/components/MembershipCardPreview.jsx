import { QrCode, ShieldCheck, Sparkles } from 'lucide-react';

export default function MembershipCardPreview({
  slotCode = 'SSM-001',
  fullName = 'ফাউন্ডার ইনভেস্টরের নাম',
  phone = '017XX-XXXXXX',
  isSample = false,
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-brass/50 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 p-5 text-white shadow-[0_20px_45px_-15px_rgba(15,23,42,0.35)] sm:p-6">
      <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-amber-400/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-14 -left-14 h-36 w-36 rounded-full bg-sky-400/10 blur-3xl" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brass-light/60 to-transparent" />

      <div className="relative flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-brass-light" />
            <span className="font-mono text-xs font-bold tracking-widest text-white">
              SUNAMSHOP.COM
            </span>
          </div>
          <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium tracking-wide text-brass-light/90">
            <Sparkles className="h-3 w-3" />
            <span>Powered by Supplylink Bangladesh Ltd.</span>
          </p>
        </div>

        <span className="rounded-full border border-amber-400/35 bg-amber-400/15 px-3 py-1 text-[11px] font-bold text-brass-light">
          আজীবন ৫% ছাড়
        </span>
      </div>

      <div className="relative mt-4 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] text-slate-400">ফাউন্ডার স্লট আইডি</p>
          <p className="font-mono text-2xl font-bold tracking-tight text-brass-light sm:text-3xl">
            {slotCode}
          </p>

          <p className="mt-3 text-[11px] text-slate-400">সদস্যের নাম</p>
          <p className="truncate text-base font-bold text-white">{fullName}</p>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300">
            <span className="rounded-md bg-white/10 px-2 py-0.5 font-medium">বিনিয়োগ: ৳ ২০,০০০</span>
            <span className="font-mono text-slate-300">{phone}</span>
          </div>
        </div>

        <div className="shrink-0 rounded-2xl bg-white p-2.5 text-center shadow-lg ring-1 ring-brass/30">
          <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-900">
            <QrCode className="h-12 w-12 stroke-[1.6]" />
          </div>
          <p className="mt-1.5 font-mono text-[9px] font-bold tracking-wider text-slate-800">
            {isSample ? 'SAMPLE QR' : 'SCAN VERIFY'}
          </p>
        </div>
      </div>
    </div>
  );
}
