import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Award, BadgeCheck, Coins, CreditCard, Download, FileImage, FileText, Landmark, Loader2, ShieldCheck, X } from 'lucide-react';
import { API_BASE, formatDate, formatMoney, getUserToken, userApi } from '../lib/api';
import { formatPayMethod, useLang } from '../lib/i18n';
import { useToast } from '../lib/toast';

interface InvestorPayment {
  id: number;
  amount: number;
  payment_method: string;
  transaction_id: string;
  payment_status: string;
  refund_note?: string | null;
  has_slip?: boolean;
  verified_at?: string | null;
  created_at: string;
}

interface InvestorDividend {
  id: number;
  distribution_id: number;
  start_date: string;
  end_date: string;
  phase: number;
  fixed_pct: number;
  shopper_pct: number;
  shopping_amount: number;
  fixed_amount: number;
  shopper_bonus: number;
  total_amount: number;
  status: string;
  paid_at?: string | null;
  created_at: string;
}

interface InvestorDividendSummary {
  total_earned: number;
  total_paid: number;
  total_pending: number;
  payout_count: number;
  last_payout_at?: string | null;
}

interface InvestorResponse {
  per_slot_amount?: number;
  investor: {
    id: number;
    slot_number: number | null;
    slot_code: string | null;
    full_name: string;
    guardian_name: string;
    phone: string;
    email: string | null;
    address: string;
    status: string;
    reject_reason: string | null;
    per_slot_amount?: number;
    kyc_pending?: boolean;
    nid_number: string | null;
    nominee_name: string | null;
    nominee_relation: string | null;
    nominee_nid_phone: string | null;
    verification_hash: string | null;
    has_nid_front: number;
    has_nid_back: number;
    has_signature: number;
    created_at: string;
    approved_at: string | null;
  } | null;
  payments: InvestorPayment[];
  dividends?: InvestorDividend[];
  dividend_summary?: InvestorDividendSummary;
}

