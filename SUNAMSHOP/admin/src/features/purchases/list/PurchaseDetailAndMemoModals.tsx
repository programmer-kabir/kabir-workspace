import { FileText } from 'lucide-react';
import { API_ORIGIN } from '../../../lib/api';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { Modal } from '../../../components/ui/Modal';
import {
  paymentStatusClasses,
  purchaseStatusClasses,
  type PurchaseDetailRes,
} from './purchasesListTypes';

interface PurchaseDetailAndMemoModalsProps {
  isBn: boolean;
  viewId: number | null;
  onCloseDetail: () => void;
  detail?: PurchaseDetailRes;
  memoGallery: { ref: string; docs: string[] } | null;
  onCloseMemo: () => void;
}

export function PurchaseDetailAndMemoModals({
  isBn,
  viewId,
  onCloseDetail,
  detail,
  memoGallery,
  onCloseMemo,
}: PurchaseDetailAndMemoModalsProps) {
  return (
    <>
      {/* Purchase Detail Modal */}
      <Modal
        open={viewId !== null}
        title={`${isBn ? 'ক্রয় বিস্তারিত' : 'Purchase Details'} — ${detail?.purchase.ref_no ?? ''}`}
        onClose={onCloseDetail}
        maxWidth="max-w-2xl"
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-500/6 border border-slate-500/15 p-3.5 rounded-xl">
              <div>
                <span className="block text-[10px] uppercase opacity-55 font-semibold">
                  {isBn ? 'সাপ্লায়ার' : 'Supplier'}
                </span>
                <span className="font-bold">
                  {detail.purchase.supplier_business_name || detail.purchase.supplier_name}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase opacity-55 font-semibold">
                  {isBn ? 'শাখা' : 'Location'}
                </span>
                <span className="font-semibold">{detail.purchase.location_name}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase opacity-55 font-semibold">
                  {isBn ? 'তারিখ ও সময়' : 'Date & Time'}
                </span>
                <span className="font-semibold ss-num">
                  {formatBDDateTime(detail.purchase.transaction_date).full}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase opacity-55 font-semibold">
                  {isBn ? 'অবস্থা' : 'Status'}
                </span>
                <div className="flex items-center gap-1 mt-0.5">
                  <span
                    className={`px-1.5 py-0.5 rounded-full border text-[10px] font-bold uppercase ${purchaseStatusClasses(
                      detail.purchase.status
                    )}`}
                  >
                    {detail.purchase.status}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full border text-[10px] font-bold uppercase ${paymentStatusClasses(
                      detail.purchase.payment_status
                    )}`}
                  >
                    {detail.purchase.payment_status}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-500/15 overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80">
                  <tr>
                    <th className="py-2 px-3">{isBn ? 'পণ্য' : 'Product'}</th>
                    <th className="py-2 px-3 text-right">{isBn ? 'পরিমাণ' : 'Qty'}</th>
                    <th className="py-2 px-3 text-right">{isBn ? 'একক খরচ' : 'Unit Cost'}</th>
                    <th className="py-2 px-3 text-right">{isBn ? 'উপমোট' : 'Subtotal'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-500/12">
                  {detail.lines.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 px-3">
                        <span className="font-medium">{l.product_name}</span>{' '}
                        <span className="opacity-55 ss-num">({l.sub_sku})</span>
                      </td>
                      <td className="py-2 px-3 text-right ss-num">{Number(l.quantity)}</td>
                      <td className="py-2 px-3 text-right ss-num">{formatBDT(Number(l.purchase_price))}</td>
                      <td className="py-2 px-3 text-right font-bold ss-num">
                        {formatBDT(Number(l.quantity) * Number(l.purchase_price))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {detail.payments && detail.payments.length > 0 && (
              <div className="rounded-xl border border-slate-500/15 p-3 space-y-2 bg-slate-500/[0.03]">
                <p className="font-bold text-[11px] uppercase tracking-wider opacity-65">
                  {isBn ? 'পেমেন্ট ইতিহাস' : 'Payment History'}
                </p>
                <div className="space-y-1">
                  {detail.payments.map((pay) => (
                    <div
                      key={pay.id}
                      className="flex items-center justify-between text-xs py-1 border-b last:border-b-0 border-slate-500/10"
                    >
                      <span className="ss-num opacity-75">
                        {formatBDDateTime(pay.paid_on).full} ·{' '}
                        <span className="uppercase font-semibold">{pay.method}</span>
                      </span>
                      <span className="font-bold text-emerald-600 ss-num">
                        {formatBDT(Number(pay.amount))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(() => {
              const grandTotal = Number(detail.purchase.final_total ?? 0);
              const paymentsSum = (detail.payments ?? []).reduce(
                (sum, pay) => sum + Number(pay.amount ?? 0),
                0
              );
              const paidAmount =
                detail.purchase.paid_amount !== undefined && detail.purchase.paid_amount !== null
                  ? Number(detail.purchase.paid_amount)
                  : paymentsSum;
              const dueAmount =
                detail.purchase.due_amount !== undefined && detail.purchase.due_amount !== null
                  ? Number(detail.purchase.due_amount)
                  : Math.max(0, grandTotal - paidAmount);
              return (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-500/15">
                  <div className="flex flex-wrap items-center gap-4 ss-num">
                    <span>
                      {isBn ? 'মোট বিল:' : 'Grand Total:'}{' '}
                      <strong>{formatBDT(grandTotal)}</strong>
                    </span>
                    <span className="text-emerald-600">
                      {isBn ? 'পরিশোধিত:' : 'Paid:'}{' '}
                      <strong>{formatBDT(paidAmount)}</strong>
                    </span>
                    <span className={dueAmount > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                      {isBn ? 'বাকি:' : 'Due:'}{' '}
                      <strong>{formatBDT(dueAmount)}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onCloseDetail}
                    style={{
                      backgroundColor: 'var(--ss-accent)',
                      color: 'var(--ss-sidebar-active-text)',
                    }}
                    className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                  >
                    {isBn ? 'বন্ধ করুন' : 'Close'}
                  </button>
                </div>
              );
            })()}
          </div>
        )}
      </Modal>

      {/* Memo Gallery Modal */}
      <Modal
        open={memoGallery !== null}
        onClose={onCloseMemo}
        title={
          memoGallery
            ? `${isBn ? 'সাপ্লায়ার মেমো গ্যালারি' : 'Supplier Memo Gallery'} — ${memoGallery.ref}`
            : ''
        }
        maxWidth="max-w-4xl"
      >
        {memoGallery && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[70vh] overflow-y-auto p-1">
              {memoGallery.docs.map((path, idx) => {
                const url = path.startsWith('http')
                  ? path
                  : `${API_ORIGIN}/${path.replace(/^\/+/, '')}`;
                const isPdf = path.toLowerCase().endsWith('.pdf');
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                      <span>{isBn ? `মেমো পাতা #${idx + 1}` : `Memo Page #${idx + 1}`}</span>
                      <a href={url} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
                        {isBn ? 'নতুন ট্যাবে খুলুন' : 'Open Full'}
                      </a>
                    </div>
                    {isPdf ? (
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-indigo-300 bg-white py-10 text-indigo-600 hover:bg-indigo-50"
                      >
                        <FileText className="w-8 h-8" />
                        <span className="text-xs font-bold">PDF Document #{idx + 1}</span>
                      </a>
                    ) : (
                      <a href={url} target="_blank" rel="noreferrer">
                        <img
                          src={url}
                          alt={`Memo ${idx + 1}`}
                          className="w-full max-h-80 object-contain rounded-lg bg-white border border-slate-200"
                        />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
