import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Calculator,
  Layers,
  Loader2,
  Pencil,
  Percent,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';

interface TaxRow {
  id: number;
  name: string;
  amount: string;
  for_tax_group: number;
  sub_tax_ids: number[];
  sub_tax_names: string[];
}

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
    queryFn: () =>
      apiRequest<{ tax_rates: TaxRow[]; tax_groups: TaxRow[] }>('/settings/tax-rates'),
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

  const saveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSaving(true);
    try {
      await apiRequest(
        editingRate ? `/settings/tax-rates?id=${editingRate.id}` : '/settings/tax-rates',
        {
          method: editingRate ? 'PUT' : 'POST',
          body: JSON.stringify({
            name: rateName,
            amount: Number(rateAmount || 0),
            for_tax_group: forTaxGroup ? 1 : 0,
          }),
        }
      );
      setRateOpen(false);
      void qc.invalidateQueries({ queryKey: ['admin-tax-rates'] });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save tax rate.');
    } finally {
      setSaving(false);
    }
  };

  const saveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSaving(true);
    try {
      await apiRequest(
        editingGroup ? `/settings/tax-rates?id=${editingGroup.id}` : '/settings/tax-rates',
        {
          method: editingGroup ? 'PUT' : 'POST',
          body: JSON.stringify({
            name: groupName,
            is_tax_group: 1,
            sub_tax_ids: subTaxIds,
          }),
        }
      );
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
    return groups.filter((g) =>
      `${g.name} ${g.amount} ${g.sub_tax_names.join(' ')}`.toLowerCase().includes(q)
    );
  }, [groups, groupSearch]);

  const paginatedRates = rateTable.paginateRows(filteredRates);
  const paginatedGroups = groupTable.paginateRows(filteredGroups);

  const selectedCombinedRate = useMemo(() => {
    return rates
      .filter((r) => subTaxIds.includes(r.id))
      .reduce((acc, r) => acc + Number(r.amount || 0), 0);
  }, [rates, subTaxIds]);

  const rateColumns = [
    { key: 'name', label: isBn ? 'নাম' : 'Name' },
    { key: 'rate', label: 'Tax Rate %' },
    { key: 'scope', label: isBn ? 'ব্যবহার' : 'Scope' },
  ];

  const groupColumns = [
    { key: 'name', label: isBn ? 'নাম' : 'Name' },
    { key: 'rate', label: 'Tax Rate %' },
    { key: 'sub_taxes', label: 'Sub taxes' },
  ];

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Percent className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn ? 'করের হারসমূহ (Manage Tax Rates)' : 'Manage Tax Rates'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'একক ভ্যাট/ট্যাক্স হার এবং সমন্বিত ট্যাক্স গ্রুপ পরিচালনা করুন'
                : 'Configure single VAT/tax rates and combined multi-tax groups'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openRateModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition cursor-pointer"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
          >
            <Plus className="w-4 h-4" />
            {isBn ? 'নতুন ট্যাক্স যোগ করুন' : 'Add Tax Rate'}
          </button>
          <button
            type="button"
            onClick={() => openGroupModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-500/20 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-500/8 transition cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            {isBn ? 'ট্যাক্স গ্রুপ যোগ করুন' : 'Add Tax Group'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'মোট ট্যাক্স হার' : 'Tax Rates'}
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{rates.length}</div>
          </div>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Percent className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'ট্যাক্স গ্রুপ' : 'Tax Groups'}
            </div>
            <div className="text-xl font-bold text-indigo-600 mt-0.5">{groups.length}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'গড় ট্যাক্স হার' : 'Average Rate'}
            </div>
            <div className="text-xl font-bold text-emerald-600 mt-0.5">{avgRate}%</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <Calculator className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'গ্রুপ-নির্দিষ্ট হার' : 'Group-Only Rates'}
            </div>
            <div className="text-xl font-bold text-sky-600 mt-0.5">{groupOnlyCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
        </div>
      </div>

      {pageError && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      {/* Section 1: All Tax Rates */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-500/12 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {isBn ? 'সব ট্যাক্স হার (All your tax rates)' : 'All your tax rates'}
            </h2>
            <p className="text-[11px] text-slate-500">
              {isBn
                ? 'পণ্য, বিক্রয় ও ক্রয়ে সরাসরি প্রযোজ্য করের হার'
                : 'Individual tax rates applied across products, purchases, and invoices'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openRateModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-2xs hover:opacity-95 transition cursor-pointer"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
          >
            <Plus className="w-3.5 h-3.5" /> {isBn ? 'যোগ করুন' : 'Add'}
          </button>
        </div>

        <DataTableToolbar
          search={rateSearch}
          onSearchChange={(val) => {
            setRateSearch(val);
            rateTable.setPage(1);
          }}
          pageSize={rateTable.pageSize}
          onPageSizeChange={(n) => {
            rateTable.setPageSize(n);
            rateTable.setPage(1);
          }}
          columns={rateColumns}
          hiddenColumns={rateTable.hiddenCols}
          onToggleColumn={rateTable.toggleColumn}
          searchPlaceholder={isBn ? 'ট্যাক্স নাম বা হার খুঁজুন...' : 'Search tax name or %...'}
          exportConfig={{
            filename: 'tax-rates',
            title: 'Tax Rates',
            headers: ['Name', 'Tax Rate %', 'For Tax Group Only'],
            rows: filteredRates.map((r) => [
              r.name,
              `${Number(r.amount)}%`,
              r.for_tax_group ? 'Yes' : 'No',
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-500/15 bg-slate-500/8 text-slate-600 uppercase tracking-wider text-[10px]">
                {rateTable.isColVisible('name') && (
                  <th className="py-3 px-3.5 font-semibold">{isBn ? 'নাম' : 'Name'}</th>
                )}
                {rateTable.isColVisible('rate') && (
                  <th className="py-3 px-3 font-semibold">Tax Rate %</th>
                )}
                {rateTable.isColVisible('scope') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'ধরন' : 'Usage Scope'}</th>
                )}
                <th className="py-3 px-3.5 font-semibold text-right no-print">
                  {isBn ? 'অ্যাকশন' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isBn ? 'লোড হচ্ছে...' : 'Loading tax rates...'}</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedRates.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    {isBn ? 'কোনো ট্যাক্স হার পাওয়া যায়নি।' : 'No tax rates found.'}
                  </td>
                </tr>
              ) : (
                paginatedRates.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-500/5 transition-colors">
                    {rateTable.isColVisible('name') && (
                      <td className="py-3 px-3.5 font-semibold text-slate-900">{r.name}</td>
                    )}
                    {rateTable.isColVisible('rate') && (
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 font-semibold text-[11px]">
                          {Number(r.amount)}%
                        </span>
                      </td>
                    )}
                    {rateTable.isColVisible('scope') && (
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium ${
                            r.for_tax_group
                              ? 'bg-amber-500/12 text-amber-700'
                              : 'bg-sky-500/10 text-sky-700'
                          }`}
                        >
                          {r.for_tax_group
                            ? isBn
                              ? 'শুধু গ্রুপের জন্য'
                              : 'For Tax Group Only'
                            : isBn
                              ? 'সাধারণ (সব জায়গায়)'
                              : 'Standalone & Groups'}
                        </span>
                      </td>
                    )}
                    <td className="py-3 px-3.5 text-right no-print">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => openRateModal(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-medium transition cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" /> {isBn ? 'এডিট' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ id: r.id, name: r.name, kind: 'rate' })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 font-medium transition cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" /> {isBn ? 'ডিলিট' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <DataTablePagination
          total={filteredRates.length}
          page={rateTable.page}
          pageSize={rateTable.pageSize}
          onPageChange={rateTable.setPage}
        />
      </div>

      {/* Section 2: Tax Groups */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-500/12 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Tax groups (Combination of multiple taxes)
            </h2>
            <p className="text-[11px] text-slate-500">
              {isBn
                ? 'একাধিক করের সমন্বয়ে গঠিত কম্বো ট্যাক্স গ্রুপ'
                : 'Combined tax rates composed of multiple sub-taxes'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openGroupModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-2xs hover:opacity-95 transition cursor-pointer"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
          >
            <Plus className="w-3.5 h-3.5" /> {isBn ? 'যোগ করুন' : 'Add'}
          </button>
        </div>

        <DataTableToolbar
          search={groupSearch}
          onSearchChange={(val) => {
            setGroupSearch(val);
            groupTable.setPage(1);
          }}
          pageSize={groupTable.pageSize}
          onPageSizeChange={(n) => {
            groupTable.setPageSize(n);
            groupTable.setPage(1);
          }}
          columns={groupColumns}
          hiddenColumns={groupTable.hiddenCols}
          onToggleColumn={groupTable.toggleColumn}
          searchPlaceholder={
            isBn ? 'গ্রুপ নাম বা সাব-ট্যাক্স খুঁজুন...' : 'Search tax group or sub-tax...'
          }
          exportConfig={{
            filename: 'tax-groups',
            title: 'Tax Groups',
            headers: ['Name', 'Tax Rate %', 'Sub Taxes'],
            rows: filteredGroups.map((g) => [
              g.name,
              `${Number(g.amount)}%`,
              g.sub_tax_names.join(', ') || '-',
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-500/15 bg-slate-500/8 text-slate-600 uppercase tracking-wider text-[10px]">
                {groupTable.isColVisible('name') && (
                  <th className="py-3 px-3.5 font-semibold">{isBn ? 'নাম' : 'Name'}</th>
                )}
                {groupTable.isColVisible('rate') && (
                  <th className="py-3 px-3 font-semibold">Tax Rate %</th>
                )}
                {groupTable.isColVisible('sub_taxes') && (
                  <th className="py-3 px-3 font-semibold">Sub taxes</th>
                )}
                <th className="py-3 px-3.5 font-semibold text-right no-print">
                  {isBn ? 'অ্যাকশন' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isBn ? 'লোড হচ্ছে...' : 'Loading tax groups...'}</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedGroups.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    {isBn
                      ? 'এখনো কোনো ট্যাক্স গ্রুপ তৈরি করা হয়নি।'
                      : 'No tax groups configured yet.'}
                  </td>
                </tr>
              ) : (
                paginatedGroups.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-500/5 transition-colors">
                    {groupTable.isColVisible('name') && (
                      <td className="py-3 px-3.5 font-semibold text-slate-900">{g.name}</td>
                    )}
                    {groupTable.isColVisible('rate') && (
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-indigo-500/12 text-indigo-700 font-semibold text-[11px]">
                          {Number(g.amount)}%
                        </span>
                      </td>
                    )}
                    {groupTable.isColVisible('sub_taxes') && (
                      <td className="py-3 px-3">
                        {g.sub_tax_names.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {g.sub_tax_names.map((subName) => (
                              <span
                                key={subName}
                                className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-700 text-[11px] font-medium"
                              >
                                {subName}
                              </span>
                            ))}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                    )}
                    <td className="py-3 px-3.5 text-right no-print">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => openGroupModal(g)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-medium transition cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" /> {isBn ? 'এডিট' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ id: g.id, name: g.name, kind: 'group' })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 font-medium transition cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" /> {isBn ? 'ডিলিট' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <DataTablePagination
          total={filteredGroups.length}
          page={groupTable.page}
          pageSize={groupTable.pageSize}
          onPageChange={groupTable.setPage}
        />
      </div>

      {/* Add / Edit Tax Rate Modal */}
      <Modal
        open={rateOpen}
        title={
          editingRate
            ? isBn
              ? 'ট্যাক্স হার এডিট করুন'
              : 'Edit Tax Rate'
            : isBn
              ? 'নতুন ট্যাক্স হার যোগ করুন'
              : 'Add Tax Rate'
        }
        onClose={() => setRateOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void saveRate(e)} className="space-y-4 text-xs">
          {modalError && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'নাম *' : 'Tax Name *'}
            </label>
            <input
              type="text"
              required
              value={rateName}
              onChange={(e) => setRateName(e.target.value)}
              placeholder="e.g. VAT 15%"
              className="w-full px-3 py-2 text-xs border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Tax Rate % *
            </label>
            <input
              type="number"
              step="0.01"
              required
              value={rateAmount}
              onChange={(e) => setRateAmount(e.target.value)}
              placeholder="e.g. 5 or 7.5"
              className="w-full px-3 py-2 text-xs border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-slate-500/15 bg-slate-500/5 px-3 py-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={forTaxGroup}
              onChange={(e) => setForTaxGroup(e.target.checked)}
              className="rounded border-slate-300 accent-sky-600"
            />
            <span className="font-medium text-slate-800">For tax group only</span>
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => setRateOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Close'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Tax Group Modal */}
      <Modal
        open={groupOpen}
        title={
          editingGroup
            ? isBn
              ? 'ট্যাক্স গ্রুপ এডিট করুন'
              : 'Edit Tax Group'
            : isBn
              ? 'নতুন ট্যাক্স গ্রুপ যোগ করুন'
              : 'Add Tax Group'
        }
        onClose={() => setGroupOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void saveGroup(e)} className="space-y-4 text-xs">
          {modalError && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'গ্রুপের নাম *' : 'Group Name *'}
            </label>
            <input
              type="text"
              required
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="e.g. VAT + SD Combo"
              className="w-full px-3 py-2 text-xs border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[11px] font-semibold text-slate-600">
                Sub taxes *
              </label>
              <span className="px-2 py-0.5 rounded-full bg-indigo-500/12 text-indigo-700 font-semibold text-[11px]">
                {isBn ? 'মোট হার:' : 'Combined:'} {selectedCombinedRate.toFixed(2)}%
              </span>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto border border-slate-500/15 rounded-xl p-2.5 bg-slate-500/4">
              {rates.map((r) => {
                const checked = subTaxIds.includes(r.id);
                return (
                  <label
                    key={r.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 cursor-pointer transition ${
                      checked
                        ? 'border-sky-500/40 bg-white text-slate-900 font-semibold'
                        : 'border-transparent hover:bg-white/70 text-slate-700'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSubTaxIds((prev) =>
                            prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id]
                          )
                        }
                        className="rounded border-slate-300 accent-sky-600"
                      />
                      <span>{r.name}</span>
                    </span>
                    <span className="font-mono text-[11px] text-emerald-700 font-semibold">
                      {Number(r.amount)}%
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => setGroupOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Close'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !delMut.isPending && setDeleteTarget(null)}
        title={
          deleteTarget?.kind === 'group'
            ? isBn
              ? 'ট্যাক্স গ্রুপ ডিলিট করুন'
              : 'Delete Tax Group'
            : isBn
              ? 'ট্যাক্স হার ডিলিট করুন'
              : 'Delete Tax Rate'
        }
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600 leading-relaxed">
            {isBn
              ? `আপনি কি নিশ্চিতভাবে "${deleteTarget?.name ?? ''}" ডিলিট করতে চান?`
              : `Are you sure you want to delete "${deleteTarget?.name ?? ''}"?`}
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button"
              disabled={delMut.isPending}
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={delMut.isPending}
              onClick={() => deleteTarget && delMut.mutate(deleteTarget.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-60 cursor-pointer"
            >
              {delMut.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {delMut.isPending
                ? isBn
                  ? 'ডিলিট হচ্ছে...'
                  : 'Deleting...'
                : isBn
                  ? 'ডিলিট করুন'
                  : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
