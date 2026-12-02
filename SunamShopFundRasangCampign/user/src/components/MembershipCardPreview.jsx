import { QrCode, ShieldCheck } from 'lucide-react';

export default function MembershipCardPreview({
  slotCode = 'SSM-001',
  fullName = 'ফাউন্ডার ইনভেস্টরের নাম',
  phone = '017XX-XXXXXX',
  isSample = false,
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-brass/50 bg-gradient-to-br from-[#062B23] via-[#051F1A] to-[#031410] p-5 text-white shadow-2xl sm:p-6">
      {/* Subtle geometric corner highlight */}
      <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-emerald-400/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-12 -left-12 h-36 w-36 rounded-full bg-brass/10 blur-2xl" />

      <div className="relative flex items-start justify-between gap-3 border-b border-brass/30 pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-brass-light" />
            <span className="font-mono text-xs font-bold tracking-wider text-white">
              SUNAMSHOP.COM
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-brass-light/90">
            Supplylink Bangladesh Ltd. • Founder Card
          </p>
        </div>

        <span className="rounded-md border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
          আজীবন ৫% ছাড়
        </span>
      </div>

      <div className="relative mt-4 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] text-emerald-200/70">ফাউন্ডার স্লট আইডি</p>
          <p className="font-mono text-2xl font-bold tracking-tight text-brass-light sm:text-3xl">
            {slotCode}
          </p>

          <p className="mt-3 text-[11px] text-emerald-200/70">সদস্যের নাম</p>
          <p className="truncate text-base font-bold text-white">{fullName}</p>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-emerald-100/80">
            <span>বিনিয়োগ: ৳ ২০,০০০</span>
            <span className="text-emerald-400">•</span>
            <span className="font-mono">{phone}</span>
          </div>
        </div>

        <div className="shrink-0 rounded-xl bg-white p-2 text-center shadow-md">
          <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-900">
            <QrCode className="h-12 w-12 stroke-[1.6]" />
          </div>
          <p className="mt-1 font-mono text-[9px] font-bold tracking-wider text-slate-800">
            {isSample ? 'SAMPLE QR' : 'SCAN VERIFY'}
          </p>
        </div>
      </div>
    </div>
  );
}
