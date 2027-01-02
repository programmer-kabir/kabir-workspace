import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';

export interface PurchaseLineRow {
  product_name: string;
  sku: string;
  supplier_id: number | null;
  supplier_name: string | null;
  ref_no: string | null;
  transaction_date: string;
  quantity: string;
  quantity_adjusted: string;
  purchase_price_inc_tax: string;
  subtotal: string;
  lot_number: string | null;
}

interface PurchaseLineReportTableProps {
  isBn: boolean;
  isLoading: boolean;
  pagedRows: PurchaseLineRow[];
  filteredCount: number;
  totals: { qty: number; adj: number; sub: number };
  isColVisible: (key: string) => boolean;
}

export function PurchaseLineReportTable({
  isBn,
  isLoading,
  pagedRows,
  filteredCount,
  totals,
  isColVisible,
}: PurchaseLineReportTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            {isColVisible('product') && <th className="py-3.5 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>}
            {isColVisible('supplier') && <th className="py-3.5 px-3 font-bold">{isBn ? 'সাপ্লায়ার' : 'Supplier'}</th>}
            {isColVisible('ref') && <th className="py-3.5 px-3 font-bold">{isBn ? 'রেফারেন্স নং' : 'Ref No'}</th>}
            {isColVisible('date') && <th className="py-3.5 px-3 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
            {isColVisible('qty') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'পরিমাণ' : 'Qty'}</th>}
            {isColVisible('adj') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'অ্যাডজাস্টেড' : 'Adjusted'}</th>}
            {isColVisible('price') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'ক্রয়মূল্য' : 'Unit Cost'}</th>}
            {isColVisible('subtotal') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'সাবটোটাল' : 'Subtotal'}</th>}
            {isColVisible('lot') && <th className="py-3.5 px-4 font-bold">Lot</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={9} className="py-12 text-center opacity-60">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isBn ? 'লোড হচ্ছে...' : 'Loading purchase lines...'}
                </span>
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={9} className="py-12 text-center opacity-55">
                {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No purchase records found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r, i) => {
              const dt = formatBDDateTime(r.transaction_date);
              const adj = Number(r.quantity_adjusted || 0);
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
                  {isColVisible('supplier') && (
                    <td className="py-3 px-3 font-semibold whitespace-nowrap">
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
                    </td>
                  )}
                  {isColVisible('ref') && (
                    <td className="py-3 px-3 whitespace-nowrap">
                      {r.ref_no ? (
                        <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                          {r.ref_no}
                        </code>
                      ) : (
                        <span className="opacity-45">—</span>
                      )}
                    </td>
                  )}
                  {isColVisible('date') && (
                    <td className="py-3 px-3 whitespace-nowrap ss-num">
                      <div className="font-semibold">{dt.date}</div>
                      {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                    </td>
                  )}
                  {isColVisible('qty') && <td className="py-3 px-3 text-right font-semibold ss-num">{Number(r.quantity).toFixed(2)}</td>}
                  {isColVisible('adj') && (
                    <td className={`py-3 px-3 text-right ss-num ${adj > 0 ? 'text-amber-600 font-semibold' : 'opacity-40'}`}>
                      {adj.toFixed(2)}
                    </td>
                  )}
                  {isColVisible('price') && <td className="py-3 px-3 text-right ss-num">{formatBDT(Number(r.purchase_price_inc_tax))}</td>}
                  {isColVisible('subtotal') && <td className="py-3 px-3 text-right font-bold ss-num">{formatBDT(Number(r.subtotal))}</td>}
                  {isColVisible('lot') && <td className="py-3 px-4 opacity-75">{r.lot_number ?? '—'}</td>}
                </tr>
              );
            })
          )}
        </tbody>
        {filteredCount > 0 && (
          <tfoot className="bg-slate-500/6 border-t border-slate-500/20 font-bold text-xs">
            <tr>
              {isColVisible('product') && <td className="py-3 px-4">{isBn ? `মোট (${filteredCount})` : `Total (${filteredCount})`}</td>}
              {isColVisible('supplier') && <td />}
              {isColVisible('ref') && <td />}
              {isColVisible('date') && <td />}
              {isColVisible('qty') && <td className="py-3 px-3 text-right ss-num">{totals.qty.toFixed(2)}</td>}
              {isColVisible('adj') && <td className="py-3 px-3 text-right ss-num">{totals.adj.toFixed(2)}</td>}
              {isColVisible('price') && <td />}
              {isColVisible('subtotal') && <td className="py-3 px-3 text-right ss-num text-sky-700">{formatBDT(totals.sub)}</td>}
              {isColVisible('lot') && <td />}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
