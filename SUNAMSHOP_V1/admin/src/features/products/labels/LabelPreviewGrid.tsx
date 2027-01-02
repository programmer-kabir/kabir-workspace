import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import { Eye } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import type { LabelRow } from './printLabelsTypes';

function normalizeBarcodeFormat(raw?: string): string {
  const k = (raw ?? 'C128').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (k === 'C39' || k === 'CODE39') return 'CODE39';
  if (k === 'EAN13') return 'EAN13';
  if (k === 'EAN8') return 'EAN8';
  if (k === 'UPCA' || k === 'UPC') return 'UPC';
  if (k === 'UPCE') return 'CODE128';
  return 'CODE128';
}

function RealBarcodeSvg({ code, barcodeType }: { code: string; barcodeType?: string }) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const value = (code ?? '').trim();
    if (!svg || !value) return;
    const format = normalizeBarcodeFormat(barcodeType);
    const opts = {
      displayValue: false,
      height: 30,
      width: 1.4,
      margin: 2,
      background: '#ffffff',
      lineColor: '#0f172a',
    };
    try {
      JsBarcode(svg, value, { ...opts, format });
    } catch {
      try {
        JsBarcode(svg, value, { ...opts, format: 'CODE128' });
      } catch {
        svg.innerHTML = '';
      }
    }
  }, [code, barcodeType]);

  return (
    <div className="flex items-center justify-center my-1 overflow-hidden">
      <svg ref={svgRef} className="max-w-full h-8" aria-label={`Barcode ${code}`} />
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
            <RealBarcodeSvg code={s.row.sub_sku} barcodeType={s.row.barcode_type} />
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
