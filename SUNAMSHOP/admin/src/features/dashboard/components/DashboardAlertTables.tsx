import { Link } from 'react-router-dom';
import { formatBDDate, formatBDDateTime, formatBDT } from '../../../lib/formatters';
import type {
  AlertTabKey,
  PurchaseDueItem,
  QuotationItem,
  SalesDueItem,
  StockAlertItem,
  StockExpiryItem,
} from './dashboardTypes';

interface DashboardAlertTablesProps {
  isBn: boolean;
  activeAlertTab: AlertTabKey;
  stockAlertItems: StockAlertItem[];
  purchaseDues: PurchaseDueItem[];
  salesDues: SalesDueItem[];
  stockExpiryItems: StockExpiryItem[];
  quotations: QuotationItem[];
}

export function DashboardAlertTables({
  isBn,
  activeAlertTab,
  stockAlertItems,
  purchaseDues,
  salesDues,
  stockExpiryItems,
  quotations,
}: DashboardAlertTablesProps) {
  return (
    <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15">
      {activeAlertTab === 'stock_alert' && (
        <table className="w-full text-left">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-75">
            <tr>
              <th className="py-3 px-4 font-bold">{isBn ? 'পণ্য' : 'Product'}</th>
              <th className="py-3 px-4 font-bold">SKU</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
              <th className="py-3 px-4 text-right font-bold">{isBn ? 'বর্তমান স্টক' : 'Current Stock'}</th>
              <th className="py-3 px-4 text-right font-bold">Alert Qty</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {stockAlertItems.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center opacity-50">
                  {isBn ? 'কম স্টকের কোনো পণ্য নেই।' : 'No low-stock products found.'}
                </td>
              </tr>
            ) : (
              stockAlertItems.map((it, idx) => (
                <tr key={idx} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                  <td className="py-3 px-4 font-semibold">{it.product_name}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px]">{it.sku}</span>
                  </td>
                  <td className="py-3 px-4 opacity-80">{it.location_name}</td>
                  <td className="py-3 px-4 text-right ss-num">
                    <span className="inline-flex px-2.5 py-1 rounded-lg bg-rose-500/12 text-rose-600 font-bold">
                      {Number(it.qty_available).toFixed(2)} {it.unit_short_name}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right ss-num opacity-75 font-medium">
                    {Number(it.alert_quantity).toFixed(2)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}

      {activeAlertTab === 'purchase_dues' && (
        <table className="w-full text-left">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-75">
            <tr>
              <th className="py-3 px-4 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'রেফারেন্স নং' : 'Ref No'}</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'সাপ্লায়ার' : 'Supplier'}</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
              <th className="py-3 px-4 text-right font-bold">{isBn ? 'বাকি টাকা' : 'Due Amount'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {purchaseDues.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center opacity-50">
                  {isBn ? 'ক্রয়ের কোনো বকেয়া নেই।' : 'No pending purchase dues.'}
                </td>
              </tr>
            ) : (
              purchaseDues.map((d) => {
                const dt = formatBDDateTime(d.transaction_date);
                return (
                  <tr key={d.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                    <td className="py-3 px-4 ss-num whitespace-nowrap">
                      <span className="font-semibold">{dt.date}</span>
                      {dt.time && <span className="ml-2 text-[11px] opacity-60">{dt.time}</span>}
                    </td>
                    <td className="py-3 px-4">
                      <Link
                        to="/purchases" style={{ color: 'var(--ss-accent)' }}
                        className="inline-flex px-2.5 py-1 rounded-lg bg-slate-500/8 hover:bg-slate-500/15 font-semibold transition-colors"
                      >
                        {d.ref_no}
                      </Link>
                    </td>
                    <td className="py-3 px-4 font-medium">{d.supplier_name}</td>
                    <td className="py-3 px-4 opacity-80">{d.location_name}</td>
                    <td className="py-3 px-4 text-right ss-num">
                      <span className="inline-flex px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 font-bold">
                        {formatBDT(d.due_amount)}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      )}

      {activeAlertTab === 'sales_dues' && (
        <table className="w-full text-left">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-75">
            <tr>
              <th className="py-3 px-4 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'চালান নং' : 'Invoice No'}</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'কাস্টমার' : 'Customer'}</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
              <th className="py-3 px-4 text-right font-bold">{isBn ? 'বাকি টাকা' : 'Due Amount'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {salesDues.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center opacity-50">
                  {isBn ? 'বিক্রয়ের কোনো বকেয়া নেই।' : 'No pending sales dues.'}
                </td>
              </tr>
            ) : (
              salesDues.map((d) => {
                const dt = formatBDDateTime(d.transaction_date);
                return (
                  <tr key={d.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                    <td className="py-3 px-4 ss-num whitespace-nowrap">
                      <span className="font-semibold">{dt.date}</span>
                      {dt.time && <span className="ml-2 text-[11px] opacity-60">{dt.time}</span>}
                    </td>
                    <td className="py-3 px-4">
                      <Link
                        to={`/sells/${d.id}/edit`} style={{ color: 'var(--ss-accent)' }}
                        className="inline-flex px-2.5 py-1 rounded-lg bg-slate-500/8 hover:bg-slate-500/15 font-semibold transition-colors"
                      >
                        {d.invoice_no}
                      </Link>
                    </td>
                    <td className="py-3 px-4 font-medium">{d.customer_name}</td>
                    <td className="py-3 px-4 opacity-80">{d.location_name}</td>
                    <td className="py-3 px-4 text-right ss-num">
                      <span className="inline-flex px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 font-bold">
                        {formatBDT(d.due_amount)}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      )}

      {activeAlertTab === 'stock_expiry' && (
        <table className="w-full text-left">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-75">
            <tr>
              <th className="py-3 px-4 font-bold">{isBn ? 'পণ্য' : 'Product'}</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'লট নম্বর' : 'Lot Number'}</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'মেয়াদ শেষের তারিখ' : 'Expiry Date'}</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
              <th className="py-3 px-4 text-right font-bold">{isBn ? 'অবশিষ্ট স্টক' : 'Stock Left'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {stockExpiryItems.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center opacity-50">
                  {isBn ? 'মেয়াদোত্তীর্ণ কোনো স্টক নেই।' : 'No expiring stock lots.'}
                </td>
              </tr>
            ) : (
              stockExpiryItems.map((it, idx) => (
                <tr key={idx} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                  <td className="py-3 px-4 font-semibold">{it.product_name}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px]">
                      {it.lot_number ?? '-'}
                    </span>
                  </td>
                  <td className="py-3 px-4 ss-num whitespace-nowrap">
                    <span className="inline-flex px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 font-bold">
                      {formatBDDate(it.exp_date)}
                    </span>
                  </td>
                  <td className="py-3 px-4 opacity-80">{it.location_name}</td>
                  <td className="py-3 px-4 text-right font-bold ss-num">{Number(it.stock_left).toFixed(2)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}

      {activeAlertTab === 'quotations' && (
        <table className="w-full text-left">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-75">
            <tr>
              <th className="py-3 px-4 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'রেফারেন্স নং' : 'Ref No'}</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'কাস্টমার' : 'Customer'}</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
              <th className="py-3 px-4 text-right font-bold">{isBn ? 'মোট টাকা' : 'Total'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {quotations.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center opacity-50">
                  {isBn ? 'কোনো কোটেশন পাওয়া যায়নি।' : 'No quotations found.'}
                </td>
              </tr>
            ) : (
              quotations.map((q) => {
                const dt = formatBDDateTime(q.transaction_date);
                return (
                  <tr key={q.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                    <td className="py-3 px-4 ss-num whitespace-nowrap">
                      <span className="font-semibold">{dt.date}</span>
                      {dt.time && <span className="ml-2 text-[11px] opacity-60">{dt.time}</span>}
                    </td>
                    <td className="py-3 px-4">
                      <Link
                        to="/sells/quotations" style={{ color: 'var(--ss-accent)' }}
                        className="inline-flex px-2.5 py-1 rounded-lg bg-slate-500/8 hover:bg-slate-500/15 font-semibold transition-colors"
                      >
                        {q.ref_no}
                      </Link>
                    </td>
                    <td className="py-3 px-4 font-medium">{q.customer_name}</td>
                    <td className="py-3 px-4 opacity-80">{q.location_name}</td>
                    <td className="py-3 px-4 text-right font-bold ss-num">
                      <span className="inline-flex px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 font-bold">
                        {formatBDT(Number(q.final_total))}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}
