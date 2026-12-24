import { Link } from 'react-router-dom';
import { Layers, Loader2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';

export type ProductSellTab = 'detailed' | 'detailed_with_purchase' | 'grouped' | 'by_category' | 'by_brand';

interface ProductSellTableProps {
  tab: ProductSellTab;
  isBn: boolean;
  isLoading: boolean;
  pagedRows: Record<string, unknown>[];
  filteredCount: number;
  stats: { count: number; totalQty: number; totalAmount: number };
  isColVisible: (key: string) => boolean;
}

export function ProductSellTable({
  tab,
  isBn,
  isLoading,
  pagedRows,
  filteredCount,
  stats,
  isColVisible,
}: ProductSellTableProps) {
  const renderProductCell = (r: Record<string, unknown>) => (
    <td className="py-3 px-4">
      <div className="font-bold text-[13px]">{String(r.product_name ?? '')}</div>
      <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] opacity-75">
        {String(r.sku ?? '')}
      </code>
    </td>
  );

  const renderCustomerCell = (r: Record<string, unknown>) => (
    <td className="py-3 px-3 whitespace-nowrap font-semibold">
      {r.customer_id ? (
        <Link
          to={`/contacts/customers?details=${String(r.customer_id)}`}
          style={{ color: 'var(--ss-accent)' }}
          className="hover:underline"
        >
          {String(r.customer_name ?? '')}
        </Link>
      ) : (
        String(r.customer_name ?? '')
      )}
    </td>
  );

  const renderDateCell = (dt: { date: string; time: string }) => (
    <td className="py-3 px-3 whitespace-nowrap ss-num">
      <div className="font-semibold">{dt.date}</div>
      {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
    </td>
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          {(tab === 'detailed' || tab === 'detailed_with_purchase') && (
            <tr>
              {isColVisible('product') && <th className="py-3.5 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>}
              {isColVisible('customer') && <th className="py-3.5 px-3 font-bold">{isBn ? 'কাস্টমার' : 'Customer'}</th>}
              {isColVisible('invoice') && <th className="py-3.5 px-3 font-bold">{isBn ? 'চালান নং' : 'Invoice No'}</th>}
              {isColVisible('date') && <th className="py-3.5 px-3 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
              {tab === 'detailed_with_purchase' && isColVisible('purchase') && (
                <th className="py-3.5 px-3 font-bold">{isBn ? 'ক্রয় রেফ ও সাপ্লায়ার' : 'Purchase & Supplier'}</th>
              )}
              {isColVisible('qty') && (
                <th className={`py-3.5 ${tab === 'detailed_with_purchase' ? 'px-4' : 'px-3'} font-bold text-right`}>
                  {isBn ? 'পরিমাণ' : 'Qty'}
                </th>
              )}
              {tab === 'detailed' && isColVisible('price') && (
                <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'একক মূল্য' : 'Unit Price'}</th>
              )}
              {tab === 'detailed' && isColVisible('discount') && (
                <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'ডিসকাউন্ট' : 'Discount'}</th>
              )}
              {tab === 'detailed' && isColVisible('tax') && (
                <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'ট্যাক্স' : 'Tax'}</th>
              )}
              {tab === 'detailed' && isColVisible('total') && (
                <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'মোট' : 'Total'}</th>
              )}
            </tr>
          )}
          {tab === 'grouped' && (
            <tr>
              {isColVisible('product') && <th className="py-3.5 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>}
              {isColVisible('date') && <th className="py-3.5 px-3 font-bold">{isBn ? 'সর্বশেষ বিক্রয়' : 'Last Sold'}</th>}
              {isColVisible('stock') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'বর্তমান স্টক' : 'Stock'}</th>}
              {isColVisible('qty') && <th className="py-3.5 px-3 font-bold text-right">{isBn ? 'মোট বিক্রি' : 'Total Sold'}</th>}
              {isColVisible('total') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>}
            </tr>
          )}
          {(tab === 'by_category' || tab === 'by_brand') && (
            <tr>
              {isColVisible('group') && (
                <th className="py-3.5 px-4 font-bold">
                  {tab === 'by_category' ? (isBn ? 'ক্যাটাগরি' : 'Category') : isBn ? 'ব্র্যান্ড' : 'Brand'}
                </th>
              )}
              {isColVisible('qty') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'মোট বিক্রি ইউনিট' : 'Total Sold Qty'}</th>}
              {isColVisible('total') && <th className="py-3.5 px-4 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>}
            </tr>
          )}
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={9} className="py-12 text-center opacity-60">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isBn ? 'লোড হচ্ছে...' : 'Loading product sales...'}
                </span>
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={9} className="py-12 text-center opacity-55">
                {isBn ? 'কোনো বিক্রয়ের তথ্য নেই।' : 'No sales records found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r, i) => {
              const dt = formatBDDateTime(String(r.transaction_date ?? r.last_sold_at ?? ''));
              const discAmt = Number(r.line_discount_amount ?? 0);
              const taxAmt = Number(r.item_tax ?? 0);
              return (
                <tr key={i} className="hover:bg-slate-500/5 transition-colors">
                  {(tab === 'detailed' || tab === 'detailed_with_purchase') && (
                    <>
                      {isColVisible('product') && renderProductCell(r)}
                      {isColVisible('customer') && renderCustomerCell(r)}
                      {isColVisible('invoice') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                            {String(r.invoice_no ?? '')}
                          </code>
                        </td>
                      )}
                      {isColVisible('date') && renderDateCell(dt)}
                      {tab === 'detailed_with_purchase' && isColVisible('purchase') && (
                        <td className="py-3 px-3">
                          <div className="font-semibold">
                            {r.supplier_id ? (
                              <Link
                                to={`/contacts/suppliers?details=${String(r.supplier_id)}`}
                                style={{ color: 'var(--ss-accent)' }}
                                className="hover:underline"
                              >
                                {String(r.supplier_name ?? '—')}
                              </Link>
                            ) : (
                              String(r.supplier_name ?? '—')
                            )}
                          </div>
                          {Boolean(r.purchase_ref_no) && (
                            <code className="text-[10px] font-mono opacity-70">{String(r.purchase_ref_no)}</code>
                          )}
                        </td>
                      )}
                      {isColVisible('qty') && (
                        <td
                          className={`py-3 ${tab === 'detailed_with_purchase' ? 'px-4 font-bold' : 'px-3 font-semibold'} text-right whitespace-nowrap ss-num`}
                        >
                          {Number(r.quantity ?? 0).toFixed(2)}
                        </td>
                      )}
                      {tab === 'detailed' && isColVisible('price') && (
                        <td className="py-3 px-3 text-right whitespace-nowrap ss-num">
                          {formatBDT(Number(r.unit_price_before_discount ?? 0))}
                        </td>
                      )}
                      {tab === 'detailed' && isColVisible('discount') && (
                        <td className={`py-3 px-3 text-right whitespace-nowrap ss-num ${discAmt > 0 ? 'text-amber-600 font-semibold' : 'opacity-40'}`}>
                          {formatBDT(discAmt)}
                        </td>
                      )}
                      {tab === 'detailed' && isColVisible('tax') && (
                        <td className={`py-3 px-3 text-right whitespace-nowrap ss-num ${taxAmt > 0 ? 'font-semibold' : 'opacity-40'}`}>
                          {formatBDT(taxAmt)}
                        </td>
                      )}
                      {tab === 'detailed' && isColVisible('total') && (
                        <td className="py-3 px-4 text-right whitespace-nowrap font-bold text-emerald-600 ss-num">
                          {formatBDT(Number(r.total_amount ?? 0))}
                        </td>
                      )}
                    </>
                  )}

                  {tab === 'grouped' && (
                    <>
                      {isColVisible('product') && renderProductCell(r)}
                      {isColVisible('date') && renderDateCell(dt)}
                      {isColVisible('stock') && (
                        <td className="py-3 px-3 text-right whitespace-nowrap ss-num font-semibold">
                          {Number(r.current_stock ?? 0).toFixed(2)}
                        </td>
                      )}
                      {isColVisible('qty') && (
                        <td className="py-3 px-3 text-right whitespace-nowrap ss-num font-bold text-sky-600">
                          {Number(r.total_sold_qty ?? 0).toFixed(2)}
                        </td>
                      )}
                      {isColVisible('total') && (
                        <td className="py-3 px-4 text-right whitespace-nowrap font-bold text-emerald-600 ss-num">
                          {formatBDT(Number(r.total_amount ?? 0))}
                        </td>
                      )}
                    </>
                  )}

                  {(tab === 'by_category' || tab === 'by_brand') && (
                    <>
                      {isColVisible('group') && (
                        <td className="py-3 px-4 font-bold flex items-center gap-2">
                          <Layers className="w-4 h-4 opacity-55" />
                          <span>{String(r.category_name ?? r.brand_name ?? '—')}</span>
                        </td>
                      )}
                      {isColVisible('qty') && (
                        <td className="py-3 px-4 text-right whitespace-nowrap ss-num font-semibold">
                          {Number(r.total_sold_qty ?? 0).toFixed(2)}
                        </td>
                      )}
                      {isColVisible('total') && (
                        <td className="py-3 px-4 text-right whitespace-nowrap font-bold text-emerald-600 ss-num">
                          {formatBDT(Number(r.total_amount ?? 0))}
                        </td>
                      )}
                    </>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
        {filteredCount > 0 && (
          <tfoot className="bg-slate-500/6 border-t border-slate-500/20 font-bold text-xs">
            <tr>
              <td
                colSpan={
                  tab === 'detailed'
                    ? 4
                    : tab === 'detailed_with_purchase'
                      ? 5
                      : tab === 'grouped'
                        ? 3
                        : 1
                }
                className="py-3 px-4"
              >
                {isBn ? `মোট (${filteredCount} টি সারি)` : `Total (${filteredCount} rows)`}
              </td>
              <td className="py-3 px-3 text-right ss-num">{stats.totalQty.toFixed(2)}</td>
              {tab === 'detailed' && <td colSpan={3} />}
              {tab !== 'detailed_with_purchase' && (
                <td className="py-3 px-4 text-right ss-num text-emerald-600">{formatBDT(stats.totalAmount)}</td>
              )}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
