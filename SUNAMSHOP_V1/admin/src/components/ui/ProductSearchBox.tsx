import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { ScanBarcode, Search } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export interface SearchProductItem {
  product_id: number;
  product_name: string;
  sku: string;
  product_type?: string;
  enable_stock?: number;
  not_for_selling?: number;
  category_id?: number | null;
  brand_id?: number | null;
  tax_id?: number | null;
  tax_rate?: string | null;
  tax_type?: string;
  image?: string | null;
  variation_id: number;
  variation_name: string;
  sub_sku: string;
  default_purchase_price: string;
  default_sell_price: string;
  sell_price_inc_tax?: string;
  group_price_inc_tax?: string | null;
  unit_short_name: string | null;
  qty_available: string;
}

export function ProductSearchBox({
  locationId,
  disabled = false,
  placeholder,
  showScanButton = true,
  onSelect,
}: {
  locationId: number;
  disabled?: boolean;
  placeholder?: string;
  showScanButton?: boolean;
  onSelect: (item: SearchProductItem) => void;
}) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const [q, setQ] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const resolvedPlaceholder =
    placeholder ??
    (isBn
      ? 'পণ্যের নাম / SKU লিখুন বা বারকোড স্ক্যান করুন...'
      : 'Enter Product name / SKU / Scan bar code...');

  const { data } = useQuery({
    queryKey: ['admin-product-search', q, locationId],
    queryFn: () =>
      apiRequest<{ items: SearchProductItem[] }>(
        `/products/search?q=${encodeURIComponent(q)}&location_id=${locationId}`
      ),
    enabled: !disabled && q.trim().length > 0,
  });

  const items = data?.items ?? [];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const raw = q.trim().toLowerCase();
    if (!raw || items.length === 0) return;
    const exact = items.find(
      (it) =>
        (it.sub_sku ?? '').toLowerCase() === raw ||
        (it.sku ?? '').toLowerCase() === raw
    );
    const pick = exact ?? (items.length === 1 ? items[0] : undefined);
    if (pick) {
      e.preventDefault();
      onSelect(pick);
      setQ('');
    }
  };

  return (
    <div className="relative">
      <Search className="w-4 h-4 opacity-45 absolute left-3.5 top-2.5 pointer-events-none" />
      <input
        ref={inputRef}
        type="text"
        value={q}
        disabled={disabled}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={resolvedPlaceholder}
        className={`w-full pl-10 ${showScanButton ? 'pr-28' : 'pr-3.5'} py-2.5 text-xs sm:text-sm border border-slate-500/20 bg-slate-500/5 rounded-xl disabled:opacity-50 focus:bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/35 transition-all`}
      />
      {showScanButton && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.focus()}
          title={isBn ? 'বারকোড স্ক্যান করতে ক্লিক করুন' : 'Focus to scan barcode'}
          className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-500/10 hover:bg-slate-500/18 text-[11px] font-semibold text-slate-700 disabled:opacity-40 cursor-pointer transition-colors"
        >
          <ScanBarcode className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{isBn ? 'স্ক্যান' : 'Scan'}</span>
        </button>
      )}
      {q.trim().length > 0 && items.length > 0 && (
        <div
          style={{ backgroundColor: 'var(--ss-card-bg)' }}
          className="absolute left-0 right-0 mt-1.5 border border-slate-500/20 rounded-xl shadow-xl max-h-60 overflow-y-auto ss-thin-scroll z-40 divide-y divide-slate-500/12 text-xs"
        >
          {items.map((item) => {
            const avail = Number(item.qty_available);
            return (
              <button
                key={item.variation_id}
                type="button"
                onClick={() => {
                  onSelect(item);
                  setQ('');
                }}
                className="w-full text-left px-3.5 py-2.5 hover:bg-slate-500/8 flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="truncate">
                  <strong className="font-semibold">{item.product_name}</strong>
                  <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-500/10 text-[10.5px] font-mono opacity-75">
                    {item.sub_sku}
                  </span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ss-num shrink-0 ${
                    avail > 0 ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-500'
                  }`}
                >
                  Stock: {avail.toFixed(2)} {item.unit_short_name}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
