import { Printer } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { Modal } from '../../../components/ui/Modal';
import {
  ReceiptPrintModal,
  type PrintableSaleDetail,
} from '../../../components/print/ReceiptPrintModal';
import { statusPillClasses, type SellReturnRow } from './returnShipmentTypes';

interface SellReturnDetailModalProps {
  isBn: boolean;
  detailTarget: SellReturnRow | null;
  onCloseDetail: () => void;
  onPreviewParentSale: (parentId: number) => Promise<void>;
  parentPrintDocs: PrintableSaleDetail[] | null;
  onClosePrint: () => void;
}

export function SellReturnDetailModal({
  isBn,
  detailTarget,
  onCloseDetail,
  onPreviewParentSale,
  parentPrintDocs,
  onClosePrint,
}: SellReturnDetailModalProps) {
  return (
    <>
      {detailTarget && (
        <Modal
          open={true}
          onClose={onCloseDetail}
          title={`${isBn ? 'ক্রেডিট নোট' : 'Credit Note'} — ${detailTarget.invoice_no}`}
          maxWidth="max-w-md"
        >
          <div className="space-y-3 text-xs">
            <div className="rounded-xl bg-slate-500/6 border border-slate-500/15 p-3.5 space-y-2">
              <div className="flex justify-between">
                <span className="opacity-65">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</span>
                <span className="font-semibold ss-num">
                  {formatBDDateTime(detailTarget.transaction_date).full}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-65">{isBn ? 'কাস্টমার' : 'Customer'}</span>
                <span className="font-semibold">{detailTarget.customer_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-65">{isBn ? 'শাখা' : 'Location'}</span>
                <span className="font-semibold">{detailTarget.location_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-65">{isBn ? 'মূল চালান' : 'Parent Sale'}</span>
                <span className="font-semibold ss-num">{detailTarget.parent_invoice_no ?? '—'}</span>
              </div>
              <div className="flex justify-between items-center pt-1 border-t border-slate-500/15">
                <span className="opacity-65">{isBn ? 'পরিশোধের অবস্থা' : 'Status'}</span>
                <span
                  className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${statusPillClasses(
                    detailTarget.payment_status
                  )}`}
                >
                  {detailTarget.payment_status}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-1">
                <span>{isBn ? 'মোট ফেরত মূল্য' : 'Total Return'}</span>
                <span className="ss-num">{formatBDT(Number(detailTarget.final_total))}</span>
              </div>
              <div className="flex justify-between font-semibold text-rose-600">
                <span>{isBn ? 'বাকি রিফান্ড' : 'Refund Due'}</span>
                <span className="ss-num">{formatBDT(Number(detailTarget.payment_due))}</span>
              </div>
              {detailTarget.additional_notes && (
                <div className="pt-2 border-t border-slate-500/15">
                  <span className="block opacity-65 mb-0.5">{isBn ? 'নোট' : 'Note'}</span>
                  <p className="opacity-90">{detailTarget.additional_notes}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              {detailTarget.return_parent_id ? (
                <button
                  type="button"
                  onClick={() => {
                    const pid = detailTarget.return_parent_id!;
                    onCloseDetail();
                    void onPreviewParentSale(pid);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isBn ? 'মূল ইনভয়েস দেখুন' : 'Print Parent Invoice'}</span>
                </button>
              ) : null}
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
          </div>
        </Modal>
      )}

      <ReceiptPrintModal
        open={Boolean(parentPrintDocs && parentPrintDocs.length > 0)}
        invoices={parentPrintDocs ?? []}
        initialMode="classic"
        onClose={onClosePrint}
      />
    </>
  );
}
