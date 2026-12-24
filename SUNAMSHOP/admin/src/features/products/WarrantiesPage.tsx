import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useDataTableState } from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';
import { ActionButtons, MetaShell, ModalActions, ModalInput } from './meta/CatalogMetaShared';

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
  );
}
