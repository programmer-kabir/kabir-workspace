import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  HardDrive,
  Landmark,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Scale,
  ShieldCheck,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { API_BASE, apiRequest, getStoredToken } from '../../lib/api';
import { usePermission } from '../../lib/permissions';
import { Modal } from '../../components/ui/Modal';

interface AgreementMeta {
  exists: boolean;
  filename: string;
  size_bytes: number;
  updated_at: string | null;
  mime_type: string | null;
  can_manage: boolean;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i += 1;
  }
  return `${val.toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

function formatUpdatedAt(raw: string | null | undefined, isBn: boolean): string {
  if (!raw) return '—';
  const d = new Date(raw.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString(isBn ? 'bn-BD' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function CompanyAgreementPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();
  const hasManagePerm = usePermission('agreement.manage');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [pdfVersion, setPdfVersion] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [showSummary, setShowSummary] = useState(true);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const {
    data: meta,
    isLoading: metaLoading,
    isError: metaIsError,
    error: metaError,
    refetch: refetchMeta,
    isFetching: metaFetching,
  } = useQuery({
    queryKey: ['admin-company-agreement-meta'],
    queryFn: () => apiRequest<AgreementMeta>('/investors/agreement.php?mode=meta'),
    retry: 0,
  });

  const canManage = hasManagePerm || Boolean(meta?.can_manage);

  useEffect(() => {
    if (!meta?.exists) {
      setPdfUrl(null);
      setPdfError(null);
      return;
    }

    let active = true;
    let objectUrl: string | null = null;
    setPdfLoading(true);
    setPdfError(null);

    const token = getStoredToken();
    fetch(`${API_BASE}/investors/agreement.php?mode=view&v=${pdfVersion}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(async (res) => {
        if (!res.ok) {
          const payload = await res.json().catch(() => ({}));
          throw new Error(payload?.message ?? `Failed to load PDF (${res.status})`);
        }
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setPdfUrl(objectUrl);
      })
      .catch((err) => {
        if (!active) return;
        setPdfError(err instanceof Error ? err.message : 'Failed to load PDF.');
      })
      .finally(() => {
        if (active) setPdfLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [meta?.exists, meta?.updated_at, pdfVersion]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append('agreement_pdf', file);
      return apiRequest<AgreementMeta & { message: string }>('/investors/agreement.php', {
        method: 'POST',
        body: fd,
      });
    },
    onSuccess: (res) => {
      setMsg({ type: 'ok', text: res.message });
      setPendingFile(null);
      setUploadModalOpen(false);
      setPdfVersion((v) => v + 1);
      void qc.invalidateQueries({ queryKey: ['admin-company-agreement-meta'] });
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    onError: (err) => {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Upload failed.' });
    },
  });

  const acceptPickedFile = (file: File | null | undefined) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setMsg({
        type: 'err',
        text: isBn ? 'শুধুমাত্র PDF (.pdf) ফাইল আপলোড করা যাবে।' : 'Only PDF (.pdf) files are allowed.',
      });
      return;
    }
    setMsg(null);
    setPendingFile(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    acceptPickedFile(e.target.files?.[0]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    acceptPickedFile(e.dataTransfer.files?.[0]);
  };

  const handleDownload = async () => {
    setDownloading(true);
    setMsg(null);
    try {
      const token = getStoredToken();
      const res = await fetch(`${API_BASE}/investors/agreement.php?mode=download&v=${Date.now()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload?.message ?? `Download failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'SUNAMSHOP-Company-Agreement.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Download failed.' });
    } finally {
      setDownloading(false);
    }
  };

  const policyCards = [
    {
      icon: Landmark,
      accent: 'text-indigo-600 bg-indigo-50 ring-indigo-200/70',
      label: isBn ? 'মোট মূলধন ও স্লট' : 'Project Fund & Slots',
      value: isBn ? '৳ ২০,০০,০০০' : 'BDT 20,00,000',
      sub: isBn ? '১০০টি স্লট × ৳ ২০,০০০ (১ NID = ১ স্লট)' : '100 slots × ৳ 20,000 (1 NID = 1 slot)',
    },
    {
      icon: TrendingUp,
      accent: 'text-emerald-600 bg-emerald-50 ring-emerald-200/70',
      label: isBn ? 'ধাপ ১ — মূলধন সুরক্ষা (৮০:২০)' : 'Phase 1 — Protection (80:20)',
      value: isBn ? '৫০% + ৩০% / ২০%' : '50% + 30% / 20%',
      sub: isBn ? 'মোট ৳ ২০ লক্ষ প্রাপ্তি পর্যন্ত' : 'Until ৳ 20L distributed to slots',
    },
    {
      icon: Scale,
      accent: 'text-sky-600 bg-sky-50 ring-sky-200/70',
      label: isBn ? 'ধাপ ২ — স্থায়ী বণ্টন (৬০:৪০)' : 'Phase 2 — Permanent (60:40)',
      value: isBn ? '৫০% + ১০% / ৪০%' : '50% + 10% / 40%',
      sub: isBn ? 'স্থায়ী ০.৫%/স্লট + শপার বোনাস' : '0.5%/slot fixed + shopper bonus',
    },
    {
      icon: Lock,
      accent: 'text-amber-600 bg-amber-50 ring-amber-200/70',
      label: isBn ? 'লক-ইন ও প্রত্যাহার' : 'Lock-In & Exit Policy',
      value: isBn ? '২৪ মাস লক-ইন' : '24-Month Lock-In',
      sub: isBn ? '৬০ দিন আগে লিখিত নোটিশ (৳ ৫০০ ফি)' : '60-day written notice (৳ 500 fee)',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Executive Header Card */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-600 via-sky-500 to-emerald-500" />
        <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-slate-900 text-white shadow-sm ring-1 ring-indigo-500/20">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900">
                  {isBn ? 'কোম্পানি চুক্তিপত্র ও পলিসি' : 'Company Agreement & Policy'}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-700 ring-1 ring-emerald-200/80">
                  <ShieldCheck className="h-3 w-3" />
                  {isBn ? 'প্রাইভেট ও সুরক্ষিত' : 'Protected Vault'}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-slate-500">
                <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                  <FileText className="h-3.5 w-3.5 text-slate-400" />
                  {meta?.filename ?? 'company-agreement.pdf'}
                </span>
                {meta?.exists && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="inline-flex items-center gap-1 ss-num">
                      <HardDrive className="h-3.5 w-3.5 text-slate-400" />
                      {formatBytes(meta.size_bytes)}
                    </span>
                    <span className="text-slate-300">•</span>
                    <span className="inline-flex items-center gap-1 ss-num">
                      <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                      {formatUpdatedAt(meta.updated_at, isBn)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPdfVersion((v) => v + 1);
                void refetchMeta();
              }}
              title={isBn ? 'রিফ্রেশ' : 'Refresh'}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${metaFetching || pdfLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSummary((s) => !s)}
              title={isBn ? 'পলিসি সামারি টগল' : 'Toggle Policy Summary'}
              className="hidden xl:inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
            >
              {showSummary ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
              <span>{showSummary ? (isBn ? 'সামারি লুকান' : 'Hide Summary') : isBn ? 'সামারি দেখান' : 'Show Summary'}</span>
            </button>

            {meta?.exists && pdfUrl && (
              <a
                href={pdfUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {isBn ? 'নতুন ট্যাব' : 'Open'}
              </a>
            )}

            {meta?.exists && (
              <button
                type="button"
                disabled={downloading}
                onClick={() => void handleDownload()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                {isBn ? 'ডাউনলোড' : 'Download'}
              </button>
            )}

            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setPendingFile(null);
                  setUploadModalOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                {meta?.exists ? (isBn ? 'রিপ্লেস PDF' : 'Replace PDF') : isBn ? 'আপলোড PDF' : 'Upload PDF'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Feedback Alerts */}
      {metaIsError && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          <div className="min-w-0 flex-1">
            <div className="font-bold">
              {isBn ? 'চুক্তিপত্রের তথ্য লোড করা যায়নি।' : 'Failed to load agreement metadata.'}
            </div>
            <div className="mt-0.5 font-mono text-[11px] break-all text-rose-700">
              {metaError instanceof Error ? metaError.message : 'Unknown error'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refetchMeta()}
            className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
          >
            {isBn ? 'আবার চেষ্টা' : 'Retry'}
          </button>
        </div>
      )}

      {msg && (
        <div
          className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
            msg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <span className="flex items-center gap-2">
            {msg.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
            )}
            {msg.text}
          </span>
          <button
            type="button"
            onClick={() => setMsg(null)}
            className="rounded-lg p-1 hover:bg-black/5 cursor-pointer"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Reader + Collapsible Quick Summary */}
      <div className={`grid grid-cols-1 gap-4 ${showSummary ? 'xl:grid-cols-[minmax(0,1fr)_300px]' : ''}`}>
        {/* PDF Viewer Card */}
        <div
          className={
            fullscreen
              ? 'fixed inset-0 z-50 flex flex-col bg-slate-950'
              : 'flex flex-col overflow-hidden rounded-2xl border border-slate-800/15 bg-slate-900 shadow-sm'
          }
        >
          {/* Sleek Viewer Chrome */}
          <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-slate-900 px-4 py-2.5 text-xs text-slate-200">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
              <span className="font-bold truncate">
                {isBn ? 'অফিশিয়াল বিনিয়োগ ও মুনাফা অংশীদারিত্ব চুক্তিপত্র' : 'Official Investment & Profit Partnership Agreement'}
              </span>
              <span className="hidden sm:inline rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-300 ss-num">
                SLBL/SUNAM/2026
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {meta?.exists && (
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-100 hover:bg-white/20 cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  <span className="hidden sm:inline">{isBn ? 'সেভ' : 'Save'}</span>
                </button>
              )}
              {pdfUrl && (
                <button
                  type="button"
                  onClick={() => setFullscreen((f) => !f)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-100 hover:bg-white/20 cursor-pointer"
                >
                  {fullscreen ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
                  <span className="hidden sm:inline">
                    {fullscreen ? (isBn ? 'বন্ধ' : 'Exit') : isBn ? 'ফুলস্ক্রিন' : 'Fullscreen'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Viewer Body */}
          {metaLoading || pdfLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 bg-slate-900 py-28 text-xs text-slate-300">
              <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
              <span>{isBn ? 'সুরক্ষিত স্টোরেজ থেকে চুক্তিপত্র লোড হচ্ছে...' : 'Loading secured agreement PDF...'}</span>
            </div>
          ) : !meta?.exists && !metaIsError ? (
            <div className="flex flex-col items-center justify-center gap-3 bg-white px-6 py-20 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <FileText className="h-7 w-7" />
              </div>
              <div className="text-sm font-bold text-slate-800">
                {isBn ? 'সার্ভারে এখনো কোনো চুক্তিপত্র PDF পাওয়া যায়নি' : 'No agreement PDF found on server'}
              </div>
              <p className="max-w-md text-xs text-slate-500">
                {isBn
                  ? '"আপলোড PDF" বাটনে ক্লিক করে আপলোড করুন অথবা সার্ভারে private_storage/agreements/company-agreement.pdf পাথে রাখুন।'
                  : 'Click "Upload PDF" above or place the file at private_storage/agreements/company-agreement.pdf.'}
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    setPendingFile(null);
                    setUploadModalOpen(true);
                  }}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {isBn ? 'প্রথম PDF আপলোড করুন' : 'Upload Agreement PDF'}
                </button>
              )}
            </div>
          ) : pdfError ? (
            <div className="bg-rose-50 p-8 text-center text-xs text-rose-700">
              <AlertTriangle className="mx-auto mb-2 h-6 w-6 text-rose-500" />
              <div className="font-semibold">{pdfError}</div>
            </div>
          ) : pdfUrl ? (
            <iframe
              src={pdfUrl}
              title="Company Agreement PDF"
              className={`w-full border-0 bg-slate-800 ${fullscreen ? 'flex-1' : 'h-[78vh] min-h-[620px]'}`}
            />
          ) : null}

          {!fullscreen && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-slate-900 px-4 py-2 text-[11px] text-slate-400">
              <span>
                {isBn
                  ? 'মোবাইলে প্রিভিউ না দেখালে উপরের "নতুন ট্যাব" বা "ডাউনলোড" বাটন ব্যবহার করুন।'
                  : 'On mobile browsers, use "Open" or "Download" above if inline preview is unavailable.'}
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-400/90 font-medium">
                <ShieldCheck className="h-3 w-3" />
                {isBn ? 'অথরাইজড সেশন' : 'Authorized Session'}
              </span>
            </div>
          )}
        </div>

        {/* Right Policy Quick-Facts Rail */}
        {showSummary && (
          <aside className="space-y-3">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  {isBn ? 'চুক্তির মূল সারসংক্ষেপ' : 'Key Policy Highlights'}
                </h2>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                  {isBn ? '১৫ ধারা' : '15 Clauses'}
                </span>
              </div>

              <div className="space-y-2.5">
                {policyCards.map((c) => {
                  const Icon = c.icon;
                  return (
                    <div
                      key={c.label}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition hover:border-slate-200 hover:bg-white"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ${c.accent}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10.5px] font-semibold text-slate-500">{c.label}</div>
                          <div className="mt-0.5 text-sm font-extrabold text-slate-900 ss-num">{c.value}</div>
                          <div className="mt-0.5 text-[10.5px] leading-snug text-slate-500">{c.sub}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-br from-slate-900 to-indigo-950 p-4 text-xs text-slate-200 shadow-xs">
              <div className="flex items-center gap-2 font-bold text-white">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                {isBn ? 'অ্যাক্সেস ও নিরাপত্তা' : 'Access & Security'}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                {isBn
                  ? 'এই ফাইলটি public ওয়েব রুটের বাইরে সংরক্ষিত। স্টাফ রোলে নিচের permission দিয়ে নিয়ন্ত্রণ করুন:'
                  : 'Stored outside public webroot. Control staff access from Roles & Permissions:'}
              </p>
              <div className="mt-2.5 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between rounded-lg bg-white/10 px-2.5 py-1.5">
                  <code className="font-mono text-emerald-300">agreement.view</code>
                  <span className="text-slate-300">{isBn ? 'পড়া ও ডাউনলোড' : 'View & Save'}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-white/10 px-2.5 py-1.5">
                  <code className="font-mono text-sky-300">agreement.manage</code>
                  <span className="text-slate-300">{isBn ? 'আপলোড / রিপ্লেস' : 'Upload / Replace'}</span>
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Upload / Replace PDF Modal */}
      <Modal
        open={uploadModalOpen}
        title={
          meta?.exists
            ? isBn
              ? 'নতুন PDF দিয়ে চুক্তিপত্র রিপ্লেস করুন'
              : 'Replace Company Agreement PDF'
            : isBn
              ? 'চুক্তিপত্র PDF আপলোড করুন'
              : 'Upload Company Agreement PDF'
        }
        onClose={() => {
          if (uploadMutation.isPending) return;
          setUploadModalOpen(false);
          setPendingFile(null);
        }}
        maxWidth="max-w-lg"
      >
        <div className="space-y-4 text-xs">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={handleFileChange}
          />
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition cursor-pointer ${
              dragActive
                ? 'border-indigo-500 bg-indigo-50'
                : 'border-slate-300 bg-slate-50/70 hover:border-indigo-400 hover:bg-indigo-50/40'
            }`}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
              <Upload className="h-6 w-6" />
            </div>
            <div className="font-bold text-slate-800">
              {pendingFile
                ? pendingFile.name
                : isBn
                  ? 'এখানে PDF ড্র্যাগ করুন অথবা ক্লিক করে বাছাই করুন'
                  : 'Drag & drop your PDF here, or click to browse'}
            </div>
            <div className="text-[11px] text-slate-500 ss-num">
              {pendingFile
                ? `${formatBytes(pendingFile.size)} • PDF`
                : isBn
                  ? 'শুধুমাত্র .pdf ফাইল • সর্বোচ্চ ২০ MB'
                  : 'PDF files only • Maximum 20 MB'}
            </div>
          </div>

          {meta?.exists && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                {isBn
                  ? 'আপলোড করলে সার্ভারে থাকা বর্তমান company-agreement.pdf ফাইলটি নতুন ফাইল দিয়ে প্রতিস্থাপিত হবে।'
                  : 'Uploading will overwrite the current company-agreement.pdf stored on the server.'}
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={uploadMutation.isPending}
              onClick={() => {
                setUploadModalOpen(false);
                setPendingFile(null);
              }}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={!pendingFile || uploadMutation.isPending}
              onClick={() => pendingFile && uploadMutation.mutate(pendingFile)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {uploadMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              {meta?.exists
                ? isBn
                  ? 'নিশ্চিত করে রিপ্লেস করুন'
                  : 'Confirm & Replace'
                : isBn
                  ? 'আপলোড করুন'
                  : 'Upload PDF'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
