import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  CheckCircle2,
  Download,
  FileUp,
  FolderTree,
  Pencil,
  Plus,
  Scale,
  ShieldCheck,
  Sliders,
  Tags,
  Trash2,
  Upload,
} from 'lucide-react';
import { API_BASE, apiRequest, getStoredToken } from '../../lib/api';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';

// ----------------------------------------------------------------------------
// 1. Units (/units)
// ----------------------------------------------------------------------------
export function UnitsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [actualName, setActualName] = useState('');
  const [shortName, setShortName] = useState('');
  const [allowDecimal, setAllowDecimal] = useState('0');

  const { pageSize, setPageSize, page, setPage, paginateRows } = useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-units'],
    queryFn: () => apiRequest<{ units: Record<string, unknown>[] }>('/products/units'),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/products/units?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-units'] }),
  });

  const openModal = (row?: Record<string, unknown>) => {
    setEditing(row ?? null);
    setActualName(String(row?.actual_name ?? ''));
    setShortName(String(row?.short_name ?? ''));
    setAllowDecimal(String(row?.allow_decimal ?? '0'));
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest(editing ? `/products/units?id=${editing.id}` : '/products/units', {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify({
        actual_name: actualName,
        short_name: shortName,
        allow_decimal: Number(allowDecimal),
      }),
    });
    setOpen(false);
    void qc.invalidateQueries({ queryKey: ['admin-units'] });
  };

  const rows = (data?.units ?? []).filter((u) =>
    `${u.actual_name} ${u.short_name}`.toLowerCase().includes(search.toLowerCase())
  );
  const pagedRows = paginateRows(rows);

  return (
    <>
      <MetaShell
      title={isBn ? 'ইউনিট (Units)' : 'Units'}
      subtitle={isBn ? 'পণ্যের পরিমাপক ইউনিট পরিচালনা করুন' : 'Manage product measurement units'}
      icon={<Scale className="w-5 h-5" />}
      iconClass="bg-sky-500/15 text-sky-600 border-sky-500/20"
      count={rows.length}
      search={search}
      onSearch={(val) => {
        setSearch(val);
        setPage(1);
      }}
      onAdd={() => openModal()}
      addLabel={isBn ? 'নতুন ইউনিট' : 'Add Unit'}
      pageSize={pageSize}
      onPageSizeChange={setPageSize}
      page={page}
      onPageChange={setPage}
      exportConfig={{
        filename: 'units',
        title: isBn ? 'ইউনিট তালিকা' : 'Units',
        headers: [isBn ? 'নাম' : 'Name', 'Short Name', 'Allow Decimal'],
        rows: rows.map((r) => [
          String(r.actual_name),
          String(r.short_name),
          Number(r.allow_decimal) ? 'Yes' : 'No',
        ]),
      }}
    >
      <table className="w-full text-left border-collapse text-xs">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            <th className="py-3 px-4 font-bold">{isBn ? 'নাম' : 'Name'}</th>
            <th className="py-3 px-4 font-bold">{isBn ? 'সংক্ষিপ্ত নাম' : 'Short Name'}</th>
            <th className="py-3 px-4 font-bold">{isBn ? 'দশমিক অনুমোদন' : 'Allow Decimal'}</th>
            <th className="py-3 px-4 font-bold text-right no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={4} className="py-10 text-center opacity-55">
                {isBn ? 'লোড হচ্ছে...' : 'Loading units...'}
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={4} className="py-10 text-center opacity-55">
                {isBn ? 'কোনো ইউনিট পাওয়া যায়নি।' : 'No units found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r) => (
              <tr key={String(r.id)} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                <td className="py-3 px-4 font-semibold">{String(r.actual_name)}</td>
                <td className="py-3 px-4">
                  <span className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px] font-semibold">
                    {String(r.short_name)}
                  </span>
                </td>
                <td className="py-3 px-4">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                      Number(r.allow_decimal)
                        ? 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20'
                        : 'bg-slate-500/8 opacity-65 border-slate-500/15'
                    }`}
                  >
                    {Number(r.allow_decimal) ? (isBn ? 'হ্যাঁ' : 'Yes') : isBn ? 'না' : 'No'}
                  </span>
                </td>
                <ActionButtons
                  isBn={isBn}
                  onEdit={() => openModal(r)}
                  onDelete={() => {
                    if (window.confirm(isBn ? 'ইউনিটটি ডিলিট করবেন?' : 'Delete this unit?')) {
                      delMut.mutate(Number(r.id));
                    }
                  }}
                />
              </tr>
            ))
          )}
        </tbody>
      </table>

      <Modal
        open={open}
        title={editing ? (isBn ? 'ইউনিট এডিট করুন' : 'Edit Unit') : isBn ? 'নতুন ইউনিট' : 'Add Unit'}
        onClose={() => setOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void save(e)} className="space-y-3.5 text-xs">
          <ModalInput label={isBn ? 'নাম *' : 'Unit Name *'} value={actualName} onChange={setActualName} required />
          <ModalInput label={isBn ? 'সংক্ষিপ্ত নাম *' : 'Short Name *'} value={shortName} onChange={setShortName} required />
          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'দশমিক অনুমোদন (Allow decimal) *' : 'Allow Decimal *'}
            </label>
            <SelectField
              size="sm"
              searchable={false}
              value={allowDecimal}
              onChange={setAllowDecimal}
              options={[
                { value: '0', label: isBn ? 'না (No)' : 'No' },
                { value: '1', label: isBn ? 'হ্যাঁ (Yes)' : 'Yes' },
              ]}
            />
          </div>
          <ModalActions isBn={isBn} onClose={() => setOpen(false)} />
        </form>
      </Modal>
      </MetaShell>
    </>
  );
}

// ----------------------------------------------------------------------------
// 2. Categories (/taxonomies?type=product)
// ----------------------------------------------------------------------------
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
  const [deleteTarget, setDeleteTarget] = useState<{
    id: number;
    name: string;
    shortCode: string;
    isSub: boolean;
  } | null>(null);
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

  const openModal = (row?: Record<string, unknown>) => {
    setEditing(row ?? null);
    setName(String(row?.name ?? ''));
    const nextParent = String(row?.parent_id ?? '0');
    setParentId(nextParent);
    setShortCode(row ? String(row?.short_code ?? '') : suggestCategoryCode(nextParent));
    setDescription(String(row?.description ?? ''));
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(editing ? `/products/categories?id=${editing.id}` : '/products/categories', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({
          name,
          short_code: shortCode,
          parent_id: Number(parentId || 0),
          category_type: 'product',
          description,
        }),
      });
      setOpen(false);
      await qc.invalidateQueries({ queryKey: ['admin-categories'] });
      await qc.refetchQueries({ queryKey: ['admin-categories'] });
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
        rows: rows.map((r) => [
          String(r.name),
          String(r.short_code || ''),
          String(r.description || ''),
        ]),
      }}
    >
      <table className="w-full text-left border-collapse text-xs">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            <th className="py-3 px-4 font-bold">{isBn ? 'ক্যাটাগরি' : 'Category Name'}</th>
            <th className="py-3 px-4 font-bold">Category Code (HSN)</th>
            <th className="py-3 px-4 font-bold">{isBn ? 'বিবরণ' : 'Description'}</th>
            <th className="py-3 px-4 font-bold text-right no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={4} className="py-10 text-center opacity-55">
                {isBn ? 'লোড হচ্ছে...' : 'Loading categories...'}
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={4} className="py-10 text-center opacity-55">
                {isBn ? 'কোনো ক্যাটাগরি পাওয়া যায়নি।' : 'No categories found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r) => {
              const id = Number(r.id);
              const isSub = Number(r.parent_id ?? 0) > 0;
              const isDropTarget = !isSub && dragOverId === id && draggingId !== id;
              return (
              <tr
                key={id}
                draggable
                onDragStart={() => setDraggingId(id)}
                onDragEnd={() => {
                  setDraggingId(null);
                  setDragOverId(null);
                }}
                onDragOver={(e) => {
                  if (!isSub && draggingId !== null && draggingId !== id) {
                    e.preventDefault();
                    setDragOverId(id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverId === id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  if (!isSub && draggingId !== null && draggingId !== id) {
                    e.preventDefault();
                    const movedId = draggingId;
                    setDraggingId(null);
                    setDragOverId(null);
                    void moveCategory(movedId, id);
                  }
                }}
                className={`transition-colors ${
                  isDropTarget
                    ? 'bg-indigo-50 ring-2 ring-inset ring-indigo-400'
                    : isSub
                      ? 'bg-slate-50/60 hover:bg-slate-100/70'
                      : 'bg-white hover:bg-slate-500/6'
                }`}
              >
                <td className={`py-3 ${isSub ? 'pl-9 pr-4' : 'px-4'}`}>
                  <div className="flex items-center gap-2">
                    <span
                      title={isBn ? 'টেনে এনে অন্য ক্যাটাগরিতে ছাড়ুন' : 'Drag to move'}
                      className="cursor-grab text-slate-300 hover:text-slate-500 active:cursor-grabbing select-none"
                    >
                      ⋮⋮
                    </span>
                    {isSub && <span className="text-slate-400 font-bold">↳</span>}
                    {isSub && (
                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200/70 text-[10px] font-semibold">
                        Sub
                      </span>
                    )}
                    <span className={isSub ? 'font-medium text-slate-700' : 'font-bold text-slate-900'}>
                      {String(r.name)}
                    </span>
                  </div>
                </td>
                <td className="py-3 px-4 whitespace-nowrap">
                  {r.short_code ? (
                    <code className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-700 font-mono text-[11px] font-semibold">
                      {String(r.short_code)}
                    </code>
                  ) : (
                    <span className="opacity-45">—</span>
                  )}
                </td>
                <td className="py-3 px-4 opacity-80">{String(r.description || '—')}</td>
                <ActionButtons
                  isBn={isBn}
                  onEdit={() => openModal(r)}
                  onDelete={() =>
                    setDeleteTarget({
                      id: Number(r.id),
                      name: String(r.name ?? ''),
                      shortCode: String(r.short_code ?? ''),
                      isSub: Number(r.parent_id ?? 0) > 0,
                    })
                  }
                />
              </tr>
              );
            })
          )}
        </tbody>
      </table>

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
        onClose={() => setOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void save(e)} className="space-y-3.5 text-xs">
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
              onChange={(val) => {
                setParentId(val);
                if (!editing) {
                  setShortCode(suggestCategoryCode(val));
                }
              }}
              options={[
                { value: '0', label: isBn ? 'মূল ক্যাটাগরি (None)' : 'None (Main Category)' },
                ...all
                  .filter((c) => Number(c.parent_id) === 0 && c.id !== editing?.id)
                  .map((c) => ({ value: String(c.id), label: String(c.name) })),
              ]}
            />
          </div>
          <ModalInput label={isBn ? 'বিবরণ' : 'Description'} value={description} onChange={setDescription} />
          <ModalActions isBn={isBn} onClose={() => setOpen(false)} />
        </form>
      </Modal>
      </MetaShell>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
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
              onClick={() => setDeleteTarget(null)}
              className="rounded-xl border border-slate-300 px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={delMut.isPending}
              onClick={() => {
                if (!deleteTarget) return;
                delMut.mutate(deleteTarget.id, {
                  onSettled: () => setDeleteTarget(null),
                });
              }}
              className="rounded-xl bg-rose-600 px-4 py-2 font-bold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {delMut.isPending
                ? isBn
                  ? 'ডিলিট হচ্ছে...'
                  : 'Deleting...'
                : isBn
                  ? 'হ্যাঁ, ডিলিট করুন'
                  : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}

// ----------------------------------------------------------------------------
// 3. Brands (/brands)
// ----------------------------------------------------------------------------
export function BrandsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [useForRepair, setUseForRepair] = useState(false);

  const { pageSize, setPageSize, page, setPage, paginateRows } = useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-brands'],
    queryFn: () => apiRequest<{ brands: Record<string, unknown>[] }>('/products/brands'),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/products/brands?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-brands'] }),
  });

  const openModal = (row?: Record<string, unknown>) => {
    setEditing(row ?? null);
    setName(String(row?.name ?? ''));
    setDescription(String(row?.description ?? ''));
    setUseForRepair(Boolean(row?.use_for_repair));
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest(editing ? `/products/brands?id=${editing.id}` : '/products/brands', {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify({ name, description, use_for_repair: useForRepair ? 1 : 0 }),
    });
    setOpen(false);
    void qc.invalidateQueries({ queryKey: ['admin-brands'] });
  };

  const rows = (data?.brands ?? []).filter((b) =>
    String(b.name).toLowerCase().includes(search.toLowerCase())
  );
  const pagedRows = paginateRows(rows);

  return (
    <>
      <MetaShell
      title={isBn ? 'ব্র্যান্ড (Brands)' : 'Brands'}
      subtitle={isBn ? 'পণ্যের ব্র্যান্ড ও বিবরণ পরিচালনা করুন' : 'Manage product brands & descriptions'}
      icon={<Award className="w-5 h-5" />}
      iconClass="bg-amber-500/15 text-amber-600 border-amber-500/20"
      count={rows.length}
      search={search}
      onSearch={(val) => {
        setSearch(val);
        setPage(1);
      }}
      onAdd={() => openModal()}
      addLabel={isBn ? 'নতুন ব্র্যান্ড' : 'Add Brand'}
      pageSize={pageSize}
      onPageSizeChange={setPageSize}
      page={page}
      onPageChange={setPage}
      exportConfig={{
        filename: 'brands',
        title: isBn ? 'ব্র্যান্ড তালিকা' : 'Brands',
        headers: [isBn ? 'ব্র্যান্ড' : 'Brand', isBn ? 'নোট' : 'Note'],
        rows: rows.map((r) => [String(r.name), String(r.description || '')]),
      }}
    >
      <table className="w-full text-left border-collapse text-xs">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            <th className="py-3 px-4 font-bold">{isBn ? 'ব্র্যান্ড' : 'Brand Name'}</th>
            <th className="py-3 px-4 font-bold">{isBn ? 'নোট / বিবরণ' : 'Description'}</th>
            <th className="py-3 px-4 font-bold text-right no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={3} className="py-10 text-center opacity-55">
                {isBn ? 'লোড হচ্ছে...' : 'Loading brands...'}
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={3} className="py-10 text-center opacity-55">
                {isBn ? 'কোনো ব্র্যান্ড পাওয়া যায়নি।' : 'No brands found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r) => (
              <tr key={String(r.id)} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                <td className="py-3 px-4 font-semibold">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-amber-500/10 text-amber-700 font-bold">
                    {String(r.name)}
                  </span>
                </td>
                <td className="py-3 px-4 opacity-80">{String(r.description || '—')}</td>
                <ActionButtons
                  isBn={isBn}
                  onEdit={() => openModal(r)}
                  onDelete={() => {
                    if (window.confirm(isBn ? 'ব্র্যান্ডটি ডিলিট করবেন?' : 'Delete this brand?')) {
                      delMut.mutate(Number(r.id));
                    }
                  }}
                />
              </tr>
            ))
          )}
        </tbody>
      </table>

      <Modal
        open={open}
        title={
          editing
            ? isBn
              ? 'ব্র্যান্ড এডিট করুন'
              : 'Edit Brand'
            : isBn
              ? 'নতুন ব্র্যান্ড যোগ করুন'
              : 'Add Brand'
        }
        onClose={() => setOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void save(e)} className="space-y-3.5 text-xs">
          <ModalInput label={isBn ? 'ব্র্যান্ড নাম *' : 'Brand Name *'} value={name} onChange={setName} required />
          <ModalInput label={isBn ? 'সংক্ষিপ্ত বিবরণ' : 'Short Description'} value={description} onChange={setDescription} />
          <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
            <input type="checkbox" checked={useForRepair} onChange={(e) => setUseForRepair(e.target.checked)} />
            <span>{isBn ? 'রিপেয়ার সার্ভিসে ব্যবহার করবেন?' : 'Use for repair?'}</span>
          </label>
          <ModalActions isBn={isBn} onClose={() => setOpen(false)} />
        </form>
      </Modal>
      </MetaShell>
    </>
  );
}

// ----------------------------------------------------------------------------
// 4. Variations (/variation-templates)
// ----------------------------------------------------------------------------
export function VariationsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<{ id: number; name: string; values: { name: string }[] } | null>(null);
  const [name, setName] = useState('');
  const [valuesText, setValuesText] = useState('');

  const { pageSize, setPageSize, page, setPage, paginateRows } = useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-variations'],
    queryFn: () =>
      apiRequest<{ variations: { id: number; name: string; values: { name: string }[] }[] }>(
        '/products/variations'
      ),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/products/variations?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-variations'] }),
  });

  const openModal = (row?: { id: number; name: string; values: { name: string }[] }) => {
    setEditing(row ?? null);
    setName(row?.name ?? '');
    setValuesText((row?.values ?? []).map((v) => v.name).join(', '));
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const values = valuesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await apiRequest(editing ? `/products/variations?id=${editing.id}` : '/products/variations', {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify({ name, values }),
    });
    setOpen(false);
    void qc.invalidateQueries({ queryKey: ['admin-variations'] });
  };

  const rows = (data?.variations ?? []).filter((v) =>
    v.name.toLowerCase().includes(search.toLowerCase())
  );
  const pagedRows = paginateRows(rows);

  return (
    <>
      <MetaShell
      title={isBn ? 'ভ্যারিয়েশন (Variations)' : 'Variations'}
      subtitle={isBn ? 'পণ্যের সাইজ, কালার ও ভ্যারিয়েশন টেমপ্লেট' : 'Manage product variation templates & values'}
      icon={<Sliders className="w-5 h-5" />}
      iconClass="bg-violet-500/15 text-violet-600 border-violet-500/20"
      count={rows.length}
      search={search}
      onSearch={(val) => {
        setSearch(val);
        setPage(1);
      }}
      onAdd={() => openModal()}
      addLabel={isBn ? 'নতুন ভ্যারিয়েশন' : 'Add Variation'}
      pageSize={pageSize}
      onPageSizeChange={setPageSize}
      page={page}
      onPageChange={setPage}
      exportConfig={{
        filename: 'variations',
        title: isBn ? 'ভ্যারিয়েশন তালিকা' : 'Variations',
        headers: [isBn ? 'ভ্যারিয়েশন' : 'Variation', isBn ? 'মান' : 'Values'],
        rows: rows.map((r) => [r.name, r.values.map((v) => v.name).join(', ')]),
      }}
    >
      <table className="w-full text-left border-collapse text-xs">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            <th className="py-3 px-4 font-bold">{isBn ? 'ভ্যারিয়েশন' : 'Variation'}</th>
            <th className="py-3 px-4 font-bold">{isBn ? 'মান (Values)' : 'Values'}</th>
            <th className="py-3 px-4 font-bold text-right no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={3} className="py-10 text-center opacity-55">
                {isBn ? 'লোড হচ্ছে...' : 'Loading variations...'}
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={3} className="py-10 text-center opacity-55">
                {isBn ? 'কোনো ভ্যারিয়েশন পাওয়া যায়নি।' : 'No variations found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r) => (
              <tr key={r.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                <td className="py-3 px-4 font-semibold">{r.name}</td>
                <td className="py-3 px-4">
                  {r.values.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {r.values.map((v, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-md bg-violet-500/10 text-violet-700 text-[11px] font-medium"
                        >
                          {v.name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="opacity-45">—</span>
                  )}
                </td>
                <ActionButtons
                  isBn={isBn}
                  onEdit={() => openModal(r)}
                  onDelete={() => {
                    if (window.confirm(isBn ? 'ভ্যারিয়েশনটি ডিলিট করবেন?' : 'Delete this variation?')) {
                      delMut.mutate(r.id);
                    }
                  }}
                />
              </tr>
            ))
          )}
        </tbody>
      </table>

      <Modal
        open={open}
        title={
          editing
            ? isBn
              ? 'ভ্যারিয়েশন এডিট'
              : 'Edit Variation'
            : isBn
              ? 'ভ্যারিয়েশন যোগ করুন'
              : 'Add Variation'
        }
        onClose={() => setOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void save(e)} className="space-y-3.5 text-xs">
          <ModalInput label={isBn ? 'ভ্যারিয়েশন নাম *' : 'Variation Name *'} value={name} onChange={setName} required />
          <ModalInput
            label={isBn ? 'ভ্যারিয়েশন মান (কমা দিয়ে, যেমন: S, M, L)' : 'Values (comma separated, e.g. S, M, L)'}
            value={valuesText}
            onChange={setValuesText}
          />
          <ModalActions isBn={isBn} onClose={() => setOpen(false)} />
        </form>
      </Modal>
      </MetaShell>
    </>
  );
}

// ----------------------------------------------------------------------------
// 5. Warranties (/warranties)
// ----------------------------------------------------------------------------
export function WarrantiesPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState('1');
  const [durationType, setDurationType] = useState('months');

  const { pageSize, setPageSize, page, setPage, paginateRows } = useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-warranties'],
    queryFn: () => apiRequest<{ warranties: Record<string, unknown>[] }>('/products/warranties'),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/products/warranties?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-warranties'] }),
  });

  const openModal = (row?: Record<string, unknown>) => {
    setEditing(row ?? null);
    setName(String(row?.name ?? ''));
    setDescription(String(row?.description ?? ''));
    setDuration(String(row?.duration ?? '1'));
    setDurationType(String(row?.duration_type ?? 'months'));
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest(editing ? `/products/warranties?id=${editing.id}` : '/products/warranties', {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify({
        name,
        description,
        duration: Number(duration || 0),
        duration_type: durationType,
      }),
    });
    setOpen(false);
    void qc.invalidateQueries({ queryKey: ['admin-warranties'] });
  };

  const rows = (data?.warranties ?? []).filter((w) =>
    String(w.name).toLowerCase().includes(search.toLowerCase())
  );
  const pagedRows = paginateRows(rows);

  return (
    <>
      <MetaShell
      title={isBn ? 'ওয়ারেন্টি (Warranties)' : 'Warranties'}
      subtitle={isBn ? 'পণ্যের ওয়ারেন্টি ও মেয়াদ পরিচালনা করুন' : 'Configure product warranty durations'}
      icon={<ShieldCheck className="w-5 h-5" />}
      iconClass="bg-emerald-500/15 text-emerald-600 border-emerald-500/20"
      count={rows.length}
      search={search}
      onSearch={(val) => {
        setSearch(val);
        setPage(1);
      }}
      onAdd={() => openModal()}
      addLabel={isBn ? 'নতুন ওয়ারেন্টি' : 'Add Warranty'}
      pageSize={pageSize}
      onPageSizeChange={setPageSize}
      page={page}
      onPageChange={setPage}
      exportConfig={{
        filename: 'warranties',
        title: isBn ? 'ওয়ারেন্টি তালিকা' : 'Warranties',
        headers: [isBn ? 'নাম' : 'Name', isBn ? 'বিবরণ' : 'Description', 'Duration'],
        rows: rows.map((r) => [
          String(r.name),
          String(r.description || ''),
          `${String(r.duration)} ${String(r.duration_type)}`,
        ]),
      }}
    >
      <table className="w-full text-left border-collapse text-xs">
        <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
          <tr>
            <th className="py-3 px-4 font-bold">{isBn ? 'নাম' : 'Name'}</th>
            <th className="py-3 px-4 font-bold">{isBn ? 'বিবরণ' : 'Description'}</th>
            <th className="py-3 px-4 font-bold">{isBn ? 'মেয়াদ (Duration)' : 'Duration'}</th>
            <th className="py-3 px-4 font-bold text-right no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={4} className="py-10 text-center opacity-55">
                {isBn ? 'লোড হচ্ছে...' : 'Loading warranties...'}
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={4} className="py-10 text-center opacity-55">
                {isBn ? 'কোনো ওয়ারেন্টি পাওয়া যায়নি।' : 'No warranties found.'}
              </td>
            </tr>
          ) : (
            pagedRows.map((r) => (
              <tr key={String(r.id)} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                <td className="py-3 px-4 font-semibold">{String(r.name)}</td>
                <td className="py-3 px-4 opacity-80">{String(r.description || '—')}</td>
                <td className="py-3 px-4">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 text-[11px] font-bold ss-num capitalize">
                    {String(r.duration)} {String(r.duration_type)}
                  </span>
                </td>
                <ActionButtons
                  isBn={isBn}
                  onEdit={() => openModal(r)}
                  onDelete={() => {
                    if (window.confirm(isBn ? 'ওয়ারেন্টিটি ডিলিট করবেন?' : 'Delete this warranty?')) {
                      delMut.mutate(Number(r.id));
                    }
                  }}
                />
              </tr>
            ))
          )}
        </tbody>
      </table>

      <Modal
        open={open}
        title={
          editing
            ? isBn
              ? 'ওয়ারেন্টি এডিট'
              : 'Edit Warranty'
            : isBn
              ? 'নতুন ওয়ারেন্টি'
              : 'Add Warranty'
        }
        onClose={() => setOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void save(e)} className="space-y-3.5 text-xs">
          <ModalInput label={isBn ? 'নাম *' : 'Warranty Name *'} value={name} onChange={setName} required />
          <ModalInput label={isBn ? 'বিবরণ' : 'Description'} value={description} onChange={setDescription} />
          <div className="grid grid-cols-2 gap-3">
            <ModalInput label={isBn ? 'সময়কাল *' : 'Duration *'} type="number" value={duration} onChange={setDuration} required />
            <div>
              <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'একক *' : 'Unit *'}</label>
              <SelectField
                size="sm"
                searchable={false}
                value={durationType}
                onChange={setDurationType}
                options={[
                  { value: 'days', label: isBn ? 'দিন (Days)' : 'Days' },
                  { value: 'months', label: isBn ? 'মাস (Months)' : 'Months' },
                  { value: 'years', label: isBn ? 'বছর (Years)' : 'Years' },
                ]}
              />
            </div>
          </div>
          <ModalActions isBn={isBn} onClose={() => setOpen(false)} />
        </form>
      </Modal>
      </MetaShell>
    </>
  );
}

// ----------------------------------------------------------------------------
// 6. Selling Price Groups (/selling-price-group)
// ----------------------------------------------------------------------------
export function SellingPriceGroupsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [ioMsg, setIoMsg] = useState<string | null>(null);

  const { pageSize, setPageSize, page, setPage, paginateRows } = useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-price-groups'],
    queryFn: () =>
      apiRequest<{ price_groups: Record<string, unknown>[] }>('/products/price-groups'),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/products/price-groups?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-price-groups'] }),
  });

  const openModal = (row?: Record<string, unknown>) => {
    setEditing(row ?? null);
    setName(String(row?.name ?? ''));
    setDescription(String(row?.description ?? ''));
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest(editing ? `/products/price-groups?id=${editing.id}` : '/products/price-groups', {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify({ name, description, is_active: 1 }),
    });
    setOpen(false);
    void qc.invalidateQueries({ queryKey: ['admin-price-groups'] });
  };

  const exportGroupPrices = async () => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/products/price-group-io?export=1`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'selling_price_group_prices.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importGroupPrices = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    const res = await apiRequest<{ updated: number }>('/products/price-group-io', {
      method: 'POST',
      body: fd,
    });
    setIoMsg(
      isBn
        ? `${res.updated}টি গ্রুপ প্রাইস এন্ট্রি আপডেট হয়েছে।`
        : `Updated ${res.updated} group price entries.`
    );
    setFile(null);
  };

  const rows = (data?.price_groups ?? []).filter((g) =>
    String(g.name).toLowerCase().includes(search.toLowerCase())
  );
  const pagedRows = paginateRows(rows);

  return (
    <div className="space-y-4">
      <MetaShell
        title={isBn ? 'বিক্রয় মূল্যের গ্রুপ (Selling Price Groups)' : 'Selling Price Groups'}
        subtitle={
          isBn
            ? 'হোলসেল ও কাস্টমার টিয়ার অনুযায়ী আলাদা বিক্রয়মূল্য'
            : 'Manage tiered selling price groups & bulk pricing sheets'
        }
        icon={<Tags className="w-5 h-5" />}
        iconClass="bg-rose-500/15 text-rose-600 border-rose-500/20"
        count={rows.length}
        search={search}
        onSearch={(val) => {
          setSearch(val);
          setPage(1);
        }}
        onAdd={() => openModal()}
        addLabel={isBn ? 'নতুন গ্রুপ' : 'Add Price Group'}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        page={page}
        onPageChange={setPage}
        exportConfig={{
          filename: 'selling-price-groups',
          title: isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Groups',
          headers: [isBn ? 'নাম' : 'Name', isBn ? 'বিবরণ' : 'Description'],
          rows: rows.map((r) => [String(r.name), String(r.description || '')]),
        }}
      >
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              <th className="py-3 px-4 font-bold">{isBn ? 'নাম' : 'Group Name'}</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'বিবরণ' : 'Description'}</th>
              <th className="py-3 px-4 font-bold text-right no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={3} className="py-10 text-center opacity-55">
                  {isBn ? 'লোড হচ্ছে...' : 'Loading price groups...'}
                </td>
              </tr>
            ) : pagedRows.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-10 text-center opacity-55">
                  {isBn ? 'কোনো গ্রুপ পাওয়া যায়নি।' : 'No price groups found.'}
                </td>
              </tr>
            ) : (
              pagedRows.map((r) => (
                <tr key={String(r.id)} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                  <td className="py-3 px-4 font-semibold">{String(r.name)}</td>
                  <td className="py-3 px-4 opacity-80">{String(r.description || '—')}</td>
                  <ActionButtons
                    isBn={isBn}
                    onEdit={() => openModal(r)}
                    onDelete={() => {
                      if (window.confirm(isBn ? 'গ্রুপটি ডিলিট করবেন?' : 'Delete this price group?')) {
                        delMut.mutate(Number(r.id));
                      }
                    }}
                  />
                </tr>
              ))
            )}
          </tbody>
        </table>
      </MetaShell>

      {/* Bulk Import / Export Prices Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-3.5 text-xs">
        <div>
          <h2 className="text-sm font-bold">
            {isBn
              ? 'বাল্ক প্রাইস এক্সপোর্ট / ইমপোর্ট (Import/Export Group Prices)'
              : 'Import / Export Selling Price Group Prices'}
          </h2>
          <p className="text-[11px] opacity-55">
            {isBn
              ? 'CSV এক্সপোর্ট করে গ্রুপ রেট এডিট করুন এবং আবার আপলোড করুন'
              : 'Export product prices as CSV, adjust group rates & re-import'}
          </p>
        </div>

        {ioMsg && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{ioMsg}</span>
          </div>
        )}

        <form onSubmit={(e) => void importGroupPrices(e)} className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void exportGroupPrices()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isBn ? 'গ্রুপ প্রাইস CSV ডাউনলোড' : 'Export Group Prices CSV'}</span>
          </button>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-slate-500/30 bg-slate-500/5 hover:bg-slate-500/10 cursor-pointer transition-colors">
            <FileUp className="w-3.5 h-3.5 opacity-60" />
            <span className="max-w-[200px] truncate opacity-80">
              {file ? file.name : isBn ? 'CSV ফাইল বাছাই করুন...' : 'Choose CSV file...'}
            </span>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
          </label>

          <button
            type="submit"
            disabled={!file}
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 disabled:opacity-45 font-bold transition-all cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{isBn ? 'আপলোড করুন' : 'Import CSV'}</span>
          </button>
        </form>
      </div>

      <Modal
        open={open}
        title={
          editing
            ? isBn
              ? 'প্রাইস গ্রুপ এডিট'
              : 'Edit Price Group'
            : isBn
              ? 'নতুন বিক্রয় মূল্যের গ্রুপ'
              : 'Add Selling Price Group'
        }
        onClose={() => setOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void save(e)} className="space-y-3.5 text-xs">
          <ModalInput label={isBn ? 'নাম *' : 'Group Name *'} value={name} onChange={setName} required />
          <ModalInput label={isBn ? 'বিবরণ' : 'Description'} value={description} onChange={setDescription} />
          <ModalActions isBn={isBn} onClose={() => setOpen(false)} />
        </form>
      </Modal>
    </div>
  );
}

// ----------------------------------------------------------------------------
// Shared UI Primitives for Catalog Metadata Pages
// ----------------------------------------------------------------------------
function MetaShell({
  title,
  subtitle,
  icon,
  iconClass,
  count,
  search,
  onSearch,
  onAdd,
  addLabel,
  pageSize,
  onPageSizeChange,
  page,
  onPageChange,
  exportConfig,
  children,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconClass: string;
  count: number;
  search: string;
  onSearch: (v: string) => void;
  onAdd: () => void;
  addLabel: string;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  page: number;
  onPageChange: (p: number) => void;
  exportConfig: NonNullable<React.ComponentProps<typeof DataTableToolbar>['exportConfig']>;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${iconClass}`}>
            {icon}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">{title}</h1>
              <span className="px-2 py-0.5 rounded-full bg-slate-500/10 text-[11px] font-semibold ss-num">
                {count}
              </span>
            </div>
            <p className="text-xs opacity-60">{subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onAdd}
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{addLabel}</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <DataTableToolbar
          search={search}
          onSearchChange={onSearch}
          pageSize={pageSize}
          onPageSizeChange={onPageSizeChange}
          exportConfig={exportConfig}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          {children}
        </div>

        <DataTablePagination
          total={count}
          page={page}
          pageSize={pageSize}
          onPageChange={onPageChange}
        />
      </div>
    </div>
  );
}

function ActionButtons({
  isBn,
  onEdit,
  onDelete,
}: {
  isBn: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <td className="py-3 px-4 text-right no-print whitespace-nowrap">
      <div className="inline-flex items-center gap-1">
        <button
          type="button"
          onClick={onEdit}
          className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 transition-colors cursor-pointer"
          title={isBn ? 'এডিট করুন' : 'Edit'}
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
          title={isBn ? 'ডিলিট' : 'Delete'}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </td>
  );
}

function ModalInput({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block font-semibold opacity-75 mb-1.5">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className={`w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl focus:outline-none ${
          type === 'number' ? 'ss-num' : ''
        }`}
      />
    </div>
  );
}

function ModalActions({ isBn, onClose }: { isBn: boolean; onClose: () => void }) {
  return (
    <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
      <button
        type="button"
        onClick={onClose}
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
        className="px-4 py-2 rounded-xl hover:brightness-110 font-semibold cursor-pointer"
      >
        {isBn ? 'সেভ করুন' : 'Save'}
      </button>
    </div>
  );
}
