import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { Modal } from '../ui/Modal';
import {
  inferInitialPrintMode,
  type InvoiceLayoutConfig,
  type PrintableSaleDetail,
  type PrintLayoutMode,
} from './receiptTypes';
import { ReceiptDocumentCard } from './ReceiptDocumentCard';

export type { InvoiceLayoutConfig, PrintableSaleDetail, PrintLayoutMode };

export function ReceiptPrintModal({
  open,
  onClose,
  invoices,
  initialMode = '80mm',
  autoPrint = false,
}: {
  open: boolean;
  onClose: () => void;
  invoices: PrintableSaleDetail[];
  initialMode?: PrintLayoutMode;
  autoPrint?: boolean;
}) {
  const [mode, setMode] = useState<PrintLayoutMode>(() =>
    inferInitialPrintMode(initialMode, invoices)
  );

  useEffect(() => {
    setMode(inferInitialPrintMode(initialMode, invoices));
  }, [initialMode, invoices]);

  useEffect(() => {
    if (!open || !autoPrint || invoices.length === 0) return;
    const timer = window.setTimeout(() => {
      window.print();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [open, autoPrint, invoices]);

  const isThermal = mode === '80mm' || mode === '58mm';
  const isPacking = mode === 'packing_slip';

  const containerClass =
    mode === '80mm'
      ? 'print-80mm max-w-[320px] mx-auto bg-white border border-slate-200 p-4 font-mono text-[11px]'
      : mode === '58mm'
        ? 'print-58mm max-w-[230px] mx-auto bg-white border border-slate-200 p-3 font-mono text-[10px]'
        : 'max-w-3xl mx-auto bg-white border border-slate-200 p-6 text-xs';

  return (
    <Modal open={open} onClose={onClose} title="Print Receipt / Invoice" maxWidth="max-w-4xl">
      <div className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['80mm', 'Thermal 80mm'],
                ['58mm', 'Thermal 58mm'],
                ['classic', 'Classic A4'],
                ['packing_slip', 'Packing Slip'],
              ] as [PrintLayoutMode, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMode(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                  mode === k
                    ? 'bg-[#123b57] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>

        <div className="space-y-6 max-h-[70vh] overflow-y-auto bg-slate-50 p-3 rounded-lg">
          {invoices.map((doc) => (
            <ReceiptDocumentCard
              key={doc.sale.id}
              doc={doc}
              containerClass={containerClass}
              isThermal={isThermal}
              isPacking={isPacking}
            />
          ))}
        </div>
      </div>
    </Modal>
  );
}
