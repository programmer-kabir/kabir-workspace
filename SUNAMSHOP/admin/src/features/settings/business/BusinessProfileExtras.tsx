import React from 'react';
import { Upload } from 'lucide-react';
import { SelectField } from '../../../components/ui/SelectField';
import { resolveUploadUrl } from '../../../components/print/receiptTypes';

interface BusinessProfileExtrasProps {
  isBn: boolean;
  biz: Record<string, unknown>;
  setBiz: React.Dispatch<React.SetStateAction<Record<string, unknown>>>;
  settings: Record<string, Record<string, unknown>>;
  setSettings: React.Dispatch<React.SetStateAction<Record<string, Record<string, unknown>>>>;
  logoFile: File | null;
  setLogoFile: React.Dispatch<React.SetStateAction<File | null>>;
}

export function BusinessProfileExtras({
  isBn,
  biz,
  setBiz,
  settings,
  setSettings,
  logoFile,
  setLogoFile,
}: BusinessProfileExtrasProps) {
  return (
    <>
      <div>
        <label htmlFor="biz_bkash_number" className="block font-semibold opacity-80 mb-1.5">
          {isBn ? 'বিকাশ নম্বর (bKash)' : 'bKash Number'}
        </label>
        <input
          id="biz_bkash_number"
          type="text"
          placeholder="01XXXXXXXXX"
          value={String(settings.payment_accounts?.bkash_number ?? '')}
          onChange={(e) =>
            setSettings((prev) => ({
              ...prev,
              payment_accounts: { ...(prev.payment_accounts ?? {}), bkash_number: e.target.value },
            }))
          }
          className="w-full px-3 py-2.5 border border-slate-500/25 rounded-xl ss-num font-semibold"
        />
      </div>

      <div>
        <label htmlFor="biz_nagad_number" className="block font-semibold opacity-80 mb-1.5">
          {isBn ? 'নগদ নম্বর (Nagad)' : 'Nagad Number'}
        </label>
        <input
          id="biz_nagad_number"
          type="text"
          placeholder="01XXXXXXXXX"
          value={String(settings.payment_accounts?.nagad_number ?? '')}
          onChange={(e) =>
            setSettings((prev) => ({
              ...prev,
              payment_accounts: { ...(prev.payment_accounts ?? {}), nagad_number: e.target.value },
            }))
          }
          className="w-full px-3 py-2.5 border border-slate-500/25 rounded-xl ss-num font-semibold"
        />
      </div>

      <div>
        <label className="block font-semibold opacity-80 mb-1.5">
          {isBn ? 'তারিখের ফরম্যাট *' : 'Date Format *'}
        </label>
        <SelectField
          value={String(biz.date_format ?? 'mm/dd/yyyy')}
          onChange={(val) => setBiz({ ...biz, date_format: val })}
          searchable={false}
          options={[
            { value: 'mm/dd/yyyy', label: 'mm/dd/yyyy' },
            { value: 'dd/mm/yyyy', label: 'dd/mm/yyyy' },
            { value: 'yyyy-mm-dd', label: 'yyyy-mm-dd' },
          ]}
        />
      </div>

      <div>
        <label className="block font-semibold opacity-80 mb-1.5">
          {isBn ? 'সময়ের ফরম্যাট *' : 'Time Format *'}
        </label>
        <SelectField
          value={String(biz.time_format ?? '24')}
          onChange={(val) => setBiz({ ...biz, time_format: val })}
          searchable={false}
          options={[
            { value: '24', label: isBn ? '২৪ ঘণ্টা (24 Hour)' : '24 Hour' },
            { value: '12', label: isBn ? '১২ ঘণ্টা (12 Hour)' : '12 Hour' },
          ]}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block font-semibold opacity-80 mb-1.5">Currency Precision *</label>
          <input
            type="number"
            min="0"
            max="4"
            value={String(biz.currency_precision ?? 2)}
            onChange={(e) => setBiz({ ...biz, currency_precision: Number(e.target.value) })}
            className="w-full px-3 py-2.5 border border-slate-500/25 rounded-xl ss-num"
          />
        </div>
        <div>
          <label className="block font-semibold opacity-80 mb-1.5">Qty Precision *</label>
          <input
            type="number"
            min="0"
            max="4"
            value={String(biz.quantity_precision ?? 2)}
            onChange={(e) => setBiz({ ...biz, quantity_precision: Number(e.target.value) })}
            className="w-full px-3 py-2.5 border border-slate-500/25 rounded-xl ss-num"
          />
        </div>
      </div>

      <div className="sm:col-span-2 lg:col-span-3 pt-1">
        <label className="block font-semibold opacity-80 mb-2">
          {isBn ? 'ব্যবসার লোগো আপলোড (Max 20 MB)' : 'Upload Business Logo (Max 20 MB)'}
        </label>
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-slate-500/25 bg-slate-500/4 p-4">
          {Boolean(biz.logo) && (
            <div className="w-16 h-16 rounded-xl border border-slate-500/20 bg-white p-1.5 flex items-center justify-center shrink-0">
              <img
                src={resolveUploadUrl(String(biz.logo)) ?? undefined}
                alt="Business logo"
                className="max-w-full max-h-full object-contain"
              />
            </div>
          )}
          <div className="space-y-1.5 flex-1 min-w-[200px]">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-semibold cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>{isBn ? 'লোগো ফাইল বাছাই করুন' : 'Choose Logo Image'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                className="hidden"
              />
            </label>
            <p className="text-[11px] opacity-65">
              {logoFile
                ? `${isBn ? 'নির্বাচিত:' : 'Selected:'} ${logoFile.name}`
                : isBn
                  ? 'PNG, JPG বা WEBP ফরম্যাট সাপোর্টেড'
                  : 'Supports PNG, JPG or WEBP'}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
