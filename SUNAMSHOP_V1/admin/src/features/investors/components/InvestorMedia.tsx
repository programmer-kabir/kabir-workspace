import { useEffect, useState } from 'react';
import { Loader2, Sparkles, Upload } from 'lucide-react';
import { API_BASE, getStoredToken } from '../../../lib/api';

export function AuthDocImage({
  investorId,
  docType,
  label,
}: {
  investorId: number;
  docType: 'nid_front' | 'nid_back' | 'investor_photo' | 'slip' | 'signature';
  label: string;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    const token = getStoredToken();

    fetch(`${API_BASE}/investors/doc?investor_id=${investorId}&doc_type=${docType}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed');
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (active) setErr(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [investorId, docType]);

  return (
    <div className="rounded-xl border border-slate-500/15 bg-slate-500/4 p-2 space-y-1.5">
      <div className="text-[11px] font-semibold text-slate-600">{label}</div>
      {err ? (
        <div className="h-28 flex items-center justify-center text-[11px] text-slate-400">
          Failed to load image
        </div>
      ) : !blobUrl ? (
        <div className="h-28 flex items-center justify-center text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" />
        </div>
      ) : (
        <a href={blobUrl} target="_blank" rel="noreferrer" className="block">
          <img
            src={blobUrl}
            alt={label}
            className="w-full h-28 object-contain rounded-lg bg-white border border-slate-500/10"
          />
        </a>
      )}
    </div>
  );
}

export function InvestorAvatar({
  investorId,
  hasPhoto,
  initial,
  name,
  version,
}: {
  investorId: number;
  hasPhoto: boolean;
  initial: string;
  name: string;
  version: number;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    if (!hasPhoto) {
      setBlobUrl(null);
      setErr(false);
      return;
    }
    let active = true;
    let objectUrl: string | null = null;
    setErr(false);
    const token = getStoredToken();

    fetch(`${API_BASE}/investors/doc?investor_id=${investorId}&doc_type=investor_photo&v=${version}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed');
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (active) setErr(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [investorId, hasPhoto, version]);

  if (hasPhoto && blobUrl && !err) {
    return (
      <img
        src={blobUrl}
        alt={name}
        className="w-9 h-9 rounded-lg object-cover object-top border border-slate-500/20 bg-white shrink-0"
      />
    );
  }

  return (
    <span
      className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
        color: 'var(--ss-accent)',
      }}
    >
      {initial}
    </span>
  );
}

export function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-2.5 rounded-xl bg-slate-500/5 border border-slate-500/12">
      <div className="text-[10px] font-medium text-slate-500">{label}</div>
      <div className="font-semibold text-slate-900 mt-0.5 break-words">{value}</div>
    </div>
  );
}

export function FilePick({
  label,
  file,
  onPick,
  onAiScan,
  onAiPassport,
  scanning,
}: {
  label: string;
  file: File | null;
  onPick: (f: File | null) => void;
  onAiScan?: (f: File) => void;
  onAiPassport?: (f: File) => void;
  scanning?: boolean;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[11px] font-semibold text-slate-600">{label}</span>
        <div className="flex items-center gap-1.5">
          {file && onAiPassport && (
            <button
              type="button"
              disabled={scanning}
              onClick={() => onAiPassport(file)}
              className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
            >
              {scanning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
              AI Passport
            </button>
          )}
          {file && onAiScan && (
            <button
              type="button"
              disabled={scanning}
              onClick={() => onAiScan(file)}
              className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100 disabled:opacity-50 cursor-pointer"
            >
              {scanning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
              AI Scan
            </button>
          )}
          {file && (
            <button
              type="button"
              onClick={() => onPick(null)}
              className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 hover:bg-rose-100 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>
      <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-500/30 bg-slate-500/4 hover:bg-slate-500/8 cursor-pointer truncate">
        <Upload className="w-3.5 h-3.5 text-slate-500 shrink-0" />
        <span className="truncate text-slate-700">{file ? file.name : 'Choose JPG / PNG...'}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => onPick(e.target.files?.[0] ?? null)}
        />
      </label>
      {previewUrl && (
        <div className="mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-1">
          <img
            src={previewUrl}
            alt={label}
            className="h-28 w-full rounded-lg object-contain bg-white"
          />
        </div>
      )}
    </div>
  );
}
