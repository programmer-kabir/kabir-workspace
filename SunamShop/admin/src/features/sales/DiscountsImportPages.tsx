import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  FileSpreadsheet,
  Filter,
  Layers,
  Loader2,
  Pencil,
  Percent,
  Plus,
  PowerOff,
  RefreshCw,
  RotateCcw,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDDateTime, formatBDT } from '../../lib/formatters';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { CsvImportPanel } from '../../components/ui/CsvImportPanel';
import { SelectField } from '../../components/ui/SelectField';

interface DiscountRow {
  id: number;
  name: string;
  product_ids: number[];
  product_names: string[];
  brand_id: number | null;
  brand_name: string | null;
  category_id: number | null;
  category_name: string | null;
  location_id: number | null;
  location_name: string | null;
  priority: number;
  discount_type: 'fixed' | 'percentage';
  discount_amount: string;
  starts_at: string | null;
  ends_at: string | null;
  is_active: number;
  spg: string | null;
  applicable_in_cg: number;
}

export function DiscountsListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const qc = useQueryClient();

  const [showFilter, setShowFilter] = useState(false);
  const [filterLocation, setFilterLocation] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterType, setFilterType] = useState('');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [productIds, setProductIds] = useState<number[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [brandId, setBrandId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [locationId, setLocationId] = useState<string>(() => String(locations[0]?.id ?? '1'));
  const [priority, setPriority] = useState('0');
  const [discType, setDiscType] = useState<'fixed' | 'percentage'>('percentage');
  const [discAmt, setDiscAmt] = useState('0');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [spg, setSpg] = useState('all');
  const [applyCg, setApplyCg] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-discounts'],
    queryFn: () => apiRequest<{ discounts: DiscountRow[] }>('/sales/discounts'),
  });
  const { data: prodRes } = useQuery({
    queryKey: ['admin-disc-products'],
    queryFn: () => apiRequest<{ products: { id: number; name: string; sku: string }[] }>('/products/list'),
  });
  const { data: brandRes } = useQuery({
    queryKey: ['admin-brands'],
    queryFn: () => apiRequest<{ brands: { id: number; name: string }[] }>('/products/brands'),
  });
  const { data: catRes } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => apiRequest<{ categories: { id: number; name: string }[] }>('/products/categories'),
  });
  const { data: spgRes } = useQuery({
    queryKey: ['admin-price-groups'],
    queryFn: () => apiRequest<{ price_groups: { id: number; name: string }[] }>('/products/price-groups'),
  });

  const allRows = data?.discounts ?? [];

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((d) => {
      if (filterLocation && String(d.location_id ?? '') !== filterLocation) return false;
      if (filterStatus === 'active' && !d.is_active) return false;
      if (filterStatus === 'inactive' && d.is_active) return false;
      if (filterType && d.discount_type !== filterType) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        (d.brand_name ?? '').toLowerCase().includes(q) ||
        (d.category_name ?? '').toLowerCase().includes(q) ||
        (d.location_name ?? '').toLowerCase().includes(q) ||
        (d.product_names ?? []).some((pn) => pn.toLowerCase().includes(q))
      );
    });
  }, [allRows, filterLocation, filterStatus, filterType, search]);

  const summary = useMemo(() => {
    const total = allRows.length;
    const active = allRows.filter((d) => Boolean(d.is_active)).length;
    const pct = allRows.filter((d) => d.discount_type === 'percentage').length;
    const fixed = allRows.filter((d) => d.discount_type === 'fixed').length;
    return { total, active, pct, fixed };
  }, [allRows]);

  const activeFilterCount = [filterLocation, filterStatus, filterType].filter(Boolean).length;

  const filteredModalProducts = useMemo(() => {
    const list = prodRes?.products ?? [];
    const q = productSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) => p.name.toLowerCase().includes(q) || (p.sku ?? '').toLowerCase().includes(q)
    );
  }, [prodRes?.products, productSearch]);

  const discountColumns = [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'name', label: isBn ? 'ডিসকাউন্ট নাম' : 'Name' },
    { key: 'starts_at', label: isBn ? 'শুরুর সময়' : 'Starts At' },
    { key: 'ends_at', label: isBn ? 'শেষ সময়' : 'Ends At' },
    { key: 'amount', label: isBn ? 'ছাড়ের পরিমাণ' : 'Discount Amount' },
    { key: 'priority', label: isBn ? 'অগ্রাধিকার' : 'Priority' },
    { key: 'scope', label: isBn ? 'ব্র্যান্ড / ক্যাটাগরি / পণ্য' : 'Brand / Category / Products' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'status', label: isBn ? 'অবস্থা' : 'Status' },
  ];

  const openNew = () => {
    setEditId(null);
    setName('');
    setProductIds([]);
    setProductSearch('');
    setBrandId('');
    setCategoryId('');
    setLocationId(String(locations[0]?.id ?? '1'));
    setPriority('0');
    setDiscType('percentage');
    setDiscAmt('0');
    setStartsAt('');
    setEndsAt('');
    setSpg('all');
    setApplyCg(false);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (d: DiscountRow) => {
    setEditId(d.id);
    setName(d.name);
    setProductIds(d.product_ids ?? []);
    setProductSearch('');
    setBrandId(d.brand_id ? String(d.brand_id) : '');
    setCategoryId(d.category_id ? String(d.category_id) : '');
    setLocationId(d.location_id ? String(d.location_id) : String(locations[0]?.id ?? '1'));
    setPriority(String(d.priority));
    setDiscType(d.discount_type);
    setDiscAmt(String(Number(d.discount_amount)));
    setStartsAt(d.starts_at ? d.starts_at.slice(0, 16).replace(' ', 'T') : '');
    setEndsAt(d.ends_at ? d.ends_at.slice(0, 16).replace(' ', 'T') : '');
    setSpg(d.spg ?? 'all');
    setApplyCg(Boolean(d.applicable_in_cg));
    setIsActive(Boolean(d.is_active));
    setModalOpen(true);
  };

  const toggleProductId = (pid: number) => {
    setProductIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        name,
        product_ids: productIds,
        brand_id: brandId ? Number(brandId) : null,
        category_id: categoryId ? Number(categoryId) : null,
        location_id: Number(locationId),
        priority: Number(priority || 0),
        discount_type: discType,
        discount_amount: Number(discAmt || 0),
        starts_at: startsAt || null,
        ends_at: endsAt || null,
        spg,
        applicable_in_cg: applyCg,
        is_active: isActive,
      };
      if (editId) {
        await apiRequest(`/sales/discounts?id=${editId}`, { method: 'PUT', body: JSON.stringify(body) });
      } else {
        await apiRequest('/sales/discounts', { method: 'POST', body: JSON.stringify(body) });
      }
      setModalOpen(false);
      await qc.invalidateQueries({ queryKey: ['admin-discounts'] });
    } finally {
      setSaving(false);
    }
  };

  const handleBulkDeactivate = async () => {
    if (selectedIds.length === 0) return;
    await apiRequest('/sales/discounts', {
      method: 'POST',
      body: JSON.stringify({ action: 'deactivate_selected', ids: selectedIds }),
    });
    setSelectedIds([]);
    await qc.invalidateQueries({ queryKey: ['admin-discounts'] });
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm(isBn ? 'ডিসকাউন্টটি ডিলিট করবেন?' : 'Delete this discount rule?')) return;
    await apiRequest(`/sales/discounts?id=${id}`, { method: 'DELETE' });
    await qc.invalidateQueries({ queryKey: ['admin-discounts'] });
  };

  const paginatedRows = paginateRows(filteredRows);

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-600 border border-violet-500/20 flex items-center justify-center shrink-0">
            <Percent className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isBn ? 'ডিসকাউন্ট রুলস (Discounts)' : 'Discounts'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-violet-500/12 text-violet-700 text-[11px] font-semibold ss-num">
                {filteredRows.length}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'পণ্য, ব্র্যান্ড, ক্যাটাগরি ও শাখাভিত্তিক স্বয়ংক্রিয় ছাড় পরিচালনা করুন'
                : 'Configure automated product, brand, category & branch promotional discounts'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => void handleBulkDeactivate()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 text-amber-700 border border-amber-500/25 hover:bg-amber-500/25 text-xs font-semibold transition-colors cursor-pointer"
            >
              <PowerOff className="w-3.5 h-3.5" />
              <span>
                {isBn ? `নিষ্ক্রিয় করুন (${selectedIds.length})` : `Deactivate (${selectedIds.length})`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowFilter((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              showFilter || activeFilterCount > 0
                ? 'border-blue-500/40 bg-blue-500/10 text-blue-600'
                : 'border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{isBn ? 'ফিল্টার' : 'Filters'}</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] ss-num">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={openNew}
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? 'নতুন ডিসকাউন্ট' : 'Add Discount'}</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট রুলস' : 'Total Rules'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.total}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-violet-500/12 text-violet-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সক্রিয় অফার' : 'Active Discounts'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">{summary.active}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'শতকরা (%) ছাড়' : 'Percentage Rules'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-sky-600">{summary.pct}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <Percent className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'নির্দিষ্ট (৳) ছাড়' : 'Fixed Amount Rules'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-amber-600">{summary.fixed}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Tag className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Collapsible Filter Panel */}
      {showFilter && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-end">
          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'ব্যবসার শাখা' : 'Business Location'}
            </label>
            <SelectField
              value={filterLocation}
              onChange={(val) => {
                setFilterLocation(val);
                setPage(1);
              }}
              options={[
                { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                ...locations.map((l) => ({ value: String(l.id), label: l.name })),
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'অবস্থা' : 'Status'}
            </label>
            <SelectField
              value={filterStatus}
              onChange={(val) => {
                setFilterStatus(val);
                setPage(1);
              }}
              searchable={false}
              options={[
                { value: '', label: isBn ? 'সব অবস্থা' : 'All Status' },
                { value: 'active', label: isBn ? 'সক্রিয় (Active)' : 'Active' },
                { value: 'inactive', label: isBn ? 'নিষ্ক্রিয় (Inactive)' : 'Inactive' },
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'ছাড়ের ধরন' : 'Discount Type'}
            </label>
            <SelectField
              value={filterType}
              onChange={(val) => {
                setFilterType(val);
                setPage(1);
              }}
              searchable={false}
              options={[
                { value: '', label: isBn ? 'সব ধরন' : 'All Types' },
                { value: 'percentage', label: isBn ? 'শতকরা (%)' : 'Percentage (%)' },
                { value: 'fixed', label: isBn ? 'নির্দিষ্ট (৳)' : 'Fixed (৳)' },
              ]}
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={activeFilterCount === 0}
              onClick={() => {
                setFilterLocation('');
                setFilterStatus('');
                setFilterType('');
                setPage(1);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 disabled:opacity-40 font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isBn ? 'ফিল্টার রিসেট' : 'Reset Filters'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={discountColumns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          exportConfig={{
            filename: 'discounts',
            title: isBn ? 'ডিসকাউন্ট রুলস' : 'Discounts',
            headers: [
              isBn ? 'নাম' : 'Name',
              'Starts At',
              'Ends At',
              isBn ? 'পরিমাণ' : 'Amount',
              'Priority',
              isBn ? 'ব্র্যান্ড' : 'Brand',
              isBn ? 'ক্যাটাগরি' : 'Category',
              isBn ? 'শাখা' : 'Location',
              isBn ? 'অবস্থা' : 'Status',
            ],
            rows: filteredRows.map((d) => [
              d.name,
              d.starts_at ? formatBDDateTime(d.starts_at).full : '-',
              d.ends_at ? formatBDDateTime(d.ends_at).full : '-',
              `${Number(d.discount_amount)}${d.discount_type === 'percentage' ? '%' : ' BDT'}`,
              d.priority,
              d.brand_name ?? '-',
              d.category_name ?? '-',
              d.location_name ?? '-',
              d.is_active ? 'Active' : 'Inactive',
            ]),
          }}
        />

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                <th className="py-3 px-3 w-9 no-print">
                  <input
                    type="checkbox"
                    checked={filteredRows.length > 0 && selectedIds.length === filteredRows.length}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? filteredRows.map((r) => r.id) : [])
                    }
                  />
                </th>
                {isColVisible('actions') && (
                  <th className="py-3 px-3.5 font-bold no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                )}
                {isColVisible('name') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'ডিসকাউন্ট নাম' : 'Name'}</th>
                )}
                {isColVisible('starts_at') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'শুরুর সময়' : 'Starts At'}</th>
                )}
                {isColVisible('ends_at') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'শেষ সময়' : 'Ends At'}</th>
                )}
                {isColVisible('amount') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'ছাড়ের পরিমাণ' : 'Discount'}</th>
                )}
                {isColVisible('priority') && (
                  <th className="py-3 px-3.5 font-bold text-center">{isBn ? 'অগ্রাধিকার' : 'Priority'}</th>
                )}
                {isColVisible('scope') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'প্রযোজ্য ক্ষেত্র' : 'Applies To'}</th>
                )}
                {isColVisible('location') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
                )}
                {isColVisible('status') && (
                  <th className="py-3 px-3.5 font-bold">{isBn ? 'অবস্থা' : 'Status'}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center opacity-55">
                    {isBn ? 'লোড হচ্ছে...' : 'Loading discounts...'}
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো ডিসকাউন্ট রুল পাওয়া যায়নি।' : 'No discount rules found.'}
                  </td>
                </tr>
              ) : (
                paginatedRows.map((d) => {
                  const startDt = d.starts_at ? formatBDDateTime(d.starts_at) : null;
                  const endDt = d.ends_at ? formatBDDateTime(d.ends_at) : null;
                  return (
                    <tr
                      key={d.id}
                      className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                    >
                      <td className="py-3 px-3 no-print">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(d.id)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(d.id) ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                            )
                          }
                        />
                      </td>

                      {isColVisible('actions') && (
                        <td className="py-3 px-3.5 no-print whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEdit(d)}
                              className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 transition-colors cursor-pointer"
                              title={isBn ? 'এডিট' : 'Edit'}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(d.id)}
                              className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                              title={isBn ? 'ডিলিট' : 'Delete'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}

                      {isColVisible('name') && (
                        <td className="py-3 px-3.5">
                          <div className="font-semibold">{d.name}</div>
                          {d.applicable_in_cg ? (
                            <span className="inline-flex mt-0.5 px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 text-[10px] font-medium">
                              {isBn ? 'কাস্টমার গ্রুপ সহ' : 'Incl. Customer Groups'}
                            </span>
                          ) : null}
                        </td>
                      )}

                      {isColVisible('starts_at') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          {startDt ? (
                            <>
                              <div className="font-semibold ss-num">{startDt.date}</div>
                              <div className="text-[11px] opacity-55 ss-num">{startDt.time}</div>
                            </>
                          ) : (
                            <span className="opacity-45">—</span>
                          )}
                        </td>
                      )}

                      {isColVisible('ends_at') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          {endDt ? (
                            <>
                              <div className="font-semibold ss-num">{endDt.date}</div>
                              <div className="text-[11px] opacity-55 ss-num">{endDt.time}</div>
                            </>
                          ) : (
                            <span className="opacity-45">—</span>
                          )}
                        </td>
                      )}

                      {isColVisible('amount') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-lg border font-bold ss-num ${
                              d.discount_type === 'percentage'
                                ? 'bg-violet-500/12 text-violet-700 border-violet-500/20'
                                : 'bg-amber-500/12 text-amber-700 border-amber-500/20'
                            }`}
                          >
                            {d.discount_type === 'percentage'
                              ? `${Number(d.discount_amount)}%`
                              : formatBDT(Number(d.discount_amount))}
                          </span>
                        </td>
                      )}

                      {isColVisible('priority') && (
                        <td className="py-3 px-3.5 text-center">
                          <span className="inline-flex items-center justify-center min-w-7 px-2 py-0.5 rounded-md bg-slate-500/10 font-bold ss-num">
                            {d.priority}
                          </span>
                        </td>
                      )}

                      {isColVisible('scope') && (
                        <td className="py-3 px-3.5">
                          <div className="flex flex-wrap items-center gap-1 max-w-[260px]">
                            {d.brand_name && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 text-[11px] font-medium">
                                {isBn ? 'ব্র্যান্ড:' : 'Brand:'} {d.brand_name}
                              </span>
                            )}
                            {d.category_name && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-700 text-[11px] font-medium">
                                {d.category_name}
                              </span>
                            )}
                            {d.product_names && d.product_names.length > 0 && (
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/10 text-[11px] font-medium truncate max-w-[240px]"
                                title={d.product_names.join(', ')}
                              >
                                {d.product_names.length === 1
                                  ? d.product_names[0]
                                  : `${d.product_names[0]} (+${d.product_names.length - 1})`}
                              </span>
                            )}
                            {!d.brand_name &&
                              !d.category_name &&
                              (!d.product_names || d.product_names.length === 0) && (
                                <span className="opacity-45">{isBn ? 'সকল পণ্য' : 'All Products'}</span>
                              )}
                          </div>
                        </td>
                      )}

                      {isColVisible('location') && (
                        <td className="py-3 px-3.5 whitespace-nowrap opacity-80">
                          {d.location_name ?? '—'}
                        </td>
                      )}

                      {isColVisible('status') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
                              d.is_active
                                ? 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20'
                                : 'bg-slate-500/10 opacity-65 border-slate-500/20'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                d.is_active ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                            />
                            <span>
                              {d.is_active
                                ? isBn
                                  ? 'সক্রিয়'
                                  : 'Active'
                                : isBn
                                  ? 'নিষ্ক্রিয়'
                                  : 'Inactive'}
                            </span>
                          </span>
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
          total={filteredRows.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Add / Edit Discount Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editId
            ? isBn
              ? 'ডিসকাউন্ট এডিট করুন'
              : 'Edit Discount'
            : isBn
              ? 'নতুন ডিসকাউন্ট যোগ করুন'
              : 'Add Discount'
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'নাম *' : 'Discount Name *'}
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isBn ? 'যেমন: উইন্টার সুপার অফার (৫%)' : 'e.g., Winter Super Offer'}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'শাখা *' : 'Location *'}
              </label>
              <SelectField
                value={locationId}
                onChange={setLocationId}
                searchable={false}
                options={locations.map((l) => ({ value: String(l.id), label: l.name }))}
              />
            </div>
          </div>

          {/* Searchable Multi-Product Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold opacity-75">
                {isBn ? 'নির্দিষ্ট পণ্য নির্বাচন (ঐচ্ছিক)' : 'Select Products (Optional)'}
              </label>
              {productIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setProductIds([])}
                  className="text-[11px] text-rose-600 hover:underline font-semibold cursor-pointer"
                >
                  {isBn ? `সব মুছুন (${productIds.length})` : `Clear (${productIds.length})`}
                </button>
              )}
            </div>

            {productIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {productIds.map((pid) => {
                  const found = (prodRes?.products ?? []).find((p) => p.id === pid);
                  return (
                    <span
                      key={pid}
                      style={{
                        backgroundColor: 'var(--ss-sidebar-active-bg)',
                        color: 'var(--ss-sidebar-active-text)',
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium"
                    >
                      <span className="truncate max-w-[180px]">{found?.name ?? `#${pid}`}</span>
                      <button
                        type="button"
                        onClick={() => toggleProductId(pid)}
                        className="opacity-80 hover:opacity-100 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            <div className="rounded-xl border border-slate-500/20 bg-slate-500/5 overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-500/15">
                <Search className="w-3.5 h-3.5 opacity-50 shrink-0" />
                <input
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder={isBn ? 'পণ্যের নাম বা SKU খুঁজুন...' : 'Filter products by name or SKU...'}
                  className="w-full bg-transparent outline-none text-xs"
                />
              </div>
              <div className="max-h-36 overflow-y-auto ss-thin-scroll divide-y divide-slate-500/10">
                {filteredModalProducts.length === 0 ? (
                  <p className="py-4 text-center opacity-50">
                    {isBn ? 'কোনো পণ্য পাওয়া যায়নি' : 'No matching products'}
                  </p>
                ) : (
                  filteredModalProducts.map((p) => {
                    const checked = productIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 hover:bg-slate-500/8 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleProductId(p.id)}
                          />
                          <span className="truncate font-medium">{p.name}</span>
                        </div>
                        <span className="text-[11px] opacity-55 ss-num shrink-0">{p.sku}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ব্র্যান্ড' : 'Brand'}
              </label>
              <SelectField
                value={brandId}
                onChange={setBrandId}
                options={[
                  { value: '', label: isBn ? 'বাছাই করুন' : 'Any Brand' },
                  ...(brandRes?.brands ?? []).map((b) => ({ value: String(b.id), label: b.name })),
                ]}
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ক্যাটাগরি' : 'Category'}
              </label>
              <SelectField
                value={categoryId}
                onChange={setCategoryId}
                options={[
                  { value: '', label: isBn ? 'বাছাই করুন' : 'Any Category' },
                  ...(catRes?.categories ?? []).map((c) => ({ value: String(c.id), label: c.name })),
                ]}
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">Priority</label>
              <input
                type="number"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ছাড়ের ধরন *' : 'Discount Type *'}
              </label>
              <SelectField
                value={discType}
                onChange={(val) => setDiscType(val as 'fixed' | 'percentage')}
                searchable={false}
                options={[
                  { value: 'percentage', label: isBn ? 'শতকরা (%)' : 'Percentage (%)' },
                  { value: 'fixed', label: isBn ? 'নির্দিষ্ট (৳)' : 'Fixed (৳)' },
                ]}
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ডিসকাউন্টের পরিমাণ *' : 'Discount Amount *'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={discAmt}
                onChange={(e) => setDiscAmt(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Group'}
              </label>
              <SelectField
                value={spg}
                onChange={setSpg}
                searchable={false}
                options={[
                  { value: 'all', label: isBn ? 'সব গ্রুপ' : 'All' },
                  { value: 'default', label: isBn ? 'ডিফল্ট বিক্রয়মূল্য' : 'Default Selling Price' },
                  ...(spgRes?.price_groups ?? []).map((pg) => ({
                    value: String(pg.id),
                    label: pg.name,
                  })),
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold opacity-75 mb-1">Starts At</label>
              <input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">Ends At</label>
              <input
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={applyCg}
                onChange={(e) => setApplyCg(e.target.checked)}
              />
              <span>{isBn ? 'কাস্টমার গ্রুপেও প্রযোজ্য' : 'Apply in customer groups'}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>{isBn ? 'সক্রিয় (Is active)' : 'Is active'}</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 font-semibold disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save Rule'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

interface ImportBatchRow {
  import_batch: string;
  import_time: string;
  created_by_name: string;
  invoice_count: number;
  invoices: string;
}

export function ImportSalesPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { data, refetch, isFetching } = useQuery({
    queryKey: ['admin-import-sales-history'],
    queryFn: () => apiRequest<{ imports: ImportBatchRow[] }>('/sales/import'),
  });

  const imports = data?.imports ?? [];
  const totalInvoices = imports.reduce((s, r) => s + Number(r.invoice_count), 0);

  return (
    <div className="space-y-4">
      <CsvImportPanel
        title={isBn ? 'বিক্রয় ইমপোর্ট (Import Sales)' : 'Import Sales'}
        subtitle={
          isBn
            ? 'CSV/Excel ফাইল দিয়ে একসাথে একাধিক বিক্রয় ইনভয়েস আপলোড করুন'
            : 'Bulk upload sales invoices from CSV / Excel spreadsheets'
        }
        endpoint="/sales/import"
        templateFilename="import_sales_template.csv"
        onSuccess={() => void refetch()}
        instructions={[
          { col: 'invoice_no', note: isBn ? 'ঐচ্ছিক ইনভয়েস নং (ফাঁকা থাকলে অটো জেনারেট হবে)' : 'Optional invoice no (auto-generated if empty)' },
          { col: 'customer_name', note: isBn ? 'কাস্টমারের নাম (না মিললে Walk-In Customer)' : 'Customer name (defaults to Walk-In Customer)' },
          { col: 'customer_phone', note: isBn ? 'কাস্টমার মোবাইল নম্বর' : 'Customer mobile number' },
          { col: 'customer_email', note: isBn ? 'ইমেইল' : 'Customer email' },
          { col: 'sale_date', note: isBn ? 'বিক্রয়ের তারিখ (YYYY-MM-DD)' : 'Sale date (YYYY-MM-DD)' },
          { col: 'product_name', note: isBn ? 'পণ্যের নাম' : 'Product name' },
          { col: 'sku', required: true, note: isBn ? 'বাধ্যতামূলক SKU / Sub-SKU কোড' : 'Required SKU / Sub-SKU code' },
          { col: 'quantity', required: true, note: isBn ? 'বাধ্যতামূলক বিক্রয়ের পরিমাণ' : 'Required sold quantity' },
          { col: 'unit_price', note: isBn ? 'একক বিক্রয় মূল্য (ফাঁকা থাকলে ডিফল্ট মূল্য)' : 'Unit price (uses default if blank)' },
          { col: 'item_tax', note: isBn ? 'আইটেম ট্যাক্স' : 'Item tax amount' },
          { col: 'item_discount', note: isBn ? 'আইটেম ডিসকাউন্ট' : 'Item discount' },
          { col: 'item_description', note: isBn ? 'আইটেম নোট/বিবরণ' : 'Item description / note' },
          { col: 'order_total', note: isBn ? 'অর্ডার মোট (রেফারেন্স)' : 'Order total (reference)' },
        ]}
      />

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold">
                  {isBn ? 'ইমপোর্ট ইতিহাস (Imports History)' : 'Imports History'}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-slate-500/10 text-[11px] font-semibold ss-num">
                  {totalInvoices} {isBn ? 'ইনভয়েস' : 'invoices'}
                </span>
              </div>
              <p className="text-[11px] opacity-55">
                {isBn ? 'পূর্ববর্তী বাল্ক সেল আপলোড ব্যাচসমূহ' : 'Previously uploaded sales import batches'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'ইমপোর্ট ব্যাচ' : 'Import Batch'}</th>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'ইমপোর্ট সময়' : 'Import Time'}</th>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'তৈরি করেছেন' : 'Created By'}</th>
                <th className="py-3 px-3.5 font-bold">
                  {isBn ? `ইনভয়েস (${totalInvoices})` : `Invoices (${totalInvoices})`}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {imports.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center opacity-55">
                    {isBn ? 'এখনো কোনো সেল ইমপোর্ট হিস্ট্রি নেই।' : 'No sales import history yet.'}
                  </td>
                </tr>
              ) : (
                imports.map((r) => {
                  const dt = formatBDDateTime(r.import_time);
                  return (
                    <tr
                      key={r.import_batch}
                      className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                    >
                      <td className="py-3 px-3.5 font-bold ss-num">{r.import_batch}</td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="font-semibold ss-num">{dt.date}</div>
                        <div className="text-[11px] opacity-55 ss-num">{dt.time}</div>
                      </td>
                      <td className="py-3 px-3.5">{r.created_by_name}</td>
                      <td className="py-3 px-3.5 opacity-85">{r.invoices}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
