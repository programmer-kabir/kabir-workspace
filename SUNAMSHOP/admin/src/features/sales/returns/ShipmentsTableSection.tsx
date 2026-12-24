import { Printer, Truck } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { deliveryStatusLabel } from '../../../lib/sales-constants';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';
import {
  shippingPillClasses,
  statusPillClasses,
  type ShipmentRow,
} from './returnShipmentTypes';

interface ShipmentsTableSectionProps {
  isBn: boolean;
  isLoading: boolean;
  rows: ShipmentRow[];
  paginatedRows: ShipmentRow[];
  search: string;
  onSearchChange: (val: string) => void;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  page: number;
  onPageChange: (page: number) => void;
  hiddenCols: string[];
  toggleColumn: (key: string) => void;
  isColVisible: (key: string) => boolean;
  onEditStatus: (row: ShipmentRow) => void;
  onPrint: (id: number) => Promise<void>;
}

export function ShipmentsTableSection({
  isBn,
  isLoading,
  rows,
  paginatedRows,
  search,
  onSearchChange,
  pageSize,
  onPageSizeChange,
  page,
  onPageChange,
  hiddenCols,
  toggleColumn,
  isColVisible,
  onEditStatus,
  onPrint,
}: ShipmentsTableSectionProps) {
  const shipmentColumns = [
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'invoice', label: isBn ? 'চালান নং' : 'Invoice No' },
    { key: 'customer', label: isBn ? 'কাস্টমার' : 'Customer' },
    { key: 'location', label: isBn ? 'শাখা' : 'Location' },
    { key: 'shipping_status', label: isBn ? 'ডেলিভারির অবস্থা' : 'Shipping Status' },
    { key: 'payment_status', label: isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status' },
    { key: 'delivered_to', label: isBn ? 'প্রাপক / ঠিকানা' : 'Delivered To' },
    { key: 'total', label: isBn ? 'মোট বিল' : 'Total Amount' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <DataTableToolbar
        search={search}
        onSearchChange={onSearchChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        columns={shipmentColumns}
        hiddenColumns={hiddenCols}
        onToggleColumn={toggleColumn}
        exportConfig={{
          filename: 'shipments',
          title: isBn ? 'ডেলিভারি তালিকা' : 'Shipments',
          headers: [
            isBn ? 'তারিখ ও সময়' : 'Date & Time',
            isBn ? 'চালান নং' : 'Invoice No',
            isBn ? 'কাস্টমার' : 'Customer',
            isBn ? 'ফোন' : 'Mobile',
            isBn ? 'শাখা' : 'Location',
            isBn ? 'ডেলিভারির অবস্থা' : 'Shipping Status',
            isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status',
            isBn ? 'মোট বিল' : 'Total',
          ],
          rows: rows.map((r) => [
            formatBDDateTime(r.transaction_date).full,
            r.invoice_no,
            r.customer_name,
            r.customer_mobile ?? '',
            r.location_name,
            r.shipping_status ?? '',
            r.payment_status,
            r.final_total,
          ]),
        }}
      />

      <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              {isColVisible('actions') && (
                <th className="py-3 px-3.5 font-bold no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
              )}
              {isColVisible('date') && (
                <th className="py-3 px-3.5 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
              )}
              {isColVisible('invoice') && (
                <th className="py-3 px-3.5 font-bold">{isBn ? 'চালান নং' : 'Invoice No'}</th>
              )}
              {isColVisible('customer') && (
                <th className="py-3 px-3.5 font-bold">{isBn ? 'কাস্টমার' : 'Customer'}</th>
              )}
              {isColVisible('location') && (
                <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>
              )}
              {isColVisible('shipping_status') && (
                <th className="py-3 px-3.5 font-bold">{isBn ? 'ডেলিভারির অবস্থা' : 'Shipping Status'}</th>
              )}
              {isColVisible('payment_status') && (
                <th className="py-3 px-3.5 font-bold">{isBn ? 'পেমেন্ট' : 'Payment'}</th>
              )}
              {isColVisible('delivered_to') && (
                <th className="py-3 px-3.5 font-bold">{isBn ? 'প্রাপক / তথ্য' : 'Delivered To'}</th>
              )}
              {isColVisible('total') && (
                <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট বিল' : 'Total'}</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="py-12 text-center opacity-55">
                  {isBn ? 'লোড হচ্ছে...' : 'Loading shipments...'}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center opacity-55">
                  {isBn ? 'কোনো শিপমেন্ট রেকর্ড নেই।' : 'No shipment records found.'}
                </td>
              </tr>
            ) : (
              paginatedRows.map((r) => {
                const dt = formatBDDateTime(r.transaction_date);
                return (
                  <tr
                    key={r.id}
                    className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                  >
                    {isColVisible('actions') && (
                      <td className="py-3 px-3.5 no-print whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditStatus(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 font-semibold transition-colors cursor-pointer"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>{isBn ? 'স্ট্যাটাস আপডেট' : 'Update Status'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void onPrint(r.id)}
                            className="p-1.5 rounded-lg bg-slate-500/10 hover:bg-slate-500/20 transition-colors cursor-pointer"
                            title={isBn ? 'ইনভয়েস / প্যাকিং স্লিপ' : 'Print Invoice'}
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}

                    {isColVisible('date') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="font-semibold ss-num">{dt.date}</div>
                        <div className="text-[11px] opacity-55 ss-num">{dt.time}</div>
                      </td>
                    )}

                    {isColVisible('invoice') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void onPrint(r.id)}
                          style={{ color: 'var(--ss-accent)' }}
                          className="font-bold hover:underline ss-num cursor-pointer"
                        >
                          {r.invoice_no}
                        </button>
                      </td>
                    )}

                    {isColVisible('customer') && (
                      <td className="py-3 px-3.5">
                        <div className="font-semibold">{r.customer_name}</div>
                        <div className="text-[11px] opacity-55 ss-num">
                          {r.customer_mobile || (isBn ? 'নম্বর নেই' : 'No mobile')}
                        </div>
                      </td>
                    )}

                    {isColVisible('location') && (
                      <td className="py-3 px-3.5 whitespace-nowrap opacity-80">{r.location_name}</td>
                    )}

                    {isColVisible('shipping_status') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${shippingPillClasses(
                            r.shipping_status
                          )}`}
                        >
                          {r.shipping_status ? deliveryStatusLabel(r.shipping_status) : 'N/A'}
                        </span>
                      </td>
                    )}

                    {isColVisible('payment_status') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide ${statusPillClasses(
                            r.payment_status
                          )}`}
                        >
                          {r.payment_status}
                        </span>
                      </td>
                    )}

                    {isColVisible('delivered_to') && (
                      <td className="py-3 px-3.5 max-w-[180px]">
                        <div className="truncate font-medium" title={r.delivered_to || undefined}>
                          {r.delivered_to || '—'}
                        </div>
                        {r.shipping_details && (
                          <div className="truncate text-[11px] opacity-55" title={r.shipping_details}>
                            {r.shipping_details}
                          </div>
                        )}
                      </td>
                    )}

                    {isColVisible('total') && (
                      <td className="py-3 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                        {formatBDT(Number(r.final_total))}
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
        total={rows.length}
        page={page}
        pageSize={pageSize}
        onPageChange={onPageChange}
      />
    </div>
  );
}
