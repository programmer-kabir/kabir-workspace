import { Loader2 } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import type { GroupRow } from './customerGroupsTypes';

interface CustomerGroupDeleteModalProps {
  isBn: boolean;
  deleteTarget: GroupRow | null;
  pending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function CustomerGroupDeleteModal({
  isBn,
  deleteTarget,
  pending,
  onClose,
  onConfirm,
}: CustomerGroupDeleteModalProps) {
  return (
    <Modal
      open={Boolean(deleteTarget)}
      title={isBn ? 'গ্রুপ ডিলিট নিশ্চিত করুন' : 'Confirm Delete Group'}
      onClose={onClose}
      maxWidth="max-w-sm"
    >
      <div className="space-y-4">
        <p className="text-xs leading-relaxed opacity-80">
          {isBn ? (
            <>
              আপনি কি নিশ্চিতভাবে <strong className="font-bold">{deleteTarget?.name}</strong> গ্রুপটি মুছে ফেলতে চান? এটি আর ফিরিয়ে আনা যাবে না।
            </>
          ) : (
            <>
              Are you sure you want to delete <strong className="font-bold">{deleteTarget?.name}</strong>? This action cannot be undone.
            </>
          )}
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {pending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isBn ? 'ডিলিট করুন' : 'Delete'}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
