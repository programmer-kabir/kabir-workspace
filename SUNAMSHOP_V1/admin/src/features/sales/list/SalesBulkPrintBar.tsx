import { Package, Printer } from 'lucide-react';
import type { PrintLayoutMode } from '../../../components/print/ReceiptPrintModal';

interface SalesBulkPrintBarProps {
  isBn: boolean;
  selectedCount: number;
  onBulkPrint: (mode: PrintLayoutMode) => void;
}

export function SalesBulkPrintBar({
  isBn,
  selectedCount,
  onBulkPrint,
}: SalesBulkPrintBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-500/12 no-print">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          disabled={selectedCount === 0}
          onClick={() => onBulkPrint('classic')}
          style={
            selectedCount > 0
              ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }
              : undefined
          }
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold transition-all cursor-pointer disabled:opacity-45 ${
            selectedCount === 0 ? 'border border-slate-500/20 bg-slate-500/8' : 'hover:brightness-110 shadow-2xs'
          }`}
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print Invoice(s)</span>
        </button>
        <button
          type="button"
          disabled={selectedCount === 0}
          onClick={() => onBulkPrint('packing_slip')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-45 transition-colors cursor-pointer"
        >
          <Package className="w-3.5 h-3.5" />
          <span>Print Packing Slip(s)</span>
        </button>
        {selectedCount > 0 && (
          <span
            style={{ color: 'var(--ss-accent)' }}
            className="px-2.5 py-1 rounded-lg bg-slate-500/8 font-semibold ss-num"
          >
            {selectedCount} {isBn ? 'টি সিলেক্টেড' : 'selected'}
          </span>
        )}
      </div>
    </div>
  );
}
