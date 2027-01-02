import React from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';

interface InvoiceSchemeModalsProps {
  isBn: boolean;
  modalOpen: boolean;
  onCloseModal: () => void;
  editId: number | null;
  modalError: string | null;
  schemeType: 'blank' | 'year';
  setSchemeType: (t: 'blank' | 'year') => void;
  previewText: string;
  name: string;
  setName: (v: string) => void;
  prefix: string;
  setPrefix: (v: string) => void;
  startNum: string;
  setStartNum: (v: string) => void;
  digits: string;
  setDigits: (v: string) => void;
  isDefault: boolean;
  setIsDefault: (v: boolean) => void;
  saving: boolean;
  onSaveScheme: (e: React.FormEvent) => Promise<void>;
  deleteTarget: { type: 'scheme' | 'layout'; id: number; name: string } | null;
  deleting: boolean;
  onCloseDelete: () => void;
  onConfirmDelete: () => Promise<void>;
}

export function InvoiceSchemeModals({
  isBn,
  modalOpen,
  onCloseModal,
  editId,
  modalError,
  schemeType,
  setSchemeType,
  previewText,
  name,
  setName,
  prefix,
  setPrefix,
  startNum,
  setStartNum,
  digits,
  setDigits,
  isDefault,
  setIsDefault,
  saving,
  onSaveScheme,
  deleteTarget,
  deleting,
  onCloseDelete,
  onConfirmDelete,
}: InvoiceSchemeModalsProps) {
  return (
    <>
      <Modal
        open={modalOpen}
        onClose={onCloseModal}
        title={
          editId
            ? isBn
              ? 'ইনভয়েস স্কিম এডিট করুন'
              : 'Edit Invoice Scheme'
            : isBn
              ? 'নতুন ইনভয়েস স্কিম যোগ করুন'
              : 'Add new invoice scheme'
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void onSaveScheme(e)} className="space-y-4 text-xs">
          {modalError && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <label
              className={`p-3 border rounded-xl cursor-pointer text-center font-semibold transition ${
                schemeType === 'blank'
                  ? 'border-sky-600 bg-sky-500/10 text-sky-800'
                  : 'border-slate-500/20 text-slate-600 hover:bg-slate-500/5'
              }`}
            >
              <input
                type="radio"
                className="sr-only"
                checked={schemeType === 'blank'}
                onChange={() => setSchemeType('blank')}
              />
              <div>FORMAT: XXXX</div>
              <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                {isBn ? 'সাধারণ / প্রিফিক্স ফরম্যাট' : 'Standard / Custom prefix'}
              </div>
            </label>
            <label
              className={`p-3 border rounded-xl cursor-pointer text-center font-semibold transition ${
                schemeType === 'year'
                  ? 'border-sky-600 bg-sky-500/10 text-sky-800'
                  : 'border-slate-500/20 text-slate-600 hover:bg-slate-500/5'
              }`}
            >
              <input
                type="radio"
                className="sr-only"
                checked={schemeType === 'year'}
                onChange={() => setSchemeType('year')}
              />
              <div>FORMAT: {new Date().getFullYear()}-XXXX</div>
              <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                {isBn ? 'বছর ভিত্তিক নম্বর' : 'Year-prefixed sequence'}
              </div>
            </label>
          </div>

          <div className="bg-slate-500/8 border border-slate-500/15 rounded-xl p-3 text-center">
            <span className="text-slate-500">{isBn ? 'লাইভ প্রিভিউ:' : 'Live Preview:'}</span>{' '}
            <strong className="ml-1 font-mono text-sm text-sky-700">#{previewText}</strong>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'স্কিমের নাম *' : 'Scheme Name *'}
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isBn ? 'যেমন: Default বা Retail-2026' : 'e.g. Default or Retail'}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Prefix</label>
              <input
                disabled={schemeType === 'year'}
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                placeholder="INV-"
                className="w-full px-2.5 py-2 border border-slate-500/20 rounded-xl bg-white disabled:bg-slate-500/10 disabled:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Start from
              </label>
              <input
                type="number"
                min="0"
                value={startNum}
                onChange={(e) => setStartNum(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Digits (4-10)
              </label>
              <input
                type="number"
                min="4"
                max="10"
                value={digits}
                onChange={(e) => setDigits(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-slate-500/15 bg-slate-500/5 px-3 py-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded border-slate-300 accent-sky-600"
            />
            <span className="font-medium text-slate-800">
              {isBn ? 'ডিফল্ট হিসেবে সেট করুন (Set as default)' : 'Set as default'}
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
            <button
              type="button"
              onClick={onCloseModal}
              className="px-4 py-2 rounded-xl border border-slate-500/20 text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Close'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && onCloseDelete()}
        title={
          deleteTarget?.type === 'scheme'
            ? isBn
              ? 'ইনভয়েস স্কিম ডিলিট করুন'
              : 'Delete Invoice Scheme'
            : isBn
              ? 'ইনভয়েস লেআউট ডিলিট করুন'
              : 'Delete Invoice Layout'
        }
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600 leading-relaxed">
            {isBn
              ? `আপনি কি নিশ্চিতভাবে "${deleteTarget?.name ?? ''}" ডিলিট করতে চান? এটি আর পুনরুদ্ধার করা যাবে না।`
              : `Are you sure you want to delete "${deleteTarget?.name ?? ''}"? This action cannot be undone.`}
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button"
              disabled={deleting}
              onClick={onCloseDelete}
              className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void onConfirmDelete()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-60 cursor-pointer"
            >
              {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {deleting ? (isBn ? 'ডিলিট হচ্ছে...' : 'Deleting...') : isBn ? 'ডিলিট করুন' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
