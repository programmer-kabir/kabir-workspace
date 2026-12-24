import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, Barcode, Layers, Loader2, Ruler, Save } from 'lucide-react';
import { apiRequest } from '../../../lib/api';

export function BarcodeFormPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isContinuous, setIsContinuous] = useState(false);
  const [topMargin, setTopMargin] = useState('0.5');
  const [leftMargin, setLeftMargin] = useState('0.125');
  const [width, setWidth] = useState('1.5');
  const [height, setHeight] = useState('1.0');
  const [paperWidth, setPaperWidth] = useState('8.5');
  const [paperHeight, setPaperHeight] = useState('11.0');
  const [perRow, setPerRow] = useState('4');
  const [rowDist, setRowDist] = useState('0.0');
  const [colDist, setColDist] = useState('0.15');
  const [perSheet, setPerSheet] = useState('40');
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      await apiRequest('/settings/barcodes', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description,
          is_continuous: isContinuous,
          top_margin: Number(topMargin),
          left_margin: Number(leftMargin),
          width: Number(width),
          height: Number(height),
          paper_width: Number(paperWidth),
          paper_height: isContinuous ? null : Number(paperHeight),
          stickers_in_one_row: Number(perRow),
          row_distance: Number(rowDist),
          col_distance: Number(colDist),
          stickers_in_one_sheet: isContinuous ? null : Number(perSheet),
          is_default: isDefault,
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-barcodes'] });
      navigate('/barcodes');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save barcode setting.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Barcode className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn ? 'নতুন বারকোড স্টিকার সেটিং' : 'Add barcode sticker setting'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'লেবেল পেপার, স্টিকারের মাপ ও মার্জিন নির্ধারণ করুন'
                : 'Define paper width, sticker dimensions, margins, and feed type'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/barcodes')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {isBn ? 'ফিরে যান' : 'Back'}
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4 text-xs">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800 border-b border-slate-500/12 pb-2.5">
          <Layers className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
          <span>{isBn ? 'সাধারণ তথ্য ও পেপারের ধরন' : 'General Information & Feed Type'}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Sticker Sheet setting Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. 40 Labels Per Sheet (A4)"
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Sticker Sheet setting Description</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Standard thermal 38x25mm sticker roll"
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label
            className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 cursor-pointer transition ${
              isContinuous
                ? 'border-sky-500/40 bg-sky-500/8 text-slate-900 font-semibold'
                : 'border-slate-500/15 bg-slate-500/4 text-slate-600 hover:bg-slate-500/8'
            }`}
          >
            <input
              type="checkbox"
              checked={isContinuous}
              onChange={(e) => setIsContinuous(e.target.checked)}
              className="rounded border-slate-300 accent-sky-600"
            />
            <span>Continous feed or rolls</span>
          </label>

          <label
            className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 cursor-pointer transition ${
              isDefault
                ? 'border-emerald-500/40 bg-emerald-500/8 text-slate-900 font-semibold'
                : 'border-slate-500/15 bg-slate-500/4 text-slate-600 hover:bg-slate-500/8'
            }`}
          >
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded border-slate-300 accent-emerald-600"
            />
            <span>{isBn ? 'ডিফল্ট হিসেবে সেট করুন (Set as default)' : 'Set as default'}</span>
          </label>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-500/12 pb-2.5">
          <div className="flex items-center gap-2 font-bold text-slate-800">
            <Ruler className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
            <span>{isBn ? 'স্টিকার ও পেপারের মাপ (Inches)' : 'Sticker & Paper Dimensions (Inches)'}</span>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 font-mono text-[11px] font-semibold">
            {width || '0'}" × {height || '0'}" • {perRow || '0'}/row
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {[
            ['Top Margin (in)', topMargin, setTopMargin],
            ['Left Margin (in)', leftMargin, setLeftMargin],
            ['Width of sticker (in)', width, setWidth],
            ['Height of sticker (in)', height, setHeight],
            ['Paper width (in)', paperWidth, setPaperWidth],
            ['Stickers in one row', perRow, setPerRow],
            ['Distance between rows', rowDist, setRowDist],
            ['Distance between columns', colDist, setColDist],
          ].map(([label, val, setter]) => (
            <div key={String(label)}>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">{String(label)}</label>
              <input
                type="number"
                step="0.001"
                value={String(val)}
                onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
          ))}
          {!isContinuous && (
            <>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Paper height (in)</label>
                <input
                  type="number"
                  step="0.001"
                  value={paperHeight}
                  onChange={(e) => setPaperHeight(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">No. of Stickers per sheet</label>
                <input
                  type="number"
                  value={perSheet}
                  onChange={(e) => setPerSheet(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
          <button
            type="button"
            onClick={() => navigate('/barcodes')}
            className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
            style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save Preset'}
          </button>
        </div>
      </div>
    </form>
  );
}
