import { Package } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import type { ProductListSummary, ProductRow } from './productsListTypes';

interface ProductsStockReportTabProps {
  isBn: boolean;
  pagedProducts: ProductRow[];
  activeRowsCount: number;
  maxStockVal: number;
  summary: ProductListSummary;
}

export function ProductsStockReportTab({
  isBn,
  pagedProducts,
  activeRowsCount,
  maxStockVal,
  summary,
}: ProductsStockReportTabProps) {
  return (
    <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            <th className="py-3 px-4 font-bold">{isBn ? 'পণ্য ও ক্যাটাগরি' : 'Product & Category'}</th>
            <th className="py-3 px-3 font-bold">{isBn ? 'SKU / ব্র্যান্ড' : 'SKU / Brand'}</th>
            <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
            <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বিক্রয়মূল্য' : 'Unit Price'}</th>
            <th className="py-3 px-3.5 font-bold">{isBn ? 'বর্তমান স্টক' : 'Current Stock'}</th>
            <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'ক্রয় ভ্যালু' : 'Value (Cost)'}</th>
            <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বিক্রয় ভ্যালু' : 'Value (Sale)'}</th>
            <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'সম্ভাব্য লাভ ও মার্জিন' : 'Potential Profit'}</th>
            <th className="py-3 px-2.5 font-bold text-center">{isBn ? 'বিক্রি' : 'Sold'}</th>
            <th className="py-3 px-2.5 font-bold text-center">{isBn ? 'ট্রান্সফার' : 'Transferred'}</th>
            <th className="py-3 px-2.5 font-bold text-center">{isBn ? 'সমন্বয়' : 'Adjusted'}</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-500/12">
          {pagedProducts.length === 0 ? (
            <tr>
              <td colSpan={11} className="py-12 text-center opacity-55">
                {isBn ? 'কোনো স্টক তথ্য পাওয়া যায়নি।' : 'No stock records match this filter.'}
              </td>
            </tr>
          ) : (
            pagedProducts.map((p) => {
              const qtyNum = Number(p.current_stock || 0);
              const pct = Math.min(100, Math.round((qtyNum / maxStockVal) * 100));
              const costVal = Number(p.stock_value_purchase || 0);
              const profitVal = Number(p.potential_profit || 0);
              const marginPct = costVal > 0 ? (profitVal / costVal) * 100 : 0;
              const soldNum = Number(p.total_sold_units || 0);
              const trfNum = Number(p.total_transferred_units || 0);
              const adjNum = Number(p.total_adjusted_units || 0);

              return (
                <tr key={p.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5 min-w-[200px]">
                      <div className="w-8 h-8 rounded-xl bg-slate-500/10 flex items-center justify-center shrink-0">
                        <Package className="w-4 h-4 opacity-60" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold truncate max-w-[240px]" title={!isBn && p.name_en ? p.name_en : p.name}>
                          {!isBn && p.name_en ? p.name_en : p.name}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[11px]">
                          {p.category_name && (
                            <span className="opacity-55 truncate max-w-[160px]" title={p.category_name}>
                              {p.category_name}
                            </span>
                          )}
                          {p.lot_numbers && (
                            <span className="px-1.5 py-0.2 rounded bg-violet-500/10 text-violet-700 font-mono text-[10px]">
                              Lot: {p.lot_numbers}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap">
                    <code className="px-1.5 py-0.5 rounded bg-slate-500/10 font-mono text-[11px] font-semibold">
                      {p.sku}
                    </code>
                    {p.brand_name && (
                      <div className="text-[10px] opacity-60 mt-0.5 truncate max-w-[110px]">
                        {p.brand_name}
                      </div>
                    )}
                  </td>

                  <td className="py-3 px-3.5 whitespace-nowrap">
                    <span className="inline-flex px-2 py-0.5 rounded-lg bg-slate-500/8 text-[11px] font-medium">
                      {p.location_names || '—'}
                    </span>
                  </td>

                  <td className="py-3 px-3.5 text-right font-semibold ss-num whitespace-nowrap">
                    {formatBDT(Number(p.default_sell_price || 0))}
                  </td>

                  <td className="py-3 px-3.5 whitespace-nowrap min-w-[130px]">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold ss-num ${
                          qtyNum <= 0
                            ? 'bg-rose-500/12 text-rose-600'
                            : qtyNum <= 30
                              ? 'bg-amber-500/12 text-amber-700'
                              : 'bg-emerald-500/12 text-emerald-700'
                        }`}
                      >
                        {qtyNum.toFixed(2)} {p.unit_short_name}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-500/12 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          qtyNum <= 0
                            ? 'bg-rose-500'
                            : qtyNum <= 30
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </td>

                  <td className="py-3 px-3.5 text-right ss-num whitespace-nowrap opacity-85">
                    {formatBDT(costVal)}
                  </td>

                  <td className="py-3 px-3.5 text-right ss-num font-bold whitespace-nowrap">
                    {formatBDT(p.stock_value_sale)}
                  </td>

                  <td className="py-3 px-3.5 text-right whitespace-nowrap">
                    <div className="font-bold text-emerald-600 ss-num">{formatBDT(profitVal)}</div>
                    <span className="inline-flex px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-700 text-[10px] font-bold ss-num">
                      +{marginPct.toFixed(1)}%
                    </span>
                  </td>

                  <td className="py-3 px-2.5 text-center ss-num whitespace-nowrap">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-700 text-[11px] font-semibold">
                      {soldNum}
                    </span>
                  </td>
                  <td className="py-3 px-2.5 text-center ss-num whitespace-nowrap">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold ${trfNum > 0 ? 'bg-sky-500/12 text-sky-700' : 'bg-slate-500/8 opacity-50'}`}>
                      {trfNum}
                    </span>
                  </td>
                  <td className="py-3 px-2.5 text-center ss-num whitespace-nowrap">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold ${adjNum > 0 ? 'bg-amber-500/12 text-amber-700' : 'bg-slate-500/8 opacity-50'}`}>
                      {adjNum}
                    </span>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>

        {activeRowsCount > 0 && (
          <tfoot className="bg-slate-500/6 border-t border-slate-500/15 font-bold text-xs">
            <tr>
              <td colSpan={5} className="py-3 px-4 text-right opacity-75">
                {isBn ? 'সর্বমোট (ফিল্টারকৃত):' : 'Total (Filtered):'}
              </td>
              <td className="py-3 px-3.5 text-right ss-num whitespace-nowrap">
                {formatBDT(summary.valPurchase)}
              </td>
              <td className="py-3 px-3.5 text-right ss-num whitespace-nowrap">
                {formatBDT(summary.valSale)}
              </td>
              <td className="py-3 px-3.5 text-right ss-num text-emerald-600 whitespace-nowrap">
                <div>{formatBDT(summary.profit)}</div>
                <span className="text-[10px] opacity-80">+{summary.overallMargin.toFixed(1)}%</span>
              </td>
              <td className="py-3 px-2.5 text-center ss-num text-emerald-700">{summary.sold}</td>
              <td className="py-3 px-2.5 text-center ss-num text-sky-700">{summary.transferred}</td>
              <td className="py-3 px-2.5 text-center ss-num text-amber-700">{summary.adjusted}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
