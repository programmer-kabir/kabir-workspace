import { Boxes, DollarSign, Loader2, TrendingUp, Wallet } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';

export interface StockReportRow {
  product_name: string;
  variation_name: string;
  sub_sku: string;
  category_name: string | null;
  location_name: string;
  default_sell_price: string;
  qty_available: string;
  stock_value_purchase: number;
  stock_value_sale: number;
  potential_profit: number;
  total_sold: string;
  total_transferred: string;
  total_adjusted: string;
}

interface StockReportTableProps {
  isBn: boolean;
  isLoading: boolean;
  pagedRows: StockReportRow[];
  filteredCount: number;
  totals: {
    qty: number;
    purchaseVal: number;
    saleVal: number;
    profit: number;
    sold: number;
    transferred: number;
    adjusted: number;
  };
  isColVisible: (key: string) => boolean;
}

export function StockReportKpiStrip({
  isBn,
  itemCount,
  summary,
}: {
  isBn: boolean;
  itemCount: number;
  summary?: { total_purchase_value: number; total_sale_value: number; potential_profit: number };
}) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'মোট আইটেম' : 'Stock Items'}
          </p>
          <p className="text-xl font-bold mt-1 ss-num">{itemCount}</p>
        </div>
        <div
          style={{
            backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
            color: 'var(--ss-accent)',
          }}
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        >
          <Boxes className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'স্টক ভ্যালু (ক্রয়মূল্যে)' : 'Stock Value (Purchase)'}
          </p>
          <p className="text-xl font-bold mt-1 ss-num">{formatBDT(summary?.total_purchase_value ?? 0)}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
          <Wallet className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'স্টক ভ্যালু (বিক্রয়মূল্যে)' : 'Stock Value (Sale)'}
          </p>
          <p className="text-xl font-bold mt-1 text-sky-600 ss-num">
            {formatBDT(summary?.total_sale_value ?? 0)}
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
          <DollarSign className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-emerald-500/20 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            {isBn ? 'সম্ভাব্য লাভ' : 'Potential Profit'}
          </p>
          <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">
            {formatBDT(summary?.potential_profit ?? 0)}
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
          <TrendingUp className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

