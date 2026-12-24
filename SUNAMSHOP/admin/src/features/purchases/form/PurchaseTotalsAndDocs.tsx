import type { Dispatch, SetStateAction } from 'react';
import { Upload, X } from 'lucide-react';
import { API_ORIGIN } from '../../../lib/api';
import { formatBDT } from '../../../lib/formatters';
import { SelectField } from '../../../components/ui/SelectField';

interface PurchaseTotalsAndDocsProps {
  isBn: boolean;
  note: string;
  setNote: (v: string) => void;
  discType: 'fixed' | 'percentage';
  setDiscType: (v: 'fixed' | 'percentage') => void;
  discValue: string;
  setDiscValue: (v: string) => void;
  addCharges: string;
  setAddCharges: (v: string) => void;
  existingDocs: string[];
  setExistingDocs: Dispatch<SetStateAction<string[]>>;
  docFiles: File[];
  setDocFiles: Dispatch<SetStateAction<File[]>>;
  linesCount: number;
  totalQty: number;
  subTotal: number;
  discAmt: number;
  totalBill: number;
}

export function PurchaseTotalsAndDocs({
  isBn,
  note,
  setNote,
  discType,
  setDiscType,
  discValue,
  setDiscValue,
  addCharges,
  setAddCharges,
  existingDocs,
  setExistingDocs,
  docFiles,
  setDocFiles,
  linesCount,
  totalQty,
  subTotal,
  discAmt,
  totalBill,
}: PurchaseTotalsAndDocsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-slate-500/12 text-xs">
      <div className="lg:col-span-5">
        <label className="block font-semibold opacity-75 mb-1.5">
          {isBn ? 'অতিরিক্ত নোট (Note)' : 'Purchase Note'}
        </label>
        <textarea
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={isBn ? 'ক্রয় সংক্রান্ত নোট লিখুন...' : 'Write purchase note here...'}
          className="w-full p-3 border border-slate-500/20 bg-slate-500/5 rounded-xl"
        />
      </div>

      <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ডিসকাউন্ট ধরন ও মান' : 'Discount Type & Value'}
          </label>
          <div className="flex gap-1.5">
            <div className="w-24 shrink-0">
              <SelectField
                size="sm"
                searchable={false}
                value={discType}
                onChange={(val) => setDiscType(val as 'fixed' | 'percentage')}
                options={[
                  { value: 'fixed', label: 'Fixed' },
                  { value: 'percentage', label: '%' },
                ]}
              />
            </div>
            <input
              type="number"
              value={discValue}
              onChange={(e) => setDiscValue(e.target.value)}
              className="w-full px-3 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? '(+) অন্যান্য খরচ' : '(+) Additional Charges'}
          </label>
          <input
            type="number"
            value={addCharges}
            onChange={(e) => setAddCharges(e.target.value)}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div className="sm:col-span-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="font-semibold opacity-75">
              {isBn
                ? 'সাপ্লায়ার মেমো / ডকুমেন্ট (একাধিক ছবি বা PDF)'
                : 'Attach Supplier Memos / Documents (Images or PDF)'}
            </label>
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 text-[11px] font-bold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{isBn ? 'মেমো যোগ করুন' : 'Add Memos'}</span>
              <input
                type="file"
                accept="image/*,.pdf"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length > 0) setDocFiles((prev) => [...prev, ...files]);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          {(existingDocs.length > 0 || docFiles.length > 0) && (
            <div className="flex flex-wrap gap-2 mt-1.5">
              {existingDocs.map((path, idx) => {
                const isPdf = path.toLowerCase().endsWith('.pdf');
                const url = path.startsWith('http')
                  ? path
                  : `${API_ORIGIN}/${path.replace(/^\/+/, '')}`;
                return (
                  <div
                    key={`ex-${idx}`}
                    className="relative group flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-[11px]"
                  >
                    {isPdf ? (
                      <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 underline">
                        PDF #{idx + 1}
                      </a>
                    ) : (
                      <a href={url} target="_blank" rel="noreferrer">
                        <img src={url} alt={`Memo ${idx + 1}`} className="h-10 w-10 rounded object-cover" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setExistingDocs((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-full bg-rose-600 text-white p-0.5 hover:bg-rose-700 cursor-pointer"
                      title="Remove"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
              {docFiles.map((file, idx) => {
                const isPdf = file.name.toLowerCase().endsWith('.pdf');
                const preview = isPdf ? '' : URL.createObjectURL(file);
                return (
                  <div
                    key={`new-${idx}`}
                    className="relative flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/50 px-2 py-1 text-[11px]"
                  >
                    {isPdf ? (
                      <span className="font-semibold text-indigo-700 truncate max-w-[110px]">{file.name}</span>
                    ) : (
                      <img src={preview} alt={file.name} className="h-10 w-10 rounded object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => setDocFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-full bg-rose-600 text-white p-0.5 hover:bg-rose-700 cursor-pointer"
                      title="Remove"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-3 rounded-xl bg-slate-500/6 border border-slate-500/15 p-3.5 space-y-1.5 ss-num">
        <div className="flex justify-between opacity-75">
          <span>{isBn ? 'মোট আইটেম:' : 'Items:'}</span>
          <span className="font-semibold">
            {linesCount} ({totalQty.toFixed(0)})
          </span>
        </div>
        <div className="flex justify-between opacity-75">
          <span>{isBn ? 'উপমোট:' : 'Subtotal:'}</span>
          <span className="font-semibold">{formatBDT(subTotal)}</span>
        </div>
        <div className="flex justify-between opacity-75">
          <span>{isBn ? 'ডিসকাউন্ট:' : 'Discount:'}</span>
          <span className="font-semibold text-amber-600">- {formatBDT(discAmt)}</span>
        </div>
        <div className="flex justify-between opacity-75">
          <span>{isBn ? 'অতিরিক্ত খরচ:' : 'Additional Charges:'}</span>
          <span className="font-semibold text-emerald-600">+ {formatBDT(Number(addCharges || 0))}</span>
        </div>
        <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-slate-500/15">
          <span>{isBn ? 'সর্বমোট বিল:' : 'Grand Total:'}</span>
          <span style={{ color: 'var(--ss-accent)' }}>{formatBDT(totalBill)}</span>
        </div>
      </div>
    </div>
  );
}
