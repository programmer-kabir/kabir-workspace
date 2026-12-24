import { Printer } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { paymentMethodLabel } from '../../../lib/sales-constants';
import { Modal } from '../../../components/ui/Modal';

export interface RegisterDetailPayload {
  register: {
    id: number;
    created_at: string;
    closed_at: string | null;
    location_name: string;
    user_name: string;
    cash_in_hand: number;
    total_sell: number;
    total_refund: number;
    total_expense: number;
    expected_cash: number;
    by_method: Record<string, number>;
  };
  sold_items: { sku: string; product_name: string; quantity: string; total_amount: string }[];
}

interface RegisterDetailModalProps {
  isBn: boolean;
  modalData: RegisterDetailPayload;
  onClose: () => void;
}

export function RegisterDetailModal({ isBn, modalData, onClose }: RegisterDetailModalProps) {
  return (
    <Modal
      open={true}
      onClose={onClose}
      title={isBn ? `রেজিস্টার বিস্তারিত (#${modalData.register.id})` : `Register Details (#${modalData.register.id})`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-2 gap-3 bg-slate-500/6 p-3.5 rounded-xl border border-slate-500/15 ss-num">
          <div>
            <span className="opacity-65">{isBn ? 'খোলার সময়:' : 'Opened:'}</span>{' '}
            <strong>{formatBDDateTime(modalData.register.created_at).full}</strong>
          </div>
          <div>
            <span className="opacity-65">{isBn ? 'বন্ধের সময়:' : 'Closed:'}</span>{' '}
            <strong>
              {modalData.register.closed_at ? formatBDDateTime(modalData.register.closed_at).full : 'Currently Open'}
            </strong>
          </div>
          <div>
            <span className="opacity-65">Cash in hand:</span>{' '}
            <strong>{formatBDT(modalData.register.cash_in_hand)}</strong>
          </div>
          <div>
            <span className="opacity-65">Expected Drawer Cash:</span>{' '}
            <strong className="text-emerald-600">{formatBDT(modalData.register.expected_cash)}</strong>
          </div>
        </div>

        <div className="space-y-1.5 border border-slate-500/15 rounded-xl p-3.5">
          <div className="font-bold mb-1.5">{isBn ? 'পেমেন্ট মাধ্যম অনুযায়ী সামারি' : 'Payment Tender Summary'}</div>
          {Object.entries(modalData.register.by_method).map(([m, val]) => (
            <div key={m} className="flex justify-between py-1 border-b border-slate-500/10 last:border-0">
              <span>{paymentMethodLabel(m)}</span>
              <strong className="ss-num">{formatBDT(Number(val))}</strong>
            </div>
          ))}
          <div className="flex justify-between pt-2 font-bold border-t border-slate-500/15">
            <span>{isBn ? 'মোট বিক্রয় / রিফান্ড / খরচ:' : 'Total Sell / Refund / Expense:'}</span>
            <span className="ss-num">
              {formatBDT(modalData.register.total_sell)} / {formatBDT(modalData.register.total_refund)} / {formatBDT(modalData.register.total_expense)}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-500/15">
          <div className="px-3.5 py-2.5 bg-slate-500/6 font-bold border-b border-slate-500/15">
            {isBn ? 'বিক্রি হওয়া পণ্যের বিস্তারিত' : 'Sold Items Breakdown'}
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 text-[11px] uppercase">
              <tr>
                <th className="py-2 px-3">#</th>
                <th className="py-2 px-3">SKU</th>
                <th className="py-2 px-3">{isBn ? 'পণ্য' : 'Product'}</th>
                <th className="py-2 px-3 text-right">{isBn ? 'পরিমাণ' : 'Qty'}</th>
                <th className="py-2 px-3 text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {modalData.sold_items.map((it, idx) => (
                <tr key={idx}>
                  <td className="py-2 px-3 ss-num">{idx + 1}</td>
                  <td className="py-2 px-3 font-mono text-[11px]">{it.sku}</td>
                  <td className="py-2 px-3 font-medium">{it.product_name}</td>
                  <td className="py-2 px-3 text-right ss-num">{Number(it.quantity).toFixed(2)}</td>
                  <td className="py-2 px-3 text-right font-semibold ss-num">{formatBDT(Number(it.total_amount))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="no-print flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 font-semibold cursor-pointer"
          >
            {isBn ? 'বাতিল' : 'Close'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
