import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import { API_BASE, apiRequest, getStoredToken } from '../../lib/api';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CsvImportPanel({
  title,
  subtitle,
  endpoint,
  templateFilename,
  instructions,
  onSuccess,
}: {
  title: string;
  subtitle: string;
  endpoint: string;
  templateFilename: string;
  instructions: { col: string; required?: boolean; note: string }[];
  onSuccess?: () => void;
}) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const requiredCount = instructions.filter((i) => i.required).length;
  const optionalCount = instructions.length - requiredCount;

  const handleDownloadTemplate = async () => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}${endpoint}?template=1`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = templateFilename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePickFile = (picked: File | null) => {
    setError(null);
    setResult(null);
    setFile(picked);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    if (dropped) handlePickFile(dropped);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError(isBn ? 'অনুগ্রহ করে একটি CSV ফাইল নির্বাচন করুন।' : 'Please select a CSV file first.');
      return;
    }
    setError(null);
    setResult(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest<{ imported?: number; updated?: number; skipped?: number }>(endpoint, {
        method: 'POST',
        body: fd,
      });
      const count = res.imported ?? res.updated ?? 0;
      const skippedText = res.skipped
        ? isBn
          ? ` (${res.skipped}টি ডুপ্লিকেট/খালি সারি বাদ দেওয়া হয়েছে)`
          : ` (${res.skipped} duplicate/blank row(s) skipped)`
        : '';
      setResult(
        isBn
          ? `সফলভাবে ${count}টি রেকর্ড প্রসেস করা হয়েছে।${skippedText}`
          : `Successfully processed ${count} record(s).${skippedText}`
      );
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : isBn ? 'ইমপোর্ট ব্যর্থ হয়েছে।' : 'Import failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 border border-emerald-500/20 flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">{title}</h1>
            <p className="text-xs opacity-60">{subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleDownloadTemplate()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isBn ? 'স্যাম্পল টেমপ্লেট ডাউনলোড' : 'Download Sample Template'}</span>
          <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-slate-500/10 font-mono text-[10px] opacity-75">
            .csv
          </span>
        </button>
      </div>

      {/* Balanced 2-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Dropzone Upload Card */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="xl:col-span-5 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold">
                {isBn ? 'CSV ফাইল আপলোড করুন' : 'Upload CSV File'}
              </h2>
              <p className="text-[11px] opacity-55">
                {isBn ? 'UTF-8 ফরম্যাটের CSV ফাইল সমর্থিত' : 'Supports UTF-8 encoded .csv spreadsheets'}
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-slate-500/10 text-[11px] font-semibold">
              CSV UTF-8
            </span>
          </div>

          {result && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 text-xs font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{result}</span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => handlePickFile(e.target.files?.[0] ?? null)}
          />

          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            style={dragging ? { borderColor: 'var(--ss-accent)' } : undefined}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition-all cursor-pointer ${
              dragging
                ? 'bg-slate-500/10 scale-[0.99]'
                : 'border-slate-500/25 bg-slate-500/[0.03] hover:bg-slate-500/[0.06]'
            }`}
          >
            <div
              style={{ color: 'var(--ss-accent)' }}
              className="w-11 h-11 rounded-2xl bg-slate-500/10 flex items-center justify-center mx-auto mb-3"
            >
              <UploadCloud className="w-6 h-6" />
            </div>
            <p className="text-xs font-semibold">
              {isBn
                ? 'ফাইল এখানে ড্র্যাগ করে ছাড়ুন অথবা ক্লিক করুন'
                : 'Drag & drop your CSV file here, or click to browse'}
            </p>
            <p className="text-[11px] opacity-55 mt-1">
              {isBn
                ? `টেমপ্লেট: ${templateFilename}`
                : `Expected template: ${templateFilename}`}
            </p>
          </div>

          {file && (
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-500/8 border border-slate-500/15 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold truncate">{file.name}</p>
                  <p className="text-[11px] opacity-55 ss-num">{formatFileSize(file.size)}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-600 transition-colors cursor-pointer shrink-0"
                title={isBn ? 'ফাইল সরান' : 'Remove file'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={uploading || !file}
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-45 text-xs font-bold shadow-xs transition-all cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            <span>
              {uploading
                ? isBn
                  ? 'ইমপোর্ট হচ্ছে...'
                  : 'Importing records...'
                : isBn
                  ? 'আপলোড ও ইমপোর্ট করুন'
                  : 'Upload & Import CSV'}
            </span>
          </button>

          {/* Quick 3-step checklist */}
          <div className="pt-2 border-t border-slate-500/12 grid grid-cols-3 gap-2 text-[11px]">
            <div className="rounded-xl bg-slate-500/5 p-2.5">
              <span className="font-bold opacity-80 block">1. {isBn ? 'টেমপ্লেট' : 'Template'}</span>
              <span className="opacity-55">{isBn ? 'নমুনা ডাউনলোড করুন' : 'Download CSV'}</span>
            </div>
            <div className="rounded-xl bg-slate-500/5 p-2.5">
              <span className="font-bold opacity-80 block">2. {isBn ? 'তথ্য পূরণ' : 'Prepare'}</span>
              <span className="opacity-55">
                {requiredCount} {isBn ? 'বাধ্যতামূলক কলাম' : 'required fields'}
              </span>
            </div>
            <div className="rounded-xl bg-slate-500/5 p-2.5">
              <span className="font-bold opacity-80 block">3. {isBn ? 'ইমপোর্ট' : 'Import'}</span>
              <span className="opacity-55">{isBn ? 'অটো ভ্যালিডেশন' : 'Auto validated'}</span>
            </div>
          </div>
        </form>

        {/* Right: Field Mapping & Instructions Card */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold">
                {isBn ? 'কলাম নির্দেশিকা (Column Mapping)' : 'CSV Column Instructions'}
              </h2>
              <p className="text-[11px] opacity-55">
                {isBn
                  ? 'সঠিক ইমপোর্টের জন্য নিচের কলামের নাম ও ফরম্যাট অনুসরণ করুন'
                  : 'Follow exact header names in row 1 for accurate matching'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
              <span className="px-2 py-0.5 rounded-full bg-rose-500/12 text-rose-700 border border-rose-500/20 ss-num">
                {requiredCount} {isBn ? 'বাধ্যতামূলক' : 'Required'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-500/10 opacity-75 ss-num">
                {optionalCount} {isBn ? 'ঐচ্ছিক' : 'Optional'}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
                <tr>
                  <th className="py-2.5 px-3 font-bold w-10">#</th>
                  <th className="py-2.5 px-3 font-bold">{isBn ? 'কলামের নাম' : 'Column Name'}</th>
                  <th className="py-2.5 px-3 font-bold">{isBn ? 'ধরন' : 'Rule'}</th>
                  <th className="py-2.5 px-3 font-bold">{isBn ? 'বিবরণ' : 'Instruction'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/12">
                {instructions.map((item, idx) => (
                  <tr
                    key={item.col}
                    className="even:bg-slate-500/[0.025] hover:bg-slate-500/5 transition-colors"
                  >
                    <td className="py-2.5 px-3 opacity-55 ss-num">{idx + 1}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <code className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px] font-semibold">
                        {item.col}
                      </code>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {item.required ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-rose-500/12 text-rose-700 border border-rose-500/20 text-[10px] font-bold uppercase">
                          {isBn ? 'বাধ্যতামূলক' : 'Required'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-500/8 opacity-65 text-[10px] font-medium">
                          {isBn ? 'ঐচ্ছিক' : 'Optional'}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 opacity-80">{item.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
