import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { Modal } from '../../../components/ui/Modal';
import { SelectField } from '../../../components/ui/SelectField';
import type { ExpenseCategoryRow } from '../types';

interface ExpenseCategoryModalsProps {
  isBn: boolean;
  modalOpen: boolean;
  editTarget: ExpenseCategoryRow | null;
  deleteTarget: ExpenseCategoryRow | null;
  parents: ExpenseCategoryRow[];
  onCloseModal: () => void;
  onCloseDelete: () => void;
  onRefresh: () => Promise<void>;
}

export function ExpenseCategoryModals({
  isBn,
  modalOpen,
  editTarget,
  deleteTarget,
  parents,
  onCloseModal,
  onCloseDelete,
  onRefresh,
}: ExpenseCategoryModalsProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [isSub, setIsSub] = useState(false);
  const [parentId, setParentId] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const editId = editTarget?.id ?? null;

  useEffect(() => {
    if (!modalOpen) return;
    setFormError(null);
    if (editTarget) {
      setName(editTarget.name);
      setCode(editTarget.code ?? '');
      setIsSub(editTarget.parent_id > 0);
      setParentId(editTarget.parent_id > 0 ? String(editTarget.parent_id) : '');
    } else {
      setName('');
      setCode('');
      setIsSub(false);
      setParentId(parents[0] ? String(parents[0].id) : '');
    }
    // Only re-initialize when modal opens or target switches; background parents refetch must not wipe typed input
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen, editTarget]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSub && !parentId) {
      setFormError(isBn ? 'অনুগ্রহ করে মূল ক্যাটাগরি বাছাই করুন।' : 'Please select a parent category.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        name: name.trim(),
        code: code.trim(),
        is_sub_category: isSub,
        parent_id: isSub && parentId ? Number(parentId) : 0,
      };
      if (editId) {
        await apiRequest(`/expenses/categories?id=${editId}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
      } else {
        await apiRequest('/expenses/categories', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      }
      onCloseModal();
      await onRefresh();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : isBn ? 'সেভ করতে সমস্যা হয়েছে।' : 'Failed to save category.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/expenses/categories?id=${deleteTarget.id}`, { method: 'DELETE' });
      onCloseDelete();
      await onRefresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Modal
        open={modalOpen}
        onClose={onCloseModal}
        title={
          editId
            ? isBn
              ? 'খরচের ক্যাটাগরি এডিট করুন'
              : 'Edit Expense Category'
            : isBn
              ? 'খরচের ক্যাটাগরি যোগ করুন'
              : 'Add Expense Category'
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {formError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              {isBn ? 'খরচের বিষয়ের নাম *' : 'Category Name *'}
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isBn ? 'যেমন: দোকান ভাড়া ও ইউটিলিটি' : 'e.g. Shop Rent & Utilities'}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-500/25 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              {isBn ? 'ক্যাটাগরি কোড' : 'Category Code'}
            </label>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. EXP-RENT"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-500/25 rounded-xl font-mono"
            />
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-slate-500/15 bg-slate-500/4 px-3.5 py-2.5 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={isSub}
              onChange={(e) => setIsSub(e.target.checked)}
            />
            <span>{isBn ? 'সাব-ক্যাটাগরি হিসেবে যোগ করুন' : 'Add as sub-category'}</span>
          </label>

          {isSub && (
            <div>
              <label className="block font-semibold opacity-80 mb-1.5">
                {isBn ? 'মূল ক্যাটাগরি *' : 'Parent Category *'}
              </label>
              <SelectField
                value={parentId}
                onChange={setParentId}
                placeholder={isBn ? 'মূল ক্যাটাগরি বাছাই করুন' : 'Select parent category'}
                options={[
                  { value: '', label: isBn ? '— বাছাই করুন —' : '— Select —' },
                  ...parents
                    .filter((p) => p.id !== editId)
                    .map((p) => ({ value: String(p.id), label: p.name })),
                ]}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/12">
            <button
              type="button"
              onClick={onCloseModal}
              className="px-4 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 font-semibold cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save Category'}</span>
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        title={isBn ? 'ক্যাটাগরি ডিলিট নিশ্চিত করুন' : 'Confirm Delete Category'}
        onClose={onCloseDelete}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs">
          <p className="leading-relaxed opacity-80">
            {isBn ? (
              <>
                আপনি কি নিশ্চিতভাবে <strong className="font-bold">{deleteTarget?.name}</strong> ক্যাটাগরিটি মুছে ফেলতে চান?
              </>
            ) : (
              <>
                Are you sure you want to delete category <strong className="font-bold">{deleteTarget?.name}</strong>?
              </>
            )}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onCloseDelete}
              className="px-4 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 font-semibold cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-60 cursor-pointer"
            >
              {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isBn ? 'ডিলিট করুন' : 'Delete'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
