import { Eye, Printer, Trash2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';
import { statusPillClasses, type SellReturnRow } from './returnShipmentTypes';

interface SellReturnsTableSectionProps {
  isBn: boolean;
  isLoading: boolean;
  rows: SellReturnRow[];
  paginatedRows: SellReturnRow[];
  totalReturned: number;
  totalDue: number;
  search: string;
  onSearchChange: (val: string) => void;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  page: number;
  onPageChange: (page: number) => void;
  hiddenCols: string[];
  toggleColumn: (key: string) => void;
  isColVisible: (key: string) => boolean;
  onViewDetail: (row: SellReturnRow) => void;
  onPreviewParentSale: (parentId: number) => Promise<void>;
  onDelete?: (row: SellReturnRow) => void;
}

export function SellReturnsTableSection({
  isBn,
  isLoading,
  rows,
  paginatedRows,
  totalReturned,
  totalDue,
  search,
  onSearchChange,
  pageSize,
  onPageSizeChange,
  page,
  onPageChange,
  hiddenCols,
  toggleColumn,
  isColVisible,
  onViewDetail,
  onPreviewParentSale,
  onDelete,
}: SellReturnsTableSectionProps) {
  const returnColumns = [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'invoice', label: isBn ? 'ক্রেডিট নোট নং' : 'Credit Note No' },
    { key: 'parent', label: isBn ? 'মূল চালান' : 'Parent Sale' },
    { key: 'customer', label: isBn ? 'কাস্টমার' : 'Customer' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'status', label: isBn ? 'পরিশোধের অবস্থা' : 'Payment Status' },
    { key: 'total', label: isBn ? 'মোট ফেরত টাকা' : 'Total Return' },
    { key: 'due', label: isBn ? 'বাকি রিফান্ড' : 'Payment Due' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <DataTableToolbar
        search={search}
        onSearchChange={onSearchChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        columns={returnColumns}
        hiddenColumns={hiddenCols}
        onToggleColumn={toggleColumn}
        exportConfig={{
          filename: 'sell-returns',
          title: isBn ? 'বিক্রয় ফেরতের তালিকা' : 'Sell Returns',
          headers: [
            isBn ? 'তারিখ ও সময়' : 'Date & Time',
            isBn ? 'ক্রেডিট নোট নং' : 'Credit Note No',
            isBn ? 'মূল চালান' : 'Parent Sale',
            isBn ? 'কাস্টমার' : 'Customer',
            isBn ? 'শাখা' : 'Location',
            isBn ? 'অবস্থা' : 'Payment Status',
            isBn ? 'মোট টাকা' : 'Total Return',
            isBn ? 'বাকি রিফান্ড' : 'Payment Due',
          ],
          rows: rows.map((r) => [
            formatBDDateTime(r.transaction_date).full,
            r.invoice_no,
            r.parent_invoice_no ?? '-',
            r.customer_name,
            r.location_name,
            r.payment_status,
            r.final_total,
            r.payment_due,
          ]),
        }}
      />

      <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              {isColVisible('actions') && (
                <th className="py-3 px-3.5 font-bold no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
              )}
              {isColVisible('date') && (
                <th className="py-3 px-3.5 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
              )}
              {isColVisible('invoice') && (
                <th className="py-3 px-3.5 font-bold">{isBn ? 'ক্রেডিট নোট নং' : 'Credit Note No'}</th>
              )}
              {isColVisible('parent') && (
                <th className="py-3 px-3.5 font-bold">{isBn ? 'মূল চালান' : 'Parent Sale'}</th>
              )}
              {isColVisible('customer') && (
                <th className="py-3 px-3.5 font-bold">{isBn ? 'কাস্টমার' : 'Customer'}</th>
              )}
              {isColVisible('location') && (
                <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
              )}
              {isColVisible('status') && (
                <th className="py-3 px-3.5 font-bold">{isBn ? 'পরিশোধের অবস্থা' : 'Status'}</th>
              )}
              {isColVisible('total') && (
                <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট ফেরত' : 'Total Return'}</th>
              )}
              {isColVisible('due') && (
                <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বাকি রিফান্ড' : 'Refund Due'}</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="py-12 text-center opacity-55">
                  {isBn ? 'লোড হচ্ছে...' : 'Loading returns...'}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center opacity-55">
                  {isBn ? 'কোনো বিক্রয় ফেরত রেকর্ড নেই।' : 'No sell return records found.'}
                </td>
              </tr>
            ) : (
              paginatedRows.map((r) => {
                const dt = formatBDDateTime(r.transaction_date);
                const hasDue = Number(r.payment_due) > 0.009;
                return (
                  <tr
                    key={r.id}
                    className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                  >
                    {isColVisible('actions') && (
                      <td className="py-3 px-3.5 no-print whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onViewDetail(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 font-semibold transition-colors cursor-pointer"
                            title={isBn ? 'বিস্তারিত দেখুন' : 'View Credit Note'}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{isBn ? 'দেখুন' : 'View'}</span>
                          </button>
                          {r.return_parent_id ? (
                            <button
                              type="button"
                              onClick={() => void onPreviewParentSale(r.return_parent_id!)}
                              className="p-1.5 rounded-lg bg-slate-500/10 hover:bg-slate-500/20 transition-colors cursor-pointer"
                              title={isBn ? 'মূল ইনভয়েস প্রিন্ট করুন' : 'Print Parent Invoice'}
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          ) : null}
                          {onDelete && (
                            <button
                              type="button"
                              onClick={() => onDelete(r)}
                              className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                              title={isBn ? 'ডিলিট করুন' : 'Delete'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}

                    {isColVisible('date') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="font-semibold ss-num">{dt.date}</div>
                        <div className="text-[11px] opacity-55 ss-num">{dt.time}</div>
                      </td>
                    )}

                    {isColVisible('invoice') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewDetail(r)}
                          style={{ color: 'var(--ss-accent)' }}
                          className="font-bold hover:underline ss-num cursor-pointer"
                        >
                          {r.invoice_no}
                        </button>
                      </td>
                    )}

                    {isColVisible('parent') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        {r.parent_invoice_no ? (
                          r.return_parent_id ? (
                            <button
                              type="button"
                              onClick={() => void onPreviewParentSale(r.return_parent_id!)}
                              className="inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-500/10 hover:bg-slate-500/20 font-semibold ss-num cursor-pointer transition-colors"
                            >
                              {r.parent_invoice_no}
                            </button>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-500/10 font-semibold ss-num">
                              {r.parent_invoice_no}
                            </span>
                          )
                        ) : (
                          <span className="opacity-45">—</span>
                        )}
                      </td>
                    )}

                    {isColVisible('customer') && (
                      <td className="py-3 px-3.5 font-semibold">{r.customer_name}</td>
                    )}

                    {isColVisible('location') && (
                      <td className="py-3 px-3.5 whitespace-nowrap opacity-80">{r.location_name}</td>
                    )}

                    {isColVisible('status') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide ${statusPillClasses(
                            r.payment_status
                          )}`}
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
                          hasDue ? 'text-rose-600' : 'opacity-65'
                        }`}
                      >
                        {formatBDT(Number(r.payment_due))}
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
                <td
                  colSpan={
                    ['actions', 'date', 'invoice', 'parent', 'customer', 'location', 'status'].filter(
                      isColVisible
                    ).length || 1
                  }
                  className="py-3 px-3.5 text-right opacity-75"
                >
                  {isBn ? 'সর্বমোট (ফিল্টারকৃত):' : 'Total (Filtered):'}
                </td>
                {isColVisible('total') && (
                  <td className="py-3 px-3.5 text-right ss-num">
                    {formatBDT(totalReturned)}
                  </td>
                )}
                {isColVisible('due') && (
                  <td className="py-3 px-3.5 text-right ss-num text-rose-600">
                    {formatBDT(totalDue)}
                  </td>
                )}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <DataTablePagination
        total={rows.length}
        page={page}
        pageSize={pageSize}
        onPageChange={onPageChange}
      />
    </div>
  );
}
