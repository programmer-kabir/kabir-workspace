import { Loader2 } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';
import { ProfitLossBreakdownRow, type ProfitLossTabKey } from './ProfitLossBreakdownRow';

interface ProfitLossBreakdownTableProps {
  isBn: boolean;
  isLoading: boolean;
  tab: ProfitLossTabKey;
  onTabChange: (tab: ProfitLossTabKey) => void;
  search: string;
  onSearchChange: (val: string) => void;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  page: number;
  onPageChange: (page: number) => void;
  hiddenCols: string[];
  toggleColumn: (key: string) => void;
  isColVisible: (key: string) => boolean;
  filteredRows: Record<string, unknown>[];
  pagedRows: Record<string, unknown>[];
  tabTotals: { qty: number; sell: number; cost: number; profit: number; maxAbsProfit: number };
}

export function ProfitLossBreakdownTable({
  isBn,
  isLoading,
  tab,
  onTabChange,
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
  tabTotals,
}: ProfitLossBreakdownTableProps) {
  const tabOptions = [
    ['by_product', isBn ? 'পণ্য অনুযায়ী লাভ' : 'Profit by Products'],
    ['by_category', isBn ? 'ক্যাটাগরি' : 'By Categories'],
    ['by_brand', isBn ? 'ব্র্যান্ড' : 'By Brands'],
    ['by_location', isBn ? 'শাখা' : 'By Locations'],
    ['by_invoice', isBn ? 'চালান' : 'By Invoice'],
    ['by_date', isBn ? 'তারিখ' : 'By Date'],
    ['by_customer', isBn ? 'কাস্টমার' : 'By Customer'],
    ['by_day', isBn ? 'বার' : 'By Day'],
  ] as const;

  const columns = [
    { key: 'label', label: tab === 'by_invoice' ? (isBn ? 'চালান ও কাস্টমার' : 'Invoice & Customer') : isBn ? 'নাম / বিবরণ' : 'Name / Particular' },
    { key: 'qty', label: isBn ? 'বিক্রিত পরিমাণ' : 'Qty Sold' },
    { key: 'sell', label: tab === 'by_invoice' ? (isBn ? 'সর্বমোট বিল' : 'Invoice Total') : isBn ? 'মোট বিক্রয়' : 'Total Sell' },
    { key: 'cost', label: isBn ? 'মোট ক্রয়মূল্য' : 'Total Cost' },
    { key: 'margin', label: isBn ? 'মার্জিন (%)' : 'Margin %' },
    { key: 'profit', label: isBn ? 'মোট লাভ' : 'Gross Profit' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-500/8 border border-slate-500/12 text-xs">
        {tabOptions.map(([k, label]) => {
          const active = tab === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => onTabChange(k)}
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
              {label}
            </button>
          );
        })}
      </div>

      <DataTableToolbar
        search={search}
        onSearchChange={onSearchChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        columns={columns}
        hiddenColumns={hiddenCols}
        onToggleColumn={toggleColumn}
        searchPlaceholder={
          tab === 'by_invoice'
            ? isBn
              ? 'চালান নং খুঁজুন...'
              : 'Search invoice no...'
            : isBn
              ? 'নাম বা বিবরণ খুঁজুন...'
              : 'Search name or item...'
        }
        exportConfig={{
          filename: `profit-loss-${tab}`,
          title: isBn ? 'লাভ / লোকসান বিবরণ' : 'Profit & Loss Breakdown',
          headers: [
            tab === 'by_invoice' ? (isBn ? 'চালান নং' : 'Invoice No') : isBn ? 'নাম / বিবরণ' : 'Name / Particular',
            isBn ? 'পরিমাণ' : 'Qty Sold',
            isBn ? 'মোট বিক্রয়' : 'Total Sell',
            isBn ? 'মোট ক্রয়মূল্য' : 'Total Cost',
            isBn ? 'মার্জিন (%)' : 'Margin %',
            isBn ? 'মোট লাভ' : 'Gross Profit',
          ],
          rows: filteredRows.map((r) => {
            const sell = tab === 'by_invoice' ? Number(r.final_total ?? r.total_sell ?? 0) : Number(r.total_sell ?? 0);
            const cost = Number(r.total_cost ?? 0);
            const profit = Number(r.gross_profit ?? 0);
            const margin = sell > 0 ? `${((profit / sell) * 100).toFixed(1)}%` : '0%';
            return [
              tab === 'by_invoice' ? String(r.invoice_no ?? '-') : String(r.label ?? '-'),
              Number(r.qty_sold ?? 0),
              sell,
              cost,
              margin,
              profit,
            ];
          }),
        }}
      />

      <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              <th className="py-3.5 px-3 w-12 text-center font-bold">#</th>
              {isColVisible('label') && (
                <th className="py-3.5 px-4 font-bold">
                  {tab === 'by_invoice'
                    ? isBn
                      ? 'চালান ও কাস্টমার'
                      : 'Invoice & Customer'
                    : isBn
                      ? 'নাম / বিবরণ'
                      : 'Name / Particular'}
                </th>
              )}
              {isColVisible('qty') && (
                <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'বিক্রিত পরিমাণ' : 'Qty Sold'}</th>
              )}
              {isColVisible('sell') && (
                <th className="py-3.5 px-3.5 font-bold text-right">
                  {tab === 'by_invoice' ? (isBn ? 'সর্বমোট বিল' : 'Invoice Total') : isBn ? 'মোট বিক্রয়' : 'Total Sell'}
                </th>
              )}
              {isColVisible('cost') && (
                <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'মোট ক্রয়মূল্য' : 'Total Cost'}</th>
              )}
              {isColVisible('margin') && (
                <th className="py-3.5 px-3.5 font-bold min-w-[140px]">{isBn ? 'মার্জিন ও শেয়ার' : 'Margin & Share'}</th>
              )}
              {isColVisible('profit') && (
                <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'মোট লাভ' : 'Gross Profit'}</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center opacity-60">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {isBn ? 'রিপোর্ট লোড হচ্ছে...' : 'Loading profit & loss report...'}
                  </span>
                </td>
              </tr>
            ) : pagedRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center opacity-55">
                  {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No profit records found.'}
                </td>
              </tr>
            ) : (
              pagedRows.map((r, idx) => (
                <ProfitLossBreakdownRow
                  key={idx}
                  row={r}
                  rank={(page - 1) * pageSize + idx + 1}
                  tab={tab}
                  maxAbsProfit={tabTotals.maxAbsProfit}
                  isColVisible={isColVisible}
                />
              ))
            )}
          </tbody>
          {filteredRows.length > 0 && (
            <tfoot className="bg-slate-500/6 border-t border-slate-500/20 font-bold text-xs">
              <tr>
                <td colSpan={isColVisible('label') ? 2 : 1} className="py-3 px-4">
                  {isBn ? `মোট (${filteredRows.length} টি সারি)` : `Total (${filteredRows.length} rows)`}
                </td>
                {isColVisible('qty') && (
                  <td className="py-3 px-3.5 text-right ss-num">
                    {tabTotals.qty.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                  </td>
                )}
                {isColVisible('sell') && (
                  <td className="py-3 px-3.5 text-right ss-num">{formatBDT(tabTotals.sell)}</td>
                )}
                {isColVisible('cost') && (
                  <td className="py-3 px-3.5 text-right ss-num opacity-80">{formatBDT(tabTotals.cost)}</td>
                )}
                {isColVisible('margin') && (
                  <td className="py-3 px-3.5 ss-num opacity-80">
                    {tabTotals.sell > 0 ? `${((tabTotals.profit / tabTotals.sell) * 100).toFixed(1)}%` : '0%'}
                  </td>
                )}
                {isColVisible('profit') && (
                  <td className={`py-3 px-4 text-right ss-num ${tabTotals.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {formatBDT(tabTotals.profit)}
                  </td>
                )}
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
