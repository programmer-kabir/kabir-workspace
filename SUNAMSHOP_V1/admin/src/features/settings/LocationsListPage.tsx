import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api';
import { useDataTableState } from '../../components/ui/DataTableToolbar';
import { LocationFormModal } from './locations/LocationFormModal';
import { LocationsHeaderAndKpis } from './locations/LocationsHeaderAndKpis';
import { LocationsTableSection } from './locations/LocationsTableSection';
import {
  createEmptyLocationForm,
  locationToForm,
  PAYMENT_OPTIONS,
  type LocationFormState,
  type LocationRow,
  type SelectOption,
} from './locations/locationsTypes';

export function LocationsListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LocationRow | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [form, setForm] = useState<LocationFormState>(() => createEmptyLocationForm());
  const [payments, setPayments] = useState<Record<string, number>>({});
  const [accountMap, setAccountMap] = useState<Record<string, number>>({});
  const [featuredProducts, setFeaturedProducts] = useState<number[]>([]);
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-locations'],
    queryFn: () =>
      apiRequest<{
        locations: LocationRow[];
        invoice_schemes: SelectOption[];
        invoice_layouts: SelectOption[];
        selling_price_groups: SelectOption[];
        products?: Array<{ id: number; name: string; sku: string }>;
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
    setForm(
      createEmptyLocationForm(
        data?.invoice_schemes?.[0]?.id ?? 1,
        data?.invoice_layouts?.[0]?.id ?? 1
      )
    );
    const defaultPay: Record<string, number> = {};
    PAYMENT_OPTIONS.forEach(([k]) => {
      defaultPay[k] = 1;
    });
    setPayments(defaultPay);
    setAccountMap({});
    setFeaturedProducts([]);
    setCustomFields({});
    setModalOpen(true);
  };

  const openEdit = (loc: LocationRow) => {
    setEditing(loc);
    setFormError(null);
    setForm(locationToForm(loc));
    setPayments(loc.default_payment_accounts ?? {});
    setAccountMap(loc.default_account_map ?? {});
    setFeaturedProducts(Array.isArray(loc.receipt_settings_json?.featured_products) ? loc.receipt_settings_json.featured_products.map(Number) : []);
    setCustomFields(loc.custom_fields_json ?? {});
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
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
          selling_price_group_id: form.selling_price_group_id ? Number(form.selling_price_group_id) : null,
          default_payment_accounts: payments,
          default_account_map: accountMap,
          featured_products: featuredProducts,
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
    ...(data?.selling_price_groups ?? []).map((o) => ({ value: String(o.id), label: o.name })),
  ];

  const toggleAllPayments = (enable: boolean) => {
    const next: Record<string, number> = {};
    PAYMENT_OPTIONS.forEach(([k]) => {
      next[k] = enable ? 1 : 0;
    });
    setPayments(next);
  };

  return (
    <div className="space-y-4">
      <LocationsHeaderAndKpis
        isBn={isBn}
        totalCount={totalCount}
        activeCount={activeCount}
        inactiveCount={inactiveCount}
        priceGroupLinkedCount={priceGroupLinkedCount}
        actionError={actionError}
        onOpenCreate={openCreate}
      />

      <LocationsTableSection
        isBn={isBn}
        isLoading={isLoading}
        totalCount={totalCount}
        activeCount={activeCount}
        inactiveCount={inactiveCount}
        statusFilter={statusFilter}
        onStatusFilterChange={(pill) => {
          setStatusFilter(pill);
          setPage(1);
        }}
        filteredLocations={filteredLocations}
        paginatedLocations={paginatedLocations}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(n) => {
          setPageSize(n);
          setPage(1);
        }}
        hiddenCols={hiddenCols}
        toggleColumn={toggleColumn}
        isColVisible={isColVisible}
        onEdit={openEdit}
        togglePending={toggleActiveMut.isPending}
        onToggleActive={(id) => toggleActiveMut.mutate(id)}
      />

      <LocationFormModal
        isBn={isBn}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editing}
        formError={formError}
        form={form}
        setForm={setForm}
        customFields={customFields}
        setCustomFields={setCustomFields}
        payments={payments}
        setPayments={setPayments}
        accountMap={accountMap}
        setAccountMap={setAccountMap}
        featuredProducts={featuredProducts}
        setFeaturedProducts={setFeaturedProducts}
        productOptions={data?.products ?? []}
        onToggleAllPayments={toggleAllPayments}
        schemeOptions={schemeOptions}
        layoutOptions={layoutOptions}
        priceGroupOptions={priceGroupOptions}
        saving={saving}
        onSave={handleSave}
      />
    </div>
  );
}
