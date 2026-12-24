import { Trash2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';
import {
  buildAdjustmentsExportConfig,
  getAdjustmentColumns,
  type StockAdjustmentRow,
} from './stockAdjustmentsTypes';

interface StockAdjustmentsTableSectionProps {
  isBn: boolean;
  isLoading: boolean;
  rows: StockAdjustmentRow[];
  pagedRows: StockAdjustmentRow[];
  summary: { totalVal: number; totalRecovered: number; totalQty: number };
  search: string;
  onSearchChange: (val: string) => void;
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (n: number) => void;
  hiddenCols: string[];
  toggleColumn: (k: string) => void;
  isColVisible: (k: string) => boolean;
  onDelete: (id: number) => void;
}

export function StockAdjustmentsTableSection({
  isBn,
  isLoading,
  rows,
  pagedRows,
  summary,
  search,
  onSearchChange,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  hiddenCols,
  toggleColumn,
  isColVisible,
  onDelete,
}: StockAdjustmentsTableSectionProps) {
  const footerLeadSpan = ['actions', 'date', 'ref', 'location', 'type'].filter(isColVisible).length;

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <DataTableToolbar
        search={search}
        onSearchChange={onSearchChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        columns={getAdjustmentColumns(isBn)}
        hiddenColumns={hiddenCols}
        onToggleColumn={toggleColumn}
        exportConfig={buildAdjustmentsExportConfig(isBn, rows)}
      />

      <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              {isColVisible('actions') && <th className="py-3 px-3.5 font-bold no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>}
              {isColVisible('date') && <th className="py-3 px-3.5 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
              {isColVisible('ref') && <th className="py-3 px-3.5 font-bold">{isBn ? 'রেফারেন্স নং' : 'Ref No'}</th>}
              {isColVisible('location') && <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
              {isColVisible('type') && <th className="py-3 px-3.5 font-bold">{isBn ? 'অ্যাডজাস্টমেন্ট ধরন' : 'Adjustment Type'}</th>}
              {isColVisible('total') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>}
              {isColVisible('recovered') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'ফেরত পাওয়া' : 'Recovered'}</th>}
              {isColVisible('details') && <th className="py-3 px-3.5 font-bold">{isBn ? 'পণ্যের বিবরণ' : 'Stock Details'}</th>}
              {isColVisible('reason') && <th className="py-3 px-3.5 font-bold">{isBn ? 'কারণ' : 'Reason'}</th>}
              {isColVisible('added_by') && <th className="py-3 px-3.5 font-bold">{isBn ? 'যোগ করেছেন' : 'Added By'}</th>}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={10} className="py-12 text-center opacity-55">
                  {isBn ? 'লোড হচ্ছে...' : 'Loading stock adjustments...'}
                </td>
              </tr>
            ) : pagedRows.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-12 text-center opacity-55">
                  {isBn ? 'কোনো স্টক অ্যাডজাস্টমেন্ট পাওয়া যায়নি।' : 'No stock adjustments found.'}
                </td>
              </tr>
            ) : (
              pagedRows.map((a) => {
                const dt = formatBDDateTime(a.transaction_date);
                const isInc = a.sub_type === 'increase';
                const isAbnormal = a.adjustment_type === 'abnormal';
                return (
                  <tr key={a.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                    {isColVisible('actions') && (
                      <td className="py-3 px-3.5 no-print whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                isBn ? `অ্যাডজাস্টমেন্ট ${a.ref_no} ডিলিট করতে চান?` : `Delete adjustment ${a.ref_no}?`
                              )
                            ) {
                              onDelete(a.id);
                            }
                          }}
                          className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                          title={isBn ? 'ডিলিট' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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
                        <code style={{ color: 'var(--ss-accent)' }} className="px-2 py-0.5 rounded-md bg-slate-500/8 font-mono font-bold text-[11px]">
                          {a.ref_no}
                        </code>
                      </td>
                    )}

                    {isColVisible('location') && (
                      <td className="py-3 px-3.5 whitespace-nowrap opacity-85">{a.location_name}</td>
                    )}

                    {isColVisible('type') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                              isInc
                                ? 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20'
                                : 'bg-rose-500/12 text-rose-700 border-rose-500/20'
                            }`}
                          >
                            {isInc ? 'Product (+)' : 'Product (-)'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                              isAbnormal ? 'bg-amber-500/12 text-amber-700' : 'bg-slate-500/10 opacity-75'
                            }`}
                          >
                            {a.adjustment_type}
                          </span>
                        </div>
                      </td>
                    )}

                    {isColVisible('total') && (
                      <td className="py-3 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                        {formatBDT(Number(a.final_total))}
                      </td>
                    )}

                    {isColVisible('recovered') && (
                      <td className="py-3 px-3.5 text-right ss-num whitespace-nowrap text-emerald-600 font-semibold">
                        {formatBDT(Number(a.total_amount_recovered))}
                      </td>
                    )}

                    {isColVisible('details') && (
                      <td className="py-3 px-3.5 max-w-[260px]">
                        <p className="truncate opacity-85" title={a.details_text || undefined}>
                          {a.details_text || '—'}
                        </p>
                      </td>
                    )}

                    {isColVisible('reason') && (
                      <td className="py-3 px-3.5 max-w-[180px]">
                        <p className="truncate opacity-75" title={a.additional_notes || undefined}>
                          {a.additional_notes || '—'}
                        </p>
                      </td>
                    )}

                    {isColVisible('added_by') && (
                      <td className="py-3 px-3.5 whitespace-nowrap opacity-80">{a.added_by_name || '—'}</td>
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
                  <td className="py-3 px-3.5 text-right ss-num">{formatBDT(summary.totalVal)}</td>
                )}
                {isColVisible('recovered') && (
                  <td className="py-3 px-3.5 text-right ss-num text-emerald-600">{formatBDT(summary.totalRecovered)}</td>
                )}
                <td
                  colSpan={Math.max(0, ['details', 'reason', 'added_by'].filter(isColVisible).length)}
                  className="py-3 px-3.5 text-right ss-num opacity-75"
                >
                  {isBn ? 'মোট পরিমাণ:' : 'Total Qty:'} {summary.totalQty.toFixed(2)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <DataTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={onPageChange} />
    </div>
  );
}
