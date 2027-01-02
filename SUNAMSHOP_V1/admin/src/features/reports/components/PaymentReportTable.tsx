import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { PaymentMethodBadge } from './PaymentMethodBadge';

export interface PaymentReportRow {
  id: number;
  payment_ref_no: string;
  paid_on: string;
  amount: string;
  method: string;
  supplier_id?: number | null;
  supplier_name?: string;
  customer_id?: number | null;
  customer_name?: string;
  customer_group_name?: string | null;
  purchase_ref_no?: string;
  sell_invoice_no?: string;
}

interface PaymentReportTableProps {
  isPurchase: boolean;
  isBn: boolean;
  isLoading: boolean;
  pagedRows: PaymentReportRow[];
  filteredCount: number;
  totalAmount: number;
  isColVisible: (key: string) => boolean;
}

export function PaymentReportTable({
  isPurchase,
  isBn,
  isLoading,
  pagedRows,
  filteredCount,
  totalAmount,
  isColVisible,
}: PaymentReportTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            {isColVisible('ref') && <th className="py-3.5 px-4 font-bold">{isBn ? 'রেফারেন্স নং' : 'Payment Ref'}</th>}
            {isColVisible('date') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'পরিশোধের তারিখ' : 'Paid On'}</th>}
            {isColVisible('amount') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'টাকার পরিমাণ' : 'Amount'}</th>}
            {isColVisible('contact') && (
              <th className="py-3.5 px-3.5 font-bold">
                {isPurchase ? (isBn ? 'সাপ্লায়ার' : 'Supplier') : isBn ? 'কাস্টমার' : 'Customer'}
              </th>
            )}
            {!isPurchase && isColVisible('group') && (
              <th className="py-3.5 px-3.5 font-bold">{isBn ? 'ক্রেতার গ্রুপ' : 'Customer Group'}</th>
            )}
            {isColVisible('method') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'পেমেন্টের মাধ্যম' : 'Method'}</th>}
            {isColVisible('tx') && (
              <th className="py-3.5 px-4 font-bold">
                {isPurchase ? (isBn ? 'ক্রয় রেফ' : 'Purchase') : isBn ? 'বিক্রয় চালান' : 'Sale Invoice'}
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={7} className="py-12 text-center opacity-60">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isBn ? 'লোড হচ্ছে...' : 'Loading payments...'}
                </span>
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-12 text-center opacity-55">
                {isBn ? 'কোনো পেমেন্ট রেকর্ড পাওয়া যায়নি।' : 'No payment records found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r) => {
              const dt = formatBDDateTime(r.paid_on);
              const txCode = r.purchase_ref_no ?? r.sell_invoice_no ?? '';
              return (
                <tr key={r.id} className="hover:bg-slate-500/5 transition-colors">
                  {isColVisible('ref') && (
                    <td className="py-3 px-4 whitespace-nowrap">
                      <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                        {r.payment_ref_no}
                      </code>
                    </td>
                  )}
                  {isColVisible('date') && (
                    <td className="py-3 px-3.5 whitespace-nowrap ss-num">
                      <div className="font-semibold">{dt.date}</div>
                      {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                    </td>
                  )}
                  {isColVisible('amount') && (
                    <td
                      className={`py-3 px-3.5 text-right whitespace-nowrap font-bold ss-num ${
                        isPurchase ? 'text-sky-700' : 'text-emerald-600'
                      }`}
                    >
                      {formatBDT(Number(r.amount))}
                    </td>
                  )}
                  {isColVisible('contact') && (
                    <td className="py-3 px-3.5 font-semibold whitespace-nowrap">
                      {isPurchase && r.supplier_id ? (
                        <Link
                          to={`/contacts/suppliers?details=${r.supplier_id}`}
                          style={{ color: 'var(--ss-accent)' }}
                          className="hover:underline"
                        >
                          {r.supplier_name ?? '—'}
                        </Link>
                      ) : !isPurchase && r.customer_id ? (
                        <Link
                          to={`/contacts/customers?details=${r.customer_id}`}
                          style={{ color: 'var(--ss-accent)' }}
                          className="hover:underline"
                        >
                          {r.customer_name ?? '—'}
                        </Link>
                      ) : (
                        r.supplier_name ?? r.customer_name ?? '—'
                      )}
                    </td>
                  )}
                  {!isPurchase && isColVisible('group') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      {r.customer_group_name ? (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 border border-indigo-500/20 text-[11px] font-semibold">
                          {r.customer_group_name}
                        </span>
                      ) : (
                        <span className="opacity-45">—</span>
                      )}
                    </td>
                  )}
                  {isColVisible('method') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <PaymentMethodBadge method={r.method} />
                    </td>
                  )}
                  {isColVisible('tx') && (
                    <td className="py-3 px-4 whitespace-nowrap">
                      {txCode ? (
                        <code className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px] font-semibold">
                          {txCode}
                        </code>
                      ) : (
                        <span className="opacity-45">—</span>
                      )}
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
              <td colSpan={isColVisible('ref') && isColVisible('date') ? 2 : 1} className="py-3 px-4">
                {isBn ? `মোট (${filteredCount} টি পেমেন্ট)` : `Total (${filteredCount} payments)`}
              </td>
              {isColVisible('amount') && (
                <td className={`py-3 px-3.5 text-right ss-num ${isPurchase ? 'text-sky-700' : 'text-emerald-600'}`}>
                  {formatBDT(totalAmount)}
                </td>
              )}
              <td colSpan={isPurchase ? 3 : 4} />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
