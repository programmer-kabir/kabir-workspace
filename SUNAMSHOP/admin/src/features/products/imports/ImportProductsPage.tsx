import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, ImagePlus, Loader2, UploadCloud } from 'lucide-react';
import { API_BASE, apiRequest } from '../../../lib/api';
import { LuxuryToast, useLuxuryToast } from '../../../components/ui/LuxuryToast';
import {
  getMissingDraftFields,
  mapCsvRowsToDrafts,
  parseCsvRows,
  type ImportProductDraft,
  type ProductImportMeta,
} from './productImportsTypes';
import { matchDraftsWithMeta, saveImportDrafts } from './productImportsActions';
import { ImportProductsDraftTable } from './ImportProductsDraftTable';
import { ImportDraftDetailModal } from './ImportDraftDetailModal';

export function ImportProductsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast, clear, success, error: showErr } = useLuxuryToast();
  const [drafts, setDrafts] = useState<ImportProductDraft[]>([]);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCategory, setBulkCategory] = useState('');
  const [bulkSubCategory, setBulkSubCategory] = useState('');
  const [bulkUnit, setBulkUnit] = useState('');
  const [isDraggingCsv, setIsDraggingCsv] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  const { data: metaRes } = useQuery({
    queryKey: ['admin-products-meta'],
    queryFn: () => apiRequest<{ meta: ProductImportMeta }>('/products/list'),
  });
  const meta = metaRes?.meta;

  useEffect(() => {
    if (!meta || drafts.length === 0) return;
    setDrafts((prev) => matchDraftsWithMeta(prev, meta));
  }, [meta, drafts.length]);

  const handleCsvFile = async (file: File) => {
    const text = await file.text();
    const rows = parseCsvRows(text);
    if (rows.length < 2) {
      showErr('CSV ফাইলটি খালি বা সঠিক ফরম্যাটে নেই।');
      return;
    }
    const parsed = mapCsvRowsToDrafts(rows, meta);
    setDrafts(parsed);
    setSelectedIds([]);
    if (parsed.length > 0) {
      success(`CSV থেকে ${parsed.length}টি পণ্য লোড হয়েছে!`);
    }
  };

  const updateDraft = (id: string, patch: Partial<ImportProductDraft>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const handleBulkImages = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const entries: { idx: number; file: File }[] = [];
    Array.from(files).forEach((file) => {
      const m = file.name.match(/(\d+)/);
      if (!m) return;
      const idx = Number(m[1]) - 1;
      if (idx >= 0 && idx < drafts.length) entries.push({ idx, file });
    });
    if (entries.length > 0) {
      setDrafts((prev) => {
        const next = [...prev];
        entries.forEach(({ idx, file }) => {
          next[idx] = { ...next[idx], imageFile: file, previewUrl: URL.createObjectURL(file) };
        });
        return next;
      });
      success(`${entries.length}টি ছবি সিরিয়াল অনুযায়ী যুক্ত হয়েছে!`);
    } else {
      showErr('ছবির নামে কোনো সিরিয়াল নম্বর (1, 2, 3...) পাওয়া যায়নি।');
    }
  };

  const handleSaveAll = async () => {
    if (drafts.length === 0) return;
    setSaving(true);
    setProgress({ done: 0, total: drafts.length });
    const { savedCount, failed } = await saveImportDrafts(drafts, meta, (done, total) =>
      setProgress({ done, total })
    );
    await qc.invalidateQueries({ queryKey: ['admin-products'] });
    setSaving(false);
    if (savedCount === 0) {
      const firstErr = failed[0]?.error ?? 'Unknown error';
      showErr(`কোনো পণ্য সেভ হয়নি (${failed.length}টি ব্যর্থ): ${firstErr}`);
      return;
    }
    if (failed.length > 0) {
      showErr(`${savedCount}টি সেভ হয়েছে, কিন্তু ${failed.length}টি ব্যর্থ (${failed[0].name}: ${failed[0].error})।`);
      return;
    }
    success(`${savedCount}টি পণ্য সফলভাবে সেভ হয়েছে!`);
    setTimeout(() => navigate('/products'), 1800);
  };

  const hasMissingFields = drafts.some((d) => getMissingDraftFields(d, meta).length > 0);
  const activeDraft = editingDraftId ? drafts.find((x) => x.id === editingDraftId) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">পণ্য ইমপোর্ট ও এডিট (Import Products)</h1>
          <p className="text-xs opacity-65">
            CSV আপলোড করে সেভ করার আগেই প্রতিটি পণ্যের তথ্য ও ছবি বসিয়ে নিন
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`${API_BASE}/products/import.php?template=1`}
            download="import_products_template.csv"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
          >
            <Download className="h-3.5 w-3.5" />
            <span>টেমপ্লেট CSV ডাউনলোড</span>
          </a>
        {drafts.length > 0 && (
          <>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100">
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Bulk Images (1, 2, 3...)</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleBulkImages(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => setDrafts([])}
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold hover:bg-slate-100"
            >
              বাতিল করুন
            </button>
            <button
              type="button"
              disabled={saving || hasMissingFields}
              title={
                hasMissingFields
                  ? 'name, sell_price, এবং unit পূরণ করুন'
                  : undefined
              }
              onClick={() => void handleSaveAll()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  সেভ হচ্ছে ({progress.done}/{progress.total})...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  সব পণ্য সেভ করুন ({drafts.length})
                </>
              )}
            </button>
          </>
        )}
        </div>
      </div>

      {drafts.length === 0 ? (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingCsv(true);
          }}
          onDragLeave={() => setIsDraggingCsv(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingCsv(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void handleCsvFile(f);
          }}
          className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-12 text-center cursor-pointer transition ${
            isDraggingCsv
              ? 'border-indigo-500 bg-indigo-50/60'
              : 'border-slate-300 bg-slate-50/50 hover:border-indigo-400 hover:bg-indigo-50/30'
          }`}
        >
          <UploadCloud className="h-10 w-10 text-indigo-500 mb-3" />
          <p className="text-sm font-bold">CSV ফাইল ড্র্যাগ করে ছাড়ুন অথবা ক্লিক করুন</p>
          <p className="mt-1 text-xs opacity-60">
            আপলোড করার সাথে সাথেই এডিট ও ছবি যোগ করার টেবিল ওপেন হবে
          </p>
          <input
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleCsvFile(f);
            }}
          />
        </label>
      ) : (
        <div className="space-y-3">
          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs">
              <span className="font-bold text-indigo-800">{selectedIds.length}টি সিলেক্টেড:</span>
              <select
                value={bulkUnit}
                onChange={(e) => setBulkUnit(e.target.value)}
                className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-xs"
              >
                <option value="">-- Unit --</option>
                {(meta?.units ?? []).map((u) => (
                  <option key={u.id} value={u.short_name}>{u.short_name}</option>
                ))}
              </select>
              <select
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value)}
                className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-xs"
              >
                <option value="">-- Category --</option>
                {(meta?.categories ?? []).filter((c) => c.parent_id === 0).map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
              <select
                value={bulkSubCategory}
                onChange={(e) => setBulkSubCategory(e.target.value)}
                className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-xs"
              >
                <option value="">-- Sub-Category --</option>
                {(meta?.categories ?? []).filter((c) => c.parent_id > 0).map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setDrafts((prev) =>
                    prev.map((d) =>
                      selectedIds.includes(d.id)
                        ? {
                            ...d,
                            ...(bulkUnit ? { unit: bulkUnit } : {}),
                            ...(bulkCategory ? { category: bulkCategory } : {}),
                            ...(bulkSubCategory ? { sub_category: bulkSubCategory } : {}),
                          }
                        : d
                    )
                  );
                  success(`${selectedIds.length}টি পণ্যে আপডেট হয়েছে`);
                }}
                className="rounded-lg bg-indigo-600 px-3 py-1 font-bold text-white hover:bg-indigo-700"
              >
                সবগুলোতে দিন
              </button>
            </div>
          )}

          <ImportProductsDraftTable
            drafts={drafts}
            meta={meta}
            selectedIds={selectedIds}
            setSelectedIds={setSelectedIds}
            updateDraft={updateDraft}
            setEditingDraftId={setEditingDraftId}
            onRemoveDraft={(id) => setDrafts((prev) => prev.filter((x) => x.id !== id))}
          />
        </div>
      )}

      {activeDraft && (
        <ImportDraftDetailModal
          active={activeDraft}
          meta={meta}
          updateDraft={updateDraft}
          onClose={() => setEditingDraftId(null)}
        />
      )}

      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}
