import { CheckCircle2, Clock, DollarSign, Loader2, Receipt, RefreshCw, Trash2, Wallet } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { Can } from '../../../lib/permissions';
import { expenseStatusBadge, type ExpenseRow } from '../types';

interface ExpensesListTableProps {
  isBn: boolean;
  isLoading: boolean;
  pagedRows: ExpenseRow[];
  isColVisible: (key: string) => boolean;
  onPay: (row: ExpenseRow) => void;
  onDelete: (row: ExpenseRow) => void;
}

export function ExpensesKpiStrip({
  isBn,
  stats,
}: {
  isBn: boolean;
  stats: { count: number; totalAmount: number; totalPaid: number; totalDue: number };
}) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'মোট এন্ট্রি' : 'Total Entries'}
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
          <Receipt className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'সর্বমোট খরচ' : 'Total Expense'}
          </p>
          <p className="text-xl font-bold mt-1 ss-num">{formatBDT(stats.totalAmount)}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
          <Wallet className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'মোট পরিশোধিত' : 'Total Paid'}
          </p>
          <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">{formatBDT(stats.totalPaid)}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'বাকি পেমেন্ট' : 'Total Due'}
          </p>
          <p className="text-xl font-bold mt-1 text-rose-600 ss-num">{formatBDT(stats.totalDue)}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
          <Clock className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

