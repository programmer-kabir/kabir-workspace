import { Modal } from '../../../components/ui/Modal';

interface DraftQuotationDeleteModalProps {
  isBn: boolean;
  isDraft: boolean;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DraftQuotationDeleteModal({
  isBn,
  isDraft,
  open,
  busy,
  onClose,
  onConfirm,
}: DraftQuotationDeleteModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isBn ? 'ডিলিট নিশ্চিত করুন' : 'Confirm Delete'}
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          {isBn
            ? isDraft
              ? 'এই ড্রাফট অর্ডারটি ডিলিট করতে চান?'
              : 'এই কোটেশনটি ডিলিট করতে চান?'
            : isDraft
              ? 'Delete this draft order?'
              : 'Delete this quotation?'}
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
            disabled={busy}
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
