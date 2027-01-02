import React from 'react';
import { Loader2, Save, SlidersHorizontal, Sparkles, Type } from 'lucide-react';
import { SelectField } from '../../../components/ui/SelectField';

interface VisibilityToggleItem {
  key: string;
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

interface InvoiceLayoutFormSectionsProps {
  isBn: boolean;
  isEdit: boolean;
  saving: boolean;
  headerText: string;
  setHeaderText: (val: string) => void;
  footerText: string;
  setFooterText: (val: string) => void;
  extra: Record<string, unknown>;
  setExtra: React.Dispatch<React.SetStateAction<Record<string, unknown>>>;
  visibilityToggles: VisibilityToggleItem[];
  onCancel: () => void;
}

export function InvoiceLayoutFormSections({
  isBn,
  isEdit,
  saving,
  headerText,
  setHeaderText,
  footerText,
  setFooterText,
  extra,
  setExtra,
  visibilityToggles,
  onCancel,
}: InvoiceLayoutFormSectionsProps) {
  return (
    <>
      {/* Card 2: Header, Footer & Sub-headings */}
      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800 border-b border-slate-500/12 pb-2.5">
          <Type className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
          <span>{isBn ? 'হেডার, ফুটার ও সাব-হেডিং' : 'Header, Footer & Sub-Headings'}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Header Text
            </label>
            <textarea
              rows={3}
              value={headerText}
              onChange={(e) => setHeaderText(e.target.value)}
              placeholder={
                isBn
                  ? 'ইনভয়েসের উপরের অংশে দেখানোর লেখা...'
                  : 'Text displayed at the top of the receipt...'
              }
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Footer Text
            </label>
            <textarea
              rows={3}
              value={footerText}
              onChange={(e) => setFooterText(e.target.value)}
              placeholder={
                isBn
                  ? 'ধন্যবাদ বার্তা বা শর্তাবলি...'
                  : 'Thank you note, return policy, or footer terms...'
              }
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <div className="text-[11px] font-semibold text-slate-600">
            {isBn ? 'সাব-হেডিং লাইনসমূহ (১–৫)' : 'Sub Heading Lines (1–5)'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <input
                key={n}
                placeholder={`Sub Heading Line ${n}`}
                value={String(extra[`sub_heading_${n}`] ?? '')}
                onChange={(e) =>
                  setExtra((prev) => ({ ...prev, [`sub_heading_${n}`]: e.target.value }))
                }
                className="px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Card 3: Visibility & Print Options */}
      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800 border-b border-slate-500/12 pb-2.5">
          <SlidersHorizontal className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
          <span>{isBn ? 'রসিদে প্রদর্শিত তথ্যসমূহ' : 'Display & Visibility Options'}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {visibilityToggles.map((item) => (
            <label
              key={item.key}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 cursor-pointer transition ${
                item.checked
                  ? 'border-sky-500/40 bg-sky-500/8 text-slate-900 font-semibold'
                  : 'border-slate-500/15 bg-slate-500/4 text-slate-600 hover:bg-slate-500/8'
              }`}
            >
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => item.onChange(e.target.checked)}
                className="rounded border-slate-300 accent-sky-600"
              />
              <span className="truncate">{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Card 4: Format & Labels */}
      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800 border-b border-slate-500/12 pb-2.5">
          <Sparkles className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
          <span>{isBn ? 'শব্দ ফরম্যাট ও ডকুমেন্ট হেডিং' : 'Number Words & Document Headings'}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Date Format</label>
            <SelectField
              value={String(extra.date_format ?? 'YYYY-MM-DD')}
              onChange={(val) => setExtra((prev) => ({ ...prev, date_format: val }))}
              searchable={false}
              options={[
                { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD' },
                { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY' },
                { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY' },
                { value: 'DD-MMM-YYYY', label: 'DD-MMM-YYYY' },
              ]}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Word Format
            </label>
            <SelectField
              value={String(extra.word_format ?? 'international')}
              onChange={(val) => setExtra((prev) => ({ ...prev, word_format: val }))}
              searchable={false}
              options={[
                { value: 'international', label: 'International' },
                { value: 'indian', label: 'Indian (Lakh / Crore)' },
              ]}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Invoice Heading</label>
            <input
              value={String(extra.invoice_heading ?? 'INVOICE')}
              onChange={(e) => setExtra((prev) => ({ ...prev, invoice_heading: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Proforma Heading</label>
            <input
              value={String(extra.proforma_heading ?? 'Proforma Invoice')}
              onChange={(e) => setExtra((prev) => ({ ...prev, proforma_heading: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Sales Order Heading</label>
            <input
              value={String(extra.sales_order_heading ?? 'Sales Order')}
              onChange={(e) => setExtra((prev) => ({ ...prev, sales_order_heading: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Credit Note / Sell Return Heading
            </label>
            <input
              value={String(extra.credit_note_heading ?? 'Credit Note')}
              onChange={(e) =>
                setExtra((prev) => ({ ...prev, credit_note_heading: e.target.value }))
              }
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Quotation Heading
            </label>
            <input
              value={String(extra.quotation_heading ?? 'Quotation')}
              onChange={(e) =>
                setExtra((prev) => ({ ...prev, quotation_heading: e.target.value }))
              }
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-slate-500/12">
          <div className="text-[11px] font-semibold text-slate-600">
            {isBn ? 'কাস্টম টেবিল কলাম লেবেল' : 'Custom Table Column Labels'}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              ['table_product_label', 'Product Label', 'Product'],
              ['table_qty_label', 'Qty Label', 'Qty'],
              ['table_price_label', 'Unit Price Label', 'Unit'],
              ['table_subtotal_label', 'Subtotal Label', 'Total'],
            ].map(([key, label, def]) => (
              <div key={key}>
                <label className="block text-[10px] text-slate-500 mb-0.5">{label}</label>
                <input
                  value={String(extra[key] ?? def)}
                  onChange={(e) => setExtra((prev) => ({ ...prev, [key]: e.target.value }))}
                  className="w-full px-2.5 py-1.5 border border-slate-500/20 rounded-xl bg-white"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-slate-500/12">
          <div className="text-[11px] font-semibold text-slate-600">
            {isBn ? 'QR কোডে প্রদর্শিত তথ্য (QR Fields)' : 'QR Code Displayed Fields'}
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              ['business_name', 'Business Name'],
              ['invoice_no', 'Invoice No'],
              ['date', 'Date'],
              ['total', 'Total Amount'],
              ['tax', 'Tax Amount'],
            ].map(([key, label]) => {
              const cur = Array.isArray(extra.qr_fields) ? (extra.qr_fields as string[]) : ['business_name', 'invoice_no', 'date', 'total'];
              const checked = cur.includes(key);
              return (
                <label
                  key={key}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border cursor-pointer text-[11px] ${
                    checked ? 'border-sky-500/40 bg-sky-500/8 font-semibold text-slate-900' : 'border-slate-500/15 bg-slate-500/4 text-slate-600'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setExtra((prev) => {
                        const prevArr = Array.isArray(prev.qr_fields) ? (prev.qr_fields as string[]) : ['business_name', 'invoice_no', 'date', 'total'];
                        return {
                          ...prev,
                          qr_fields: e.target.checked
                            ? Array.from(new Set([...prevArr, key]))
                            : prevArr.filter((x) => x !== key),
                        };
                      })
                    }
                  />
                  <span>{label}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl border border-slate-500/20 text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            {saving
              ? isBn
                ? 'সংরক্ষণ হচ্ছে...'
                : 'Saving...'
              : isEdit
                ? isBn
                  ? 'আপডেট করুন'
                  : 'Update Layout'
                : isBn
                  ? 'সেভ করুন'
                  : 'Save Layout'}
          </button>
        </div>
      </div>
    </>
  );
}
