import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Sliders, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useDataTableState } from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { ActionButtons, MetaShell, ModalActions, ModalInput } from './meta/CatalogMetaShared';

export function VariationsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<{ id: number; name: string; values: { name: string }[] } | null>(null);
  const [name, setName] = useState('');
  const [valueRows, setValueRows] = useState<string[]>(['']);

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
    const vals = (row?.values ?? []).map((v) => v.name);
    setValueRows(vals.length > 0 ? vals : ['']);
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const values = valueRows.map((s) => s.trim()).filter(Boolean);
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
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold opacity-75">
                {isBn ? 'ভ্যারিয়েশন মান (Values) *' : 'Add Variation Values *'}
              </label>
              <button
                type="button"
                onClick={() => setValueRows((prev) => [...prev, ''])}
                className="inline-flex items-center gap-1 rounded-lg bg-violet-50 px-2 py-1 text-[11px] font-bold text-violet-700 hover:bg-violet-100 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                {isBn ? 'আরও যোগ করুন' : 'Add Value'}
              </button>
            </div>
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {valueRows.map((val, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={val}
                    placeholder={isBn ? `মান ${idx + 1} (যেমন: Small / Red)` : `Value ${idx + 1} (e.g., S, Red)`}
                    onChange={(e) =>
                      setValueRows((prev) => prev.map((x, i) => (i === idx ? e.target.value : x)))
                    }
                    className="flex-1 px-3 py-1.5 border border-slate-300 rounded-xl"
                  />
                  {valueRows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setValueRows((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
          <ModalActions isBn={isBn} onClose={() => setOpen(false)} />
        </form>
      </Modal>
    </MetaShell>
  );
}
