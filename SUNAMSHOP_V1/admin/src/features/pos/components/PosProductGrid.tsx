import { Package } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { resolveUploadUrl } from '../../../components/print/receiptTypes';
import type { SearchProductItem } from '../../../components/ui/ProductSearchBox';
import { SelectField } from '../../../components/ui/SelectField';

interface PosProductGridProps {
  catFilter: string;
  setCatFilter: (val: string) => void;
  categories: { id: number; name: string }[];
  brandFilter: string;
  setBrandFilter: (val: string) => void;
  brands: { id: number; name: string }[];
  gridProducts: SearchProductItem[];
  onAddToCart: (item: SearchProductItem) => void;
}

export function PosProductGrid({
  catFilter,
  setCatFilter,
  categories,
  brandFilter,
  setBrandFilter,
  brands,
  gridProducts,
  onAddToCart,
}: PosProductGridProps) {
  return (
    <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 sm:p-5 flex flex-col space-y-3.5">
      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <SelectField
          ariaLabel="ক্যাটাগরি ফিল্টার"
          size="sm"
          value={catFilter}
          onChange={setCatFilter}
          options={[
            { value: '', label: 'All Categories' },
            ...categories.map((c) => ({ value: String(c.id), label: c.name })),
          ]}
        />
        <SelectField
          ariaLabel="ব্র্যান্ড ফিল্টার"
          size="sm"
          value={brandFilter}
          onChange={setBrandFilter}
          options={[
            { value: '', label: 'All Brands' },
            ...brands.map((b) => ({ value: String(b.id), label: b.name })),
          ]}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[490px] overflow-y-auto pr-1 ss-thin-scroll">
        {gridProducts.length === 0 ? (
          <div className="col-span-full py-12 text-center text-xs opacity-50">
            কোনো বিক্রয়যোগ্য পণ্য পাওয়া যায়নি।
          </div>
        ) : (
          gridProducts.map((item) => {
            const price = item.group_price_inc_tax
              ? Number(item.group_price_inc_tax)
              : Number(item.sell_price_inc_tax ?? item.default_sell_price ?? 0);
            const avail = Number(item.qty_available);
            const outOfStock = Number(item.enable_stock ?? 1) === 1 && avail <= 0;
            const thumbUrl = resolveUploadUrl(item.image);
            return (
              <button
                key={item.variation_id}
                type="button"
                onClick={() => onAddToCart(item)}
                className={`text-left p-2.5 rounded-xl border transition-all flex flex-col justify-between gap-2 cursor-pointer ${
                  outOfStock
                    ? 'border-rose-300/60 bg-rose-500/5 opacity-60'
                    : 'border-slate-500/15 bg-slate-500/5 hover:bg-slate-500/10 hover:border-blue-500/40 active:scale-[0.98]'
                }`}
              >
                <div>
                  <div className="w-full h-20 mb-2 rounded-lg bg-white border border-slate-200/70 overflow-hidden flex items-center justify-center">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={item.product_name}
                        className="w-full h-full object-contain p-1"
                      />
                    ) : (
                      <Package className="w-6 h-6 text-slate-300" />
                    )}
                  </div>
                  <div className="text-xs font-semibold line-clamp-2 leading-snug">
                    {item.product_name}
                    {item.variation_name !== 'DUMMY' ? ` (${item.variation_name})` : ''}
                  </div>
                  <div className="text-[10px] opacity-55 mt-0.5 truncate">{item.sub_sku}</div>
                </div>
                <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-slate-500/12 text-[11px]">
                  <span className="font-bold ss-num whitespace-nowrap" style={{ color: 'var(--ss-accent)' }}>
                    {formatBDT(price)}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold ss-num whitespace-nowrap ${
                      avail > 0
                        ? 'bg-emerald-500/10 text-emerald-600'
                        : 'bg-rose-500/10 text-rose-500'
                    }`}
                  >
                    {avail.toFixed(0)} {item.unit_short_name}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
