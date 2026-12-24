import { X } from 'lucide-react';
import type { ImportProductDraft, ProductImportMeta } from './productImportsTypes';

interface ImportDraftDetailModalProps {
  active: ImportProductDraft;
  meta?: ProductImportMeta;
  updateDraft: (id: string, patch: Partial<ImportProductDraft>) => void;
  onClose: () => void;
}

export function ImportDraftDetailModal({
  active,
  meta,
  updateDraft,
  onClose,
}: ImportDraftDetailModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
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
            onClick={onClose}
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
              onChange={(e) =>
                updateDraft(active.id, { product_type: e.target.value as 'single' | 'variable' })
              }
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
              onChange={(e) =>
                updateDraft(active.id, { tax_type: e.target.value as 'exclusive' | 'inclusive' })
              }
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
            onClick={onClose}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            ঠিক আছে
          </button>
        </div>
      </div>
    </div>
  );
}
