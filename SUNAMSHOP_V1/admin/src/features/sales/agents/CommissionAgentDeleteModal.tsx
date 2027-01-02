import { Loader2 } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import type { AgentRow } from './commissionAgentsTypes';

interface CommissionAgentDeleteModalProps {
  isBn: boolean;
  deleteTarget: AgentRow | null;
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function CommissionAgentDeleteModal({
  isBn,
  deleteTarget,
  deleting,
  onClose,
  onConfirm,
}: CommissionAgentDeleteModalProps) {
  return (
    <Modal
      open={Boolean(deleteTarget)}
      onClose={() => !deleting && onClose()}
      title={isBn ? 'এজেন্ট ডিলিট করুন' : 'Delete Commission Agent'}
      maxWidth="max-w-sm"
    >
      <div className="space-y-4 text-xs">
        <p className="text-slate-600 leading-relaxed">
          {isBn
            ? `আপনি কি নিশ্চিতভাবে "${deleteTarget?.name ?? ''}" এজেন্টটি ডিলিট করতে চান?`
            : `Are you sure you want to delete "${deleteTarget?.name ?? ''}"?`}
        </p>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-60 cursor-pointer"
          >
            {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {deleting ? (isBn ? 'ডিলিট হচ্ছে...' : 'Deleting...') : isBn ? 'ডিলিট করুন' : 'Delete'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
