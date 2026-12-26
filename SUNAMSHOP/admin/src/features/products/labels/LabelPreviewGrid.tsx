import { Eye } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import type { LabelRow } from './printLabelsTypes';

function VisualBarcodeBars({ code }: { code: string }) {
  const bars: number[] = [];
  for (let i = 0; i < Math.max(24, code.length * 4); i++) {
    const ch = code.charCodeAt(i % Math.max(1, code.length)) || 65;
    bars.push(((ch + i * 7) % 3) + 1);
  }
  return (
    <div className="flex items-stretch justify-center gap-[1.5px] h-7 px-2 py-1 border-y border-slate-500/20 my-1 overflow-hidden">
      {bars.map((w, idx) => (
        <span
          key={idx}
          className={idx % 2 === 0 ? 'bg-slate-900' : 'bg-transparent'}
          style={{ width: `${w}px` }}
        />
      ))}
    </div>
  );
}

interface LabelPreviewGridProps {
  isBn: boolean;
  stickers: { row: LabelRow; price: number }[];
  gridCols: number;
  businessName?: string;
  showBusinessName: boolean;
  bizSize: number;
  showProductName: boolean;
  prodSize: number;
  showVariation: boolean;
  varSize: number;
  showPrice: boolean;
  priceSize: number;
  showBarcodeNumber: boolean;
  barcodeSize: number;
  showLotNumber: boolean;
  lotSize: number;
}

export function LabelPreviewGrid({
  isBn,
  stickers,
  gridCols,
  businessName,
  showBusinessName,
  bizSize,
  showProductName,
  prodSize,
  showVariation,
  varSize,
  showPrice,
  priceSize,
  showBarcodeNumber,
  barcodeSize,
  showLotNumber,
  lotSize,
}: LabelPreviewGridProps) {
  if (stickers.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <div className="no-print flex items-center justify-between text-xs pb-3 border-b border-slate-500/12">
        <div className="flex items-center gap-2 font-bold">
          <Eye className="w-4 h-4 opacity-70" />
          <span>{isBn ? 'লাইভ স্টিকার প্রিভিউ' : 'Live Sticker Preview'}</span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-slate-500/10 font-semibold ss-num">
          {stickers.length} {isBn ? 'টি লেবেল' : 'labels'} · {gridCols}{' '}
          {isBn ? 'কলাম/সারি' : 'cols/row'}
        </span>
      </div>

      <div
        style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}
        className={`grid gap-3 ${gridCols === 1 ? 'max-w-xs' : ''}`}
      >
        {stickers.map((s, idx) => (
          <div
            key={idx}
            className="border border-dashed border-slate-400/70 bg-white text-slate-900 p-2.5 text-center rounded-xl space-y-0.5"
          >
            {showBusinessName && (
              <div style={{ fontSize: `${bizSize}px` }} className="font-bold truncate">
                {businessName ?? 'সুনামশপ'}
              </div>
            )}
            {showProductName && (
              <div style={{ fontSize: `${prodSize}px` }} className="font-medium truncate">
                {s.row.product_name}
              </div>
            )}
            {showVariation && s.row.variation_name !== 'DUMMY' && (
              <div style={{ fontSize: `${varSize}px` }} className="text-slate-600">
                {s.row.variation_name}
              </div>
            )}
            <VisualBarcodeBars code={s.row.sub_sku} />
            {showBarcodeNumber && (
              <div style={{ fontSize: `${barcodeSize}px` }} className="font-mono font-semibold">
                {s.row.sub_sku}
              </div>
            )}
            {showLotNumber && s.row.lot_numbers && (
              <div style={{ fontSize: `${lotSize}px` }} className="text-slate-600 font-medium">
                Lot: {s.row.lot_numbers}
              </div>
            )}
            {showPrice && (
              <div style={{ fontSize: `${priceSize}px` }} className="font-bold ss-num">
                {formatBDT(s.price)}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
