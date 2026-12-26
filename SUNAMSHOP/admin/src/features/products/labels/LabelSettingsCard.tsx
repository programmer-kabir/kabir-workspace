import { useId } from 'react';
import { Printer, Settings2 } from 'lucide-react';
import { SelectField } from '../../../components/ui/SelectField';

interface LabelSettingsCardProps {
  isBn: boolean;
  showBusinessName: boolean;
  setShowBusinessName: (v: boolean) => void;
  bizSize: number;
  setBizSize: (n: number) => void;
  showProductName: boolean;
  setShowProductName: (v: boolean) => void;
  prodSize: number;
  setProdSize: (n: number) => void;
  showVariation: boolean;
  setShowVariation: (v: boolean) => void;
  varSize: number;
  setVarSize: (n: number) => void;
  showPrice: boolean;
  setShowPrice: (v: boolean) => void;
  priceSize: number;
  setPriceSize: (n: number) => void;
  priceTaxMode: 'inc' | 'exc';
  setPriceTaxMode: (v: 'inc' | 'exc') => void;
  showBarcodeNumber: boolean;
  setShowBarcodeNumber: (v: boolean) => void;
  barcodeSize: number;
  setBarcodeSize: (n: number) => void;
  showLotNumber: boolean;
  setShowLotNumber: (v: boolean) => void;
  lotSize: number;
  setLotSize: (n: number) => void;
  sheetPreset: string;
  setSheetPreset: (v: string) => void;
  sheetOptions: { value: string; label: string; hint: string }[];
  stickersCount: number;
}

export function LabelSettingsCard({
  isBn,
  showBusinessName,
  setShowBusinessName,
  bizSize,
  setBizSize,
  showProductName,
  setShowProductName,
  prodSize,
  setProdSize,
  showVariation,
  setShowVariation,
  varSize,
  setVarSize,
  showPrice,
  setShowPrice,
  priceSize,
  setPriceSize,
  priceTaxMode,
  setPriceTaxMode,
  showBarcodeNumber,
  setShowBarcodeNumber,
  barcodeSize,
  setBarcodeSize,
  showLotNumber,
  setShowLotNumber,
  lotSize,
  setLotSize,
  sheetPreset,
  setSheetPreset,
  sheetOptions,
  stickersCount,
}: LabelSettingsCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4 text-xs">
      <div className="flex items-center gap-2 pb-3 border-b border-slate-500/12">
        <div className="w-7 h-7 rounded-lg bg-violet-500/12 text-violet-600 flex items-center justify-center">
          <Settings2 className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-sm font-bold">
            {isBn
              ? 'লেবেলে প্রদর্শিত তথ্য ও সাইজ (Label Settings)'
              : 'Information to Show in Labels'}
          </h2>
          <p className="text-[11px] opacity-55">
            {isBn
              ? 'প্রতিটি তথ্যের ফন্ট সাইজ (px) ও প্রিন্টার লেআউট সেট করুন'
              : 'Toggle sticker fields, adjust font sizes (px) & pick sheet preset'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        <LabelControl
          label={isBn ? 'ব্যবসার নাম' : 'Business Name'}
          checked={showBusinessName}
          onCheck={setShowBusinessName}
          size={bizSize}
          onSize={setBizSize}
        />
        <LabelControl
          label={isBn ? 'পণ্যের নাম' : 'Product Name'}
          checked={showProductName}
          onCheck={setShowProductName}
          size={prodSize}
          onSize={setProdSize}
        />
        <LabelControl
          label={isBn ? 'ভ্যারিয়েশন (Variation)' : 'Product Variation'}
          checked={showVariation}
          onCheck={setShowVariation}
          size={varSize}
          onSize={setVarSize}
        />
        <LabelControl
          label={isBn ? 'বিক্রয়মূল্য (Price)' : 'Product Price'}
          checked={showPrice}
          onCheck={setShowPrice}
          size={priceSize}
          onSize={setPriceSize}
        />

        <div className="p-3 rounded-xl border border-slate-500/15 bg-slate-500/[0.03]">
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'মূল্য প্রদর্শনের ধরন (Show Price)' : 'Price Tax Mode'}
          </label>
          <SelectField
            size="sm"
            searchable={false}
            value={priceTaxMode}
            onChange={(val) => setPriceTaxMode(val as 'inc' | 'exc')}
            options={[
              { value: 'inc', label: isBn ? 'ট্যাক্সসহ (Inc. Tax)' : 'Tax Inclusive' },
              { value: 'exc', label: isBn ? 'ট্যাক্স ছাড়া (Excl. Tax)' : 'Tax Exclusive' },
            ]}
          />
        </div>

        <LabelControl
          label={isBn ? 'বারকোড নম্বর (Barcode No.)' : 'Barcode Number Size'}
          checked={showBarcodeNumber}
          onCheck={setShowBarcodeNumber}
          size={barcodeSize}
          onSize={setBarcodeSize}
        />

        <LabelControl
          label={isBn ? 'লট নম্বর (Lot Number)' : 'Print Lot Number'}
          checked={showLotNumber}
          onCheck={setShowLotNumber}
          size={lotSize}
          onSize={setLotSize}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-500/12">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-semibold opacity-75">
            {isBn ? 'প্রিন্টার শিট সেটিং:' : 'Printer Sheet Preset:'}
          </span>
          <div className="w-64">
            <SelectField
              ariaLabel="Printer Sheet Preset"
              size="sm"
              searchable={false}
              value={sheetPreset}
              onChange={setSheetPreset}
              options={sheetOptions}
            />
          </div>
        </div>

        <button
          type="button"
          disabled={stickersCount === 0}
          onClick={() => window.print()}
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-45 font-bold shadow-xs transition-all cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>{isBn ? 'বারকোড প্রিন্ট করুন' : 'Print Barcode Labels'}</span>
        </button>
      </div>
    </div>
  );
}

function LabelControl({
  label,
  checked,
  onCheck,
  size,
  onSize,
}: {
  label: string;
  checked: boolean;
  onCheck: (v: boolean) => void;
  size: number;
  onSize: (n: number) => void;
}) {
  const numId = useId();
  return (
    <div className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-500/15 bg-slate-500/[0.03]">
      <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
        <input type="checkbox" checked={checked} onChange={(e) => onCheck(e.target.checked)} />
        <span>{label}</span>
      </label>
      <div className="inline-flex items-center gap-1">
        <input
          id={numId}
          name={numId}
          aria-label={`${label} font size`}
          type="number"
          min={8}
          max={40}
          value={size}
          onChange={(e) => onSize(Number(e.target.value))}
          className="w-16 px-2 py-1 border border-slate-500/20 bg-white rounded-lg text-center ss-num font-semibold"
        />
        <span className="text-[10px] opacity-55">px</span>
      </div>
    </div>
  );
}
