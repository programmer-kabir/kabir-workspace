import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api';
import { useDataTableState } from '../../../components/ui/DataTableToolbar';
import { StockAdjustmentsFilterAndKpis } from './StockAdjustmentsFilterAndKpis';
import { StockAdjustmentsTableSection } from './StockAdjustmentsTableSection';
import type { StockAdjustmentRow } from './stockAdjustmentsTypes';

export function StockAdjustmentsListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [directionFilter, setDirectionFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-stock-adjustments', locationFilter],
    queryFn: () =>
      apiRequest<{
        adjustments: StockAdjustmentRow[];
        locations: { id: number; name: string }[];
      }>(`/stock/adjustments?location_id=${locationFilter}`),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/stock/adjustments?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-stock-adjustments'] }),
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.adjustments ?? []).filter((a) => {
      if (directionFilter && a.sub_type !== directionFilter) return false;
      if (categoryFilter && a.adjustment_type !== categoryFilter) return false;
      if (!q) return true;
      return `${a.ref_no} ${a.additional_notes ?? ''} ${a.details_text ?? ''} ${a.location_name}`
        .toLowerCase()
        .includes(q);
    });
  }, [data?.adjustments, directionFilter, categoryFilter, search]);

  const summary = useMemo(() => {
    const count = rows.length;
    const totalQty = rows.reduce((s, r) => s + Number(r.total_qty || 0), 0);
    const totalVal = rows.reduce((s, r) => s + Number(r.final_total || 0), 0);
    const totalRecovered = rows.reduce((s, r) => s + Number(r.total_amount_recovered || 0), 0);
    return { count, totalQty, totalVal, totalRecovered };
  }, [rows]);

  const activeFilterCount = [locationFilter, directionFilter, categoryFilter].filter(Boolean).length;
  const pagedRows = paginateRows(rows);

  return (
    <div className="space-y-4">
      <StockAdjustmentsFilterAndKpis
        isBn={isBn}
        showFilter={showFilter}
        setShowFilter={setShowFilter}
        activeFilterCount={activeFilterCount}
        summary={summary}
        locationFilter={locationFilter}
        setLocationFilter={setLocationFilter}
        directionFilter={directionFilter}
        setDirectionFilter={setDirectionFilter}
        categoryFilter={categoryFilter}
        setCategoryFilter={setCategoryFilter}
        locations={data?.locations ?? []}
        onResetPage={() => setPage(1)}
      />

      <StockAdjustmentsTableSection
        isBn={isBn}
        isLoading={isLoading}
        rows={rows}
        pagedRows={pagedRows}
        summary={summary}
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
        onDelete={(id) => delMut.mutate(id)}
      />
    </div>
  );
}
