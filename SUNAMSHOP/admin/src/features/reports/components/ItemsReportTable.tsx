import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';

export interface ItemsReportRow {
  product_name: string;
  sku: string;
  purchase_date: string | null;
  purchase_ref: string | null;
  supplier_id: number | null;
  supplier_name: string | null;
  purchase_price: string | null;
  sell_date: string;
  sell_invoice_no: string;
  customer_id: number | null;
  customer_name: string;
  location_name: string;
  sell_qty: string;
  sell_price: string;
  subtotal: string;
}

interface ItemsReportTableProps {
  isBn: boolean;
  isLoading: boolean;
  pagedRows: ItemsReportRow[];
  filteredCount: number;
  totals: { qty: number; sub: number };
  isColVisible: (key: string) => boolean;
}

export function ItemsReportTable({
  isBn,
  isLoading,
  pagedRows,
  filteredCount,
  totals,
  isColVisible,
}: ItemsReportTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            {isColVisible('product') && <th className="py-3.5 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>}
            {isColVisible('purchase') && <th className="py-3.5 px-3 font-bold">{isBn ? 'ক্রয় ও সাপ্লায়ার' : 'Purchase & Supplier'}</th>}
            {isColVisible('buy_price') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'ক্রয় মূল্য' : 'Buy Price'}</th>}
            {isColVisible('sell_date') && <th className="py-3.5 px-3 font-bold">{isBn ? 'বিক্রয়ের তারিখ' : 'Sell Date'}</th>}
            {isColVisible('invoice') && <th className="py-3.5 px-3 font-bold">{isBn ? 'চালান ও কাস্টমার' : 'Invoice & Customer'}</th>}
            {isColVisible('qty') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'পরিমাণ' : 'Sell Qty'}</th>}
            {isColVisible('sell_price') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'বিক্রয় মূল্য' : 'Sell Price'}</th>}
            {isColVisible('subtotal') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'সাবটোটাল' : 'Subtotal'}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={8} className="py-12 text-center opacity-60">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isBn ? 'লোড হচ্ছে...' : 'Loading items report...'}
                </span>
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={8} className="py-12 text-center opacity-55">
                {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No item traceability records found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r, i) => {
              const dt = formatBDDateTime(r.sell_date);
              return (
                <tr key={i} className="hover:bg-slate-500/5 transition-colors">
                  {isColVisible('product') && (
                    <td className="py-3 px-4">
                      <div className="font-bold text-[13px]">{r.product_name}</div>
                      <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] opacity-75">
                        {r.sku}
                      </code>
                    </td>
                  )}
                  {isColVisible('purchase') && (
                    <td className="py-3 px-3">
                      <div className="font-semibold">
                        {r.supplier_id ? (
                          <Link
                            to={`/contacts/suppliers?details=${r.supplier_id}`}
                            style={{ color: 'var(--ss-accent)' }}
                            className="hover:underline"
                          >
                            {r.supplier_name ?? '—'}
                          </Link>
                        ) : (
                          r.supplier_name ?? '—'
                        )}
                      </div>
                      {r.purchase_ref && <code className="text-[10px] font-mono opacity-65">{r.purchase_ref}</code>}
                    </td>
                  )}
                  {isColVisible('buy_price') && (
                    <td className="py-3 px-3 text-right ss-num">
                      {r.purchase_price ? formatBDT(Number(r.purchase_price)) : '—'}
                    </td>
                  )}
                  {isColVisible('sell_date') && (
                    <td className="py-3 px-3 whitespace-nowrap ss-num">
                      <div className="font-semibold">{dt.date}</div>
                      {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                    </td>
                  )}
                  {isColVisible('invoice') && (
                    <td className="py-3 px-3">
                      <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                        {r.sell_invoice_no}
                      </code>
                      <div className="text-[11px] mt-0.5 font-semibold">
                        {r.customer_id ? (
                          <Link
                            to={`/contacts/customers?details=${r.customer_id}`}
                            style={{ color: 'var(--ss-accent)' }}
                            className="hover:underline"
                          >
                            {r.customer_name}
                          </Link>
                        ) : (
                          <span className="opacity-70">{r.customer_name}</span>
                        )}
                      </div>
                    </td>
                  )}
                  {isColVisible('qty') && (
                    <td className="py-3 px-3 text-right font-semibold ss-num">{Number(r.sell_qty).toFixed(2)}</td>
                  )}
                  {isColVisible('sell_price') && (
                    <td className="py-3 px-3 text-right ss-num">{formatBDT(Number(r.sell_price))}</td>
                  )}
                  {isColVisible('subtotal') && (
                    <td className="py-3 px-4 text-right font-bold text-emerald-600 ss-num">
                      {formatBDT(Number(r.subtotal))}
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
              {isColVisible('product') && <td className="py-3 px-4">{isBn ? `মোট (${filteredCount})` : `Total (${filteredCount})`}</td>}
              {isColVisible('purchase') && <td />}
              {isColVisible('buy_price') && <td />}
              {isColVisible('sell_date') && <td />}
              {isColVisible('invoice') && <td />}
              {isColVisible('qty') && <td className="py-3 px-3 text-right ss-num">{totals.qty.toFixed(2)}</td>}
              {isColVisible('sell_price') && <td />}
              {isColVisible('subtotal') && <td className="py-3 px-4 text-right ss-num text-emerald-600">{formatBDT(totals.sub)}</td>}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
