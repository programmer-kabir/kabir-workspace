import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api';
import { formatBDDateTime } from '../../../lib/formatters';
import {
  DataTablePagination,
  DataTableToolbar,
  exportRowsToCsv,
  useDataTableState,
} from '../../../components/ui/DataTableToolbar';
import { ReportShell } from '../ReportLayout';
import { PurchaseLineReportTable, type PurchaseLineRow } from './PurchaseLineReportTable';

export function PurchaseLineReportBase({
  title,
  subtitle,
  endpoint,
  csvName,
}: {
  title: string;
  subtitle: string;
  endpoint: string;
  csvName: string;
}) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);

  const { data, isLoading } = useQuery({
    queryKey: ['report-pl', endpoint, locationId, startDate, endDate],
    queryFn: () => apiRequest<{ rows: PurchaseLineRow[] }>(`${endpoint}?${qs.toString()}`),
  });

  const allRows = useMemo(() => data?.rows ?? [], [data]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter(
      (r) =>
        r.product_name.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        (r.ref_no ?? '').toLowerCase().includes(q) ||
        (r.supplier_name ?? '').toLowerCase().includes(q)
    );
  }, [allRows, search]);

  const pagedRows = paginateRows(filteredRows);

  const totals = useMemo(() => {
    let qty = 0;
    let adj = 0;
    let sub = 0;
    for (const r of filteredRows) {
      qty += Number(r.quantity || 0);
      adj += Number(r.quantity_adjusted || 0);
      sub += Number(r.subtotal || 0);
    }
    return { qty, adj, sub };
  }, [filteredRows]);

  const columns = [
    { key: 'product', label: isBn ? 'পণ্য ও SKU' : 'Product & SKU' },
    { key: 'supplier', label: isBn ? 'সাপ্লায়ার' : 'Supplier' },
    { key: 'ref', label: isBn ? 'রেফারেন্স নং' : 'Ref No' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'qty', label: isBn ? 'পরিমাণ' : 'Quantity' },
    { key: 'adj', label: isBn ? 'সমন্বয়' : 'Adjusted' },
    { key: 'price', label: isBn ? 'ক্রয়মূল্য' : 'Unit Cost' },
    { key: 'subtotal', label: isBn ? 'সাবটোটাল' : 'Subtotal' },
    { key: 'lot', label: 'Lot' },
  ];

  return (
    <ReportShell
      title={title}
      subtitle={subtitle}
      locationId={locationId}
      onLocationChange={(v) => {
        setLocationId(v);
        setPage(1);
      }}
      startDate={startDate}
      onStartDateChange={(v) => {
        setStartDate(v);
        setPage(1);
      }}
      endDate={endDate}
      onEndDateChange={(v) => {
        setEndDate(v);
        setPage(1);
      }}
      onExportCsv={() =>
        exportRowsToCsv(
          csvName,
          ['Product', 'SKU', 'Supplier', 'Ref No', 'Date', 'Quantity', 'Adjusted', 'Purchase Price', 'Subtotal', 'Lot'],
          filteredRows.map((r) => [
            r.product_name,
            r.sku,
            r.supplier_name ?? '-',
            r.ref_no ?? '-',
            r.transaction_date,
            r.quantity,
            r.quantity_adjusted,
            r.purchase_price_inc_tax,
            r.subtotal,
            r.lot_number ?? '',
          ])
        )
      }
    >
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4 text-xs">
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
          searchPlaceholder={isBn ? 'পণ্য, SKU, সাপ্লায়ার বা রেফারেন্স খুঁজুন...' : 'Search product, SKU, supplier or ref...'}
          exportConfig={{
            filename: csvName.replace('.csv', ''),
            title,
            headers: ['Product', 'SKU', 'Supplier', 'Ref No', 'Date', 'Qty', 'Adjusted', 'Unit Cost', 'Subtotal', 'Lot'],
            rows: filteredRows.map((r) => [
              r.product_name,
              r.sku,
              r.supplier_name ?? '-',
              r.ref_no ?? '-',
              formatBDDateTime(r.transaction_date).full,
              r.quantity,
              r.quantity_adjusted,
              r.purchase_price_inc_tax,
              r.subtotal,
              r.lot_number ?? '-',
            ]),
          }}
        />

        <PurchaseLineReportTable
          isBn={isBn}
          isLoading={isLoading}
          pagedRows={pagedRows}
          filteredCount={filteredRows.length}
          totals={totals}
          isColVisible={isColVisible}
        />

        <DataTablePagination
          total={filteredRows.length}
          pageSize={pageSize}
          page={page}
          onPageChange={setPage}
        />
      </div>
    </ReportShell>
  );
}