export function ExpensesListTable({
  isBn,
  isLoading,
  pagedRows,
  isColVisible,
  onPay,
  onDelete,
}: ExpensesListTableProps) {
  return (
    <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            {isColVisible('actions') && (
              <th className="py-3.5 px-3 font-bold no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
            )}
            {isColVisible('date') && (
              <th className="py-3.5 px-3.5 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
            )}
            {isColVisible('ref') && (
              <th className="py-3.5 px-3.5 font-bold">{isBn ? 'রেফারেন্স নং' : 'Ref No'}</th>
            )}
            {isColVisible('recurring') && (
              <th className="py-3.5 px-3.5 font-bold">{isBn ? 'রিকারিং' : 'Recurring'}</th>
            )}
            {isColVisible('category') && (
              <th className="py-3.5 px-3.5 font-bold">{isBn ? 'খরচের বিষয়' : 'Category'}</th>
            )}
            {isColVisible('location') && (
              <th className="py-3.5 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
            )}
            {isColVisible('status') && (
              <th className="py-3.5 px-3.5 font-bold">{isBn ? 'অবস্থা' : 'Status'}</th>
            )}
            {isColVisible('tax') && (
              <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'ট্যাক্স' : 'Tax'}</th>
            )}
            {isColVisible('total') && (
              <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>
            )}
            {isColVisible('due') && (
              <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'বাকি পেমেন্ট' : 'Due'}</th>
            )}
            {isColVisible('contact') && (
              <th className="py-3.5 px-3.5 font-bold">{isBn ? 'বিস্তারিত / কন্টাক্ট' : 'Details / Contact'}</th>
            )}
            {isColVisible('added_by') && (
              <th className="py-3.5 px-3.5 font-bold">{isBn ? 'যোগ করেছেন' : 'Added By'}</th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={12} className="py-12 text-center opacity-60">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isBn ? 'খরচের তালিকা লোড হচ্ছে...' : 'Loading expenses...'}
                </span>
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={12} className="py-12 text-center opacity-55">
                {isBn ? 'কোনো খরচ রেকর্ড পাওয়া যায়নি।' : 'No expense records found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r) => {
              const dt = formatBDDateTime(r.transaction_date);
              const detailText =
                r.lines?.length > 1
                  ? `${r.lines.length} ${isBn ? 'টি সারি' : 'lines'} (${r.lines.map((l) => l.note || l.category_name).filter(Boolean).join(', ')})`
                  : r.additional_notes || r.lines?.[0]?.note || '';
              return (
                <tr key={r.id} className="hover:bg-slate-500/5 transition-colors">
                  {isColVisible('actions') && (
                    <td className="py-3 px-3 no-print whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {r.payment_due > 0 && (
                          <button
                            type="button"
                            onClick={() => onPay(r)}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 font-semibold transition-colors cursor-pointer"
                            title={isBn ? 'পেমেন্ট যোগ করুন' : 'Add Payment'}
                          >
                            <DollarSign className="w-3.5 h-3.5" />
                            <span className="hidden xl:inline">{isBn ? 'পে' : 'Pay'}</span>
                          </button>
                        )}
                        <Can permission="expense.manage">
                          <button
                            type="button"
                            onClick={() => onDelete(r)}
                            className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                            title={isBn ? 'ডিলিট' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </Can>
                      </div>
                    </td>
                  )}

                  {isColVisible('date') && (
                    <td className="py-3 px-3.5 whitespace-nowrap ss-num">
                      <div className="font-semibold">{dt.date}</div>
                      {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                    </td>
                  )}

                  {isColVisible('ref') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                        {r.ref_no}
                      </code>
                    </td>
                  )}

                  {isColVisible('recurring') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      {r.is_recurring ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 border border-indigo-500/20 text-[10px] font-semibold">
                          <RefreshCw className="w-3 h-3" />
                          Every {r.recur_interval} {r.recur_interval_type}
                        </span>
                      ) : (
                        <span className="opacity-40">—</span>
                      )}
                    </td>
                  )}

                  {isColVisible('category') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <div className="font-semibold">{r.category_name ?? '—'}</div>
                      {r.sub_category_name && (
                        <div className="text-[11px] opacity-60">↳ {r.sub_category_name}</div>
                      )}
                    </td>
                  )}

                  {isColVisible('location') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-slate-500/10 font-medium text-[11px]">
                        {r.location_name}
                      </span>
                    </td>
                  )}

                  {isColVisible('status') && (
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${expenseStatusBadge(r.payment_status)}`}
                        >
                          {r.payment_status}
                        </span>
                        {r.cash_approval_status === 'pending' && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] font-bold border border-amber-300 bg-amber-50 text-amber-800">
                            {isBn ? 'ক্যাশ অনুমোদন বাকি' : 'Pending Cash Approval'}
                          </span>
                        )}
                        {r.cash_approval_status === 'rejected' && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] font-bold border border-rose-300 bg-rose-50 text-rose-700">
                            {isBn ? 'ক্যাশ বাতিলকৃত' : 'Cash Rejected'}
                          </span>
                        )}
                      </div>
                    </td>
                  )}

                  {isColVisible('tax') && (
                    <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num opacity-75">
                      {formatBDT(Number(r.tax_amount))}
                    </td>
                  )}

                  {isColVisible('total') && (
                    <td className="py-3 px-3.5 text-right whitespace-nowrap font-bold ss-num">
                      {formatBDT(Number(r.final_total))}
                    </td>
                  )}

                  {isColVisible('due') && (
                    <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num">
                      {Number(r.payment_due) > 0 ? (
                        <span className="font-bold text-rose-600">
                          {formatBDT(Number(r.payment_due))}
                        </span>
                      ) : (
                        <span className="opacity-45">{formatBDT(0)}</span>
                      )}
                    </td>
                  )}

                  {isColVisible('contact') && (
                    <td className="py-3 px-3.5 max-w-[240px]">
                      {(r.expense_for_name || r.contact_name) && (
                        <div className="font-semibold text-[11px] truncate">
                          {r.expense_for_name || r.contact_name}
                        </div>
                      )}
                      <div className="text-[11px] opacity-70 truncate" title={detailText || undefined}>
                        {detailText || '—'}
                      </div>
                    </td>
                  )}

                  {isColVisible('added_by') && (
                    <td className="py-3 px-3.5 whitespace-nowrap opacity-75">{r.added_by_name}</td>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
