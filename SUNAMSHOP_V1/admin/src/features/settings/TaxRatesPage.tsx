import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api';
import { useDataTableState } from '../../components/ui/DataTableToolbar';
import { TaxGroupsTableSection } from './tax-rates/TaxGroupsTableSection';
import { TaxRatesHeaderAndKpis } from './tax-rates/TaxRatesHeaderAndKpis';
import { TaxRatesModals } from './tax-rates/TaxRatesModals';
import { TaxRatesTableSection } from './tax-rates/TaxRatesTableSection';
import type { TaxRow } from './tax-rates/taxRatesTypes';

export function TaxRatesPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [rateSearch, setRateSearch] = useState('');
  const [groupSearch, setGroupSearch] = useState('');
  const [rateOpen, setRateOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [editingRate, setEditingRate] = useState<TaxRow | null>(null);
  const [editingGroup, setEditingGroup] = useState<TaxRow | null>(null);

  const [rateName, setRateName] = useState('');
  const [rateAmount, setRateAmount] = useState('');
  const [forTaxGroup, setForTaxGroup] = useState(false);

  const [groupName, setGroupName] = useState('');
  const [subTaxIds, setSubTaxIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: number;
    name: string;
    kind: 'rate' | 'group';
  } | null>(null);

  const rateTable = useDataTableState(25);
  const groupTable = useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-tax-rates'],
    queryFn: () => apiRequest<{ tax_rates: TaxRow[]; tax_groups: TaxRow[] }>('/settings/tax-rates'),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/settings/tax-rates?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setPageError(null);
      setDeleteTarget(null);
      void qc.invalidateQueries({ queryKey: ['admin-tax-rates'] });
    },
    onError: (err) => {
      setPageError(err instanceof Error ? err.message : 'Failed to delete tax item.');
      setDeleteTarget(null);
    },
  });

  const openRateModal = (row?: TaxRow) => {
    setModalError(null);
    setEditingRate(row ?? null);
    setRateName(row?.name ?? '');
    setRateAmount(row ? String(row.amount) : '');
    setForTaxGroup(Boolean(row?.for_tax_group));
    setRateOpen(true);
  };

  const openGroupModal = (row?: TaxRow) => {
    setModalError(null);
    setEditingGroup(row ?? null);
    setGroupName(row?.name ?? '');
    setSubTaxIds(row?.sub_tax_ids ?? []);
    setGroupOpen(true);
  };

  const saveRate = async (e: FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSaving(true);
    try {
      await apiRequest(editingRate ? `/settings/tax-rates?id=${editingRate.id}` : '/settings/tax-rates', {
        method: editingRate ? 'PUT' : 'POST',
        body: JSON.stringify({
          name: rateName,
          amount: Number(rateAmount || 0),
          for_tax_group: forTaxGroup ? 1 : 0,
        }),
      });
      setRateOpen(false);
      void qc.invalidateQueries({ queryKey: ['admin-tax-rates'] });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save tax rate.');
    } finally {
      setSaving(false);
    }
  };

  const saveGroup = async (e: FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSaving(true);
    try {
      await apiRequest(editingGroup ? `/settings/tax-rates?id=${editingGroup.id}` : '/settings/tax-rates', {
        method: editingGroup ? 'PUT' : 'POST',
        body: JSON.stringify({ name: groupName, is_tax_group: 1, sub_tax_ids: subTaxIds }),
      });
      setGroupOpen(false);
      void qc.invalidateQueries({ queryKey: ['admin-tax-rates'] });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save tax group.');
    } finally {
      setSaving(false);
    }
  };

  const rates = data?.tax_rates ?? [];
  const groups = data?.tax_groups ?? [];
  const avgRate = rates.length
    ? (rates.reduce((sum, r) => sum + Number(r.amount || 0), 0) / rates.length).toFixed(2)
    : '0.00';
  const groupOnlyCount = rates.filter((r) => Boolean(r.for_tax_group)).length;

  const filteredRates = useMemo(() => {
    const q = rateSearch.trim().toLowerCase();
    if (!q) return rates;
    return rates.filter((r) => `${r.name} ${r.amount}`.toLowerCase().includes(q));
  }, [rates, rateSearch]);

  const filteredGroups = useMemo(() => {
    const q = groupSearch.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((g) => `${g.name} ${g.amount} ${g.sub_tax_names.join(' ')}`.toLowerCase().includes(q));
  }, [groups, groupSearch]);

  const selectedCombinedRate = useMemo(
    () => rates.filter((r) => subTaxIds.includes(r.id)).reduce((acc, r) => acc + Number(r.amount || 0), 0),
    [rates, subTaxIds]
  );

  return (
    <div className="space-y-4">
      <TaxRatesHeaderAndKpis
        isBn={isBn}
        ratesCount={rates.length}
        groupsCount={groups.length}
        avgRate={avgRate}
        groupOnlyCount={groupOnlyCount}
        pageError={pageError}
        onAddRate={() => openRateModal()}
        onAddGroup={() => openGroupModal()}
      />

      <TaxRatesTableSection
        isBn={isBn}
        isLoading={isLoading}
        filteredRates={filteredRates}
        paginatedRates={rateTable.paginateRows(filteredRates)}
        search={rateSearch}
        onSearchChange={(val) => { setRateSearch(val); rateTable.setPage(1); }}
        page={rateTable.page}
        pageSize={rateTable.pageSize}
        onPageChange={rateTable.setPage}
        onPageSizeChange={(n) => { rateTable.setPageSize(n); rateTable.setPage(1); }}
        hiddenCols={rateTable.hiddenCols}
        toggleColumn={rateTable.toggleColumn}
        isColVisible={rateTable.isColVisible}
        onAdd={() => openRateModal()}
        onEdit={(r) => openRateModal(r)}
        onDelete={(r) => setDeleteTarget({ id: r.id, name: r.name, kind: 'rate' })}
      />

      <TaxGroupsTableSection
        isBn={isBn}
        isLoading={isLoading}
        filteredGroups={filteredGroups}
        paginatedGroups={groupTable.paginateRows(filteredGroups)}
        search={groupSearch}
        onSearchChange={(val) => { setGroupSearch(val); groupTable.setPage(1); }}
        page={groupTable.page}
        pageSize={groupTable.pageSize}
        onPageChange={groupTable.setPage}
        onPageSizeChange={(n) => { groupTable.setPageSize(n); groupTable.setPage(1); }}
        hiddenCols={groupTable.hiddenCols}
        toggleColumn={groupTable.toggleColumn}
        isColVisible={groupTable.isColVisible}
        onAdd={() => openGroupModal()}
        onEdit={(g) => openGroupModal(g)}
        onDelete={(g) => setDeleteTarget({ id: g.id, name: g.name, kind: 'group' })}
      />

      <TaxRatesModals
        isBn={isBn}
        rates={rates}
        modalError={modalError}
        saving={saving}
        rateOpen={rateOpen}
        onCloseRate={() => setRateOpen(false)}
        editingRate={editingRate}
        rateName={rateName}
        setRateName={setRateName}
        rateAmount={rateAmount}
        setRateAmount={setRateAmount}
        forTaxGroup={forTaxGroup}
        setForTaxGroup={setForTaxGroup}
        onSaveRate={saveRate}
        groupOpen={groupOpen}
        onCloseGroup={() => setGroupOpen(false)}
        editingGroup={editingGroup}
        groupName={groupName}
        setGroupName={setGroupName}
        subTaxIds={subTaxIds}
        setSubTaxIds={setSubTaxIds}
        selectedCombinedRate={selectedCombinedRate}
        onSaveGroup={saveGroup}
        deleteTarget={deleteTarget}
        onCloseDelete={() => setDeleteTarget(null)}
        delPending={delMut.isPending}
        onConfirmDelete={(id) => delMut.mutate(id)}
      />
    </div>
  );
}
