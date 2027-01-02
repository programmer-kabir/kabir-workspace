import type { Dispatch, SetStateAction } from 'react';
import { PackagePlus, Plus, Trash2, Upload } from 'lucide-react';
import { ProductSearchBox, type SearchProductItem } from '../../../components/ui/ProductSearchBox';
import {
  filterBulkPurchaseLines,
  parsePurchaseCsvToLines,
  type PurchaseCatalogCategory,
  type PurchaseCatalogProduct,
  type PurchaseLine,
} from './purchaseFormTypes';

interface PurchaseItemsToolbarProps {
  isBn: boolean;
  locationId: string;
  onAddItem: (item: SearchProductItem) => void;
  onOpenProdModal: () => void;
  bulkCatId: string;
  setBulkCatId: (v: string) => void;
  onlyZeroStock: boolean;
  setOnlyZeroStock: (v: boolean) => void;
  categories: PurchaseCatalogCategory[];
  products: PurchaseCatalogProduct[];
  lines: PurchaseLine[];
  setLines: Dispatch<SetStateAction<PurchaseLine[]>>;
}

export function PurchaseItemsToolbar({
  isBn,
  locationId,
  onAddItem,
  onOpenProdModal,
  bulkCatId,
  setBulkCatId,
  onlyZeroStock,
  setOnlyZeroStock,
  categories,
  products,
  lines,
  setLines,
}: PurchaseItemsToolbarProps) {
  return (
    <div className="flex flex-wrap gap-2.5 items-center">
      <div className="flex-1 min-w-[240px]">
        <ProductSearchBox locationId={Number(locationId || 0)} onSelect={onAddItem} />
      </div>
      <button
        type="button"
        onClick={onOpenProdModal}
        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/12 text-xs font-semibold shrink-0 transition-colors cursor-pointer"
      >
        <PackagePlus className="w-4 h-4" />
        <span>{isBn ? 'নতুন পণ্য' : 'New Product'}</span>
      </button>
      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <select
          value={bulkCatId}
          onChange={(e) => setBulkCatId(e.target.value)}
          className="px-2.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 text-xs font-semibold"
        >
          <option value="all">{isBn ? 'সব ক্যাটাগরি (সব পণ্য)' : 'All Categories'}</option>
          {categories
            .filter((c) => c.parent_id === 0)
            .map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
        </select>
        <label className="inline-flex items-center gap-1 px-2 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 text-[11px] font-semibold cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyZeroStock}
            onChange={(e) => setOnlyZeroStock(e.target.checked)}
            className="rounded"
          />
          <span>{isBn ? 'শুধু ০ স্টক' : '0 Stock Only'}</span>
        </label>
        <button
          type="button"
          onClick={() =>
            setLines((prev) => filterBulkPurchaseLines(products, prev, bulkCatId, onlyZeroStock))
          }
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 text-xs font-bold cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isBn ? 'লোড' : 'Load'}</span>
        </button>
        {lines.length > 0 && (
          <>
            <button
              type="button"
              onClick={() =>
                setLines((prev) =>
                  prev.map((l) => ({
                    ...l,
                    quantity: l.current_stock && l.current_stock > 0 ? l.current_stock : l.quantity,
                  }))
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 text-xs font-bold cursor-pointer"
              title={
                isBn
                  ? 'প্রতিটি পণ্যের বর্তমান স্টকের সমান পরিমাণ বসান'
                  : 'Set Quantity equal to current stock'
              }
            >
              <span>{isBn ? 'স্টক = পরিমাণ' : 'Qty = Stock'}</span>
            </button>
            <button
              type="button"
              onClick={() => setLines([])}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 text-xs font-bold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isBn ? 'খালি করুন' : 'Clear'}</span>
            </button>
          </>
        )}
      </div>
      <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 text-xs font-bold shrink-0 cursor-pointer">
        <Upload className="w-3.5 h-3.5" />
        <span>{isBn ? 'CSV লোড' : 'Load CSV'}</span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const text = await file.text();
            setLines((prev) => parsePurchaseCsvToLines(text, products, prev));
            e.target.value = '';
          }}
        />
      </label>
    </div>
  );
}
