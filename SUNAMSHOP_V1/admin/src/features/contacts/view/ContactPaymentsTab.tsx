import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { paymentMethodLabel } from '../../../lib/sales-constants';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';
import type { ContactPayRow } from './contactViewTypes';

interface ContactPaymentsTabProps {
  isBn: boolean;
  contactId: string;
  contactName: string;
  paySearch: string;
  onPaySearchChange: (v: string) => void;
  filteredPayments: ContactPayRow[];
  pagedPay: ContactPayRow[];
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (n: number) => void;
}

export function ContactPaymentsTab({
  isBn,
  contactId,
  contactName,
  paySearch,
  onPaySearchChange,
  filteredPayments,
  pagedPay,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: ContactPaymentsTabProps) {
  return (
    <div className="space-y-4">
      <DataTableToolbar
        search={paySearch}
        onSearchChange={onPaySearchChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        exportConfig={{
          filename: `${contactId}-payments`,
          title: `${contactName} — Payments`,
          headers: ['Paid On', 'Ref No', 'Method', 'Note', 'Amount'],
          rows: filteredPayments.map((p) => [
            formatBDDateTime(p.paid_on).full,
            p.payment_ref_no ?? '-',
            paymentMethodLabel(p.method),
            p.note ?? '',
            p.amount,
          ]),
        }}
      />

      <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              <th className="py-3 px-3.5 font-bold">{isBn ? 'তারিখ ও সময়' : 'Paid On'}</th>
              <th className="py-3 px-3.5 font-bold">{isBn ? 'রেফারেন্স' : 'Payment Ref'}</th>
              <th className="py-3 px-3.5 font-bold">{isBn ? 'পেমেন্ট মাধ্যম' : 'Method'}</th>
              <th className="py-3 px-3.5 font-bold">{isBn ? 'নোট' : 'Note'}</th>
              <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'পরিমাণ' : 'Amount'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {filteredPayments.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center opacity-55">
                  {isBn ? 'এখনো কোনো পেমেন্ট রেকর্ড নেই।' : 'No payments recorded yet.'}
                </td>
              </tr>
            ) : (
              pagedPay.map((p) => {
                const dt = formatBDDateTime(p.paid_on);
                return (
                  <tr key={p.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <div className="font-semibold ss-num">{dt.date}</div>
                      <div className="text-[11px] opacity-55 ss-num">{dt.time}</div>
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <code className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px]">
                        {p.payment_ref_no || `PAY-${p.id}`}
                      </code>
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 text-[11px] font-semibold">
                        {paymentMethodLabel(p.method)}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 opacity-80">{p.note || '—'}</td>
                    <td className="py-3 px-3.5 text-right font-bold ss-num text-emerald-600 whitespace-nowrap">
                      {formatBDT(Number(p.amount))}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {filteredPayments.length > 0 && (
            <tfoot className="bg-slate-500/6 border-t border-slate-500/15 font-bold text-xs">
              <tr>
                <td colSpan={4} className="py-3 px-3.5 text-right opacity-75">
                  {isBn ? 'সর্বমোট পেমেন্ট:' : 'Total Payments:'}
                </td>
                <td className="py-3 px-3.5 text-right ss-num text-emerald-600">
                  {formatBDT(filteredPayments.reduce((s, p) => s + Number(p.amount || 0), 0))}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <DataTablePagination total={filteredPayments.length} page={page} pageSize={pageSize} onPageChange={onPageChange} />
    </div>
  );
}
