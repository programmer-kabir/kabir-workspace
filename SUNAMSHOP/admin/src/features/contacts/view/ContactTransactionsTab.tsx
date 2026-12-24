import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';
import { docStatusBadge, payStatusBadge, type ContactTxRow } from './contactViewTypes';

interface ContactTransactionsTabProps {
  isBn: boolean;
  contactId: string;
  contactName: string;
  txSearch: string;
  onTxSearchChange: (v: string) => void;
  filteredTx: ContactTxRow[];
  pagedTx: ContactTxRow[];
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (n: number) => void;
  onPrintSale: (txId: number) => Promise<void>;
}

export function ContactTransactionsTab({
  isBn,
  contactId,
  contactName,
  txSearch,
  onTxSearchChange,
  filteredTx,
  pagedTx,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onPrintSale,
}: ContactTransactionsTabProps) {
  return (
    <div className="space-y-4">
      <DataTableToolbar
        search={txSearch}
        onSearchChange={onTxSearchChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        exportConfig={{
          filename: `${contactId}-transactions`,
          title: `${contactName} — Transactions`,
          headers: ['Date & Time', 'Type', 'Status', 'Ref / Invoice', 'Payment Status', 'Total'],
          rows: filteredTx.map((t) => [
            formatBDDateTime(t.transaction_date).full,
            t.type.toUpperCase(),
            t.status ?? '',
            t.invoice_no || t.ref_no || '-',
            t.payment_status,
            t.final_total,
          ]),
        }}
      />

      <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              <th className="py-3 px-3.5 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
              <th className="py-3 px-3.5 font-bold">{isBn ? 'ধরন' : 'Type'}</th>
              <th className="py-3 px-3.5 font-bold">{isBn ? 'রেফারেন্স / চালান' : 'Ref / Invoice'}</th>
              <th className="py-3 px-3.5 font-bold">{isBn ? 'অবস্থা' : 'Doc Status'}</th>
              <th className="py-3 px-3.5 font-bold">{isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status'}</th>
              <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {filteredTx.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center opacity-55">
                  {isBn ? 'কোনো লেনদেন পাওয়া যায়নি।' : 'No transactions found.'}
                </td>
              </tr>
            ) : (
              pagedTx.map((t) => {
                const dt = formatBDDateTime(t.transaction_date);
                const refLabel = t.invoice_no || t.ref_no || '—';
                return (
                  <tr key={t.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <div className="font-semibold ss-num">{dt.date}</div>
                      <div className="text-[11px] opacity-55 ss-num">{dt.time}</div>
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-slate-500/10 text-[10px] font-bold uppercase">
                        {t.type.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      {t.type === 'sell' ? (
                        <button
                          type="button"
                          onClick={() => void onPrintSale(t.id)}
                          style={{ color: 'var(--ss-accent)' }}
                          className="font-bold hover:underline ss-num cursor-pointer"
                        >
                          {refLabel}
                        </button>
                      ) : (
                        <span className="font-semibold ss-num">{refLabel}</span>
                      )}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${docStatusBadge(t.status)}`}>
                        {t.status || '—'}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${payStatusBadge(t.payment_status)}`}>
                        {t.payment_status}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                      {formatBDT(Number(t.final_total))}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <DataTablePagination total={filteredTx.length} page={page} pageSize={pageSize} onPageChange={onPageChange} />
    </div>
  );
}
