import React from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import { SelectField } from '../../../components/ui/SelectField';
import { ModalActions, ModalInput } from './CatalogMetaShared';
import { type DeleteCategoryTarget } from './CategoryTableBody';

interface CategoryFormModalProps {
  isBn: boolean;
  open: boolean;
  onClose: () => void;
  editing: Record<string, unknown> | null;
  name: string;
  setName: (v: string) => void;
  shortCode: string;
  setShortCode: (v: string) => void;
  parentId: string;
  onParentChange: (val: string) => void;
  description: string;
  setDescription: (v: string) => void;
  imagePreview: string | null;
  onImagePick: (file: File | null) => void;
  onImageRemove: () => void;
  allCategories: Record<string, unknown>[];
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

export function CategoryFormModal({
  isBn,
  open,
  onClose,
  editing,
  name,
  setName,
  shortCode,
  setShortCode,
  parentId,
  onParentChange,
  description,
  setDescription,
  imagePreview,
  onImagePick,
  onImageRemove,
  allCategories,
  onSubmit,
}: CategoryFormModalProps) {
  return (
    <Modal
      open={open}
      title={
        editing
          ? isBn
            ? 'ক্যাটাগরি এডিট করুন'
            : 'Edit Category'
          : isBn
            ? 'নতুন ক্যাটাগরি'
            : 'Add Category'
      }
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <form onSubmit={(e) => void onSubmit(e)} className="space-y-3.5 text-xs">
        <ModalInput label={isBn ? 'ক্যাটাগরি নাম *' : 'Category Name *'} value={name} onChange={setName} required />
        <ModalInput label="Category Code (HSN)" value={shortCode} onChange={setShortCode} />
        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'প্যারেন্ট ক্যাটাগরি (ঐচ্ছিক)' : 'Parent Category (Optional)'}
          </label>
          <SelectField
            size="sm"
            searchable={true}
            value={parentId}
            onChange={onParentChange}
            options={[
              { value: '0', label: isBn ? 'মূল ক্যাটাগরি (None)' : 'None (Main Category)' },
              ...allCategories
                .filter((c) => Number(c.parent_id) === 0 && c.id !== editing?.id)
                .map((c) => ({ value: String(c.id), label: String(c.name) })),
            ]}
          />
        </div>
        <ModalInput label={isBn ? 'বিবরণ' : 'Description'} value={description} onChange={setDescription} />

        {/* Category / Sub-category Image Uploader */}
        <div className="space-y-1.5">
          <label className="block font-semibold opacity-75">
            {isBn ? 'ক্যাটাগরি ছবি (ঐচ্ছিক)' : 'Category Image (Optional)'}
          </label>
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3">
            <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white flex items-center justify-center">
              {imagePreview ? (
                <img src={imagePreview} alt="Category preview" className="h-full w-full object-cover" />
              ) : (
                <ImagePlus className="h-5 w-5 text-slate-300" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 transition">
                  <ImagePlus className="h-3.5 w-3.5" />
                  {imagePreview ? (isBn ? 'ছবি বদলান' : 'Change') : isBn ? 'ছবি আপলোড' : 'Upload'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      onImagePick(e.target.files?.[0] ?? null);
                      e.target.value = '';
                    }}
                  />
                </label>
                {imagePreview && (
                  <button
                    type="button"
                    onClick={onImageRemove}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer transition"
                  >
                    <Trash2 className="h-3 w-3" />
                    {isBn ? 'মুছুন' : 'Remove'}
                  </button>
                )}
              </div>
              <p className="text-[10px] text-slate-500">
                {isBn ? 'JPG/PNG/WebP · সর্বোচ্চ 2MB (600×600px রিকমেন্ডেড)' : 'JPG/PNG/WebP · max 2MB (600×600px recommended)'}
              </p>
            </div>
          </div>
        </div>

        <ModalActions isBn={isBn} onClose={onClose} />
      </form>
    </Modal>
  );
}

interface CategoryDeleteModalProps {
  isBn: boolean;
  deleteTarget: DeleteCategoryTarget | null;
  onClose: () => void;
  isPending: boolean;
  onConfirm: () => void;
}

export function CategoryDeleteModal({
  isBn,
  deleteTarget,
  onClose,
  isPending,
  onConfirm,
}: CategoryDeleteModalProps) {
  return (
    <Modal
      open={Boolean(deleteTarget)}
      onClose={onClose}
      title={
        deleteTarget?.isSub
          ? isBn
            ? 'সাব-ক্যাটাগরি ডিলিট করুন'
            : 'Delete Sub-Category'
          : isBn
            ? 'ক্যাটাগরি ডিলিট করুন'
            : 'Delete Category'
      }
      maxWidth="max-w-sm"
    >
      <div className="space-y-4 text-xs">
        <p className="text-slate-600 leading-relaxed">
          {isBn ? (
            <>
              আপনি কি নিশ্চিতভাবে{' '}
              <strong className="text-slate-900">{deleteTarget?.name}</strong>
              {deleteTarget?.shortCode ? (
                <span className="ml-1 font-mono text-[11px] font-semibold text-indigo-600">
                  ({deleteTarget.shortCode})
                </span>
              ) : null}{' '}
              {deleteTarget?.isSub ? 'সাব-ক্যাটাগরিটি' : 'ক্যাটাগরিটি'} ডিলিট করতে চান?
            </>
          ) : (
            <>
              Are you sure you want to delete{' '}
              <strong className="text-slate-900">{deleteTarget?.name}</strong>
              {deleteTarget?.shortCode ? (
                <span className="ml-1 font-mono text-[11px] font-semibold text-indigo-600">
                  ({deleteTarget.shortCode})
                </span>
              ) : null}
              ?
            </>
          )}
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={onConfirm}
            className="rounded-xl bg-rose-600 px-4 py-2 font-bold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            {isPending ? (isBn ? 'ডিলিট হচ্ছে...' : 'Deleting...') : isBn ? 'হ্যাঁ, ডিলিট করুন' : 'Delete'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
