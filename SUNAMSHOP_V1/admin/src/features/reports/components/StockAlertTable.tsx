import { Link } from 'react-router-dom';
import { AlertTriangle, Loader2, PlusCircle } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';

export interface StockAlertRow {
  product_id: number;
  product_name: string;
  variation_name?: string;
  sku: string;
  purchase_price?: string;
  sell_price?: string;
  location_name: string;
  qty_available: string;
  alert_quantity: string;
  unit_short_name: string;
}

interface StockAlertTableProps {
  isBn: boolean;
  isLoading: boolean;
  pagedRows: StockAlertRow[];
  filteredCount: number;
  page: number;
  pageSize: number;
  stats: {
    total: number;
    outCount: number;
    lowCount: number;
    totalDeficit: number;
    totalReorderCost: number;
  };
  isColVisible: (key: string) => boolean;
}

export function StockAlertTable({
  isBn,
  isLoading,
  pagedRows,
  filteredCount,
  page,
  pageSize,
  stats,
  isColVisible,
}: StockAlertTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            <th className="py-3.5 px-3 w-12 text-center font-bold">#</th>
            {isColVisible('product') && <th className="py-3.5 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>}
            {isColVisible('location') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
            {isColVisible('status') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'অবস্থা' : 'Severity'}</th>}
            {isColVisible('stock') && <th className="py-3.5 px-3.5 font-bold min-w-[180px]">{isBn ? 'বর্তমান বনাম সতর্ক সীমা' : 'Current vs Alert Level'}</th>}
            {isColVisible('deficit') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'ঘাটতি ও আনুমানিক খরচ' : 'Shortage & Est. Cost'}</th>}
            {isColVisible('action') && <th className="py-3.5 px-4 font-bold text-right no-print">{isBn ? 'রিস্টক' : 'Action'}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={7} className="py-12 text-center opacity-60">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isBn ? 'লোড হচ্ছে...' : 'Loading stock alerts...'}
                </span>
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-12 text-center opacity-55">
                {isBn ? 'সব পণ্যের স্টক পর্যাপ্ত আছে।' : 'All products are above alert quantity.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r, i) => {
              const qty = Number(r.qty_available || 0);
              const alertQty = Number(r.alert_quantity || 0);
              const deficit = Math.max(0, alertQty - qty);
              const estCost = deficit * Number(r.purchase_price || 0);
              const isOut = qty <= 0;
              const isCritical = !isOut && qty <= alertQty * 0.5;
              const fillPct = alertQty > 0 ? Math.min(100, Math.max(isOut ? 0 : 6, Math.round((qty / alertQty) * 100))) : 0;

              return (
                <tr key={i} className="hover:bg-slate-500/5 transition-colors">
                  <td className="py-3 px-3 text-center ss-num">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-[11px] font-bold ${
                        isOut ? 'bg-rose-500/15 text-rose-700' : 'bg-amber-500/15 text-amber-700'
                      }`}
                    >
                      {(page - 1) * pageSize + i + 1}
                    </span>
                  </td>

                  {isColVisible('product') && (
                    <td className="py-3 px-4">
                      <Link
                        to={`/products/${r.product_id}/edit`}
                        style={{ color: 'var(--ss-accent)' }}
                        className="font-bold text-[13px] hover:underline block"
                      >
                        {r.product_name}
                      </Link>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] font-semibold opacity-80">
                          {r.sku}
                        </code>
                        {r.variation_name && r.variation_name !== 'DUMMY' && (
                          <span className="text-[10px] opacity-60">· {r.variation_name}</span>
                        )}
                      </div>
                    </td>
                  )}

                  {isColVisible('location') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-500/10 text-[11px] font-semibold">
                        {r.location_name}
                      </span>
                    </td>
                  )}

                  {isColVisible('status') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      {isOut ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/12 text-rose-700 border border-rose-500/25 text-[10px] font-bold uppercase tracking-wider">
                          <AlertTriangle className="w-3 h-3" />
                          {isBn ? 'স্টক শেষ' : 'Out of Stock'}
                        </span>
                      ) : isCritical ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-500/12 text-orange-700 border border-orange-500/25 text-[10px] font-bold uppercase tracking-wider">
                          {isBn ? 'অতি জরুরি' : 'Critical'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/12 text-amber-700 border border-amber-500/25 text-[10px] font-bold uppercase tracking-wider">
                          {isBn ? 'কম স্টক' : 'Low Stock'}
                        </span>
                      )}
                    </td>
                  )}

                  {isColVisible('stock') && (
                    <td className="py-3 px-3.5">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] ss-num">
                          <span className={`font-extrabold ${isOut ? 'text-rose-600' : 'text-amber-700'}`}>
                            {qty.toFixed(2)} {r.unit_short_name}
                          </span>
                          <span className="opacity-60">
                            {isBn ? 'সীমা:' : 'Alert:'} {alertQty.toFixed(2)}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-500/12 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isOut ? 'bg-rose-600' : isCritical ? 'bg-orange-500' : 'bg-amber-500'
                            }`}
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  )}

                  {isColVisible('deficit') && (
                    <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num">
                      <div className="font-bold text-rose-600">
                        -{deficit.toFixed(2)} {r.unit_short_name}
                      </div>
                      {estCost > 0 && <div className="text-[11px] opacity-60">≈ {formatBDT(estCost)}</div>}
                    </td>
                  )}

                  {isColVisible('action') && (
                    <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                      <Link
                        to="/purchases/create"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-semibold text-[11px] transition-colors"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>{isBn ? 'ক্রয় করুন' : 'Restock'}</span>
                      </Link>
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
              <td colSpan={isColVisible('product') ? 2 : 1} className="py-3 px-4">
                {isBn ? `সর্বমোট (${filteredCount} টি পণ্য)` : `Total (${filteredCount} alerts)`}
              </td>
              {isColVisible('location') && <td />}
              {isColVisible('status') && <td />}
              {isColVisible('stock') && (
                <td className="py-3 px-3.5 ss-num opacity-80">
                  {isBn ? 'মোট ঘাটতি:' : 'Total Shortage:'} {stats.totalDeficit.toFixed(2)}
                </td>
              )}
              {isColVisible('deficit') && (
                <td className="py-3 px-3.5 text-right ss-num text-sky-700">≈ {formatBDT(stats.totalReorderCost)}</td>
              )}
              {isColVisible('action') && <td />}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
