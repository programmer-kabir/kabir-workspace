import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';

export interface ContactReportRow {
  id: number;
  contact_id: string;
  name: string;
  type: string;
  total_purchase: string;
  total_purchase_return: string;
  total_sell: string;
  total_sell_return: string;
  opening_balance: string;
  due: number;
}

interface CustomerSupplierTableSectionProps {
  isBn: boolean;
  isLoading: boolean;
  allRowsCount: number;
  dueOnly: boolean;
  onDueOnlyChange: (val: boolean) => void;
  search: string;
  onSearchChange: (val: string) => void;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  page: number;
  onPageChange: (page: number) => void;
  hiddenCols: string[];
  toggleColumn: (key: string) => void;
  isColVisible: (key: string) => boolean;
  filteredRows: ContactReportRow[];
  pagedRows: ContactReportRow[];
  stats: {
    count: number;
    totalSell: number;
    totalSellReturn: number;
    totalPurchase: number;
    totalPurchaseReturn: number;
    totalOpening: number;
    totalDue: number;
  };
}

export function CustomerSupplierTableSection({
  isBn,
  isLoading,
  allRowsCount,
  dueOnly,
  onDueOnlyChange,
  search,
  onSearchChange,
  pageSize,
  onPageSizeChange,
  page,
  onPageChange,
  hiddenCols,
  toggleColumn,
  isColVisible,
  filteredRows,
  pagedRows,
  stats,
}: CustomerSupplierTableSectionProps) {
  const columns = [
    { key: 'contact', label: isBn ? 'কন্টাক্ট' : 'Contact' },
    { key: 'purchase', label: isBn ? 'মোট ক্রয়' : 'Total Purchase' },
    { key: 'purchase_return', label: isBn ? 'ক্রয় ফেরত' : 'Purchase Return' },
    { key: 'sell', label: isBn ? 'মোট বিক্রয়' : 'Total Sell' },
    { key: 'sell_return', label: isBn ? 'বিক্রয় ফেরত' : 'Sell Return' },
    { key: 'opening', label: isBn ? 'ওপেনিং ব্যালেন্স' : 'Opening Due' },
    { key: 'due', label: isBn ? 'বকেয়া (Due)' : 'Net Due' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/12">
          {(
            [
              { id: false, label: isBn ? `সব কন্টাক্ট (${allRowsCount})` : `All Contacts (${allRowsCount})` },
              { id: true, label: isBn ? 'শুধু বকেয়া আছে' : 'With Due Only' },
            ] as const
          ).map((opt) => {
            const active = dueOnly === opt.id;
            return (
              <button
                key={String(opt.id)}
                type="button"
                onClick={() => onDueOnlyChange(opt.id)}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--ss-accent)',
                        color: 'var(--ss-sidebar-active-text)',
                      }
                    : undefined
                }
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                  active ? 'shadow-2xs' : 'opacity-70 hover:opacity-100 hover:bg-slate-500/10'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <DataTableToolbar
        search={search}
        onSearchChange={onSearchChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        columns={columns}
        hiddenColumns={hiddenCols}
        onToggleColumn={toggleColumn}
        searchPlaceholder={isBn ? 'নাম বা কন্টাক্ট আইডি খুঁজুন...' : 'Search contact name or ID...'}
        exportConfig={{
          filename: 'customer-supplier-report',
          title: isBn ? 'কাস্টমার ও সাপ্লায়ার রিপোর্ট' : 'Customer & Supplier Report',
          headers: ['Contact', 'Total Purchase', 'Purchase Return', 'Total Sell', 'Sell Return', 'Opening', 'Due'],
          rows: filteredRows.map((r) => [
            `${r.name} (${r.contact_id})`,
            r.total_purchase,
            r.total_purchase_return,
            r.total_sell,
            r.total_sell_return,
            r.opening_balance,
            r.due,
          ]),
        }}
      />

      <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              {isColVisible('contact') && <th className="py-3.5 px-4 font-bold">{isBn ? 'কন্টাক্ট' : 'Contact'}</th>}
              {isColVisible('purchase') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'মোট ক্রয়' : 'Total Purchase'}</th>}
              {isColVisible('purchase_return') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'ক্রয় ফেরত' : 'Purchase Return'}</th>}
              {isColVisible('sell') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'মোট বিক্রয়' : 'Total Sell'}</th>}
              {isColVisible('sell_return') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'বিক্রয় ফেরত' : 'Sell Return'}</th>}
              {isColVisible('opening') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'ওপেনিং বাকি' : 'Opening Due'}</th>}
              {isColVisible('due') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'বকেয়া (Due)' : 'Due'}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center opacity-60">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {isBn ? 'লোড হচ্ছে...' : 'Loading report...'}
                  </span>
                </td>
              </tr>
            ) : pagedRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center opacity-55">
                  {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No contacts found.'}
                </td>
              </tr>
            ) : (
              pagedRows.map((r) => {
                const pur = Number(r.total_purchase || 0);
                const purRet = Number(r.total_purchase_return || 0);
                const sell = Number(r.total_sell || 0);
                const sellRet = Number(r.total_sell_return || 0);
                const opening = Number(r.opening_balance || 0);
                const isSup = r.type === 'supplier';
                const initial = (r.name || 'C').trim().charAt(0).toUpperCase();
                return (
                  <tr key={r.id} className="hover:bg-slate-500/5 transition-colors">
                    {isColVisible('contact') && (
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl border flex items-center justify-center font-bold text-xs shrink-0 ${
                              isSup
                                ? 'bg-amber-500/12 text-amber-700 border-amber-500/20'
                                : 'bg-sky-500/12 text-sky-700 border-sky-500/20'
                            }`}
                          >
                            {initial}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <Link
                                to={`/contacts/${isSup ? 'suppliers' : 'customers'}?details=${r.id}`}
                                style={{ color: 'var(--ss-accent)' }}
                                className="font-bold text-[13px] hover:underline"
                              >
                                {r.name}
                              </Link>
                              <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] font-semibold opacity-75">
                                {r.contact_id}
                              </code>
                            </div>
                            <div className="mt-0.5">
                              <span
                                className={`inline-flex items-center px-2 py-0.2 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                  isSup
                                    ? 'bg-amber-500/10 text-amber-700 border-amber-500/20'
                                    : r.type === 'both'
                                      ? 'bg-indigo-500/10 text-indigo-700 border-indigo-500/20'
                                      : 'bg-sky-500/10 text-sky-700 border-sky-500/20'
                                }`}
                              >
                                {r.type}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                    )}
                    {isColVisible('purchase') && (
                      <td className={`py-3 px-3.5 text-right ss-num ${pur > 0 ? 'font-semibold' : 'opacity-40'}`}>
                        {formatBDT(pur)}
                      </td>
                    )}
                    {isColVisible('purchase_return') && (
                      <td className={`py-3 px-3.5 text-right ss-num ${purRet > 0 ? 'font-semibold text-amber-600' : 'opacity-40'}`}>
                        {formatBDT(purRet)}
                      </td>
                    )}
                    {isColVisible('sell') && (
                      <td className={`py-3 px-3.5 text-right ss-num ${sell > 0 ? 'font-semibold text-emerald-700' : 'opacity-40'}`}>
                        {formatBDT(sell)}
                      </td>
                    )}
                    {isColVisible('sell_return') && (
                      <td className={`py-3 px-3.5 text-right ss-num ${sellRet > 0 ? 'font-semibold text-rose-600' : 'opacity-40'}`}>
                        {formatBDT(sellRet)}
                      </td>
                    )}
                    {isColVisible('opening') && (
                      <td className={`py-3 px-3.5 text-right ss-num ${opening !== 0 ? 'font-semibold' : 'opacity-40'}`}>
                        {formatBDT(opening)}
                      </td>
                    )}
                    {isColVisible('due') && (
                      <td className="py-3 px-4 text-right whitespace-nowrap ss-num">
                        {r.due > 0 ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-700 border border-rose-500/20 font-extrabold text-xs">
                            {formatBDT(r.due)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 font-semibold text-[11px]">
                            {formatBDT(0)}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
          {filteredRows.length > 0 && (
            <tfoot className="bg-slate-500/6 border-t border-slate-500/20 font-bold text-xs">
              <tr>
                {isColVisible('contact') && (
                  <td className="py-3 px-4">
                    {isBn ? `সর্বমোট (${filteredRows.length} জন)` : `Total (${filteredRows.length} contacts)`}
                  </td>
                )}
                {isColVisible('purchase') && <td className="py-3 px-3.5 text-right ss-num">{formatBDT(stats.totalPurchase)}</td>}
                {isColVisible('purchase_return') && <td className="py-3 px-3.5 text-right ss-num">{formatBDT(stats.totalPurchaseReturn)}</td>}
                {isColVisible('sell') && <td className="py-3 px-3.5 text-right ss-num text-emerald-700">{formatBDT(stats.totalSell)}</td>}
                {isColVisible('sell_return') && <td className="py-3 px-3.5 text-right ss-num">{formatBDT(stats.totalSellReturn)}</td>}
                {isColVisible('opening') && <td className="py-3 px-3.5 text-right ss-num">{formatBDT(stats.totalOpening)}</td>}
                {isColVisible('due') && <td className="py-3 px-4 text-right ss-num text-rose-600">{formatBDT(stats.totalDue)}</td>}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <DataTablePagination
        total={filteredRows.length}
        pageSize={pageSize}
        page={page}
        onPageChange={onPageChange}
      />
    </div>
  );
}
