import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  Barcode,
  Eye,
  Plus,
  Printer,
  Search,
  Settings2,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDT } from '../../lib/formatters';
import { SelectField } from '../../components/ui/SelectField';

interface LabelCandidate {
  product_id: number;
  product_name: string;
  sku: string;
  variation_id: number;
  variation_name: string;
  sub_sku: string;
  default_sell_price: string;
  sell_price_inc_tax: string;
  group_prices: Record<number, number>;
}

interface BarcodeSheetSetting {
  id: number;
  name: string;
  description: string | null;
  width: string;
  height: string;
  is_continuous: number;
  stickers_in_one_row: number;
  stickers_in_one_sheet: number | null;
  is_default: number;
}

interface LabelRow extends LabelCandidate {
  qty: number;
  price_group_id: string;
}

const DEFAULT_PRESET_COLS: Record<string, number> = {
  '20': 4,
  '30': 5,
  '32': 4,
  '40': 5,
  '50': 5,
  roll: 1,
};

function VisualBarcodeBars({ code }: { code: string }) {
  // Deterministic visual bar pattern from code chars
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
  const [barcodeSize, setBarcodeSize] = useState(12);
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
      if (def) {
        setSheetPreset(`bc:${def.id}`);
      }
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
        {/* Header Card */}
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

        {/* Product Search & Queue Card */}
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 opacity-45 absolute left-3.5 top-3" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={
                isBn
                  ? 'লেবেল প্রিন্ট করতে পণ্যের নাম বা SKU কোড লিখুন...'
                  : 'Search product name or SKU to add to label queue...'
              }
              className="w-full pl-10 pr-4 py-2.5 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl focus:outline-none"
            />

            {q && (data?.items ?? []).length > 0 && (
              <div
                style={{
                  backgroundColor: 'var(--ss-card-bg)',
                  color: 'var(--ss-text-primary)',
                }}
                className="absolute left-0 right-0 top-full mt-1.5 z-30 border border-slate-500/20 rounded-xl shadow-lg divide-y divide-slate-500/12 max-h-56 overflow-y-auto ss-thin-scroll text-xs"
              >
                {(data?.items ?? []).map((item) => (
                  <button
                    key={item.variation_id}
                    type="button"
                    onClick={() => addItem(item)}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-slate-500/8 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold">{item.product_name}</span>{' '}
                      <code className="px-1.5 py-0.5 rounded bg-slate-500/10 font-mono text-[11px] opacity-80">
                        {item.sub_sku}
                      </code>
                    </div>
                    <span
                      style={{ color: 'var(--ss-accent)' }}
                      className="inline-flex items-center gap-1 font-bold shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
                <tr>
                  <th className="py-3 px-4 font-bold">{isBn ? 'পণ্য ও SKU' : 'Product & SKU'}</th>
                  <th className="py-3 px-3.5 font-bold w-48">
                    {isBn ? 'স্টিকার সংখ্যা (Qty)' : 'No. of Labels'}
                  </th>
                  <th className="py-3 px-3.5 font-bold w-64">
                    {isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Group'}
                  </th>
                  <th className="py-3 px-3.5 font-bold text-right w-20">
                    {isBn ? 'অপসারণ' : 'Remove'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/12">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center opacity-50">
                      {isBn
                        ? 'উপরের সার্চ বক্স থেকে পণ্য খুঁজে লেবেল লিস্টে যোগ করুন।'
                        : 'Search and select products above to build your label queue.'}
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr
                      key={r.variation_id}
                      className="even:bg-slate-500/[0.025] hover:bg-slate-500/5 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold">{r.product_name}</div>
                        <code className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[11px] opacity-75">
                          {r.sub_sku}
                        </code>
                      </td>
                      <td className="py-3 px-3.5">
                        <input
                          type="number"
                          min={1}
                          value={r.qty}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((x) =>
                                x.variation_id === r.variation_id
                                  ? { ...x, qty: Math.max(1, Number(e.target.value || 1)) }
                                  : x
                              )
                            )
                          }
                          className="w-28 px-3 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num font-semibold"
                        />
                      </td>
                      <td className="py-3 px-3.5">
                        <SelectField
                          size="sm"
                          searchable={false}
                          value={r.price_group_id}
                          onChange={(val) =>
                            setRows((prev) =>
                              prev.map((x) =>
                                x.variation_id === r.variation_id ? { ...x, price_group_id: val } : x
                              )
                            )
                          }
                          options={[
                            {
                              value: '',
                              label: isBn ? 'ডিফল্ট বিক্রয়মূল্য' : 'Default Selling Price',
                            },
                            ...(data?.price_groups ?? []).map((pg) => ({
                              value: String(pg.id),
                              label: pg.name,
                            })),
                          ]}
                        />
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setRows((prev) =>
                              prev.filter((x) => x.variation_id !== r.variation_id)
                            )
                          }
                          className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                          title={isBn ? 'সরান' : 'Remove'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Label Settings Card */}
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

            <div className="p-3 rounded-xl border border-slate-500/15 bg-slate-500/[0.03]">
              <label htmlFor="labels_barcode_size" className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'বারকোড টেক্সট সাইজ (px)' : 'Barcode Number Size (px)'}
              </label>
              <input
                id="labels_barcode_size"
                name="barcode_size"
                type="number"
                min={8}
                max={40}
                value={barcodeSize}
                onChange={(e) => setBarcodeSize(Number(e.target.value))}
                className="w-full px-3 py-1.5 border border-slate-500/20 bg-white rounded-xl ss-num font-semibold"
              />
            </div>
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
              disabled={stickers.length === 0}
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
      </div>

      {/* Live Printable Sticker Preview */}
      {stickers.length > 0 && (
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
                    {business?.name ?? 'সুনামশপ'}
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
                <div style={{ fontSize: `${barcodeSize}px` }} className="font-mono font-semibold">
                  {s.row.sub_sku}
                </div>
                {showPrice && (
                  <div style={{ fontSize: `${priceSize}px` }} className="font-bold ss-num">
                    {formatBDT(s.price)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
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
