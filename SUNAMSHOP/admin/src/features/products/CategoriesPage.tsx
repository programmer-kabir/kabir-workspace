import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderTree } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { resolveUploadUrl } from '../../components/print/receiptTypes';
import { useDataTableState } from '../../components/ui/DataTableToolbar';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import { MetaShell } from './meta/CatalogMetaShared';
import { CategoryTableBody, type DeleteCategoryTarget } from './meta/CategoryTableBody';
import { CategoryDeleteModal, CategoryFormModal } from './meta/CategoryModals';

export function CategoriesPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [name, setName] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [parentId, setParentId] = useState('0');
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteCategoryTarget | null>(null);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dragOverId, setDragOverId] = useState<number | 'root' | null>(null);
  const { toast, clear, success, error } = useLuxuryToast();

  const { pageSize, setPageSize, page, setPage, paginateRows } = useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => apiRequest<{ categories: Record<string, unknown>[] }>('/products/categories'),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/products/categories?id=${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin-categories'] });
      await qc.refetchQueries({ queryKey: ['admin-categories'] });
      success(
        isBn ? 'ক্যাটাগরি মুছে ফেলা হয়েছে' : 'Category Deleted',
        isBn ? 'তালিকা থেকে ক্যাটাগরিটি সরানো হয়েছে।' : 'Removed from category list.',
        'Deleted'
      );
    },
    onError: (err) => {
      error(
        isBn ? 'ডিলিট ব্যর্থ' : 'Delete Failed',
        err instanceof Error ? err.message : 'Delete failed.',
        'Error'
      );
    },
  });

  const suggestCategoryCode = (targetParentId: string) => {
    const all = data?.categories ?? [];
    if (targetParentId === '0' || !targetParentId) {
      let maxNum = 0;
      for (const c of all) {
        if (Number(c.parent_id ?? 0) !== 0) continue;
        const m = String(c.short_code ?? '').match(/(\d+)$/);
        if (m) maxNum = Math.max(maxNum, Number(m[1]));
      }
      const next = Math.max(maxNum + 1, all.filter((c) => Number(c.parent_id ?? 0) === 0).length + 1);
      return `CAT-${String(next).padStart(2, '0')}`;
    }
    const parent = all.find((c) => String(c.id) === targetParentId);
    const pm = String(parent?.short_code ?? '').match(/(\d+)$/);
    const prefixNum = pm ? pm[1].padStart(2, '0') : String(targetParentId).padStart(2, '0');
    const subsCount = all.filter((c) => String(c.parent_id ?? 0) === targetParentId).length;
    const letter = String.fromCharCode(65 + Math.min(25, subsCount));
    return `SUB-${prefixNum}${letter}`;
  };

  const resolveCategoryImage = (val: unknown): string | null => {
    const raw = typeof val === 'string' ? val.trim() : '';
    return resolveUploadUrl(raw);
  };

  const openModal = (row?: Record<string, unknown>) => {
    setEditing(row ?? null);
    setName(String(row?.name ?? ''));
    const nextParent = String(row?.parent_id ?? '0');
    setParentId(nextParent);
    setShortCode(row ? String(row?.short_code ?? '') : suggestCategoryCode(nextParent));
    setDescription(String(row?.description ?? ''));
    setImageFile(null);
    setRemoveImage(false);
    setImagePreview(resolveCategoryImage(row?.image));
    setOpen(true);
  };

  const handleImagePick = (file: File | null) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      error(
        isBn ? 'ফাইলটি অনেক বড়' : 'File Too Large',
        isBn ? 'সর্বোচ্চ 2MB আকারের JPG/PNG/WebP ছবি দিন।' : 'Please choose a JPG/PNG/WebP image under 2MB.',
        'Limit'
      );
      return;
    }
    setImageFile(file);
    setRemoveImage(false);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleImageRemove = () => {
    setImageFile(null);
    setImagePreview(null);
    setRemoveImage(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<Record<string, unknown>>(
        editing ? `/products/categories?id=${editing.id}` : '/products/categories',
        {
          method: editing ? 'PUT' : 'POST',
          body: JSON.stringify({
            name,
            short_code: shortCode,
            parent_id: Number(parentId || 0),
            category_type: 'product',
            description,
          }),
        }
      );

      const savedId = Number(
        editing?.id ??
          res?.id ??
          (res?.category as Record<string, unknown> | undefined)?.id ??
          (res?.data as Record<string, unknown> | undefined)?.id ??
          0
      );

      let imageErrorMsg: string | null = null;
      if (savedId > 0 && (imageFile || removeImage)) {
        try {
          const fd = new FormData();
          if (imageFile) {
            fd.append('image', imageFile);
          } else if (removeImage) {
            fd.append('remove_image', '1');
          }
          await apiRequest(`/products/categories?id=${savedId}&action=image`, {
            method: 'POST',
            body: fd,
          });
        } catch (imgErr) {
          imageErrorMsg = imgErr instanceof Error ? imgErr.message : 'Image upload failed.';
        }
      }

      setOpen(false);
      setImageFile(null);
      setRemoveImage(false);
      await qc.invalidateQueries({ queryKey: ['admin-categories'] });
      await qc.refetchQueries({ queryKey: ['admin-categories'] });
      if (imageErrorMsg) {
        error(
          isBn ? 'ক্যাটাগরি সেভ হয়েছে, কিন্তু ছবি হয়নি' : 'Saved, Image Failed',
          imageErrorMsg,
          'Warning'
        );
      } else {
        success(
          editing
            ? isBn
              ? 'ক্যাটাগরি আপডেট হয়েছে'
              : 'Category Updated'
            : isBn
              ? 'নতুন ক্যাটাগরি যোগ হয়েছে'
              : 'Category Added',
          `${name} (${shortCode || 'Auto'})`,
          editing ? 'Updated' : 'Saved'
        );
      }
    } catch (err) {
      error(
        isBn ? 'সেভ ব্যর্থ' : 'Save Failed',
        err instanceof Error ? err.message : 'Save failed.',
        'Error'
      );
    }
  };

  const moveCategory = async (catId: number, newParentId: number) => {
    const item = (data?.categories ?? []).find((c) => Number(c.id) === catId);
    if (!item || Number(item.parent_id ?? 0) === newParentId || catId === newParentId) return;
    try {
      await apiRequest(`/products/categories?id=${catId}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: String(item.name ?? ''),
          short_code: String(item.short_code ?? ''),
          parent_id: newParentId,
          category_type: 'product',
          description: String(item.description ?? ''),
        }),
      });
      qc.setQueryData<{ categories: Record<string, unknown>[] }>(['admin-categories'], (old) => {
        if (!old?.categories) return old;
        return {
          ...old,
          categories: old.categories.map((c) =>
            Number(c.id) === catId ? { ...c, parent_id: newParentId } : c
          ),
        };
      });
      await qc.invalidateQueries({ queryKey: ['admin-categories'] });
      await qc.refetchQueries({ queryKey: ['admin-categories'] });
      success(
        isBn ? 'ক্যাটাগরি সরানো হয়েছে' : 'Category Moved',
        newParentId === 0
          ? isBn
            ? `${String(item.name)} এখন মূল ক্যাটাগরি।`
            : `${String(item.name)} is now a Main Category.`
          : isBn
            ? `${String(item.name)} নতুন ক্যাটাগরির অধীনে যুক্ত হয়েছে।`
            : `${String(item.name)} moved under new parent.`,
        'Moved'
      );
    } catch (err) {
      error(
        isBn ? 'সরানো যায়নি' : 'Move Failed',
        err instanceof Error ? err.message : 'Failed to move category.',
        'Error'
      );
    }
  };

  const all = data?.categories ?? [];
  const treeOrdered = (() => {
    const mains = all.filter((c) => Number(c.parent_id ?? 0) === 0);
    const out: Record<string, unknown>[] = [];
    const seen = new Set<number>();
    for (const m of mains) {
      const mid = Number(m.id);
      out.push(m);
      seen.add(mid);
      for (const s of all) {
        if (Number(s.parent_id ?? 0) === mid) {
          out.push(s);
          seen.add(Number(s.id));
        }
      }
    }
    for (const c of all) {
      if (!seen.has(Number(c.id))) out.push(c);
    }
    return out;
  })();
  const rows = treeOrdered.filter((c) =>
    `${c.name} ${c.short_code ?? ''}`.toLowerCase().includes(search.toLowerCase())
  );
  const pagedRows = paginateRows(rows);
  const mainCount = all.filter((c) => Number(c.parent_id ?? 0) === 0).length;
  const subCount = all.filter((c) => Number(c.parent_id ?? 0) > 0).length;

  return (
    <>
      <LuxuryToast toast={toast} onClose={clear} />
      {draggingId !== null && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverId('root');
          }}
          onDragLeave={() => setDragOverId(null)}
          onDrop={(e) => {
            e.preventDefault();
            const id = draggingId;
            setDraggingId(null);
            setDragOverId(null);
            if (id !== null) void moveCategory(id, 0);
          }}
          className={`mb-2 rounded-xl border-2 border-dashed px-4 py-2.5 text-center text-xs font-bold transition ${
            dragOverId === 'root'
              ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
              : 'border-slate-300 bg-slate-50 text-slate-600'
          }`}
        >
          {isBn
            ? 'মূল ক্যাটাগরি বানাতে এখানে ড্রপ করুন (Drop here to make Main Category)'
            : 'Drop here to make Main Category'}
        </div>
      )}
      <MetaShell
        title={isBn ? 'ক্যাটাগরি (Categories)' : 'Categories'}
        subtitle={
          isBn
            ? `মোট ${mainCount}টি মূল ক্যাটাগরি · ${subCount}টি সাব-ক্যাটাগরি`
            : `${mainCount} Main Categories · ${subCount} Sub-Categories`
        }
        icon={<FolderTree className="w-5 h-5" />}
        iconClass="bg-indigo-500/15 text-indigo-600 border-indigo-500/20"
        count={rows.length}
        search={search}
        onSearch={(val) => {
          setSearch(val);
          setPage(1);
        }}
        onAdd={() => openModal()}
        addLabel={isBn ? 'নতুন ক্যাটাগরি' : 'Add Category'}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        page={page}
        onPageChange={setPage}
        exportConfig={{
          filename: 'categories',
          title: isBn ? 'ক্যাটাগরি তালিকা' : 'Categories',
          headers: [isBn ? 'ক্যাটাগরি' : 'Category', 'Code (HSN)', isBn ? 'বিবরণ' : 'Description'],
          rows: rows.map((r) => [String(r.name), String(r.short_code || ''), String(r.description || '')]),
        }}
      >
        <CategoryTableBody
          isBn={isBn}
          isLoading={isLoading}
          pagedRows={pagedRows}
          draggingId={draggingId}
          setDraggingId={setDraggingId}
          dragOverId={dragOverId}
          setDragOverId={setDragOverId}
          onMoveCategory={moveCategory}
          onEdit={openModal}
          onDeleteRequest={setDeleteTarget}
        />

        <CategoryFormModal
          isBn={isBn}
          open={open}
          onClose={() => setOpen(false)}
          editing={editing}
          name={name}
          setName={setName}
          shortCode={shortCode}
          setShortCode={setShortCode}
          parentId={parentId}
          onParentChange={(val) => {
            setParentId(val);
            if (!editing) setShortCode(suggestCategoryCode(val));
          }}
          description={description}
          setDescription={setDescription}
          imagePreview={imagePreview}
          onImagePick={handleImagePick}
          onImageRemove={handleImageRemove}
          allCategories={all}
          onSubmit={save}
        />
      </MetaShell>

      <CategoryDeleteModal
        isBn={isBn}
        deleteTarget={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        isPending={delMut.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          delMut.mutate(deleteTarget.id, { onSettled: () => setDeleteTarget(null) });
        }}
      />
    </>
  );
}
