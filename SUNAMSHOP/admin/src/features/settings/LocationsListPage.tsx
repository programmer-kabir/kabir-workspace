import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  CreditCard,
  FileText,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Power,
  Settings,
  Sparkles,
  Tag,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';

interface LocationRow {
  id: number;
  location_id: string;
  name: string;
  landmark: string | null;
  city: string | null;
  zip_code: string | null;
  state: string | null;
  country: string;
  mobile: string | null;
  alternate_number: string | null;
  email: string | null;
  website: string | null;
  invoice_scheme_id: number | null;
  invoice_layout_id: number | null;
  sale_invoice_layout_id: number | null;
  selling_price_group_id: number | null;
  invoice_scheme_name: string | null;
  invoice_layout_pos_name: string | null;
  invoice_layout_sale_name: string | null;
  selling_price_group_name: string | null;
  default_payment_accounts: Record<string, number>;
  custom_fields_json: Record<string, string>;
  is_active: number;
}

interface SelectOption {
  id: number;
  name: string;
}

const PAYMENT_OPTIONS = [
  ['cash', 'নগদ', 'Cash'],
  ['card', 'কার্ড', 'Card'],
  ['cheque', 'চেক', 'Cheque'],
  ['bank_transfer', 'ব্যাংক ট্রান্সফার', 'Bank Transfer'],
  ['other', 'অন্যান্য', 'Other'],
  ['custom_pay_1', 'Custom Payment 1', 'Custom Payment 1'],
  ['custom_pay_2', 'Custom Payment 2', 'Custom Payment 2'],
  ['custom_pay_3', 'Custom Payment 3', 'Custom Payment 3'],
  ['custom_pay_4', 'Custom Payment 4', 'Custom Payment 4'],
  ['custom_pay_5', 'Custom Payment 5', 'Custom Payment 5'],
  ['custom_pay_6', 'Custom Payment 6', 'Custom Payment 6'],
  ['custom_pay_7', 'Custom Payment 7', 'Custom Payment 7'],
] as const;

