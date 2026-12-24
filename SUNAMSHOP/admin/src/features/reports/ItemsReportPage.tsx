import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api';
import { formatBDDateTime } from '../../lib/formatters';
import {
  DataTablePagination,
  DataTableToolbar,
  exportRowsToCsv,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { ReportShell } from './ReportLayout';
import { ItemsReportTable, type ItemsReportRow } from './components/ItemsReportTable';

export function ItemsReportPage() {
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
  if (startDate) qs.set('sell_start', startDate);
  if (endDate) qs.set('sell_end', endDate);

  const { data, isLoading } = useQuery({
    queryKey: ['report-items', locationId, startDate, endDate],
    queryFn: () => apiRequest<{ rows: ItemsReportRow[] }>(`/reports/items?${qs.toString()}`),
  });

  const allRows = useMemo(() => data?.rows ?? [], [data]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter(
      (r) =>
        r.product_name.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.sell_invoice_no.toLowerCase().includes(q) ||
        r.customer_name.toLowerCase().includes(q) ||
        (r.supplier_name ?? '').toLowerCase().includes(q)
    );
  }, [allRows, search]);

  const pagedRows = paginateRows(filteredRows);

  const totals = useMemo(() => {
    let qty = 0;
    let sub = 0;
    for (const r of filteredRows) {
      qty += Number(r.sell_qty || 0);
      sub += Number(r.subtotal || 0);
    }
    return { qty, sub };
  }, [filteredRows]);

  const columns = [
    { key: 'product', label: isBn ? 'পণ্য ও SKU' : 'Product & SKU' },
    { key: 'purchase', label: isBn ? 'ক্রয় রেফারেন্স ও সাপ্লায়ার' : 'Purchase & Supplier' },
    { key: 'buy_price', label: isBn ? 'ক্রয় মূল্য' : 'Purchase Price' },
    { key: 'sell_date', label: isBn ? 'বিক্রয়ের তারিখ' : 'Sell Date' },
    { key: 'invoice', label: isBn ? 'চালান ও কাস্টমার' : 'Invoice & Customer' },
    { key: 'qty', label: isBn ? 'পরিমাণ' : 'Sell Qty' },
    { key: 'sell_price', label: isBn ? 'বিক্রয় মূল্য' : 'Sell Price' },
    { key: 'subtotal', label: isBn ? 'সাবটোটাল' : 'Subtotal' },
  ];

  return (
    <ReportShell
      title={isBn ? 'পণ্য রিপোর্ট (Items Report)' : 'Items Report'}
      subtitle={
        isBn
          ? 'প্রতিটি পণ্যের ক্রয় থেকে বিক্রয় পর্যন্ত সম্পূর্ণ লাইফসাইকেল ট্রেসিং'
          : 'End-to-end purchase-to-sale item traceability report'
      }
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
          'items-report.csv',
          ['Product', 'SKU', 'Purchase Ref', 'Supplier', 'Purchase Price', 'Sell Invoice', 'Customer', 'Qty', 'Sell Price', 'Subtotal'],
          filteredRows.map((r) => [
            r.product_name,
            r.sku,
            r.purchase_ref ?? '-',
            r.supplier_name ?? '-',
            r.purchase_price ?? '0',
            r.sell_invoice_no,
            r.customer_name,
            r.sell_qty,
            r.sell_price,
            r.subtotal,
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
          searchPlaceholder={isBn ? 'পণ্য, SKU, চালান বা কাস্টমার খুঁজুন...' : 'Search product, SKU, invoice or customer...'}
          exportConfig={{
            filename: 'items-report',
            title: isBn ? 'পণ্য রিপোর্ট' : 'Items Report',
            headers: ['Product', 'SKU', 'Purchase Ref', 'Supplier', 'Buy Price', 'Sell Date', 'Invoice', 'Customer', 'Qty', 'Sell Price', 'Subtotal'],
            rows: filteredRows.map((r) => [
              r.product_name,
              r.sku,
              r.purchase_ref ?? '-',
              r.supplier_name ?? '-',
              r.purchase_price ?? '0',
              formatBDDateTime(r.sell_date).full,
              r.sell_invoice_no,
              r.customer_name,
              r.sell_qty,
              r.sell_price,
              r.subtotal,
            ]),
          }}
        />

        <ItemsReportTable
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
