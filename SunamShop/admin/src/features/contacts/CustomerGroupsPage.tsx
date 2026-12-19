import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Loader2,
  Pencil,
  Percent,
  Plus,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Can } from '../../lib/permissions';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';

interface GroupRow {
  id: number;
  name: string;
  amount: string;
  price_calculation_type: 'percentage' | 'selling_price_group';
  selling_price_group_id: number | null;
  selling_price_group_name: string | null;
}

export function CustomerGroupsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'percentage' | 'selling_price_group'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GroupRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GroupRow | null>(null);

  const [name, setName] = useState('');
  const [calcType, setCalcType] = useState<'percentage' | 'selling_price_group'>('percentage');
  const [amount, setAmount] = useState('0');
  const [spgId, setSpgId] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-customer-groups'],
    queryFn: () =>
      apiRequest<{
        groups: GroupRow[];
        selling_price_groups: { id: number; name: string }[];
      }>('/contacts/groups'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/contacts/groups?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-customer-groups'] });
    },
  });

  const allGroups = useMemo(() => data?.groups ?? [], [data]);
  const sellingPriceGroups = useMemo(() => data?.selling_price_groups ?? [], [data]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allGroups.filter((g) => {
      if (typeFilter !== 'all' && g.price_calculation_type !== typeFilter) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        (g.selling_price_group_name ?? '').toLowerCase().includes(q) ||
        String(g.amount).includes(q)
      );
    });
  }, [allGroups, search, typeFilter]);

  const pagedGroups = paginateRows(filteredGroups);

  const stats = useMemo(() => {
    const total = allGroups.length;
    const percentageGroups = allGroups.filter((g) => g.price_calculation_type === 'percentage');
    const spgLinked = allGroups.filter((g) => g.price_calculation_type === 'selling_price_group').length;
    const avgPct =
      percentageGroups.length > 0
        ? percentageGroups.reduce((sum, g) => sum + Number(g.amount || 0), 0) / percentageGroups.length
        : 0;
    return {
      total,
      percentageCount: percentageGroups.length,
      spgLinked,
      avgPct,
    };
  }, [allGroups]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCalcType('percentage');
    setAmount('0');
    setSpgId('');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (g: GroupRow) => {
    setEditing(g);
    setName(g.name);
    setCalcType(g.price_calculation_type);
    setAmount(String(g.amount ?? '0'));
    setSpgId(g.selling_price_group_id ? String(g.selling_price_group_id) : '');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await apiRequest(editing ? `/contacts/groups?id=${editing.id}` : '/contacts/groups', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({
          name: name.trim(),
          price_calculation_type: calcType,
          amount: calcType === 'percentage' ? Number(amount || 0) : 0,
          selling_price_group_id: calcType === 'selling_price_group' && spgId ? Number(spgId) : null,
        }),
      });
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['admin-customer-groups'] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : isBn ? 'সেভ করতে সমস্যা হয়েছে।' : 'Failed to save customer group.');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'name', label: isBn ? 'গ্রুপের নাম' : 'Group Name' },
    { key: 'type', label: isBn ? 'মূল্য নির্ধারণের ধরন' : 'Calculation Type' },
    { key: 'rate', label: isBn ? 'হিসাবের হার (%)' : 'Calculation Rate (%)' },
    { key: 'spg', label: isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Group' },
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
  ];

  return (
    <div className="space-y-4">
      {/* Modern Header */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
          >
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'ক্রেতার গ্রুপসমূহ (Customer Groups)' : 'Customer Groups'}
            </h1>
            <p className="text-xs opacity-65 mt-0.5">
              {isBn
                ? 'কাস্টমারদের জন্য ডিসকাউন্ট হার অথবা নির্দিষ্ট বিক্রয় মূল্যের গ্রুপ সেট করুন'
                : 'Segment customers with percentage adjustments or dedicated selling price groups'}
            </p>
          </div>
        </div>

        <Can permission="customer.create">
          <button
            type="button"
            onClick={openCreate}
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? 'নতুন গ্রুপ যোগ করুন' : 'Add Group'}</span>
          </button>
        </Can>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সর্বমোট গ্রুপ' : 'Total Groups'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{stats.total}</p>
          </div>
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          >
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'শতাংশ ভিত্তিক' : 'Percentage Rules'}
            </p>
            <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">{stats.percentageCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <Percent className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মূল্য গ্রুপ যুক্ত' : 'Price Group Linked'}
            </p>
            <p className="text-xl font-bold mt-1 text-sky-600 ss-num">{stats.spgLinked}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <Tag className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'গড় হিসাবের হার' : 'Avg. Calc. Rate'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">
              {stats.avgPct > 0 ? `+${stats.avgPct.toFixed(2)}%` : `${stats.avgPct.toFixed(2)}%`}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <Percent className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter Pills + Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/12 text-xs">
            {(
              [
                { id: 'all', label: isBn ? `সবগুলো (${allGroups.length})` : `All (${allGroups.length})` },
                {
                  id: 'percentage',
                  label: isBn ? `শতাংশ (%) (${stats.percentageCount})` : `Percentage (${stats.percentageCount})`,
                },
                {
                  id: 'selling_price_group',
                  label: isBn ? `মূল্যের গ্রুপ (${stats.spgLinked})` : `Price Group (${stats.spgLinked})`,
                },
              ] as const
            ).map((opt) => {
              const active = typeFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTypeFilter(opt.id);
                    setPage(1);
                  }}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--ss-accent)',
                          color: 'var(--ss-sidebar-active-text)',
                        }
                      : undefined
                  }
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                    active ? 'shadow-2xs' : 'opacity-70 hover:opacity-100 hover:bg-slate-500/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={columns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          searchPlaceholder={
            isBn ? 'গ্রুপের নাম বা বিক্রয় মূল্যের গ্রুপ খুঁজুন...' : 'Search group name or price group...'
          }
          exportConfig={{
            filename: 'customer-groups',
            title: isBn ? 'ক্রেতার গ্রুপসমূহ' : 'Customer Groups',
            headers: [
              isBn ? 'গ্রুপের নাম' : 'Group Name',
              isBn ? 'মূল্য নির্ধারণের ধরন' : 'Calculation Type',
              isBn ? 'হিসাবের হার (%)' : 'Calculation Rate (%)',
              isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Group',
            ],
            rows: filteredGroups.map((g) => [
              g.name,
              g.price_calculation_type === 'percentage' ? 'Percentage' : 'Selling Price Group',
              g.price_calculation_type === 'percentage' ? `${Number(g.amount).toFixed(2)}%` : '—',
              g.selling_price_group_name || '—',
            ]),
          }}
        />

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('name') && (
                  <th className="py-3.5 px-4 font-bold">{isBn ? 'কাস্টমার গ্রুপের নাম' : 'Customer Group Name'}</th>
                )}
                {isColVisible('type') && (
                  <th className="py-3.5 px-4 font-bold">{isBn ? 'হিসাবের ধরন' : 'Calculation Type'}</th>
                )}
                {isColVisible('rate') && (
                  <th className="py-3.5 px-4 font-bold">{isBn ? 'হিসাবের হার (%)' : 'Calculation Rate (%)'}</th>
                )}
                {isColVisible('spg') && (
                  <th className="py-3.5 px-4 font-bold">{isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Group'}</th>
                )}
                {isColVisible('actions') && (
                  <th className="py-3.5 px-4 font-bold text-right no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'তালিকা লোড হচ্ছে...' : 'Loading customer groups...'}
                    </span>
                  </td>
                </tr>
              ) : pagedGroups.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো কাস্টমার গ্রুপ পাওয়া যায়নি।' : 'No customer groups found.'}
                  </td>
                </tr>
              ) : (
                pagedGroups.map((g) => {
                  const pct = Number(g.amount || 0);
                  const isDiscount = pct < 0;
                  const isMarkup = pct > 0;
                  const initial = (g.name || 'G').trim().charAt(0).toUpperCase();
                  return (
                    <tr key={g.id} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('name') && (
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div
                              style={{
                                backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
                                color: 'var(--ss-accent)',
                              }}
                              className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0"
                            >
                              {initial}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-[13px] truncate max-w-[260px]">{g.name}</p>
                              <p className="text-[11px] opacity-55 font-mono ss-num">CG-{String(g.id).padStart(3, '0')}</p>
                            </div>
                          </div>
                        </td>
                      )}

                      {isColVisible('type') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          {g.price_calculation_type === 'percentage' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 text-[11px] font-semibold">
                              <Percent className="w-3 h-3" />
                              {isBn ? 'শতাংশ ভিত্তিক' : 'Percentage'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 border border-sky-500/20 text-[11px] font-semibold">
                              <Tag className="w-3 h-3" />
                              {isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Group'}
                            </span>
                          )}
                        </td>
                      )}

                      {isColVisible('rate') && (
                        <td className="py-3 px-4 whitespace-nowrap ss-num">
                          {g.price_calculation_type === 'percentage' ? (
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                                isDiscount
                                  ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20'
                                  : isMarkup
                                    ? 'bg-amber-500/10 text-amber-700 border-amber-500/20'
                                    : 'bg-slate-500/10 opacity-75 border-slate-500/20'
                              }`}
                            >
                              {isMarkup ? `+${pct.toFixed(2)}%` : `${pct.toFixed(2)}%`}
                              <span className="font-medium opacity-75">
                                ({isDiscount ? (isBn ? 'ডিসকাউন্ট' : 'Discount') : isMarkup ? (isBn ? 'বাড়তি' : 'Markup') : isBn ? 'সমান' : 'Base'})
                              </span>
                            </span>
                          ) : (
                            <span className="opacity-45">—</span>
                          )}
                        </td>
                      )}

                      {isColVisible('spg') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          {g.selling_price_group_name ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-500/10 border border-slate-500/15 font-semibold text-[11px]">
                              <Tag className="w-3 h-3 opacity-65" />
                              {g.selling_price_group_name}
                            </span>
                          ) : (
                            <span className="opacity-45">—</span>
                          )}
                        </td>
                      )}

                      {isColVisible('actions') && (
                        <td className="py-3 px-4 text-right no-print whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <Can permission="customer.update">
                              <button
                                type="button"
                                onClick={() => openEdit(g)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 font-semibold transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>{isBn ? 'এডিট' : 'Edit'}</span>
                              </button>
                            </Can>
                            <Can permission="customer.delete">
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(g)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 font-semibold transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{isBn ? 'ডিলিট' : 'Delete'}</span>
                              </button>
                            </Can>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <DataTablePagination
          total={filteredGroups.length}
          pageSize={pageSize}
          page={page}
          onPageChange={setPage}
        />
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={
          editing
            ? isBn
              ? 'কাস্টমার গ্রুপ এডিট করুন'
              : 'Edit Customer Group'
            : isBn
              ? 'নতুন কাস্টমার গ্রুপ যোগ করুন'
              : 'Add Customer Group'
        }
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold opacity-80 mb-1.5">
              {isBn ? 'কাস্টমার গ্রুপের নাম *' : 'Customer Group Name *'}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isBn ? 'যেমন: হোলসেল দোকানদার' : 'e.g. Wholesale Retailers'}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-500/25 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/25"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold opacity-80 mb-1.5">
              {isBn ? 'মূল্য হিসাবের ধরন' : 'Price Calculation Type'}
            </label>
            <SelectField
              value={calcType}
              onChange={(val) => setCalcType(val as 'percentage' | 'selling_price_group')}
              options={[
                { value: 'percentage', label: isBn ? 'শতাংশ ভিত্তিক (Percentage)' : 'Percentage' },
                { value: 'selling_price_group', label: isBn ? 'বিক্রয় মূল্যের গ্রুপ (Selling Price Group)' : 'Selling Price Group' },
              ]}
              searchable={false}
            />
          </div>

          {calcType === 'percentage' ? (
            <div>
              <label className="block text-xs font-semibold opacity-80 mb-1.5">
                {isBn ? 'হিসাবের হার (%)' : 'Calculation Percentage (%)'}
              </label>
              <input
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-500/25 rounded-xl ss-num focus:outline-none focus:ring-2 focus:ring-sky-500/25"
              />
              <p className="text-[11px] opacity-60 mt-1.5">
                {isBn
                  ? 'ডিসকাউন্ট দিতে মাইনাস (-) দিন (যেমন -5 মানে ৫% ছাড়), বাড়তি মূল্যের জন্য প্লাস (+) দিন।'
                  : 'Use negative for discount (e.g. -5 for 5% off) or positive for markup.'}
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold opacity-80 mb-1.5">
                {isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Group'}
              </label>
              <SelectField
                value={spgId}
                onChange={setSpgId}
                placeholder={isBn ? 'বিক্রয় মূল্যের গ্রুপ বাছাই করুন' : 'Select selling price group'}
                options={[
                  { value: '', label: isBn ? '— বাছাই করুন —' : '— Select —' },
                  ...sellingPriceGroups.map((s) => ({ value: String(s.id), label: s.name })),
                ]}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/12">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isBn ? 'সেভ করুন' : 'Save Group'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        title={isBn ? 'গ্রুপ ডিলিট নিশ্চিত করুন' : 'Confirm Delete Group'}
        onClose={() => setDeleteTarget(null)}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed opacity-80">
            {isBn ? (
              <>
                আপনি কি নিশ্চিতভাবে <strong className="font-bold">{deleteTarget?.name}</strong> গ্রুপটি মুছে ফেলতে চান? এটি আর ফিরিয়ে আনা যাবে না।
              </>
            ) : (
              <>
                Are you sure you want to delete <strong className="font-bold">{deleteTarget?.name}</strong>? This action cannot be undone.
              </>
            )}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={deleteMut.isPending}
              onClick={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {deleteMut.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isBn ? 'ডিলিট করুন' : 'Delete'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
