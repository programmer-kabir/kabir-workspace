import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Users } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Can } from '../../lib/permissions';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import {
  getCustomerGroupColumns,
  getCustomerGroupExportConfig,
  type GroupRow,
} from './groups/customerGroupsTypes';
import { CustomerGroupsTable } from './groups/CustomerGroupsTable';
import { CustomerGroupsKpiStrip } from './groups/CustomerGroupsKpiStrip';
import { CustomerGroupFormModal } from './groups/CustomerGroupFormModal';
import { CustomerGroupDeleteModal } from './groups/CustomerGroupDeleteModal';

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
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isBn
            ? 'সেভ করতে সমস্যা হয়েছে।'
            : 'Failed to save customer group.'
      );
    } finally {
      setSaving(false);
    }
  };

  const columns = getCustomerGroupColumns(isBn);

  return (
    <div className="space-y-4">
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

      <CustomerGroupsKpiStrip isBn={isBn} stats={stats} />

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/12 text-xs">
            {(
              [
                { id: 'all', label: isBn ? `সবগুলো (${allGroups.length})` : `All (${allGroups.length})` },
                {
                  id: 'percentage',
                  label: isBn
                    ? `শতাংশ (%) (${stats.percentageCount})`
                    : `Percentage (${stats.percentageCount})`,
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
            isBn
              ? 'গ্রুপের নাম বা বিক্রয় মূল্যের গ্রুপ খুঁজুন...'
              : 'Search group name or price group...'
          }
          exportConfig={getCustomerGroupExportConfig(isBn, filteredGroups)}
        />

        <CustomerGroupsTable
          isBn={isBn}
          isLoading={isLoading}
          pagedGroups={pagedGroups}
          isColVisible={isColVisible}
          onEdit={openEdit}
          onDelete={setDeleteTarget}
        />

        <DataTablePagination
          total={filteredGroups.length}
          pageSize={pageSize}
          page={page}
          onPageChange={setPage}
        />
      </div>

      <CustomerGroupFormModal
        isBn={isBn}
        open={modalOpen}
        editing={editing}
        errorMsg={errorMsg}
        name={name}
        setName={setName}
        calcType={calcType}
        setCalcType={setCalcType}
        amount={amount}
        setAmount={setAmount}
        spgId={spgId}
        setSpgId={setSpgId}
        sellingPriceGroups={sellingPriceGroups}
        saving={saving}
        onClose={() => setModalOpen(false)}
        onSubmit={(e) => void handleSave(e)}
      />

      <CustomerGroupDeleteModal
        isBn={isBn}
        deleteTarget={deleteTarget}
        pending={deleteMut.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
