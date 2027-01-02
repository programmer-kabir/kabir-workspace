import { Package, ShoppingCart, TrendingUp } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import type { ProductSellTab } from './ProductSellTable';

export function getProductSellColumns(tab: ProductSellTab, isBn: boolean) {
  if (tab === 'detailed') {
    return [
      { key: 'product', label: isBn ? 'পণ্য ও SKU' : 'Product & SKU' },
      { key: 'customer', label: isBn ? 'কাস্টমার' : 'Customer' },
      { key: 'invoice', label: isBn ? 'চালান নং' : 'Invoice No' },
      { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
      { key: 'qty', label: isBn ? 'পরিমাণ' : 'Qty' },
      { key: 'price', label: isBn ? 'একক মূল্য' : 'Unit Price' },
      { key: 'discount', label: isBn ? 'ডিসকাউন্ট' : 'Discount' },
      { key: 'tax', label: isBn ? 'ট্যাক্স' : 'Tax' },
      { key: 'total', label: isBn ? 'মোট' : 'Total' },
    ];
  }
  if (tab === 'detailed_with_purchase') {
    return [
      { key: 'product', label: isBn ? 'পণ্য ও SKU' : 'Product & SKU' },
      { key: 'customer', label: isBn ? 'কাস্টমার' : 'Customer' },
      { key: 'invoice', label: isBn ? 'চালান নং' : 'Invoice No' },
      { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
      { key: 'purchase', label: isBn ? 'ক্রয় রেফ ও সাপ্লায়ার' : 'Purchase & Supplier' },
      { key: 'qty', label: isBn ? 'পরিমাণ' : 'Qty' },
    ];
  }
  if (tab === 'grouped') {
    return [
      { key: 'product', label: isBn ? 'পণ্য ও SKU' : 'Product & SKU' },
      { key: 'date', label: isBn ? 'সর্বশেষ বিক্রয়' : 'Last Sold' },
      { key: 'stock', label: isBn ? 'বর্তমান স্টক' : 'Current Stock' },
      { key: 'qty', label: isBn ? 'মোট বিক্রি ইউনিট' : 'Total Sold Qty' },
      { key: 'total', label: isBn ? 'মোট টাকা' : 'Total Amount' },
    ];
  }
  return [
    { key: 'group', label: tab === 'by_category' ? (isBn ? 'ক্যাটাগরি' : 'Category') : isBn ? 'ব্র্যান্ড' : 'Brand' },
    { key: 'qty', label: isBn ? 'মোট বিক্রি ইউনিট' : 'Total Sold Qty' },
    { key: 'total', label: isBn ? 'মোট টাকা' : 'Total Amount' },
  ];
}

export function ProductSellKpiStrip({
  isBn,
  stats,
}: {
  isBn: boolean;
  stats: { count: number; totalQty: number; totalAmount: number };
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'মোট রেকর্ড / গ্রুপ' : 'Total Entries'}
          </p>
          <p className="text-xl font-bold mt-1 ss-num">{stats.count}</p>
        </div>
        <div
          style={{
            backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
            color: 'var(--ss-accent)',
          }}
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        >
          <ShoppingCart className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'মোট বিক্রি হওয়া পরিমাণ' : 'Total Units Sold'}
          </p>
          <p className="text-xl font-bold mt-1 text-sky-600 ss-num">{stats.totalQty.toFixed(2)}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
          <Package className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-emerald-500/20 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            {isBn ? 'মোট বিক্রয় মূল্য' : 'Total Sales Value'}
          </p>
          <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">{formatBDT(stats.totalAmount)}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
          <TrendingUp className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
