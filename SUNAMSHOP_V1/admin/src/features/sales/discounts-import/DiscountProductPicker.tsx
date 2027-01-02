import { useMemo } from 'react';
import { Search, X } from 'lucide-react';
import type { DiscountProductItem } from './discountsImportTypes';

interface DiscountProductPickerProps {
  isBn: boolean;
  products: DiscountProductItem[];
  productIds: number[];
  setProductIds: (ids: number[]) => void;
  productSearch: string;
  setProductSearch: (v: string) => void;
  onToggleProductId: (pid: number) => void;
}

export function DiscountProductPicker({
  isBn,
  products,
  productIds,
  setProductIds,
  productSearch,
  setProductSearch,
  onToggleProductId,
}: DiscountProductPickerProps) {
  const filteredModalProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || (p.sku ?? '').toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="font-semibold opacity-75">
          {isBn ? 'নির্দিষ্ট পণ্য নির্বাচন (ঐচ্ছিক)' : 'Select Products (Optional)'}
        </label>
        {productIds.length > 0 && (
          <button
            type="button"
            onClick={() => setProductIds([])}
            className="text-[11px] text-rose-600 hover:underline font-semibold cursor-pointer"
          >
            {isBn ? `সব মুছুন (${productIds.length})` : `Clear (${productIds.length})`}
          </button>
        )}
      </div>

      {productIds.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {productIds.map((pid) => {
            const found = products.find((p) => p.id === pid);
            return (
              <span
                key={pid}
                style={{
                  backgroundColor: 'var(--ss-sidebar-active-bg)',
                  color: 'var(--ss-sidebar-active-text)',
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium"
              >
                <span className="truncate max-w-[180px]">{found?.name ?? `#${pid}`}</span>
                <button
                  type="button"
                  onClick={() => onToggleProductId(pid)}
                  className="opacity-80 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      <div className="rounded-xl border border-slate-500/20 bg-slate-500/5 overflow-hidden">
        <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-500/15">
          <Search className="w-3.5 h-3.5 opacity-50 shrink-0" />
          <input
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
            placeholder={isBn ? 'পণ্যের নাম বা SKU খুঁজুন...' : 'Filter products by name or SKU...'}
            className="w-full bg-transparent outline-none text-xs"
          />
        </div>
        <div className="max-h-36 overflow-y-auto ss-thin-scroll divide-y divide-slate-500/10">
          {filteredModalProducts.length === 0 ? (
            <p className="py-4 text-center opacity-50">
              {isBn ? 'কোনো পণ্য পাওয়া যায়নি' : 'No matching products'}
            </p>
          ) : (
            filteredModalProducts.map((p) => (
              <label
                key={p.id}
                className="flex items-center justify-between gap-2 px-3 py-1.5 hover:bg-slate-500/8 cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={productIds.includes(p.id)}
                    onChange={() => onToggleProductId(p.id)}
                  />
                  <span className="truncate font-medium">{p.name}</span>
                </div>
                <span className="text-[11px] opacity-55 ss-num shrink-0">{p.sku}</span>
              </label>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