export function LocationsListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LocationRow | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    location_id: '',
    landmark: '',
    city: '',
    zip_code: '',
    state: '',
    country: 'Bangladesh',
    mobile: '',
    alternate_number: '',
    email: '',
    website: '',
    invoice_scheme_id: '1',
    invoice_layout_id: '1',
    sale_invoice_layout_id: '1',
    selling_price_group_id: '',
  });
  const [payments, setPayments] = useState<Record<string, number>>({});
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const {
    pageSize,
    setPageSize,
    page,
    setPage,
    hiddenCols,
    toggleColumn,
    isColVisible,
    paginateRows,
  } = useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-locations'],
    queryFn: () =>
      apiRequest<{
        locations: LocationRow[];
        invoice_schemes: SelectOption[];
        invoice_layouts: SelectOption[];
        selling_price_groups: SelectOption[];
      }>('/settings/locations'),
  });

  const toggleActiveMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/settings/locations?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-locations'] });
    },
    onError: (e) => setActionError(e instanceof Error ? e.message : 'Action failed.'),
  });

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setForm({
      name: '',
      location_id: '',
      landmark: '',
      city: '',
      zip_code: '',
      state: '',
      country: 'Bangladesh',
      mobile: '',
      alternate_number: '',
      email: '',
      website: '',
      invoice_scheme_id: String(data?.invoice_schemes?.[0]?.id ?? 1),
      invoice_layout_id: String(data?.invoice_layouts?.[0]?.id ?? 1),
      sale_invoice_layout_id: String(data?.invoice_layouts?.[0]?.id ?? 1),
      selling_price_group_id: '',
    });
    const defaultPay: Record<string, number> = {};
    PAYMENT_OPTIONS.forEach(([k]) => {
      defaultPay[k] = 1;
    });
    setPayments(defaultPay);
    setCustomFields({});
    setModalOpen(true);
  };

  const openEdit = (loc: LocationRow) => {
    setEditing(loc);
    setFormError(null);
    setForm({
      name: loc.name ?? '',
      location_id: loc.location_id ?? '',
      landmark: loc.landmark ?? '',
      city: loc.city ?? '',
      zip_code: loc.zip_code ?? '',
      state: loc.state ?? '',
      country: loc.country ?? 'Bangladesh',
      mobile: loc.mobile ?? '',
      alternate_number: loc.alternate_number ?? '',
      email: loc.email ?? '',
      website: loc.website ?? '',
      invoice_scheme_id: String(loc.invoice_scheme_id ?? 1),
      invoice_layout_id: String(loc.invoice_layout_id ?? 1),
      sale_invoice_layout_id: String(loc.sale_invoice_layout_id ?? 1),
      selling_price_group_id: loc.selling_price_group_id ? String(loc.selling_price_group_id) : '',
    });
    setPayments(loc.default_payment_accounts ?? {});
    setCustomFields(loc.custom_fields_json ?? {});
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await apiRequest(editing ? `/settings/locations?id=${editing.id}` : '/settings/locations', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({
          ...form,
          invoice_scheme_id: Number(form.invoice_scheme_id),
          invoice_layout_id: Number(form.invoice_layout_id),
          sale_invoice_layout_id: Number(form.sale_invoice_layout_id),
          selling_price_group_id: form.selling_price_group_id
            ? Number(form.selling_price_group_id)
            : null,
          default_payment_accounts: payments,
          custom_fields: customFields,
        }),
      });
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['admin-locations'] });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save location.');
    } finally {
      setSaving(false);
    }
  };

  const allLocations = data?.locations ?? [];
  const totalCount = allLocations.length;
  const activeCount = allLocations.filter((l) => Boolean(l.is_active)).length;
  const inactiveCount = totalCount - activeCount;
  const priceGroupLinkedCount = allLocations.filter((l) => Boolean(l.selling_price_group_id)).length;

  const filteredLocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allLocations.filter((l) => {
      if (statusFilter === 'active' && !l.is_active) return false;
      if (statusFilter === 'inactive' && l.is_active) return false;
      if (!q) return true;
      return `${l.name} ${l.location_id} ${l.landmark ?? ''} ${l.city ?? ''} ${l.state ?? ''} ${l.mobile ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [allLocations, search, statusFilter]);

  const paginatedLocations = paginateRows(filteredLocations);

  const columns = [
    { key: 'name', label: isBn ? 'শাখার নাম' : 'Location Name' },
    { key: 'location_id', label: 'Location ID' },
    { key: 'landmark', label: isBn ? 'এলাকার পরিচিত স্থান' : 'Landmark' },
    { key: 'city_state', label: isBn ? 'শহর / জেলা' : 'City / State' },
    { key: 'country', label: isBn ? 'দেশ' : 'Country' },
    { key: 'scheme', label: 'Invoice Scheme' },
    { key: 'pos_layout', label: 'POS Layout' },
    { key: 'sale_layout', label: 'Sale Layout' },
    { key: 'status', label: isBn ? 'অবস্থা' : 'Status' },
  ];

  const schemeOptions = (data?.invoice_schemes ?? [{ id: 1, name: 'Default' }]).map((o) => ({
    value: String(o.id),
    label: o.name,
  }));

  const layoutOptions = (data?.invoice_layouts ?? [{ id: 1, name: 'Default' }]).map((o) => ({
    value: String(o.id),
    label: o.name,
  }));

  const priceGroupOptions = [
    { value: '', label: isBn ? 'বাছাই করুন (ঐচ্ছিক)' : 'None (Default Selling Price)' },
    ...(data?.selling_price_groups ?? []).map((o) => ({
      value: String(o.id),
      label: o.name,
    })),
  ];

  const enabledPaymentsCount = PAYMENT_OPTIONS.filter(([k]) => Boolean(payments[k])).length;

  const toggleAllPayments = (enable: boolean) => {
    const next: Record<string, number> = {};
    PAYMENT_OPTIONS.forEach(([k]) => {
      next[k] = enable ? 1 : 0;
    });
    setPayments(next);
  };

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
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn ? 'ব্যবসার শাখা (Business Locations)' : 'Business Locations'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'ব্যবসার সব শাখা, ইনভয়েস স্কিম, প্রিন্ট লেআউট এবং পেমেন্ট অপশন পরিচালনা করুন'
                : 'Manage business branches, invoice schemes, print layouts, and payment accounts'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition cursor-pointer"
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
        >
          <Plus className="w-4 h-4" />
          {isBn ? 'নতুন শাখা যোগ করুন' : 'Add Business Location'}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'মোট শাখা' : 'Total Locations'}
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{totalCount}</div>
          </div>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Building2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'সক্রিয় শাখা' : 'Active Branches'}
            </div>
            <div className="text-xl font-bold text-emerald-600 mt-0.5">{activeCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'নিষ্ক্রিয় শাখা' : 'Inactive Branches'}
            </div>
            <div className="text-xl font-bold text-slate-700 mt-0.5">{inactiveCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-slate-500/10 text-slate-600 flex items-center justify-center shrink-0">
            <XCircle className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'প্রাইস গ্রুপ যুক্ত' : 'Price Groups Linked'}
            </div>
            <div className="text-xl font-bold text-indigo-600 mt-0.5">{priceGroupLinkedCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <Tag className="w-4 h-4" />
          </div>
        </div>
      </div>

      {actionError && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4">
        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-500/12 pb-3">
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-500/8 p-1">
            {[
              { key: 'all' as const, label: isBn ? `সব (${totalCount})` : `All (${totalCount})` },
              {
                key: 'active' as const,
                label: isBn ? `সক্রিয় (${activeCount})` : `Active (${activeCount})`,
              },
              {
                key: 'inactive' as const,
                label: isBn ? `নিষ্ক্রিয় (${inactiveCount})` : `Inactive (${inactiveCount})`,
              },
            ].map((pill) => {
              const active = statusFilter === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(pill.key);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    active ? 'shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--ss-accent)',
                          color: 'var(--ss-sidebar-active-text)',
                        }
                      : undefined
                  }
                >
                  {pill.label}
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
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
          columns={columns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          searchPlaceholder={
            isBn ? 'শাখার নাম, Location ID বা শহর খুঁজুন...' : 'Search name, ID, landmark or city...'
          }
          exportConfig={{
            filename: 'business-locations',
            title: 'Business Locations',
            headers: [
              'Name',
              'Location ID',
              'Landmark',
              'City / State',
              'Country',
              'Invoice Scheme',
              'POS Layout',
              'Sale Layout',
              'Status',
            ],
            rows: filteredLocations.map((l) => [
              l.name,
              l.location_id,
              l.landmark ?? '-',
              `${l.city ?? '-'} / ${l.state ?? '-'}`,
              l.country,
              l.invoice_scheme_name ?? 'Default',
              l.invoice_layout_pos_name ?? 'Default',
              l.invoice_layout_sale_name ?? 'Default',
              l.is_active ? 'Active' : 'Inactive',
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-500/15 bg-slate-500/8 text-slate-600 uppercase tracking-wider text-[10px]">
                {isColVisible('name') && <th className="py-3 px-3.5 font-semibold">{isBn ? 'নাম' : 'Name'}</th>}
                {isColVisible('location_id') && <th className="py-3 px-3 font-semibold">Location ID</th>}
                {isColVisible('landmark') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'এলাকার পরিচিত স্থান' : 'Landmark'}</th>
                )}
                {isColVisible('city_state') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'শহর / জেলা' : 'City / State'}</th>
                )}
                {isColVisible('country') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'দেশ' : 'Country'}</th>
                )}
                {isColVisible('scheme') && <th className="py-3 px-3 font-semibold">Invoice Scheme</th>}
                {isColVisible('pos_layout') && <th className="py-3 px-3 font-semibold">POS Layout</th>}
                {isColVisible('sale_layout') && <th className="py-3 px-3 font-semibold">Sale Layout</th>}
                {isColVisible('status') && <th className="py-3 px-3 font-semibold">{isBn ? 'অবস্থা' : 'Status'}</th>}
                <th className="py-3 px-3.5 font-semibold text-right no-print">
                  {isBn ? 'অ্যাকশন' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-500">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isBn ? 'লোড হচ্ছে...' : 'Loading business locations...'}</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedLocations.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-500">
                    {isBn ? 'কোনো শাখা পাওয়া যায়নি।' : 'No business locations found.'}
                  </td>
                </tr>
              ) : (
                paginatedLocations.map((loc) => {
                  const initial = (loc.name || 'L').trim().charAt(0).toUpperCase();
                  return (
                    <tr key={loc.id} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('name') && (
                        <td className="py-3 px-3.5">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
                              style={{
                                backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
                                color: 'var(--ss-accent)',
                              }}
                            >
                              {initial}
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">{loc.name}</div>
                              {(loc.mobile || loc.email) && (
                                <div className="text-[11px] text-slate-500 flex items-center gap-2 truncate">
                                  {loc.mobile && (
                                    <span className="inline-flex items-center gap-0.5">
                                      <Phone className="w-2.5 h-2.5" />
                                      {loc.mobile}
                                    </span>
                                  )}
                                  {loc.email && (
                                    <span className="inline-flex items-center gap-0.5">
                                      <Mail className="w-2.5 h-2.5" />
                                      {loc.email}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      )}

                      {isColVisible('location_id') && (
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-700 font-mono text-[11px] font-semibold">
                            {loc.location_id}
                          </span>
                        </td>
                      )}

                      {isColVisible('landmark') && (
                        <td className="py-3 px-3 max-w-[200px] truncate text-slate-600" title={loc.landmark ?? ''}>
                          {loc.landmark || '—'}
                        </td>
                      )}

                      {isColVisible('city_state') && (
                        <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                          <span>
                            {loc.city || '—'} / {loc.state || '—'}
                          </span>
                          {loc.zip_code && (
                            <span className="ml-1.5 text-[10px] text-slate-400">({loc.zip_code})</span>
                          )}
                        </td>
                      )}

                      {isColVisible('country') && (
                        <td className="py-3 px-3 text-slate-600">{loc.country}</td>
                      )}

                      {isColVisible('scheme') && (
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-700 text-[11px] font-medium">
                            {loc.invoice_scheme_name ?? 'Default'}
                          </span>
                        </td>
                      )}

                      {isColVisible('pos_layout') && (
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 text-[11px] font-medium">
                            {loc.invoice_layout_pos_name ?? 'Default'}
                          </span>
                        </td>
                      )}

                      {isColVisible('sale_layout') && (
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-violet-500/10 text-violet-700 text-[11px] font-medium">
                            {loc.invoice_layout_sale_name ?? 'Default'}
                          </span>
                        </td>
                      )}

                      {isColVisible('status') && (
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              loc.is_active
                                ? 'bg-emerald-500/12 text-emerald-700'
                                : 'bg-slate-500/12 text-slate-600'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                loc.is_active ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                            />
                            {loc.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                      )}

                      <td className="py-3 px-3.5 text-right no-print">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(loc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-medium transition cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            {isBn ? 'এডিট' : 'Edit'}
                          </button>
                          <Link
                            to={`/business-location/${loc.id}/settings`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-500/10 text-slate-700 hover:bg-slate-500/20 font-medium transition"
                          >
                            <Settings className="w-3 h-3" />
                            {isBn ? 'সেটিংস' : 'Settings'}
                          </Link>
                          <button
                            type="button"
                            disabled={toggleActiveMut.isPending}
                            onClick={() => toggleActiveMut.mutate(loc.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium transition cursor-pointer disabled:opacity-50 ${
                              loc.is_active
                                ? 'bg-amber-500/12 text-amber-700 hover:bg-amber-500/20'
                                : 'bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20'
                            }`}
                          >
                            <Power className="w-3 h-3" />
                            {loc.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <DataTablePagination
          total={filteredLocations.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Add / Edit Location Modal */}
      <Modal
        open={modalOpen}
        title={
          editing
            ? `${isBn ? 'শাখা এডিট' : 'Edit Location'} (${editing.location_id})`
            : isBn
              ? 'নতুন ব্যবসার শাখা যোগ করুন'
              : 'Add New Business Location'
        }
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
          {formError && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Section 1: Basic & Address Info */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <Building2 className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
              <span>{isBn ? 'শাখার বিবরণ ও ঠিকানা' : 'Branch Information & Address'}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <InputField
                label={isBn ? 'শাখার নাম *' : 'Location Name *'}
                value={form.name}
                onChange={(v) => setForm((p) => ({ ...p, name: v }))}
                required
              />
              <InputField
                label="Location ID"
                value={form.location_id}
                onChange={(v) => setForm((p) => ({ ...p, location_id: v }))}
                placeholder="Auto (e.g. BL0002)"
              />
              <InputField
                label={isBn ? 'এলাকার পরিচিত স্থান' : 'Landmark'}
                value={form.landmark}
                onChange={(v) => setForm((p) => ({ ...p, landmark: v }))}
              />
              <InputField
                label={isBn ? 'শহর *' : 'City *'}
                value={form.city}
                onChange={(v) => setForm((p) => ({ ...p, city: v }))}
                required
              />
              <InputField
                label="Zip Code *"
                value={form.zip_code}
                onChange={(v) => setForm((p) => ({ ...p, zip_code: v }))}
                required
              />
              <InputField
                label={isBn ? 'জেলা / বিভাগ *' : 'State / District *'}
                value={form.state}
                onChange={(v) => setForm((p) => ({ ...p, state: v }))}
                required
              />
              <InputField
                label={isBn ? 'দেশ *' : 'Country *'}
                value={form.country}
                onChange={(v) => setForm((p) => ({ ...p, country: v }))}
                required
              />
              <InputField
                label={isBn ? 'মোবাইল' : 'Mobile'}
                value={form.mobile}
                onChange={(v) => setForm((p) => ({ ...p, mobile: v }))}
              />
              <InputField
                label={isBn ? 'অন্য ফোন নম্বর' : 'Alternate Phone'}
                value={form.alternate_number}
                onChange={(v) => setForm((p) => ({ ...p, alternate_number: v }))}
              />
              <InputField
                label={isBn ? 'ইমেইল' : 'Email'}
                type="email"
                value={form.email}
                onChange={(v) => setForm((p) => ({ ...p, email: v }))}
              />
              <div className="md:col-span-2">
                <InputField
                  label="Website"
                  value={form.website}
                  onChange={(v) => setForm((p) => ({ ...p, website: v }))}
                  placeholder="https://"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Invoice & Pricing */}
          <div className="space-y-3 pt-4 border-t border-slate-500/15">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <FileText className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
              <span>{isBn ? 'ইনভয়েস এবং প্রাইসিং কনফিগারেশন' : 'Invoice & Pricing Settings'}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Invoice scheme *
                </label>
                <SelectField
                  value={form.invoice_scheme_id}
                  onChange={(v) => setForm((p) => ({ ...p, invoice_scheme_id: v }))}
                  options={schemeOptions}
                  searchable={false}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Invoice layout for POS *
                </label>
                <SelectField
                  value={form.invoice_layout_id}
                  onChange={(v) => setForm((p) => ({ ...p, invoice_layout_id: v }))}
                  options={layoutOptions}
                  searchable={false}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Invoice layout for sale *
                </label>
                <SelectField
                  value={form.sale_invoice_layout_id}
                  onChange={(v) => setForm((p) => ({ ...p, sale_invoice_layout_id: v }))}
                  options={layoutOptions}
                  searchable={false}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Default Selling Price Group
                </label>
                <SelectField
                  value={form.selling_price_group_id}
                  onChange={(v) => setForm((p) => ({ ...p, selling_price_group_id: v }))}
                  options={priceGroupOptions}
                  searchable={false}
                />
              </div>
            </div>
          </div>

          {/* Section 3: Custom fields 1-4 */}
          <div className="space-y-3 pt-4 border-t border-slate-500/15">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <Sparkles className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
              <span>{isBn ? 'কাস্টম ফিল্ডসমূহ' : 'Custom Fields'}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {['1', '2', '3', '4'].map((num) => (
                <InputField
                  key={num}
                  label={`Custom field ${num}`}
                  value={customFields[`custom_field_${num}`] ?? ''}
                  onChange={(v) =>
                    setCustomFields((p) => ({ ...p, [`custom_field_${num}`]: v }))
                  }
                />
              ))}
            </div>
          </div>

          {/* Section 4: 12 Payment Options */}
          <div className="space-y-3 pt-4 border-t border-slate-500/15">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <CreditCard className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
                <span>
                  {isBn
                    ? `পেমেন্ট মাধ্যমসমূহ (${enabledPaymentsCount}/${PAYMENT_OPTIONS.length} সক্রিয়)`
                    : `Payment Options (${enabledPaymentsCount}/${PAYMENT_OPTIONS.length} enabled)`}
                </span>
              </div>
              <div className="inline-flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => toggleAllPayments(true)}
                  className="font-semibold text-sky-700 hover:underline cursor-pointer"
                >
                  {isBn ? 'সব চালু করুন' : 'Enable All'}
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => toggleAllPayments(false)}
                  className="font-semibold text-slate-500 hover:underline cursor-pointer"
                >
                  {isBn ? 'সব বন্ধ করুন' : 'Disable All'}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {PAYMENT_OPTIONS.map(([key, bnLabel, enLabel]) => {
                const checked = Boolean(payments[key]);
                return (
                  <label
                    key={key}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs cursor-pointer transition ${
                      checked
                        ? 'border-sky-500/40 bg-sky-500/8 text-slate-900 font-semibold'
                        : 'border-slate-500/15 bg-slate-500/4 text-slate-600 hover:bg-slate-500/8'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setPayments((p) => ({ ...p, [key]: e.target.checked ? 1 : 0 }))
                      }
                      className="rounded border-slate-300 accent-sky-600"
                    />
                    <span className="truncate">{isBn ? bnLabel : enLabel}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Close'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সংরক্ষণ করুন' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function InputField({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-[11px] font-semibold text-slate-600 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        className="w-full px-3 py-2 text-xs border border-slate-500/20 rounded-xl bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
      />
    </div>
  );
}
