import type { Dispatch, SetStateAction } from 'react';
import { ImagePlus, SlidersHorizontal, Trash2 } from 'lucide-react';
import {
  getMissingDraftFields,
  type ImportProductDraft,
  type ProductImportMeta,
} from './productImportsTypes';

interface ImportProductsDraftTableProps {
  drafts: ImportProductDraft[];
  meta?: ProductImportMeta;
  selectedIds: string[];
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
  updateDraft: (id: string, patch: Partial<ImportProductDraft>) => void;
  setEditingDraftId: (id: string | null) => void;
  onRemoveDraft: (id: string) => void;
}

export function ImportProductsDraftTable({
  drafts,
  meta,
  selectedIds,
  setSelectedIds,
  updateDraft,
  setEditingDraftId,
  onRemoveDraft,
}: ImportProductsDraftTableProps) {
  return (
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
            const missing = getMissingDraftFields(d, meta);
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
                      onClick={() => onRemoveDraft(d.id)}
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
  );
}
