import { DollarSign, ExternalLink, Trash2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { resolveUploadUrl } from '../../../components/print/receiptTypes';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';
import {
  buildPurchaseReturnsExportConfig,
  getPurchaseReturnColumns,
  statusPillClasses,
  type PurchaseReturnRow,
} from './purchaseReturnsTypes';

interface PurchaseReturnsTableProps {
  isBn: boolean;
  isLoading: boolean;
  rows: PurchaseReturnRow[];
  pagedRows: PurchaseReturnRow[];
  totalVal: number;
  totalDue: number;
  search: string;
  onSearchChange: (v: string) => void;
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (n: number) => void;
  hiddenCols: string[];
  toggleColumn: (k: string) => void;
  isColVisible: (k: string) => boolean;
  onOpenRefund: (r: PurchaseReturnRow) => void;
  onRequestDelete: (r: PurchaseReturnRow) => void;
}

export function PurchaseReturnsTable({
  isBn,
  isLoading,
  rows,
  pagedRows,
  totalVal,
  totalDue,
  search,
  onSearchChange,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  hiddenCols,
  toggleColumn,
  isColVisible,
  onOpenRefund,
  onRequestDelete,
}: PurchaseReturnsTableProps) {
  const footerLeadSpan = ['actions', 'date', 'ref', 'location', 'supplier', 'status'].filter(
    isColVisible
  ).length;

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <DataTableToolbar
        search={search}
        onSearchChange={onSearchChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        columns={getPurchaseReturnColumns(isBn)}
        hiddenColumns={hiddenCols}
        onToggleColumn={toggleColumn}
        exportConfig={buildPurchaseReturnsExportConfig(isBn, rows)}
      />

      <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              {isColVisible('actions') && <th className="py-3 px-3.5 font-bold no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>}
              {isColVisible('date') && <th className="py-3 px-3.5 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
              {isColVisible('ref') && <th className="py-3 px-3.5 font-bold">{isBn ? 'রেফারেন্স নং' : 'Ref No'}</th>}
              {isColVisible('location') && <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
              {isColVisible('supplier') && <th className="py-3 px-3.5 font-bold">{isBn ? 'সাপ্লায়ার' : 'Supplier'}</th>}
              {isColVisible('status') && <th className="py-3 px-3.5 font-bold">{isBn ? 'পরিশোধের অবস্থা' : 'Status'}</th>}
              {isColVisible('total') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'সর্বমোট' : 'Total'}</th>}
              {isColVisible('due') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বাকি পেমেন্ট' : 'Due'}</th>}
              {isColVisible('document') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ডকুমেন্ট' : 'Document'}</th>}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="py-12 text-center opacity-55">
                  {isBn ? 'লোড হচ্ছে...' : 'Loading purchase returns...'}
                </td>
              </tr>
            ) : pagedRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center opacity-55">
                  {isBn ? 'কোনো ক্রয় ফেরত তথ্য পাওয়া যায়নি।' : 'No purchase returns found.'}
                </td>
              </tr>
            ) : (
              pagedRows.map((r) => {
                const dt = formatBDDateTime(r.transaction_date);
                const hasDue = Number(r.due_amount) > 0.009;
                return (
                  <tr key={r.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                    {isColVisible('actions') && (
                      <td className="py-3 px-3.5 no-print whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {Number(r.due_amount || 0) > 0.01 && (
                            <button
                              type="button"
                              onClick={() => onOpenRefund(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 font-bold transition-colors cursor-pointer"
                              title={isBn ? 'টাকা ফেরত নিন' : 'Receive Refund'}
                            >
                              <DollarSign className="w-3.5 h-3.5" />
                              <span>{isBn ? 'ফেরত নিন' : 'Receive'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRequestDelete(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 font-semibold transition-colors cursor-pointer"
                            title={isBn ? 'ডিলিট' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isBn ? 'ডিলিট' : 'Delete'}</span>
                          </button>
                        </div>
                      </td>
                    )}

                    {isColVisible('date') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="font-semibold ss-num">{dt.date}</div>
                        <div className="text-[11px] opacity-55 ss-num">{dt.time}</div>
                      </td>
                    )}

                    {isColVisible('ref') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span style={{ color: 'var(--ss-accent)' }} className="font-bold ss-num">
                          {r.ref_no}
                        </span>
                        {r.parent_purchase_ref && (
                          <div className="text-[11px] opacity-55 ss-num">PO: {r.parent_purchase_ref}</div>
                        )}
                      </td>
                    )}

                    {isColVisible('location') && (
                      <td className="py-3 px-3.5 whitespace-nowrap opacity-85">{r.location_name}</td>
                    )}

                    {isColVisible('supplier') && (
                      <td className="py-3 px-3.5 font-semibold">{r.supplier_name}</td>
                    )}

                    {isColVisible('status') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide ${statusPillClasses(r.payment_status)}`}
                        >
                          {r.payment_status}
                        </span>
                      </td>
                    )}

                    {isColVisible('total') && (
                      <td className="py-3 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                        {formatBDT(Number(r.final_total))}
                      </td>
                    )}

                    {isColVisible('due') && (
                      <td
                        className={`py-3 px-3.5 text-right font-semibold ss-num whitespace-nowrap ${
                          hasDue ? 'text-amber-600' : 'opacity-65'
                        }`}
                      >
                        {formatBDT(r.due_amount)}
                      </td>
                    )}

                    {isColVisible('document') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        {r.document && resolveUploadUrl(r.document) ? (
                          <a
                            href={resolveUploadUrl(r.document) ?? undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: 'var(--ss-accent)' }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-500/8 hover:bg-slate-500/15 font-semibold transition-colors"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>{isBn ? 'দেখুন' : 'View'}</span>
                          </a>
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

          {rows.length > 0 && (
            <tfoot className="bg-slate-500/6 border-t border-slate-500/15 font-bold text-xs">
              <tr>
                {footerLeadSpan > 0 && (
                  <td colSpan={footerLeadSpan} className="py-3 px-3.5 text-right opacity-75">
                    {isBn ? 'সর্বমোট:' : 'Total:'}
                  </td>
                )}
                {isColVisible('total') && (
                  <td className="py-3 px-3.5 text-right ss-num">{formatBDT(totalVal)}</td>
                )}
                {isColVisible('due') && (
                  <td className="py-3 px-3.5 text-right ss-num text-amber-600">{formatBDT(totalDue)}</td>
                )}
                {isColVisible('document') && <td />}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <DataTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={onPageChange} />
    </div>
  );
}
