import { useState } from 'react';
import { QrCode, ShieldCheck, Sparkles } from 'lucide-react';

export default function MembershipCardPreview({
  slotCode = 'SSM-001',
  fullName = 'ফাউন্ডার ইনভেস্টরের নাম',
  phone = '017XX-XXXXXX',
  isSample = false,
  qrUrl = '',
  brandTitle = 'SUNAMSHOP',
  companyName = 'Supplylink Bangladesh Ltd.',
  discountBadge = 'আজীবন ২% ছাড়',
  shareLabel = 'শেয়ার: ৳ ২০,০০০',
  qrLabel = '',
}) {
  const [qrFailed, setQrFailed] = useState(false);
  const showRealQr = Boolean(qrUrl) && !isSample && !qrFailed;
  return (
    <div className="relative overflow-hidden rounded-2xl border border-brass/55 bg-gradient-to-br from-[#06241D] via-[#0B3329] to-[#041813] p-5 text-white shadow-[0_24px_50px_-14px_rgba(6,36,29,0.42)] sm:p-6">
      {/* Subtle Architectural Gold & Emerald Radial Sheens */}
      <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-brass/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 -left-16 h-40 w-40 rounded-full bg-emerald-400/15 blur-3xl" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brass-light/80 to-transparent" />

      <div className="relative flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-brass-light" />
            <span className="font-mono text-xs font-bold tracking-widest text-white">
              {brandTitle}
            </span>
          </div>
          <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium tracking-wide text-emerald-100/80">
            <Sparkles className="h-3 w-3 text-brass-light" />
            <span>{companyName}</span>
          </p>
        </div>

        <span className="shrink-0 rounded-full border border-brass-light/40 bg-brass/20 px-3 py-1 text-[11px] font-bold text-brass-light">
          {discountBadge}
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

          <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-emerald-100/85">
            <span className="rounded-md border border-white/10 bg-white/10 px-2 py-0.5 font-medium">
              {shareLabel}
            </span>
            <span className="font-mono text-emerald-100/80">{phone}</span>
          </div>
        </div>

        <div className="shrink-0 rounded-2xl bg-white p-2 text-center shadow-lg ring-1 ring-brass/35">
          {showRealQr ? (
            <div className="flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center overflow-hidden rounded-xl bg-white p-1">
              <img
                src={qrUrl}
                alt={`QR Code for ${slotCode}`}
                onError={() => setQrFailed(true)}
                className="h-full w-full object-contain"
              />
            </div>
          ) : (
            <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#06241D]">
              <QrCode className="h-12 w-12 stroke-[1.6]" />
            </div>
          )}
          <p className="mt-1 font-mono text-[9px] font-bold tracking-wider text-[#06241D]">
            {qrLabel || (isSample ? 'SAMPLE QR' : 'SCAN VERIFY')}
          </p>
        </div>
      </div>
    </div>
  );
}