export function StockReportTable({
  isBn,
  isLoading,
  pagedRows,
  filteredCount,
  totals,
  isColVisible,
}: StockReportTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            {isColVisible('product') && <th className="py-3.5 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>}
            {isColVisible('variation') && <th className="py-3.5 px-3 font-bold">{isBn ? 'ভ্যারিয়েশন' : 'Variation'}</th>}
            {isColVisible('location') && <th className="py-3.5 px-3 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
            {isColVisible('price') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'বিক্রয়মূল্য' : 'Sell Price'}</th>}
            {isColVisible('stock') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'বর্তমান স্টক' : 'Stock'}</th>}
            {isColVisible('val_purchase') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'ক্রয় মূল্যমান' : 'Value (Purchase)'}</th>}
            {isColVisible('val_sale') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'বিক্রয় মূল্যমান' : 'Value (Sale)'}</th>}
            {isColVisible('profit') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'সম্ভাব্য লাভ' : 'Potential Profit'}</th>}
            {isColVisible('sold') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'বিক্রি' : 'Sold'}</th>}
            {isColVisible('transfer') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'ট্রান্সফার' : 'Transfer'}</th>}
            {isColVisible('adjust') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'অ্যাডজাস্ট' : 'Adjust'}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={11} className="py-12 text-center opacity-60">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isBn ? 'স্টক রিপোর্ট লোড হচ্ছে...' : 'Loading stock report...'}
                </span>
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={11} className="py-12 text-center opacity-55">
                {isBn ? 'কোনো স্টক তথ্য পাওয়া যায়নি।' : 'No stock items found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r, i) => {
              const qty = Number(r.qty_available || 0);
              const sold = Number(r.total_sold || 0);
              const transferred = Number(r.total_transferred || 0);
              const adjusted = Number(r.total_adjusted || 0);
              return (
                <tr key={i} className="hover:bg-slate-500/5 transition-colors">
                  {isColVisible('product') && (
                    <td className="py-3 px-4">
                      <div className="font-bold text-[13px]">{r.product_name}</div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] font-semibold opacity-80">
                          {r.sub_sku}
                        </code>
                        {r.category_name && <span className="text-[11px] opacity-55">· {r.category_name}</span>}
                      </div>
                    </td>
                  )}
                  {isColVisible('variation') && (
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-slate-500/8 text-[11px] font-medium opacity-75">
                        {r.variation_name}
                      </span>
                    </td>
                  )}
                  {isColVisible('location') && (
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 text-[11px] font-semibold">
                        {r.location_name}
                      </span>
                    </td>
                  )}
                  {isColVisible('price') && (
                    <td className="py-3 px-3 text-right whitespace-nowrap ss-num">
                      {formatBDT(Number(r.default_sell_price))}
                    </td>
                  )}
                  {isColVisible('stock') && (
                    <td className="py-3 px-3 text-right whitespace-nowrap ss-num">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                          qty <= 0
                            ? 'bg-rose-500/10 text-rose-700 border-rose-500/20'
                            : qty <= 10
                              ? 'bg-amber-500/10 text-amber-700 border-amber-500/20'
                              : 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20'
                        }`}
                      >
                        {qty.toFixed(2)}
                      </span>
                    </td>
                  )}
                  {isColVisible('val_purchase') && (
                    <td className="py-3 px-3 text-right whitespace-nowrap ss-num">{formatBDT(r.stock_value_purchase)}</td>
                  )}
                  {isColVisible('val_sale') && (
                    <td className="py-3 px-3 text-right whitespace-nowrap font-semibold ss-num">
                      {formatBDT(r.stock_value_sale)}
                    </td>
                  )}
                  {isColVisible('profit') && (
                    <td className="py-3 px-3 text-right whitespace-nowrap ss-num">
                      <span className={`font-bold ${r.potential_profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {formatBDT(r.potential_profit)}
                      </span>
                    </td>
                  )}
                  {isColVisible('sold') && (
                    <td className={`py-3 px-3 text-right whitespace-nowrap ss-num ${sold > 0 ? 'font-semibold' : 'opacity-40'}`}>
                      {sold.toFixed(2)}
                    </td>
                  )}
                  {isColVisible('transfer') && (
                    <td className={`py-3 px-3 text-right whitespace-nowrap ss-num ${transferred > 0 ? 'font-semibold' : 'opacity-40'}`}>
                      {transferred.toFixed(2)}
                    </td>
                  )}
                  {isColVisible('adjust') && (
                    <td className={`py-3 px-4 text-right whitespace-nowrap ss-num ${adjusted > 0 ? 'font-semibold text-amber-600' : 'opacity-40'}`}>
                      {adjusted.toFixed(2)}
                    </td>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
        {filteredCount > 0 && (
          <tfoot className="bg-slate-500/6 border-t border-slate-500/20 font-bold text-xs">
            <tr>
              {isColVisible('product') && (
                <td className="py-3 px-4">
                  {isBn ? `মোট (${filteredCount} টি আইটেম)` : `Total (${filteredCount} items)`}
                </td>
              )}
              {isColVisible('variation') && <td />}
              {isColVisible('location') && <td />}
              {isColVisible('price') && <td />}
              {isColVisible('stock') && <td className="py-3 px-3 text-right ss-num">{totals.qty.toFixed(2)}</td>}
              {isColVisible('val_purchase') && <td className="py-3 px-3 text-right ss-num">{formatBDT(totals.purchaseVal)}</td>}
              {isColVisible('val_sale') && <td className="py-3 px-3 text-right ss-num">{formatBDT(totals.saleVal)}</td>}
              {isColVisible('profit') && (
                <td className="py-3 px-3 text-right ss-num text-emerald-600">{formatBDT(totals.profit)}</td>
              )}
              {isColVisible('sold') && <td className="py-3 px-3 text-right ss-num">{totals.sold.toFixed(2)}</td>}
              {isColVisible('transfer') && <td className="py-3 px-3 text-right ss-num">{totals.transferred.toFixed(2)}</td>}
              {isColVisible('adjust') && <td className="py-3 px-4 text-right ss-num">{totals.adjusted.toFixed(2)}</td>}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
