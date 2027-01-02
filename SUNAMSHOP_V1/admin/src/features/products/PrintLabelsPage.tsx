import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Barcode, Printer } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import {
  DEFAULT_PRESET_COLS,
  type BarcodeSheetSetting,
  type LabelCandidate,
  type LabelRow,
} from './labels/printLabelsTypes';
import { LabelQueueCard } from './labels/LabelQueueCard';
import { LabelSettingsCard } from './labels/LabelSettingsCard';
import { LabelPreviewGrid } from './labels/LabelPreviewGrid';

export function PrintLabelsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { business } = useAuth();

  const [q, setQ] = useState('');
  const [rows, setRows] = useState<LabelRow[]>([]);
  const [showBusinessName, setShowBusinessName] = useState(true);
  const [bizSize, setBizSize] = useState(14);
  const [showProductName, setShowProductName] = useState(true);
  const [prodSize, setProdSize] = useState(14);
  const [showVariation, setShowVariation] = useState(true);
  const [varSize, setVarSize] = useState(12);
  const [showPrice, setShowPrice] = useState(true);
  const [priceSize, setPriceSize] = useState(14);
  const [priceTaxMode, setPriceTaxMode] = useState<'inc' | 'exc'>('inc');
  const [showBarcodeNumber, setShowBarcodeNumber] = useState(true);
  const [barcodeSize, setBarcodeSize] = useState(12);
  const [showLotNumber, setShowLotNumber] = useState(false);
  const [lotSize, setLotSize] = useState(10);
  const [sheetPreset, setSheetPreset] = useState('20');

  const { data } = useQuery({
    queryKey: ['admin-labels-search', q],
    queryFn: () =>
      apiRequest<{
        items: LabelCandidate[];
        price_groups: { id: number; name: string }[];
        barcode_settings?: BarcodeSheetSetting[];
      }>(`/products/labels?q=${encodeURIComponent(q)}`),
  });

  const savedSheets = data?.barcode_settings ?? [];

  useEffect(() => {
    if (savedSheets.length > 0 && DEFAULT_PRESET_COLS[sheetPreset] !== undefined) {
      const def = savedSheets.find((b) => Number(b.is_default) === 1) ?? savedSheets[0];
      if (def) setSheetPreset(`bc:${def.id}`);
    }
  }, [savedSheets.length]);

  const activeSavedSheet = sheetPreset.startsWith('bc:')
    ? savedSheets.find((b) => `bc:${b.id}` === sheetPreset) ?? null
    : null;
  const gridCols = activeSavedSheet
    ? activeSavedSheet.is_continuous
      ? 1
      : Math.max(1, Math.min(8, Number(activeSavedSheet.stickers_in_one_row || 4)))
    : DEFAULT_PRESET_COLS[sheetPreset] ?? 5;

  const addItem = (item: LabelCandidate) => {
    setQ('');
    if (rows.some((r) => r.variation_id === item.variation_id)) {
      setRows((prev) =>
        prev.map((r) => (r.variation_id === item.variation_id ? { ...r, qty: r.qty + 1 } : r))
      );
      return;
    }
    setRows((prev) => [...prev, { ...item, qty: 1, price_group_id: '' }]);
  };

  const stickers: { row: LabelRow; price: number }[] = [];
  for (const r of rows) {
    let price =
      priceTaxMode === 'inc' ? Number(r.sell_price_inc_tax) : Number(r.default_sell_price);
    if (r.price_group_id && r.group_prices[Number(r.price_group_id)] !== undefined) {
      price = r.group_prices[Number(r.price_group_id)];
    }
    for (let i = 0; i < Math.max(1, r.qty); i++) {
      stickers.push({ row: r, price });
    }
  }

  const sheetOptions = [
    ...savedSheets.map((bs) => ({
      value: `bc:${bs.id}`,
      label: bs.name,
      hint: bs.is_continuous ? 'Continuous' : `${bs.stickers_in_one_row}/row`,
    })),
    { value: '20', label: '20 Labels per Sheet', hint: '4 cols' },
    { value: '30', label: '30 Labels per Sheet', hint: '5 cols' },
    { value: '32', label: '32 Labels per Sheet', hint: '4 cols' },
    { value: '40', label: '40 Labels per Sheet', hint: '5 cols' },
    { value: '50', label: '50 Labels per Sheet', hint: '5 cols' },
    { value: 'roll', label: 'Continuous Rolls', hint: '1 col' },
  ];

  return (
    <div className="space-y-4">
      <div className="no-print space-y-4">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-600 border border-sky-500/20 flex items-center justify-center shrink-0">
              <Barcode className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                  {isBn ? 'বারকোড ও লেবেল প্রিন্ট (Print Labels)' : 'Print Labels'}
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-sky-500/12 text-sky-700 text-[11px] font-semibold ss-num">
                  {stickers.length} {isBn ? 'স্টিকার' : 'labels'}
                </span>
              </div>
              <p className="text-xs opacity-60">
                {isBn
                  ? 'পণ্যের বারকোড স্টিকার কাস্টমাইজ করুন, প্রিভিউ দেখুন এবং প্রিন্ট করুন'
                  : 'Add products, customize barcode label layout & print ready sheets'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={stickers.length === 0}
            onClick={() => window.print()}
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl hover:brightness-110 disabled:opacity-45 text-xs font-bold shadow-xs transition-all cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>{isBn ? 'বারকোড প্রিন্ট করুন' : 'Print Labels'}</span>
          </button>
        </div>

        <LabelQueueCard
          isBn={isBn}
          q={q}
          setQ={setQ}
          searchItems={data?.items ?? []}
          priceGroups={data?.price_groups ?? []}
          rows={rows}
          setRows={setRows}
          onAddItem={addItem}
        />

        <LabelSettingsCard
          isBn={isBn}
          showBusinessName={showBusinessName}
          setShowBusinessName={setShowBusinessName}
          bizSize={bizSize}
          setBizSize={setBizSize}
          showProductName={showProductName}
          setShowProductName={setShowProductName}
          prodSize={prodSize}
          setProdSize={setProdSize}
          showVariation={showVariation}
          setShowVariation={setShowVariation}
          varSize={varSize}
          setVarSize={setVarSize}
          showPrice={showPrice}
          setShowPrice={setShowPrice}
          priceSize={priceSize}
          setPriceSize={setPriceSize}
          priceTaxMode={priceTaxMode}
          setPriceTaxMode={setPriceTaxMode}
          showBarcodeNumber={showBarcodeNumber}
          setShowBarcodeNumber={setShowBarcodeNumber}
          barcodeSize={barcodeSize}
          setBarcodeSize={setBarcodeSize}
          showLotNumber={showLotNumber}
          setShowLotNumber={setShowLotNumber}
          lotSize={lotSize}
          setLotSize={setLotSize}
          sheetPreset={sheetPreset}
          setSheetPreset={setSheetPreset}
          sheetOptions={sheetOptions}
          stickersCount={stickers.length}
        />
      </div>

      <LabelPreviewGrid
        isBn={isBn}
        stickers={stickers}
        gridCols={gridCols}
        businessName={business?.name}
        showBusinessName={showBusinessName}
        bizSize={bizSize}
        showProductName={showProductName}
        prodSize={prodSize}
        showVariation={showVariation}
        varSize={varSize}
        showPrice={showPrice}
        priceSize={priceSize}
        showBarcodeNumber={showBarcodeNumber}
        barcodeSize={barcodeSize}
        showLotNumber={showLotNumber}
        lotSize={lotSize}
      />
    </div>
  );
}
