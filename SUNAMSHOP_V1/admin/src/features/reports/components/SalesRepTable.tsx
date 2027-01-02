import { Link } from 'react-router-dom';
import { Loader2, UserCheck } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';

export type SalesRepTab = 'sales_added' | 'sales_with_commission' | 'expenses';

interface SalesRepTableProps {
  tab: SalesRepTab;
  isBn: boolean;
  isLoading: boolean;
  pagedRows: Record<string, unknown>[];
  filteredCount: number;
  tabTotals: { total: number; paid: number; due: number; commission: number };
  isColVisible: (key: string) => boolean;
}

export function SalesRepTable({
  tab,
  isBn,
  isLoading,
  pagedRows,
  filteredCount,
  tabTotals,
  isColVisible,
}: SalesRepTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            {isColVisible('date') && <th className="py-3.5 px-4 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
            {isColVisible('ref') && (
              <th className="py-3.5 px-3 font-bold">
                {tab === 'expenses' ? (isBn ? 'রেফারেন্স নং' : 'Ref No') : isBn ? 'চালান নং' : 'Invoice No'}
              </th>
            )}
            {isColVisible('party') && (
              <th className="py-3.5 px-3 font-bold">
                {tab === 'expenses'
                  ? isBn
                    ? 'খরচের ক্যাটাগরি'
                    : 'Category'
                  : tab === 'sales_with_commission'
                    ? isBn
                      ? 'কাস্টমার ও এজেন্ট'
                      : 'Customer & Agent'
                    : isBn
                      ? 'কাস্টমার'
                      : 'Customer'}
              </th>
            )}
            {tab !== 'sales_with_commission' && isColVisible('staff') && (
              <th className="py-3.5 px-3 font-bold">{isBn ? 'প্রতিনিধি / এন্ট্রি' : 'Staff / By'}</th>
            )}
            {isColVisible('location') && <th className="py-3.5 px-3 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
            {isColVisible('status') && <th className="py-3.5 px-3 font-bold">{isBn ? 'অবস্থা' : 'Status'}</th>}
            {tab !== 'expenses' && isColVisible('paid') && (
              <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'পরিশোধিত' : 'Paid'}</th>
            )}
            {tab !== 'expenses' && isColVisible('due') && (
              <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'বাকি' : 'Due'}</th>
            )}
            {isColVisible('total') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>}
            {tab === 'sales_with_commission' && isColVisible('commission') && (
              <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'কমিশন' : 'Commission'}</th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={9} className="py-12 text-center opacity-60">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isBn ? 'লোড হচ্ছে...' : 'Loading data...'}
                </span>
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={9} className="py-12 text-center opacity-55">
                {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No records found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r, i) => {
              const dt = formatBDDateTime(String(r.transaction_date ?? ''));
              const status = String(r.payment_status ?? '').toLowerCase();
              const finalAmt = Number(r.final_total ?? 0);
              const paidAmt = Number(r.paid_amount ?? 0);
              const dueAmt = tab === 'sales_added' ? Number(r.due_amount ?? Math.max(0, finalAmt - paidAmt)) : Math.max(0, finalAmt - paidAmt);

              return (
                <tr key={i} className="hover:bg-slate-500/5 transition-colors">
                  {isColVisible('date') && (
                    <td className="py-3 px-4 whitespace-nowrap ss-num">
                      <div className="font-semibold">{dt.date}</div>
                      {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                    </td>
                  )}
                  {isColVisible('ref') && (
                    <td className="py-3 px-3 whitespace-nowrap">
                      <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                        {String(r.invoice_no ?? r.ref_no ?? '')}
                      </code>
                    </td>
                  )}
                  {isColVisible('party') && (
                    <td className="py-3 px-3 whitespace-nowrap">
                      {tab === 'expenses' ? (
                        <div>
                          <span className="font-semibold">{String(r.category_name ?? '—')}</span>
                          {Boolean(r.additional_notes) && (
                            <p className="text-[11px] opacity-55 truncate max-w-[200px]">
                              {String(r.additional_notes)}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div>
                          {r.customer_id ? (
                            <Link
                              to={`/contacts/customers?details=${String(r.customer_id)}`}
                              style={{ color: 'var(--ss-accent)' }}
                              className="font-semibold hover:underline"
                            >
                              {String(r.customer_name ?? 'Walk-In Customer')}
                            </Link>
                          ) : (
                            <span className="font-semibold">{String(r.customer_name ?? '—')}</span>
                          )}
                          {tab === 'sales_with_commission' && Boolean(r.agent_name) && (
                            <div className="text-[11px] text-indigo-600 font-medium mt-0.5">
                              {isBn ? 'এজেন্ট:' : 'Agent:'} {String(r.agent_name)} ({Number(r.cmmsn_percent ?? 0)}%)
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  )}
                  {tab !== 'sales_with_commission' && isColVisible('staff') && (
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-500/8 text-[11px] font-medium">
                        <UserCheck className="w-3 h-3 opacity-60" />
                        {String(r.added_by_name ?? '—')}
                      </span>
                    </td>
                  )}
                  {isColVisible('location') && (
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-slate-500/10 text-[11px] font-medium">
                        {String(r.location_name ?? '')}
                      </span>
                    </td>
                  )}
                  {isColVisible('status') && (
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                          status === 'paid'
                            ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20'
                            : status === 'partial'
                              ? 'bg-amber-500/10 text-amber-700 border-amber-500/20'
                              : 'bg-rose-500/10 text-rose-700 border-rose-500/20'
                        }`}
                      >
                        {status || '—'}
                      </span>
                    </td>
                  )}
                  {tab !== 'expenses' && isColVisible('paid') && (
                    <td className={`py-3 px-3 text-right whitespace-nowrap ss-num ${paidAmt > 0 ? 'text-emerald-600 font-semibold' : 'opacity-40'}`}>
                      {formatBDT(paidAmt)}
                    </td>
                  )}
                  {tab !== 'expenses' && isColVisible('due') && (
                    <td className={`py-3 px-3 text-right whitespace-nowrap ss-num ${dueAmt > 0 ? 'text-rose-600 font-semibold' : 'opacity-40'}`}>
                      {formatBDT(dueAmt)}
                    </td>
                  )}
                  {isColVisible('total') && (
                    <td className="py-3 px-4 text-right font-bold whitespace-nowrap ss-num">
                      {formatBDT(finalAmt)}
                    </td>
                  )}
                  {tab === 'sales_with_commission' && isColVisible('commission') && (
                    <td className="py-3 px-4 text-right text-indigo-600 font-bold whitespace-nowrap ss-num">
                      {formatBDT(Number(r.commission_amount ?? 0))}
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
              <td
                colSpan={
                  tab === 'sales_with_commission'
                    ? 5
                    : tab === 'expenses'
                      ? 6
                      : 6
                }
                className="py-3 px-4"
              >
                {isBn ? `মোট (${filteredCount} টি রেকর্ড)` : `Total (${filteredCount} records)`}
              </td>
              {tab !== 'expenses' && isColVisible('paid') && (
                <td className="py-3 px-3 text-right ss-num text-emerald-600">{formatBDT(tabTotals.paid)}</td>
              )}
              {tab !== 'expenses' && isColVisible('due') && (
                <td className="py-3 px-3 text-right ss-num text-rose-600">{formatBDT(tabTotals.due)}</td>
              )}
              {isColVisible('total') && (
                <td className="py-3 px-4 text-right ss-num">{formatBDT(tabTotals.total)}</td>
              )}
              {tab === 'sales_with_commission' && isColVisible('commission') && (
                <td className="py-3 px-4 text-right ss-num text-indigo-600">{formatBDT(tabTotals.commission)}</td>
              )}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
