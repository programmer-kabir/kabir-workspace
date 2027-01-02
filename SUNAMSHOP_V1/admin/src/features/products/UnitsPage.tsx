import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Scale } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useDataTableState } from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';
import { ActionButtons, MetaShell, ModalActions, ModalInput } from './meta/CatalogMetaShared';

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
  const [isMultiple, setIsMultiple] = useState(false);
  const [baseUnitId, setBaseUnitId] = useState('');
  const [baseUnitMultiplier, setBaseUnitMultiplier] = useState('1');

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
    const hasBase = Boolean(row?.base_unit_id);
    setIsMultiple(hasBase);
    setBaseUnitId(hasBase ? String(row?.base_unit_id) : '');
    setBaseUnitMultiplier(hasBase && row?.base_unit_multiplier ? String(row.base_unit_multiplier) : '1');
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isMultiple && (!baseUnitId || !(Number(baseUnitMultiplier) > 0))) {
      window.alert(isBn ? 'অনুগ্রহ করে মূল ইউনিট ও সঠিক গুণিতক নির্বাচন করুন।' : 'Please select a base unit and a valid multiplier.');
      return;
    }
    await apiRequest(editing ? `/products/units?id=${editing.id}` : '/products/units', {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify({
        actual_name: actualName,
        short_name: shortName,
        allow_decimal: Number(allowDecimal),
        base_unit_id: isMultiple && baseUnitId ? Number(baseUnitId) : null,
        base_unit_multiplier: isMultiple && baseUnitId ? Number(baseUnitMultiplier) : null,
      }),
    });
    setOpen(false);
    void qc.invalidateQueries({ queryKey: ['admin-units'] });
  };

  const unitMap = new Map((data?.units ?? []).map((u) => [Number(u.id), String(u.short_name)]));

  const rows = (data?.units ?? []).filter((u) =>
    `${u.actual_name} ${u.short_name}`.toLowerCase().includes(search.toLowerCase())
  );
  const pagedRows = paginateRows(rows);

  return (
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
            <th className="py-3 px-4 font-bold">{isBn ? 'রূপান্তর (Base Unit)' : 'Conversion'}</th>
            <th className="py-3 px-4 font-bold text-right no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-500/12">
          {isLoading ? (
            <tr>
              <td colSpan={5} className="py-10 text-center opacity-55">
                {isBn ? 'লোড হচ্ছে...' : 'Loading units...'}
              </td>
            </tr>
          ) : pagedRows.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-10 text-center opacity-55">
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
                <td className="py-3 px-4 ss-num">
                  {r.base_unit_id && r.base_unit_multiplier ? (
                    <span className="inline-flex px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-semibold">
                      1 {String(r.short_name)} = {Number(r.base_unit_multiplier)} {unitMap.get(Number(r.base_unit_id)) ?? ''}
                    </span>
                  ) : (
                    <span className="opacity-45">—</span>
                  )}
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
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={isMultiple}
              onChange={(e) => setIsMultiple(e.target.checked)}
            />
            <span>{isBn ? 'অন্য ইউনিটের গুণিতক হিসেবে যোগ করুন' : 'Add as multiple of other unit'}</span>
          </label>
          {isMultiple && (
            <div className="grid grid-cols-12 gap-2 items-end rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="col-span-5">
                <ModalInput
                  label={`1 ${shortName || 'Unit'} =`}
                  type="number"
                  value={baseUnitMultiplier}
                  onChange={setBaseUnitMultiplier}
                  required
                />
              </div>
              <div className="col-span-7">
                <label className="block font-semibold opacity-75 mb-1.5">
                  {isBn ? 'মূল ইউনিট (Base Unit) *' : 'Base Unit *'}
                </label>
                <SelectField
                  size="sm"
                  searchable={false}
                  value={baseUnitId}
                  onChange={setBaseUnitId}
                  options={[
                    { value: '', label: isBn ? 'বাছাই করুন' : 'Select Base Unit' },
                    ...(data?.units ?? [])
                      .filter((u) => Number(u.id) !== Number(editing?.id ?? 0))
                      .map((u) => ({
                        value: String(u.id),
                        label: `${String(u.actual_name)} (${String(u.short_name)})`,
                      })),
                  ]}
                />
              </div>
            </div>
          )}
          <ModalActions isBn={isBn} onClose={() => setOpen(false)} />
        </form>
      </Modal>
    </MetaShell>
  );
}
