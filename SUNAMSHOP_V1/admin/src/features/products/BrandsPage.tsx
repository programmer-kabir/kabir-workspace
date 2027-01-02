import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useDataTableState } from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { ActionButtons, MetaShell, ModalActions, ModalInput } from './meta/CatalogMetaShared';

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
  );
}
