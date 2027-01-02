import { Modal } from '../../../components/ui/Modal';

interface SaleDeleteConfirmModalProps {
  isBn: boolean;
  open: boolean;
  saving: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function SaleDeleteConfirmModal({
  isBn,
  open,
  saving,
  onClose,
  onConfirm,
}: SaleDeleteConfirmModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isBn ? 'বিক্রয় ডিলিট নিশ্চিত করুন' : 'Confirm Delete Sale'}
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          {isBn
            ? 'আপনি কি এই বিক্রয়টি ডিলিট করতে চান? ডিলিট করলে স্টক ফেরত যুক্ত হবে।'
            : 'Are you sure you want to delete this sale? Stock will be restored.'}
        </p>
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onConfirm}
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
          >
            {isBn ? 'হ্যাঁ, ডিলিট করুন' : 'Yes, Delete'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
