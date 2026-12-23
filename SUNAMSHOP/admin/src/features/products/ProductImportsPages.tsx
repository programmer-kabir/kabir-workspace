import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ImagePlus, Loader2, SlidersHorizontal, Trash2, UploadCloud, X } from 'lucide-react';
import { CsvImportPanel } from '../../components/ui/CsvImportPanel';
import { apiRequest } from '../../lib/api';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';

interface ImportProductDraft {
  id: string;
  name: string;
  name_en: string;
  sku: string;
  unit: string;
  category: string;
  sub_category: string;
  purchase_price: string;
  sell_price: string;
  opening_stock: string;
  alert_quantity: string;
  description: string;
  description_en: string;
  brand_id: string;
  warranty_id: string;
  tax_id: string;
  product_type: 'single' | 'variable';
  tax_type: 'exclusive' | 'inclusive';
  enable_stock: boolean;
  not_for_selling: boolean;
  imageFile: File | null;
  previewUrl: string | null;
  image_url: string;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cur);
      cur = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i++;
      row.push(cur);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur !== '' || row.length > 0) {
    row.push(cur);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }
  return rows;
}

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
    queryFn: () =>
      apiRequest<{
        meta: {
          units: { id: number; actual_name: string; short_name: string }[];
          categories: { id: number; name: string; parent_id: number }[];
          brands: { id: number; name: string }[];
          warranties: { id: number; name: string }[];
          tax_rates: { id: number; name: string; amount: string }[];
          locations: { id: number; name: string }[];
        };
      }>('/products/list'),
  });
  const meta = metaRes?.meta;

  useEffect(() => {
    if (!meta || drafts.length === 0) return;
    setDrafts((prev) =>
      prev.map((d) => {
        const matchedUnit = meta.units?.find(
          (u) =>
            u.short_name.toLowerCase() === d.unit.toLowerCase() ||
            u.actual_name.toLowerCase() === d.unit.toLowerCase()
        );
        const matchedCat = meta.categories?.find(
          (c) =>
            c.parent_id === 0 &&
            d.category !== '' &&
            c.name.toLowerCase().includes(d.category.toLowerCase())
        );
        const matchedSub = meta.categories?.find(
          (c) =>
            c.parent_id > 0 &&
            d.sub_category !== '' &&
            c.name.toLowerCase().includes(d.sub_category.toLowerCase())
        );
        return {
          ...d,
          unit: matchedUnit?.short_name ?? meta.units?.[0]?.short_name ?? d.unit,
          category: matchedCat?.name ?? d.category,
          sub_category: matchedSub?.name ?? d.sub_category,
        };
      })
    );
  }, [meta, drafts.length]);

  const handleCsvFile = async (file: File) => {
    const text = await file.text();
    const rows = parseCsvRows(text);
    if (rows.length < 2) {
      showErr('CSV ফাইলটি খালি বা সঠিক ফরম্যাটে নেই।');
      return;
    }
    const headers = rows[0].map((h) => h.trim().toLowerCase());
    const idx = (key: string) => headers.indexOf(key);

    const parsed: ImportProductDraft[] = rows.slice(1).map((r, i) => {
      const rawUnit = (r[idx('unit')] ?? 'Pc').trim();
      const rawCat = (r[idx('category')] ?? '').trim();
      const rawSub = (r[idx('sub_category')] ?? '').trim();

      const matchedUnit = meta?.units?.find(
        (u) =>
          u.short_name.toLowerCase() === rawUnit.toLowerCase() ||
          u.actual_name.toLowerCase() === rawUnit.toLowerCase()
      );
      const matchedCat = meta?.categories?.find(
        (c) => c.parent_id === 0 && rawCat !== '' && c.name.toLowerCase().includes(rawCat.toLowerCase())
      );
      const matchedSub = meta?.categories?.find(
        (c) => c.parent_id > 0 && rawSub !== '' && c.name.toLowerCase().includes(rawSub.toLowerCase())
      );

      return {
        id: `${Date.now()}-${i}`,
        name: (r[idx('name')] ?? '').trim(),
        name_en: (r[idx('name_en')] ?? '').trim(),
        sku: (r[idx('sku')] ?? '').trim(),
        unit: matchedUnit?.short_name ?? rawUnit,
        category: matchedCat?.name ?? rawCat,
        sub_category: matchedSub?.name ?? rawSub,
        purchase_price: (r[idx('purchase_price')] ?? '0').trim(),
        sell_price: (r[idx('sell_price')] ?? r[idx('selling_price')] ?? '0').trim(),
        opening_stock: (r[idx('opening_stock')] ?? '0').trim(),
        alert_quantity: (r[idx('alert_quantity')] ?? '10').trim(),
        description: (r[idx('description')] ?? '').trim(),
        description_en: (r[idx('description_en')] ?? '').trim(),
        brand_id: '',
        warranty_id: '',
        tax_id: '',
        product_type: 'single' as const,
        tax_type: 'exclusive' as const,
        enable_stock: true,
        not_for_selling: false,
        imageFile: null,
        previewUrl: /^https?:\/\//i.test((r[idx('image')] ?? r[idx('image_url')] ?? '').trim())
          ? (r[idx('image')] ?? r[idx('image_url')] ?? '').trim()
          : null,
        image_url: (r[idx('image')] ?? r[idx('image_url')] ?? '').trim(),
      };
    }).filter((d) => d.name !== '');

    setDrafts(parsed);
    setSelectedIds([]);
    if (parsed.length > 0) {
      success(`CSV থেকে ${parsed.length}টি পণ্য লোড হয়েছে!`);
    }
  };

  const updateDraft = (id: string, patch: Partial<ImportProductDraft>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const getMissingFields = (d: ImportProductDraft): string[] => {
    const missing: string[] = [];
    if (!d.name.trim()) missing.push('name');
    if (!(Number(d.sell_price) > 0)) missing.push('sell_price');
    if (!d.unit.trim()) missing.push('unit');
    const hasCat = Boolean(
      meta?.categories?.some(
        (c) => c.parent_id === 0 && d.category !== '' && c.name.toLowerCase() === d.category.toLowerCase()
      )
    );
    if (!hasCat) missing.push('category');
    const hasSub = Boolean(
      meta?.categories?.some(
        (c) => c.parent_id > 0 && d.sub_category !== '' && c.name.toLowerCase() === d.sub_category.toLowerCase()
      )
    );
    if (!hasSub) missing.push('sub_category');
    if (!(Number(d.purchase_price) > 0)) missing.push('purchase_price');
    if (d.opening_stock.trim() === '') missing.push('opening_stock');
    return missing;
  };

  const handleSaveAll = async () => {
    if (drafts.length === 0) return;
    setSaving(true);
    setProgress({ done: 0, total: drafts.length });

    const defaultUnitId = meta?.units?.[0]?.id ?? 1;
    const defaultLocId = meta?.locations?.[0]?.id ?? 1;
    let savedCount = 0;

    for (let i = 0; i < drafts.length; i++) {
      const d = drafts[i];
      const matchedUnit = meta?.units?.find(
        (u) =>
          u.short_name.toLowerCase() === d.unit.toLowerCase() ||
          u.actual_name.toLowerCase() === d.unit.toLowerCase()
      );
      const matchedCat = meta?.categories?.find(
        (c) => c.parent_id === 0 && c.name.toLowerCase().includes(d.category.toLowerCase())
      );
      const matchedSub = meta?.categories?.find(
        (c) => c.parent_id > 0 && c.name.toLowerCase().includes(d.sub_category.toLowerCase())
      );

      const pp = Number(d.purchase_price) || 0;
      const sp = Number(d.sell_price) || 0;
      const profitPct = pp > 0 ? (((sp - pp) / pp) * 100).toFixed(2) : '0';

      const payload = {
        name: d.name,
        name_en: d.name_en,
        sku: d.sku || undefined,
        unit_id: matchedUnit?.id ?? defaultUnitId,
        category_id: matchedCat?.id ?? null,
        sub_category_id: matchedSub?.id ?? null,
        enable_stock: d.enable_stock ? 1 : 0,
        not_for_selling: d.not_for_selling ? 1 : 0,
        brand_id: d.brand_id ? Number(d.brand_id) : null,
        alert_quantity: Number(d.alert_quantity) || 0,
        opening_stock: Number(d.opening_stock) || 0,
        location_ids: [defaultLocId],
        type: d.product_type,
        tax_id: d.tax_id ? Number(d.tax_id) : null,
        tax_type: d.tax_type,
        warranty_id: d.warranty_id ? Number(d.warranty_id) : null,
        default_purchase_price: pp,
        profit_percent: Number(profitPct),
        default_sell_price: sp,
        description: d.description,
        description_en: d.description_en,
        ...(d.imageFile ? {} : d.image_url.trim() ? { image_url: d.image_url.trim() } : {}),
      };

      try {
        const fd = new FormData();
        fd.append('payload', JSON.stringify(payload));
        if (d.imageFile) {
          fd.append('image', d.imageFile);
        }
        await apiRequest('/products/create', { method: 'POST', body: fd });
        savedCount++;
      } catch {
        // continue with remaining products
      }
      setProgress({ done: i + 1, total: drafts.length });
    }

    await qc.invalidateQueries({ queryKey: ['admin-products'] });
    setSaving(false);
    success(`${savedCount}টি পণ্য সফলভাবে সেভ হয়েছে!`);
    setTimeout(() => navigate('/products'), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">পণ্য ইমপোর্ট ও এডিট (Import Products)</h1>
          <p className="text-xs opacity-65">
            CSV আপলোড করে সেভ করার আগেই প্রতিটি পণ্যের তথ্য ও ছবি বসিয়ে নিন
          </p>
        </div>
        {drafts.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100">
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Bulk Images (1, 2, 3...)</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = e.target.files;
                  if (!files || files.length === 0) return;
                  const entries: { idx: number; file: File }[] = [];
                  Array.from(files).forEach((file) => {
                    const m = file.name.match(/(\d+)/);
                    if (!m) return;
                    const idx = Number(m[1]) - 1;
                    if (idx >= 0 && idx < drafts.length) {
                      entries.push({ idx, file });
                    }
                  });
                  if (entries.length > 0) {
                    setDrafts((prev) => {
                      const next = [...prev];
                      entries.forEach(({ idx, file }) => {
                        next[idx] = {
                          ...next[idx],
                          imageFile: file,
                          previewUrl: URL.createObjectURL(file),
                        };
                      });
                      return next;
                    });
                    success(`${entries.length}টি ছবি সিরিয়াল অনুযায়ী যুক্ত হয়েছে!`);
                  } else {
                    showErr('ছবির নামে কোনো সিরিয়াল নম্বর (1, 2, 3...) পাওয়া যায়নি।');
                  }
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
              disabled={saving || drafts.some((d) => getMissingFields(d).length > 0)}
              title={
                drafts.some((d) => getMissingFields(d).length > 0)
                  ? 'name, sell_price, unit, category, sub_category, purchase_price, opening_stock সব পূরণ করুন'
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
          </div>
        )}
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
              <span className="font-bold text-indigo-800">
                {selectedIds.length}টি সিলেক্টেড:
              </span>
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

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="p-3">
                    <input
                      type="checkbox"
                      checked={drafts.length > 0 && selectedIds.length === drafts.length}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? drafts.map((d) => d.id) : [])
                      }
                    />
                  </th>
                  <th className="p-3">SL</th>
                <th className="p-3">Image (Drag/Click)</th>
                <th className="p-3">Name (BN)</th>
                <th className="p-3">Name (EN)</th>
                <th className="p-3">SKU</th>
                <th className="p-3">Unit</th>
                <th className="p-3">Category</th>
                <th className="p-3">Sub-Category</th>
                <th className="p-3">Buy</th>
                <th className="p-3">Sell</th>
                <th className="p-3">Stock</th>
                <th className="p-3">Alert</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {drafts.map((d, idx) => {
                const missing = getMissingFields(d);
                const hasIssue = missing.length > 0;
                return (
                <tr
                  key={d.id}
                  className={hasIssue ? 'bg-rose-50/90 hover:bg-rose-100/70' : 'hover:bg-slate-50/60'}
                >
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(d.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, d.id] : prev.filter((x) => x !== d.id)
                        )
                      }
                    />
                    {hasIssue && (
                      <div className="mt-1 text-[10px] font-bold text-rose-700 whitespace-nowrap">
                        বাকি: {missing.join(', ')}
                      </div>
                    )}
                  </td>
                  <td className="p-3 font-mono opacity-60">#{idx + 1}</td>
                  <td className="p-3">
                    <label
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const f = e.dataTransfer.files?.[0];
                        if (f && f.type.startsWith('image/')) {
                          updateDraft(d.id, { imageFile: f, previewUrl: URL.createObjectURL(f) });
                        }
                      }}
                      className="flex h-12 w-12 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:border-indigo-400"
                    >
                      {d.previewUrl ? (
                        <img src={d.previewUrl} alt={d.name} className="h-full w-full object-cover" />
                      ) : (
                        <ImagePlus className="h-4 w-4 text-slate-400" />
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            updateDraft(d.id, { imageFile: f, previewUrl: URL.createObjectURL(f) });
                          }
                        }}
                      />
                    </label>
                  </td>
                  <td className="p-2">
                    <input
                      value={d.name}
                      onChange={(e) => updateDraft(d.id, { name: e.target.value })}
                      className="w-44 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={d.name_en}
                      onChange={(e) => updateDraft(d.id, { name_en: e.target.value })}
                      className="w-44 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={d.sku}
                      onChange={(e) => updateDraft(d.id, { sku: e.target.value })}
                      className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-mono"
                    />
                  </td>
                  <td className="p-2">
                    <select
                      value={d.unit}
                      onChange={(e) => updateDraft(d.id, { unit: e.target.value })}
                      className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                    >
                      {(meta?.units ?? []).map((u) => (
                        <option key={u.id} value={u.short_name}>
                          {u.short_name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <select
                      value={d.category}
                      onChange={(e) => updateDraft(d.id, { category: e.target.value, sub_category: '' })}
                      className="w-36 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="">-- Category --</option>
                      {(meta?.categories ?? [])
                        .filter((c) => c.parent_id === 0)
                        .map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <select
                      value={d.sub_category}
                      onChange={(e) => updateDraft(d.id, { sub_category: e.target.value })}
                      className="w-36 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="">-- Sub-Category --</option>
                      {(meta?.categories ?? [])
                        .filter((c) => c.parent_id > 0)
                        .map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={d.purchase_price}
                      onChange={(e) => updateDraft(d.id, { purchase_price: e.target.value })}
                      className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={d.sell_price}
                      onChange={(e) => updateDraft(d.id, { sell_price: e.target.value })}
                      className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={d.opening_stock}
                      onChange={(e) => updateDraft(d.id, { opening_stock: e.target.value })}
                      className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={d.alert_quantity}
                      onChange={(e) => updateDraft(d.id, { alert_quantity: e.target.value })}
                      className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                    />
                  </td>
                  <td className="p-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingDraftId(d.id)}
                        title="বিস্তারিত অপশন"
                        className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50"
                      >
                        <SlidersHorizontal className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDrafts((prev) => prev.filter((x) => x.id !== d.id))}
                        className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </div>
      )}

      {editingDraftId && (() => {
        const active = drafts.find((x) => x.id === editingDraftId);
        if (!active) return null;
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
            onClick={() => setEditingDraftId(null)}
          >
            <div
              className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-extrabold text-slate-900">
                  বিস্তারিত অপশন — {active.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingDraftId(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Brand</label>
                  <select
                    value={active.brand_id}
                    onChange={(e) => updateDraft(active.id, { brand_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2"
                  >
                    <option value="">-- Select Brand --</option>
                    {(meta?.brands ?? []).map((b) => (
                      <option key={b.id} value={String(b.id)}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Warranty</label>
                  <select
                    value={active.warranty_id}
                    onChange={(e) => updateDraft(active.id, { warranty_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2"
                  >
                    <option value="">None</option>
                    {(meta?.warranties ?? []).map((w) => (
                      <option key={w.id} value={String(w.id)}>{w.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Applicable Tax</label>
                  <select
                    value={active.tax_id}
                    onChange={(e) => updateDraft(active.id, { tax_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2"
                  >
                    <option value="">None</option>
                    {(meta?.tax_rates ?? []).map((t) => (
                      <option key={t.id} value={String(t.id)}>{t.name} ({t.amount}%)</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Product Type</label>
                  <select
                    value={active.product_type}
                    onChange={(e) => updateDraft(active.id, { product_type: e.target.value as 'single' | 'variable' })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2"
                  >
                    <option value="single">Single</option>
                    <option value="variable">Variable</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Tax Type</label>
                  <select
                    value={active.tax_type}
                    onChange={(e) => updateDraft(active.id, { tax_type: e.target.value as 'exclusive' | 'inclusive' })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2"
                  >
                    <option value="exclusive">Exclusive</option>
                    <option value="inclusive">Inclusive</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active.enable_stock}
                    onChange={(e) => updateDraft(active.id, { enable_stock: e.target.checked })}
                  />
                  <span className="font-semibold">Manage Stock</span>
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active.not_for_selling}
                    onChange={(e) => updateDraft(active.id, { not_for_selling: e.target.checked })}
                  />
                  <span className="font-semibold">Not for Selling</span>
                </label>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Description (BN)</label>
                  <textarea
                    rows={3}
                    value={active.description}
                    onChange={(e) => updateDraft(active.id, { description: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-2.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Description (EN)</label>
                  <textarea
                    rows={3}
                    value={active.description_en}
                    onChange={(e) => updateDraft(active.id, { description_en: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-2.5"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setEditingDraftId(null)}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  ঠিক আছে
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}

export function ImportOpeningStockPage() {
  return (
    <CsvImportPanel
      title="Import Opening Stock"
      subtitle="Bulk import opening stock for existing products"
      endpoint="/products/opening-stock"
      templateFilename="import_opening_stock_template.csv"
      instructions={[
        { col: 'sku', required: true, note: 'Existing product or variation SKU' },
        { col: 'location_code', note: 'Business location ID (e.g. BL0001)' },
        { col: 'quantity', required: true, note: 'Opening stock quantity' },
        { col: 'unit_cost_before_tax', required: true, note: 'Unit purchase cost before tax' },
        { col: 'lot_number', note: 'Optional lot number' },
        { col: 'expiry_date', note: 'Optional YYYY-MM-DD' },
      ]}
    />
  );
}
