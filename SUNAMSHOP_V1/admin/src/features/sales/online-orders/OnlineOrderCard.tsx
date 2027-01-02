import { Link } from 'react-router-dom';
import { Banknote, Check, ExternalLink, Printer, X } from 'lucide-react';
import { paymentMethodLabel } from '../../../lib/sales-constants';
import { fmtBDT2, type OnlineOrderRow } from './onlineOrdersTypes';

interface OnlineOrderCardProps {
  order: OnlineOrderRow;
  pending: boolean;
  onApprove: (order: OnlineOrderRow) => void;
  onReject: (order: OnlineOrderRow) => void;
  onCollect: (order: OnlineOrderRow) => void;
  onPrint: (id: number) => void;
  onUpdateShipping: (id: number, shippingStatus: string) => void;
}

export function OnlineOrderCard({
  order,
  pending,
  onApprove,
  onReject,
  onCollect,
  onPrint,
  onUpdateShipping,
}: OnlineOrderCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-bold text-slate-900">#{order.invoice_no}</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                order.status === 'draft'
                  ? 'bg-amber-100 text-amber-800'
                  : order.status === 'final'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-rose-100 text-rose-700'
              }`}
            >
              {order.status === 'draft' ? 'Pending Approval' : order.status}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                order.payment_status === 'paid'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : order.payment_status === 'partial'
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {order.payment_status}
            </span>
            {order.shipping_status && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium capitalize text-slate-600">
                {order.shipping_status}
              </span>
            )}
            {order.preferred_payment_method && (
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 border border-indigo-200">
                Prefers: {paymentMethodLabel(order.preferred_payment_method)}
                {order.preferred_payment_ref ? ` (${order.preferred_payment_ref})` : ''}
              </span>
            )}
            {order.is_approved_investor && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                ★ Investor
              </span>
            )}
            {order.coupon_code && (
              <span className="rounded-full bg-purple-50 px-2.5 py-0.5 text-[11px] font-bold text-purple-700 border border-purple-200 font-mono">
                Coupon: {order.coupon_code}
              </span>
            )}
            {order.free_shipping_applied && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                Free Delivery
              </span>
            )}
            {(order.reward_credits_redeemed ?? 0) > 0 && (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 border border-amber-200">
                Credit Used: {order.reward_credits_redeemed} cr (-{fmtBDT2(order.reward_credit_discount ?? 0)})
              </span>
            )}
            {(order.reward_credits_earned ?? 0) > 0 && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                +{order.reward_credits_earned} cr Earned
              </span>
            )}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {order.customer_name || 'Customer'} ({order.customer_mobile || 'N/A'}) · {order.transaction_date}
          </div>
          {(order.shipping_details || order.additional_notes) && (
            <div className="mt-1 text-xs text-slate-600">
              {order.shipping_details ? `Address: ${order.shipping_details}` : ''}{' '}
              {order.additional_notes ? `· Note: ${order.additional_notes}` : ''}
            </div>
          )}
          {order.payments.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {order.payments.map((p) => (
                <span key={p.id} className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  {paymentMethodLabel(p.method)}: {fmtBDT2(Number(p.amount))}
                  {p.payment_ref_no ? ` · ${p.payment_ref_no}` : ''}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-3 text-right">
            <div className="text-xs text-slate-400">Total</div>
            <div className="text-lg font-extrabold text-slate-900">{fmtBDT2(order.final_total)}</div>
            {order.discount_amount > 0 && (
              <div className="text-[10px] font-medium text-rose-600">
                Order Disc:{' '}
                {order.discount_type === 'percentage' ? `${order.discount_amount}%` : fmtBDT2(order.discount_amount)}
              </div>
            )}
            {order.shipping_charges > 0 && (
              <div className="text-[10px] text-slate-500">Shipping: +{fmtBDT2(order.shipping_charges)}</div>
            )}
            {(order.reward_credit_discount ?? 0) > 0 && (
              <div className="text-[10px] font-semibold text-amber-700">
                Reward Credit: -{fmtBDT2(order.reward_credit_discount ?? 0)} ({order.reward_credits_redeemed ?? 0} cr)
              </div>
            )}
            {(order.investor_discount_amount ?? 0) > 0 && (
              <div className="text-[10px] font-semibold text-emerald-700">
                Investor {order.investor_discount_percent ?? 0}% off (-{fmtBDT2(order.investor_discount_amount)})
              </div>
            )}
            {order.status === 'final' && order.due_amount > 0 && (
              <div className="text-[10px] font-bold text-rose-600">Due: {fmtBDT2(order.due_amount)}</div>
            )}
          </div>

          {order.status === 'draft' && (
            <>
              <button
                type="button" disabled={pending} onClick={() => onApprove(order)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                Approve & Checkout
              </button>
              <Link
                to={`/sells/${order.id}/edit`}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                title="Open in full Add Sale editor"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Edit
              </Link>
              <button
                type="button" disabled={pending} onClick={() => onReject(order)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
                Reject
              </button>
            </>
          )}

          {order.status === 'final' && (
            <>
              {order.due_amount > 0 && (
                <button
                  type="button" onClick={() => onCollect(order)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                >
                  <Banknote className="h-3.5 w-3.5" />
                  Collect Payment
                </button>
              )}
              <button
                type="button" onClick={() => onPrint(order.id)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
              <select
                value={order.shipping_status || 'ordered'}
                disabled={pending}
                onChange={(e) => onUpdateShipping(order.id, e.target.value)}
                title="Change Delivery Status"
                className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 cursor-pointer disabled:opacity-50"
              >
                <option value="ordered">Ordered</option>
                <option value="packed">Packed</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
              </select>
            </>
          )}
        </div>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-slate-400">
            <tr>
              <th className="py-1">Product</th>
              <th className="py-1 text-right">Qty</th>
              <th className="py-1 text-right">Price</th>
              <th className="py-1 text-right">Line Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {order.items.map((it) => {
              const vn = String(it.variation_name ?? '').trim();
              const showVar = vn && vn.toUpperCase() !== 'DUMMY' && vn.toLowerCase() !== 'single';
              return (
              <tr key={it.id}>
                <td className="py-1.5 font-medium text-slate-800">
                  {it.is_free_gift && (
                    <span className="mr-1.5 inline-flex rounded bg-emerald-600 px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">
                      FREE
                    </span>
                  )}
                  {it.product_name}
                  {showVar && (
                    <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                      {vn}
                    </span>
                  )}{' '}
                  <span className="text-slate-400">({it.sku})</span>
                </td>
                <td className="py-1.5 text-right">{Number(it.quantity)}</td>
                <td className="py-1.5 text-right">
                  {it.is_free_gift ? (
                    <span className="font-bold text-emerald-700">৳ 0</span>
                  ) : (
                    `৳ ${Number(it.unit_price_inc_tax)}`
                  )}
                </td>
                <td className="py-1.5 text-right font-semibold">
                  {it.is_free_gift ? <span className="text-emerald-700">৳ 0.00</span> : `৳ ${it.line_total}`}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
