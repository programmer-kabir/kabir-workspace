import { Link } from 'react-router-dom';
import { CheckCircle2, DollarSign, Eye, Paperclip, Pencil, Trash2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { Can } from '../../../lib/permissions';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';
import {
  buildPurchasesExportConfig,
  getPurchaseColumns,
  parsePurchaseDocs,
  paymentStatusClasses,
  purchaseStatusClasses,
  type PurchaseRow,
} from './purchasesListTypes';

interface PurchasesTableSectionProps {
  isBn: boolean;
  isLoading: boolean;
  purchases: PurchaseRow[];
  pagedPurchases: PurchaseRow[];
  totalBill: number;
  totalDue: number;
  totalPurchaseReturn: number;
  search: string;
  onSearchChange: (val: string) => void;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  hiddenCols: string[];
  toggleColumn: (key: string) => void;
  isColVisible: (key: string) => boolean;
  onView: (id: number) => void;
  onOpenMemo: (refNo: string, docs: string[]) => void;
  onOpenPay: (p: PurchaseRow) => void;
  onMarkReceived: (id: number) => void;
  onRequestDelete: (p: PurchaseRow) => void;
}

export function PurchasesTableSection({
  isBn,
  isLoading,
  purchases,
  pagedPurchases,
  totalBill,
  totalDue,
  totalPurchaseReturn,
  search,
  onSearchChange,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  hiddenCols,
  toggleColumn,
  isColVisible,
  onView,
  onOpenMemo,
  onOpenPay,
  onMarkReceived,
  onRequestDelete,
}: PurchasesTableSectionProps) {
  const footerLeadSpan = ['actions', 'date', 'ref', 'location', 'supplier', 'status', 'payment_status'].filter(
    isColVisible
  ).length;

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <DataTableToolbar
        search={search}
        onSearchChange={onSearchChange}
        exportConfig={buildPurchasesExportConfig(isBn, purchases)}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        columns={getPurchaseColumns(isBn)}
        hiddenColumns={hiddenCols}
        onToggleColumn={toggleColumn}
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
              {isColVisible('status') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ক্রয়ের অবস্থা' : 'Status'}</th>}
              {isColVisible('payment_status') && <th className="py-3 px-3.5 font-bold">{isBn ? 'পেমেন্ট অবস্থা' : 'Payment'}</th>}
              {isColVisible('total') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'সর্বমোট' : 'Total'}</th>}
              {isColVisible('paid') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'পরিশোধিত' : 'Paid'}</th>}
              {isColVisible('due') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বাকি পেমেন্ট' : 'Due'}</th>}
              {isColVisible('added_by') && <th className="py-3 px-3.5 font-bold">{isBn ? 'যোগ করেছেন' : 'Added By'}</th>}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={11} className="py-12 text-center opacity-55">
                  {isBn ? 'লোড হচ্ছে...' : 'Loading purchases...'}
                </td>
              </tr>
            ) : pagedPurchases.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-12 text-center opacity-55">
                  {isBn ? 'কোনো ক্রয় রেকর্ড পাওয়া যায়নি।' : 'No purchase records found.'}
                </td>
              </tr>
            ) : (
              pagedPurchases.map((p) => {
                const dt = formatBDDateTime(p.transaction_date);
                const hasDue = Number(p.due_amount) > 0.009;
                const docs = parsePurchaseDocs(p.document);
                return (
                  <tr
                    key={p.id}
                    className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                  >
                    {isColVisible('actions') && (
                      <td className="py-3 px-3.5 no-print whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onView(p.id)}
                            className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 transition-colors cursor-pointer"
                            title={isBn ? 'বিস্তারিত দেখুন' : 'View Details'}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {docs.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onOpenMemo(p.ref_no, docs)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 hover:bg-indigo-500/20 text-[11px] font-bold transition-colors cursor-pointer"
                              title={isBn ? 'মেমো দেখুন' : 'View Memos'}
                            >
                              <Paperclip className="w-3 h-3" />
                              <span>{docs.length}</span>
                            </button>
                          )}

                          {Number(p.due_amount || 0) > 0.01 && (
                            <button
                              type="button"
                              onClick={() => onOpenPay(p)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 text-[11px] font-bold transition-colors cursor-pointer"
                              title={isBn ? 'বাকি পরিশোধ করুন' : 'Pay Due'}
                            >
                              <DollarSign className="w-3 h-3" />
                              <span>{isBn ? 'পরিশোধ' : 'Pay'}</span>
                            </button>
                          )}

                          {p.status !== 'received' && (
                            <button
                              type="button"
                              onClick={() => onMarkReceived(p.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 font-semibold transition-colors cursor-pointer"
                              title={isBn ? 'গৃহীত (Received) হিসেবে চিহ্নিত করুন' : 'Mark Received'}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span className="hidden xl:inline">Received</span>
                            </button>
                          )}

                          <Can permission="purchase.update">
                            <Link
                              to={`/purchases/${p.id}/edit`}
                              className="p-1.5 rounded-lg bg-slate-500/10 hover:bg-slate-500/20 transition-colors"
                              title={isBn ? 'এডিট করুন' : 'Edit Purchase'}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Link>
                          </Can>

                          <Can permission="purchase.delete">
                            <button
                              type="button"
                              onClick={() => onRequestDelete(p)}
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
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="font-semibold ss-num">{dt.date}</div>
                        <div className="text-[11px] opacity-55 ss-num">{dt.time}</div>
                      </td>
                    )}

                    {isColVisible('ref') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onView(p.id)}
                          style={{ color: 'var(--ss-accent)' }}
                          className="font-bold hover:underline ss-num cursor-pointer"
                        >
                          {p.ref_no}
                        </button>
                      </td>
                    )}

                    {isColVisible('location') && (
                      <td className="py-3 px-3.5 whitespace-nowrap opacity-85">{p.location_name}</td>
                    )}

                    {isColVisible('supplier') && (
                      <td className="py-3 px-3.5">
                        <div className="font-semibold">{p.supplier_business_name || p.supplier_name}</div>
                        {p.supplier_business_name && p.supplier_name && p.supplier_business_name.trim().toLowerCase() !== p.supplier_name.trim().toLowerCase() && (
                          <div className="text-[11px] opacity-55">{p.supplier_name}</div>
                        )}
                      </td>
                    )}

                    {isColVisible('status') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide ${purchaseStatusClasses(p.status)}`}
                        >
                          {p.status}
                        </span>
                      </td>
                    )}

                    {isColVisible('payment_status') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide ${paymentStatusClasses(p.payment_status)}`}
                        >
                          {p.payment_status}
                        </span>
                      </td>
                    )}

                    {isColVisible('total') && (
                      <td className="py-3 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                        {formatBDT(Number(p.final_total))}
                      </td>
                    )}

                    {isColVisible('paid') && (
                      <td className="py-3 px-3.5 text-right font-semibold text-emerald-600 ss-num whitespace-nowrap">
                        {formatBDT(
                          p.paid_amount !== undefined && p.paid_amount !== null && p.paid_amount !== ''
                            ? Number(p.paid_amount)
                            : Math.max(0, Number(p.final_total) - Number(p.due_amount || 0))
                        )}
                      </td>
                    )}

                    {isColVisible('due') && (
                      <td
                        className={`py-3 px-3.5 text-right font-semibold ss-num whitespace-nowrap ${
                          hasDue ? 'text-rose-600' : 'opacity-65'
                        }`}
                      >
                        {formatBDT(p.due_amount)}
                      </td>
                    )}

                    {isColVisible('added_by') && (
                      <td className="py-3 px-3.5 whitespace-nowrap opacity-80">{p.added_by_name || '—'}</td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>

          {purchases.length > 0 && (
            <tfoot className="bg-slate-500/6 border-t border-slate-500/15 font-bold text-xs">
              <tr>
                {footerLeadSpan > 0 && (
                  <td colSpan={footerLeadSpan} className="py-3 px-3.5 text-right opacity-75">
                    {isBn ? 'সর্বমোট (ফিল্টারকৃত):' : 'Total (Filtered):'}
                  </td>
                )}
                {isColVisible('total') && (
                  <td className="py-3 px-3.5 text-right ss-num">{formatBDT(totalBill)}</td>
                )}
                {isColVisible('paid') && (
                  <td className="py-3 px-3.5 text-right ss-num text-emerald-600">
                    {formatBDT(Math.max(0, totalBill - totalDue))}
                  </td>
                )}
                {isColVisible('due') && (
                  <td className="py-3 px-3.5 text-right ss-num text-rose-600">{formatBDT(totalDue)}</td>
                )}
                {isColVisible('added_by') && (
                  <td className="py-3 px-3.5 text-[11px] opacity-75 ss-num whitespace-nowrap">
                    {isBn ? 'ফেরত:' : 'Return:'} {formatBDT(totalPurchaseReturn)}
                  </td>
                )}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <DataTablePagination total={purchases.length} page={page} pageSize={pageSize} onPageChange={onPageChange} />
    </div>
  );
}