export function InvestorTab() {
  const { t, lang } = useLang();
  const { showToast } = useToast();
  const bn = lang === 'bn';
  const [slipUrl, setSlipUrl] = useState<string | null>(null);
  const [slipLoading, setSlipLoading] = useState(false);
  const [docBusy, setDocBusy] = useState<string | null>(null);

  const downloadInvestorDoc = async (key: string, urlPath: string, filename: string) => {
    setDocBusy(key);
    try {
      const token = getUserToken();
      const res = await fetch(`${API_BASE}${urlPath}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error || errJson?.message || 'Document not available yet.');
      }
      let blob = await res.blob();
      let downloadName = filename;
      const contentType = (res.headers.get('content-type') || blob.type || '').toLowerCase();
      if (contentType.includes('image/svg+xml') && filename.toLowerCase().endsWith('.png')) {
        try {
          const svgUrl = URL.createObjectURL(blob);
          const pngBlob = await new Promise<Blob | null>((resolve) => {
            const img = new Image();
            img.onload = () => {
              const canvas = document.createElement('canvas');
              canvas.width = 1000;
              canvas.height = 600;
              const ctx = canvas.getContext('2d');
              if (!ctx) {
                resolve(null);
                return;
              }
              ctx.drawImage(img, 0, 0, 1000, 600);
              canvas.toBlob((out) => resolve(out), 'image/png');
            };
            img.onerror = () => resolve(null);
            img.src = svgUrl;
          });
          URL.revokeObjectURL(svgUrl);
          if (pngBlob) {
            blob = pngBlob;
          } else {
            downloadName = filename.replace(/\.png$/i, '.svg');
          }
        } catch {
          downloadName = filename.replace(/\.png$/i, '.svg');
        }
      }
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = downloadName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
      showToast(bn ? 'ডকুমেন্ট ডাউনলোড শুরু হয়েছে' : 'Document download started', {
        tone: 'success',
        message: downloadName,
      });
    } catch (err) {
      showToast(bn ? 'ডাউনলোড করা যায়নি' : 'Download failed', {
        tone: 'error',
        message: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setDocBusy(null);
    }
  };

  const { data, isLoading } = useQuery({
    queryKey: ['portal-investor'],
    queryFn: () => userApi<InvestorResponse>('/portal/investor.php'),
  });

  useEffect(() => {
    return () => {
      if (slipUrl) URL.revokeObjectURL(slipUrl);
    };
  }, [slipUrl]);

  const openSlip = async (paymentId: number) => {
    setSlipLoading(true);
    try {
      const token = getUserToken();
      const res = await fetch(`${API_BASE}/portal/investor-doc.php?type=slip&payment_id=${paymentId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Slip not available');
      const blob = await res.blob();
      if (slipUrl) URL.revokeObjectURL(slipUrl);
      setSlipUrl(URL.createObjectURL(blob));
    } catch {
      setSlipUrl(null);
    } finally {
      setSlipLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-3xl bg-slate-200/80" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="h-40 animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-40 animate-pulse rounded-2xl bg-slate-200/70" />
        </div>
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  const inv = data?.investor;
  if (!inv) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <Landmark className="mx-auto mb-2 h-8 w-8 text-slate-400" />
        <p className="text-sm text-slate-600">{t('noInvestorLinked')}</p>
      </div>
    );
  }

  const payments = data?.payments ?? [];
  const dividends = data?.dividends ?? [];
  const divSummary = data?.dividend_summary ?? {
    total_earned: 0,
    total_paid: 0,
    total_pending: 0,
    payout_count: 0,
    last_payout_at: null,
  };
  const shareValue = Number(inv.per_slot_amount ?? data?.per_slot_amount ?? 20000);
  const verifiedTotal = payments
    .filter((p) => p.payment_status === 'verified')
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const pendingTotal = payments
    .filter((p) => p.payment_status === 'pending_verification')
    .reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <div className="space-y-5">
      {/* KYC Pending Warning */}
      {inv.kyc_pending && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <div className="font-bold">{t('kycPendingTitle')}</div>
            <p className="mt-0.5 text-amber-800">{t('kycPendingHint')}</p>
          </div>
        </div>
      )}

      {/* 3D Metallic Digital Member Card Banner */}
      <div className="ss-metal-wrap">
      <div className="ss-metal-card rounded-3xl p-6 text-white sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-indigo-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-12 -left-10 h-40 w-40 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-3 flex items-center gap-3">
              <div className="ss-chip-gold h-7 w-10 rounded-lg border border-amber-200/80" />
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-200">
                SunamShop Investor Member Card
              </div>
            </div>
            <div className="text-2xl font-extrabold tracking-tight">{inv.full_name}</div>
            <div className="mt-1 text-xs text-slate-300">
              {inv.phone} · Slot: <span className="font-mono font-bold text-white">{inv.slot_code || `#${inv.id}`}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${
                inv.status === 'approved'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/20 text-amber-200'
              }`}
            >
              {inv.status}
            </span>
            {inv.verification_hash && (
              <div className="font-mono text-[11px] text-slate-400">
                ID: {inv.verification_hash.slice(0, 12).toUpperCase()}
              </div>
            )}
          </div>
        </div>

        {/* Share Payment Progress */}
        <div className="relative mt-5 grid grid-cols-3 gap-2 border-t border-white/10 pt-4 text-xs">
          <div className="rounded-xl bg-white/8 p-2.5">
            <div className="text-[10px] text-slate-300">{t('shareValue')}</div>
            <div className="mt-0.5 font-extrabold tabular-nums">{formatMoney(shareValue)}</div>
          </div>
          <div className="rounded-xl bg-emerald-500/15 p-2.5">
            <div className="text-[10px] text-emerald-200">{t('verifiedPaid')}</div>
            <div className="mt-0.5 font-extrabold tabular-nums text-emerald-300">
              {formatMoney(verifiedTotal)}
            </div>
          </div>
          <div className="rounded-xl bg-amber-500/15 p-2.5">
            <div className="text-[10px] text-amber-200">{t('pendingVerify')}</div>
            <div className="mt-0.5 font-extrabold tabular-nums text-amber-200">
              {formatMoney(pendingTotal)}
            </div>
          </div>
        </div>
      </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="ss-card-3d rounded-3xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-800">
              <BadgeCheck className="h-4 w-4 text-indigo-600" />
              <span>{t('slotDetails')}</span>
            </div>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-700">
              {inv.status}
            </span>
          </div>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Slot Code</dt>
              <dd className="font-semibold">{inv.slot_code || `#${inv.id}`}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Guardian</dt>
              <dd>{inv.guardian_name || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Address</dt>
              <dd className="text-right">{inv.address || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Joined</dt>
              <dd>{formatDate(inv.created_at)}</dd>
            </div>
          </dl>
        </div>

        <div className="ss-card-3d rounded-3xl p-5">
          <div className="mb-3 flex items-center gap-2 font-bold text-slate-800">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>{t('kycNominee')}</span>
          </div>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">NID Number</dt>
              <dd className="font-mono">{inv.nid_number || 'Pending'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Nominee</dt>
              <dd>{inv.nominee_name || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Relation</dt>
              <dd>{inv.nominee_relation || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Documents</dt>
              <dd className="text-xs font-medium">
                NID: {inv.has_nid_front && inv.has_nid_back ? 'Uploaded' : 'Pending'} · Sig:{' '}
                {inv.has_signature ? 'Uploaded' : 'Pending'}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Official Digital Documents (Bearer Auth Downloads) */}
      {inv.status === 'approved' && (
        <div className="ss-card-3d rounded-3xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-slate-800">
              <FileText className="h-4 w-4 text-indigo-600" />
              <span>{bn ? 'অফিশিয়াল ডকুমেন্ট ডাউনলোড' : 'Official Investor Documents'}</span>
            </div>
            {inv.kyc_pending && (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                {bn ? 'KYC সম্পূর্ণ হলে সব সক্রিয় হবে' : 'Complete KYC to unlock all'}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <button
              type="button"
              disabled={docBusy !== null}
              onClick={() =>
                void downloadInvestorDoc(
                  'card-png',
                  '/documents/card.php?format=png',
                  `Sunamshop-Card-${inv.slot_code || inv.id}.png`
                )
              }
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-center transition hover:border-indigo-300 hover:bg-indigo-50/50 disabled:opacity-50"
            >
              {docBusy === 'card-png' ? (
                <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
              ) : (
                <CreditCard className="h-5 w-5 text-indigo-600" />
              )}
              <span className="text-xs font-bold text-slate-800">{bn ? 'মেম্বারশিপ কার্ড' : 'Member Card'}</span>
              <span className="text-[10px] font-semibold text-slate-400">PNG Image</span>
            </button>

            <button
              type="button"
              disabled={docBusy !== null}
              onClick={() =>
                void downloadInvestorDoc(
                  'card-pdf',
                  '/documents/card.php?format=pdf',
                  `Sunamshop-Card-${inv.slot_code || inv.id}.pdf`
                )
              }
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-center transition hover:border-indigo-300 hover:bg-indigo-50/50 disabled:opacity-50"
            >
              {docBusy === 'card-pdf' ? (
                <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
              ) : (
                <Download className="h-5 w-5 text-indigo-600" />
              )}
              <span className="text-xs font-bold text-slate-800">{bn ? 'কার্ড (PDF)' : 'Card (PDF)'}</span>
              <span className="text-[10px] font-semibold text-slate-400">Print Ready</span>
            </button>

            <button
              type="button"
              disabled={docBusy !== null || Boolean(inv.kyc_pending)}
              onClick={() =>
                void downloadInvestorDoc(
                  'cert',
                  '/documents/certificate.php',
                  `Sunamshop-Certificate-${inv.slot_code || inv.id}.pdf`
                )
              }
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-center transition hover:border-emerald-300 hover:bg-emerald-50/50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {docBusy === 'cert' ? (
                <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
              ) : (
                <Award className="h-5 w-5 text-emerald-600" />
              )}
              <span className="text-xs font-bold text-slate-800">{bn ? 'সার্টিফিকেট' : 'Certificate'}</span>
              <span className="text-[10px] font-semibold text-slate-400">A4 PDF</span>
            </button>

            <button
              type="button"
              disabled={docBusy !== null || Boolean(inv.kyc_pending)}
              onClick={() =>
                void downloadInvestorDoc(
                  'contract',
                  `/documents/contract.php?lang=${lang}`,
                  `Sunamshop-Agreement-${inv.slot_code || inv.id}-${lang}.pdf`
                )
              }
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-center transition hover:border-violet-300 hover:bg-violet-50/50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {docBusy === 'contract' ? (
                <Loader2 className="h-5 w-5 animate-spin text-violet-600" />
              ) : (
                <FileText className="h-5 w-5 text-violet-600" />
              )}
              <span className="text-xs font-bold text-slate-800">{bn ? 'চুক্তিপত্র' : 'Agreement'}</span>
              <span className="text-[10px] font-semibold text-slate-400">{bn ? 'বাংলা PDF' : 'English PDF'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Profit Dividends & Payout History */}
      {inv.status === 'approved' && (
        <div className="ss-card-3d overflow-hidden rounded-3xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <Coins className="h-4 w-4 text-emerald-600" />
              <span>{bn ? 'লভ্যাংশ ও শপার বোনাস হিস্ট্রি' : 'Profit Dividends & Payout History'} ({dividends.length})</span>
            </div>
            {divSummary.last_payout_at && (
              <span className="text-[11px] font-medium text-slate-500">
                {bn ? 'সর্বশেষ পরিশোধ:' : 'Last Paid:'} {formatDate(divSummary.last_payout_at)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 border-b border-slate-100 bg-slate-50/70 p-3 text-xs sm:gap-3 sm:p-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 sm:p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                {bn ? 'মোট অর্জিত লভ্যাংশ' : 'Total Earned'}
              </div>
              <div className="mt-0.5 text-sm font-extrabold tabular-nums text-slate-900 sm:text-base">
                {formatMoney(divSummary.total_earned)}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-2.5 sm:p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                {bn ? 'পরিশোধিত' : 'Paid'}
              </div>
              <div className="mt-0.5 text-sm font-extrabold tabular-nums text-emerald-700 sm:text-base">
                {formatMoney(divSummary.total_paid)}
              </div>
            </div>
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-2.5 sm:p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                {bn ? 'পেন্ডিং' : 'Pending'}
              </div>
              <div className="mt-0.5 text-sm font-extrabold tabular-nums text-amber-800 sm:text-base">
                {formatMoney(divSummary.total_pending)}
              </div>
            </div>
          </div>

          {dividends.length > 0 ? (
            <>
              <div className="divide-y divide-slate-100 md:hidden">
                {dividends.map((d) => {
                  const isPaid = d.status === 'paid';
                  return (
                    <div key={d.id} className="space-y-1.5 p-4 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900">
                            {formatDate(d.start_date)} – {formatDate(d.end_date)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {bn ? `ধাপ ${d.phase}` : `Phase ${d.phase}`} · {bn ? 'কেনাকাটা' : 'Shopping'}: {formatMoney(d.shopping_amount)}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-extrabold tabular-nums text-emerald-700">
                            {formatMoney(d.total_amount)}
                          </div>
                          <span className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${isPaid ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                            {isPaid ? (bn ? 'পরিশোধিত' : 'Paid') : (bn ? 'পেন্ডিং' : 'Pending')}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                        <span>{bn ? 'ফিক্সড' : 'Fixed'}: {formatMoney(d.fixed_amount)} · {bn ? 'বোনাস' : 'Bonus'}: {formatMoney(d.shopper_bonus)}</span>
                        {d.paid_at && <span>{formatDate(d.paid_at)}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">{bn ? 'সময়কাল' : 'Period'}</th>
                      <th className="px-4 py-2.5">{bn ? 'ধাপ' : 'Phase'}</th>
                      <th className="px-4 py-2.5 text-right">{bn ? 'কেনাকাটা' : 'Shopping'}</th>
                      <th className="px-4 py-2.5 text-right">{bn ? 'স্থায়ী অংশ' : 'Fixed Share'}</th>
                      <th className="px-4 py-2.5 text-right">{bn ? 'শপার বোনাস' : 'Shopper Bonus'}</th>
                      <th className="px-4 py-2.5 text-right">{bn ? 'মোট লভ্যাংশ' : 'Total'}</th>
                      <th className="px-4 py-2.5 text-center">{bn ? 'অবস্থা' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {dividends.map((d) => {
                      const isPaid = d.status === 'paid';
                      return (
                        <tr key={d.id}>
                          <td className="px-4 py-2.5 text-xs font-medium text-slate-700 whitespace-nowrap">
                            {formatDate(d.start_date)} – {formatDate(d.end_date)}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-600">
                            {bn ? `ধাপ ${d.phase}` : `Phase ${d.phase}`}
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-600">{formatMoney(d.shopping_amount)}</td>
                          <td className="px-4 py-2.5 text-right text-slate-700">{formatMoney(d.fixed_amount)}</td>
                          <td className="px-4 py-2.5 text-right text-indigo-700">{formatMoney(d.shopper_bonus)}</td>
                          <td className="px-4 py-2.5 text-right font-extrabold text-emerald-700">{formatMoney(d.total_amount)}</td>
                          <td className="px-4 py-2.5 text-center">
                            <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${isPaid ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                              {isPaid ? (bn ? 'পরিশোধিত' : 'Paid') : (bn ? 'পেন্ডিং' : 'Pending')}
                            </span>
                            {d.paid_at && (
                              <div className="mt-0.5 text-[10px] text-slate-400">{formatDate(d.paid_at)}</div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="p-6 text-center text-sm text-slate-500">
              {bn ? 'এখনো কোনো লভ্যাংশ বণ্টন হয়নি।' : 'No profit dividends have been distributed yet.'}
            </div>
          )}
        </div>
      )}

      {/* Investor Payments (Mobile cards + Desktop table) */}
      <div className="ss-card-3d overflow-hidden rounded-3xl">
        <div className="border-b border-slate-100 px-4 py-3.5 text-sm font-bold text-slate-800 sm:px-5">
          {t('investorPaymentsTitle')} ({payments.length})
        </div>
        {payments.length ? (
          <>
            <div className="divide-y divide-slate-100 md:hidden">
              {payments.map((p) => {
                const isReversed = p.payment_status === 'refunded' || p.payment_status === 'rejected' || p.payment_status === 'expired';
                return (
                  <div key={p.id} className={`space-y-2 p-4 text-xs ${isReversed ? 'bg-slate-50/70' : ''}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900">
                          {formatPayMethod(p.payment_method, lang)}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {p.transaction_id}
                        </div>
                        {p.refund_note && (
                          <div className="mt-1 text-[10px] text-rose-600">{p.refund_note}</div>
                        )}
                      </div>
                      <div className="text-right">
                        <div className={`text-sm font-extrabold ${isReversed ? 'text-slate-400 line-through' : 'text-emerald-700'}`}>
                          {formatMoney(p.amount)}
                        </div>
                        <span className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${isReversed ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {p.payment_status.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{formatDate(p.created_at)}</span>
                      {p.has_slip && (
                        <button
                          type="button"
                          onClick={() => void openSlip(p.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700"
                        >
                          <FileImage className="h-3.5 w-3.5" />
                          {t('viewSlip')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Method</th>
                    <th className="px-4 py-2.5">Transaction ID</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-center">Slip</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => {
                    const isReversed = p.payment_status === 'refunded' || p.payment_status === 'rejected' || p.payment_status === 'expired';
                    return (
                      <tr key={p.id} className={isReversed ? 'bg-slate-50/70' : ''}>
                        <td className="px-4 py-2.5 text-slate-600">{formatDate(p.created_at)}</td>
                        <td className="px-4 py-2.5 font-medium">
                          {formatPayMethod(p.payment_method, lang)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs">
                          <div>{p.transaction_id}</div>
                          {p.refund_note && (
                            <div className="font-sans text-[10px] text-rose-600 mt-0.5">{p.refund_note}</div>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${isReversed ? 'bg-rose-100 text-rose-700' : p.payment_status === 'pending_verification' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}`}>
                            {p.payment_status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          {p.has_slip ? (
                            <button
                              type="button"
                              onClick={() => void openSlip(p.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                            >
                              <FileImage className="h-3.5 w-3.5" />
                              {t('viewSlip')}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className={`px-4 py-2.5 text-right font-semibold ${isReversed ? 'text-slate-400 line-through' : 'text-emerald-700'}`}>
                          {formatMoney(p.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="p-6 text-center text-sm text-slate-500">{t('noPaymentsYet')}</div>
        )}
      </div>

      {/* Payment Slip Preview Modal */}
      {(slipUrl || slipLoading) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="text-sm font-bold text-slate-900">{t('paymentSlip')}</div>
              <button
                type="button"
                onClick={() => {
                  if (slipUrl) URL.revokeObjectURL(slipUrl);
                  setSlipUrl(null);
                }}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4 text-center">
              {slipLoading ? (
                <div className="py-12 text-sm text-slate-500">Loading slip...</div>
              ) : slipUrl ? (
                <img
                  src={slipUrl}
                  alt="Payment Slip"
                  className="mx-auto max-h-[65vh] rounded-xl object-contain"
                />
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
