import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api';
import { useAuth } from '../../../lib/auth-context';
import { useDataTableState } from '../../../components/ui/DataTableToolbar';
import { DiscountFormModal } from './DiscountFormModal';
import { DiscountsFilterAndKpis } from './DiscountsFilterAndKpis';
import { DiscountsTableSection } from './DiscountsTableSection';
import type { DiscountProductItem, DiscountRow } from './discountsImportTypes';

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
    queryFn: () => apiRequest<{ products: DiscountProductItem[] }>('/products/list'),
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
    setProductIds((prev) => (prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]));
  };

  const handleSave = async (e: FormEvent) => {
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
      <DiscountsFilterAndKpis
        isBn={isBn}
        filteredCount={filteredRows.length}
        selectedCount={selectedIds.length}
        showFilter={showFilter}
        setShowFilter={setShowFilter}
        activeFilterCount={activeFilterCount}
        summary={summary}
        filterLocation={filterLocation}
        setFilterLocation={setFilterLocation}
        filterStatus={filterStatus}
        setFilterStatus={setFilterStatus}
        filterType={filterType}
        setFilterType={setFilterType}
        locations={locations}
        onResetPage={() => setPage(1)}
        onBulkDeactivate={handleBulkDeactivate}
        onOpenNew={openNew}
      />

      <DiscountsTableSection
        isBn={isBn}
        isLoading={isLoading}
        filteredRows={filteredRows}
        paginatedRows={paginatedRows}
        selectedIds={selectedIds}
        setSelectedIds={setSelectedIds}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        hiddenCols={hiddenCols}
        toggleColumn={toggleColumn}
        isColVisible={isColVisible}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      <DiscountFormModal
        isBn={isBn}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editId={editId}
        name={name}
        setName={setName}
        locationId={locationId}
        setLocationId={setLocationId}
        locations={locations}
        products={prodRes?.products ?? []}
        productIds={productIds}
        setProductIds={setProductIds}
        productSearch={productSearch}
        setProductSearch={setProductSearch}
        onToggleProductId={toggleProductId}
        brandId={brandId}
        setBrandId={setBrandId}
        brands={brandRes?.brands ?? []}
        categoryId={categoryId}
        setCategoryId={setCategoryId}
        categories={catRes?.categories ?? []}
        priority={priority}
        setPriority={setPriority}
        discType={discType}
        setDiscType={setDiscType}
        discAmt={discAmt}
        setDiscAmt={setDiscAmt}
        spg={spg}
        setSpg={setSpg}
        priceGroups={spgRes?.price_groups ?? []}
        startsAt={startsAt}
        setStartsAt={setStartsAt}
        endsAt={endsAt}
        setEndsAt={setEndsAt}
        applyCg={applyCg}
        setApplyCg={setApplyCg}
        isActive={isActive}
        setIsActive={setIsActive}
        saving={saving}
        onSave={handleSave}
      />
    </div>
  );
}
