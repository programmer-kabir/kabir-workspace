import type { FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';

interface PurchaseQuickModalsProps {
  isBn: boolean;
  supModal: boolean;
  setSupModal: (v: boolean) => void;
  newSupName: string;
  setNewSupName: (v: string) => void;
  newSupMobile: string;
  setNewSupMobile: (v: string) => void;
  onCreateSupplier: (e: FormEvent) => Promise<void>;
  prodModal: boolean;
  setProdModal: (v: boolean) => void;
  newProdName: string;
  setNewProdName: (v: string) => void;
  newProdPp: string;
  setNewProdPp: (v: string) => void;
  newProdSp: string;
  setNewProdSp: (v: string) => void;
  onCreateProduct: (e: FormEvent) => Promise<void>;
}

export function PurchaseQuickModals({
  isBn,
  supModal,
  setSupModal,
  newSupName,
  setNewSupName,
  newSupMobile,
  setNewSupMobile,
  onCreateSupplier,
  prodModal,
  setProdModal,
  newProdName,
  setNewProdName,
  newProdPp,
  setNewProdPp,
  newProdSp,
  setNewProdSp,
  onCreateProduct,
}: PurchaseQuickModalsProps) {
  return (
    <>
      <Modal
        open={supModal}
        title={isBn ? 'নতুন সাপ্লায়ার যোগ করুন' : 'New Supplier'}
        onClose={() => setSupModal(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void onCreateSupplier(e)} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'নাম' : 'Supplier Name'}
            </label>
            <input
              type="text"
              value={newSupName}
              onChange={(e) => setNewSupName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'মোবাইল নম্বর *' : 'Mobile *'}
            </label>
            <input
              type="text"
              required
              value={newSupMobile}
              onChange={(e) => setNewSupMobile(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => setSupModal(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Cancel'}
            </button>
            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBn ? 'সেভ করুন' : 'Save'}</span>
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={prodModal}
        title={isBn ? 'দ্রুত নতুন পণ্য যোগ করুন' : 'New Product'}
        onClose={() => setProdModal(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void onCreateProduct(e)} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'পণ্যের নাম *' : 'Product Name *'}
            </label>
            <input
              type="text"
              required
              value={newProdName}
              onChange={(e) => setNewProdName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ক্রয়মূল্য' : 'Purchase Price'}
              </label>
              <input
                type="number"
                step="any"
                value={newProdPp}
                onChange={(e) => setNewProdPp(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'বিক্রয়মূল্য' : 'Sell Price'}
              </label>
              <input
                type="number"
                step="any"
                value={newProdSp}
                onChange={(e) => setNewProdSp(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => setProdModal(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Cancel'}
            </button>
            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBn ? 'সেভ করুন' : 'Save'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
