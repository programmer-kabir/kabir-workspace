import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import type { TaxRow } from './taxRatesTypes';

interface TaxRatesModalsProps {
  isBn: boolean;
  rates: TaxRow[];
  modalError: string | null;
  saving: boolean;
  rateOpen: boolean;
  onCloseRate: () => void;
  editingRate: TaxRow | null;
  rateName: string;
  setRateName: (v: string) => void;
  rateAmount: string;
  setRateAmount: (v: string) => void;
  forTaxGroup: boolean;
  setForTaxGroup: (v: boolean) => void;
  onSaveRate: (e: FormEvent) => Promise<void>;
  groupOpen: boolean;
  onCloseGroup: () => void;
  editingGroup: TaxRow | null;
  groupName: string;
  setGroupName: (v: string) => void;
  subTaxIds: number[];
  setSubTaxIds: Dispatch<SetStateAction<number[]>>;
  selectedCombinedRate: number;
  onSaveGroup: (e: FormEvent) => Promise<void>;
  deleteTarget: { id: number; name: string; kind: 'rate' | 'group' } | null;
  onCloseDelete: () => void;
  delPending: boolean;
  onConfirmDelete: (id: number) => void;
}

export function TaxRatesModals({
  isBn, rates, modalError, saving,
  rateOpen, onCloseRate, editingRate, rateName, setRateName, rateAmount, setRateAmount, forTaxGroup, setForTaxGroup, onSaveRate,
  groupOpen, onCloseGroup, editingGroup, groupName, setGroupName, subTaxIds, setSubTaxIds, selectedCombinedRate, onSaveGroup,
  deleteTarget, onCloseDelete, delPending, onConfirmDelete,
}: TaxRatesModalsProps) {
  return (
    <>
      <Modal
        open={rateOpen}
        title={editingRate ? (isBn ? 'ট্যাক্স হার এডিট করুন' : 'Edit Tax Rate') : isBn ? 'নতুন ট্যাক্স হার যোগ করুন' : 'Add Tax Rate'}
        onClose={onCloseRate}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void onSaveRate(e)} className="space-y-4 text-xs">
          {modalError && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">{isBn ? 'নাম *' : 'Tax Name *'}</label>
            <input
              type="text" required value={rateName} onChange={(e) => setRateName(e.target.value)}
              placeholder="e.g. VAT 15%"
              className="w-full px-3 py-2 text-xs border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Tax Rate % *</label>
            <input
              type="number" step="0.01" required value={rateAmount} onChange={(e) => setRateAmount(e.target.value)}
              placeholder="e.g. 5 or 7.5"
              className="w-full px-3 py-2 text-xs border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-slate-500/15 bg-slate-500/5 px-3 py-2.5 cursor-pointer">
            <input type="checkbox" checked={forTaxGroup} onChange={(e) => setForTaxGroup(e.target.checked)} className="rounded border-slate-300 accent-sky-600" />
            <span className="font-medium text-slate-800">For tax group only</span>
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
            <button type="button" onClick={onCloseRate} className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer">
              {isBn ? 'বন্ধ করুন' : 'Close'}
            </button>
            <button
              type="submit" disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
              style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={groupOpen}
        title={editingGroup ? (isBn ? 'ট্যাক্স গ্রুপ এডিট করুন' : 'Edit Tax Group') : isBn ? 'নতুন ট্যাক্স গ্রুপ যোগ করুন' : 'Add Tax Group'}
        onClose={onCloseGroup}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void onSaveGroup(e)} className="space-y-4 text-xs">
          {modalError && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">{isBn ? 'গ্রুপের নাম *' : 'Group Name *'}</label>
            <input
              type="text" required value={groupName} onChange={(e) => setGroupName(e.target.value)}
              placeholder="e.g. VAT + SD Combo"
              className="w-full px-3 py-2 text-xs border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[11px] font-semibold text-slate-600">Sub taxes *</label>
              <span className="px-2 py-0.5 rounded-full bg-indigo-500/12 text-indigo-700 font-semibold text-[11px]">
                {isBn ? 'মোট হার:' : 'Combined:'} {selectedCombinedRate.toFixed(2)}%
              </span>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto border border-slate-500/15 rounded-xl p-2.5 bg-slate-500/4">
              {rates.map((r) => {
                const checked = subTaxIds.includes(r.id);
                return (
                  <label
                    key={r.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 cursor-pointer transition ${
                      checked ? 'border-sky-500/40 bg-white text-slate-900 font-semibold' : 'border-transparent hover:bg-white/70 text-slate-700'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <input
                        type="checkbox" checked={checked}
                        onChange={() =>
                          setSubTaxIds((prev) => (prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id]))
                        }
                        className="rounded border-slate-300 accent-sky-600"
                      />
                      <span>{r.name}</span>
                    </span>
                    <span className="font-mono text-[11px] text-emerald-700 font-semibold">{Number(r.amount)}%</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
            <button type="button" onClick={onCloseGroup} className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer">
              {isBn ? 'বন্ধ করুন' : 'Close'}
            </button>
            <button
              type="submit" disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
              style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !delPending && onCloseDelete()}
        title={
          deleteTarget?.kind === 'group'
            ? isBn ? 'ট্যাক্স গ্রুপ ডিলিট করুন' : 'Delete Tax Group'
            : isBn ? 'ট্যাক্স হার ডিলিট করুন' : 'Delete Tax Rate'
        }
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600 leading-relaxed">
            {isBn
              ? `আপনি কি নিশ্চিতভাবে "${deleteTarget?.name ?? ''}" ডিলিট করতে চান?`
              : `Are you sure you want to delete "${deleteTarget?.name ?? ''}"?`}
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button" disabled={delPending} onClick={onCloseDelete}
              className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button" disabled={delPending} onClick={() => deleteTarget && onConfirmDelete(deleteTarget.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-60 cursor-pointer"
            >
              {delPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {delPending ? (isBn ? 'ডিলিট হচ্ছে...' : 'Deleting...') : isBn ? 'ডিলিট করুন' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
