import { Trash2 } from 'lucide-react';

export type ProductDeleteConfirmState =
  | { type: 'single'; id: number; name: string }
  | { type: 'bulk'; count: number }
  | null;

interface ProductsDeleteModalsProps {
  isBn: boolean;
  deleteAllConfirmOpen: boolean;
  onCloseDeleteAll: () => void;
  deleteAllPending: boolean;
  onConfirmDeleteAll: () => void;
  deleteConfirm: ProductDeleteConfirmState;
  onCloseDeleteConfirm: () => void;
  deletePending: boolean;
  onConfirmSingleOrBulkDelete: () => Promise<void>;
}

export function ProductsDeleteModals({
  isBn,
  deleteAllConfirmOpen,
  onCloseDeleteAll,
  deleteAllPending,
  onConfirmDeleteAll,
  deleteConfirm,
  onCloseDeleteConfirm,
  deletePending,
  onConfirmSingleOrBulkDelete,
}: ProductsDeleteModalsProps) {
  return (
    <>
      {deleteAllConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-500/20 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold">
                  {isBn ? 'সব প্রোডাক্ট ডিলিট করবেন?' : 'Delete All Products?'}
                </h3>
                <p className="text-xs opacity-75 leading-relaxed">
                  {isBn
                    ? 'আপনি কি নিশ্চিতভাবে সব প্রোডাক্ট এবং এগুলোর সাথে যুক্ত অর্ডার ও পেমেন্ট ডিলিট করতে চান? এটি আর ফিরিয়ে আনা যাবে না!'
                    : 'Are you sure you want to delete ALL products along with their related orders and payments? This action cannot be undone.'}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deleteAllPending}
                onClick={onCloseDeleteAll}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-500/20 hover:bg-slate-500/10 cursor-pointer transition-colors"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deleteAllPending}
                onClick={onConfirmDeleteAll}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {deleteAllPending
                    ? isBn
                      ? 'ডিলিট হচ্ছে...'
                      : 'Deleting...'
                    : isBn
                      ? 'হ্যাঁ, সব ডিলিট করুন'
                      : 'Yes, Delete All'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              {isBn ? 'পণ্য ডিলিট নিশ্চিত করুন' : 'Confirm Delete'}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {deleteConfirm.type === 'single'
                ? isBn
                  ? `আপনি কি "${deleteConfirm.name}" ডিলিট করতে চান?`
                  : `Are you sure you want to delete "${deleteConfirm.name}"?`
                : isBn
                  ? `আপনি কি নির্বাচিত ${deleteConfirm.count}টি পণ্য ডিলিট করতে চান?`
                  : `Are you sure you want to delete ${deleteConfirm.count} selected product(s)?`}
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={onCloseDeleteConfirm}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deletePending}
                onClick={() => void onConfirmSingleOrBulkDelete()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                {isBn ? 'হ্যাঁ, ডিলিট করুন' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
