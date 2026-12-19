import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { API_ORIGIN } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import { paymentMethodLabel } from '../../lib/sales-constants';

function resolveUploadUrl(path?: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path) || path.startsWith('data:')) return path;
  const cleaned = path.replace(/^\/+/, '');
  const rel = cleaned.startsWith('uploads/') ? `/${cleaned}` : `/uploads/${cleaned}`;
  return `${API_ORIGIN}${rel}`;
}

export interface InvoiceLayoutConfig {
  id?: number;
  name?: string;
  design?: string;
  logo?: string | null;
  header_text?: string | null;
  footer_text?: string | null;
  show_logo?: number;
  show_business_name?: number;
  show_location_name?: number;
  show_customer?: number;
  show_payment_info?: number;
  show_qr_code?: number;
  settings?: Record<string, unknown>;
}

export interface PrintableSaleDetail {
  sale: {
    id: number;
    invoice_no: string | null;
    ref_no: string | null;
    status: string;
    payment_status: string;
    transaction_date: string;
    business_name?: string;
    business_code?: string;
    business_logo?: string | null;
    location_name?: string;
    location_landmark?: string | null;
    location_city?: string | null;
    location_mobile?: string | null;
    customer_name?: string;
    customer_mobile?: string | null;
    customer_address?: string | null;
    customer_tax_number?: string | null;
    total_before_tax: string;
    discount_type?: string | null;
    discount_amount: string;
    investor_discount_percent?: string | number | null;
    investor_discount_amount?: string | number | null;
    tax_amount: string;
    shipping_charges: string;
    final_total: string;
    paid_amount?: number | string;
    sell_due?: number | string;
    additional_notes?: string | null;
    shipping_details?: string | null;
    delivered_to?: string | null;
    added_by_name?: string | null;
  };
  lines: {
    id?: number;
    product_name: string;
    variation_name: string;
    sku?: string;
    sub_sku: string;
    unit_short_name?: string | null;
    quantity: string;
    unit_price_inc_tax: string;
    unit_price_before_discount: string;
    line_discount_type?: string | null;
    line_discount_amount: string;
    item_tax?: string | number | null;
    sell_line_note?: string | null;
  }[];
  payments?: {
    method: string;
    amount: string;
    paid_on: string;
  }[];
  layout?: InvoiceLayoutConfig | null;
  receipt_settings?: {
    auto_print?: number;
    printer_type?: string;
  } | null;
}

export type PrintLayoutMode = '80mm' | '58mm' | 'classic' | 'packing_slip';

function inferInitialPrintMode(initialMode: PrintLayoutMode, invoices: PrintableSaleDetail[]): PrintLayoutMode {
  if (initialMode === 'packing_slip') return 'packing_slip';
  const design = invoices[0]?.layout?.design;
  if (design === 'slim' || design === 'slim2') return '58mm';
  if (design === 'classic' || design === 'elegant' || design === 'detailed' || design === 'columnize_taxes') {
    return initialMode === '80mm' ? '80mm' : 'classic';
  }
  return initialMode;
}

export function ReceiptPrintModal({
  open,
  onClose,
  invoices,
  initialMode = '80mm',
  autoPrint = false,
}: {
  open: boolean;
  onClose: () => void;
  invoices: PrintableSaleDetail[];
  initialMode?: PrintLayoutMode;
  autoPrint?: boolean;
}) {
  const [mode, setMode] = useState<PrintLayoutMode>(() => inferInitialPrintMode(initialMode, invoices));

  useEffect(() => {
    setMode(inferInitialPrintMode(initialMode, invoices));
  }, [initialMode, invoices]);

  useEffect(() => {
    if (!open || !autoPrint || invoices.length === 0) return;
    const timer = window.setTimeout(() => {
      window.print();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [open, autoPrint, invoices]);

  const isThermal = mode === '80mm' || mode === '58mm';
  const isPacking = mode === 'packing_slip';

  const containerClass =
    mode === '80mm'
      ? 'print-80mm max-w-[320px] mx-auto bg-white border border-slate-200 p-4 font-mono text-[11px]'
      : mode === '58mm'
        ? 'print-58mm max-w-[230px] mx-auto bg-white border border-slate-200 p-3 font-mono text-[10px]'
        : 'max-w-3xl mx-auto bg-white border border-slate-200 p-6 text-xs';

  return (
    <Modal open={open} onClose={onClose} title="Print Receipt / Invoice" maxWidth="max-w-4xl">
      <div className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['80mm', 'Thermal 80mm'],
                ['58mm', 'Thermal 58mm'],
                ['classic', 'Classic A4'],
                ['packing_slip', 'Packing Slip'],
              ] as [PrintLayoutMode, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMode(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                  mode === k
                    ? 'bg-[#123b57] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>

        <div className="space-y-6 max-h-[70vh] overflow-y-auto bg-slate-50 p-3 rounded-lg">
          {invoices.map((doc) => {
            const s = doc.sale;
            const layout = doc.layout ?? null;
            const ls = (layout?.settings ?? {}) as Record<string, unknown>;
            const logoUrl = layout?.show_logo ? resolveUploadUrl(layout.logo ?? s.business_logo) : null;
            const showBizName = layout ? Boolean(layout.show_business_name ?? 1) : true;
            const showLocName = layout ? layout.show_location_name !== 0 : true;
            const showCust = layout ? layout.show_customer !== 0 : true;
            const showPayInfo = layout ? layout.show_payment_info !== 0 : true;
            const showMobile = ls.show_mobile !== false;
            const showSku = ls.show_sku !== false;
            const showQr = Boolean(layout?.show_qr_code || ls.zatca_qr);
            const subHeadings = [1, 2, 3, 4, 5]
              .map((idx) => String(ls[`sub_heading_${idx}`] ?? '').trim())
              .filter(Boolean);
            const total = Number(s.final_total || 0);
            const paid = Number(s.paid_amount ?? 0);
            const due = Math.max(0, total - paid);
            const subAfterProdDisc = Number(s.total_before_tax || 0);
            const orderDiscInput = Number(s.discount_amount || 0);
            const orderDiscValue =
              s.discount_type === 'percentage'
                ? subAfterProdDisc * (Math.min(100, Math.max(0, orderDiscInput)) / 100)
                : Math.max(0, orderDiscInput);
            const orderTax = Number(s.tax_amount || 0);
            const shipping = Number(s.shipping_charges || 0);
            const invDiscPct = Number(s.investor_discount_percent || 0);
            const invDiscAmt = Number(s.investor_discount_amount || 0);

            let itemsGross = 0;
            let productDiscTotal = 0;
            for (const l of doc.lines) {
              const qty = Number(l.quantity || 0);
              const unitGross = Number(l.unit_price_before_discount || l.unit_price_inc_tax || 0);
              const lDiscAmt = Math.max(0, Number(l.line_discount_amount || 0));
              const discPerUnit =
                l.line_discount_type === 'percentage'
                  ? unitGross * (Math.min(100, lDiscAmt) / 100)
                  : Math.min(unitGross, lDiscAmt);
              itemsGross += qty * unitGross;
              productDiscTotal += qty * discPerUnit;
            }

            return (
              <div key={s.id} className={`${containerClass} break-after-page`}>
                <div className="text-center border-b border-dashed border-slate-300 pb-2 mb-2">
                  {logoUrl && (
                    <img
                      src={logoUrl}
                      alt={s.business_name ?? 'Logo'}
                      className="h-10 mx-auto mb-1 object-contain"
                    />
                  )}
                  {showBizName && <div className="font-bold text-sm">{s.business_name ?? 'সুনামশপ'}</div>}
                  {showLocName && <div className="text-slate-600">{s.location_name ?? 'সুনামশপ'}</div>}
                  {s.location_landmark && <div className="text-slate-500">{s.location_landmark}</div>}
                  {showMobile && s.location_mobile && (
                    <div className="text-slate-500">Mobile: {s.location_mobile}</div>
                  )}
                  {layout?.header_text && (
                    <div className="text-slate-600 whitespace-pre-line mt-1">{layout.header_text}</div>
                  )}
                  {subHeadings.map((sh, idx) => (
                    <div key={idx} className="text-[10px] text-slate-600">
                      {sh}
                    </div>
                  ))}
                  <div className="font-semibold uppercase mt-1 tracking-wide">
                    {isPacking
                      ? 'PACKING SLIP'
                      : s.status === 'quotation'
                        ? String(ls.quotation_heading ?? 'QUOTATION')
                        : 'INVOICE'}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1 mb-2 text-[11px]">
                  <div>
                    <span className="text-slate-500">No:</span>{' '}
                    <strong>{s.invoice_no || s.ref_no || `#${s.id}`}</strong>
                  </div>
                  <div className="text-right">{s.transaction_date}</div>
                  {showCust && (
                    <>
                      <div>
                        <span className="text-slate-500">Customer:</span> {s.customer_name ?? 'Walk-In Customer'}
                      </div>
                      <div className="text-right">
                        {showMobile && s.customer_mobile ? `Tel: ${s.customer_mobile}` : ''}
                      </div>
                    </>
                  )}
                  {isPacking && s.delivered_to && (
                    <div className="col-span-2 text-slate-700">
                      Delivered To: {s.delivered_to} {s.shipping_details ? `(${s.shipping_details})` : ''}
                    </div>
                  )}
                </div>

                <table className="w-full border-collapse border-t border-b border-dashed border-slate-300 my-2">
                  <thead>
                    <tr className="border-b border-dashed border-slate-300 text-left">
                      <th className="py-1">#</th>
                      <th className="py-1">Product</th>
                      <th className="py-1 text-right">Qty</th>
                      {!isPacking && !isThermal && <th className="py-1 text-right">Unit</th>}
                      {!isPacking && <th className="py-1 text-right">Total</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {doc.lines.map((l, i) => {
                      const qty = Number(l.quantity);
                      const up = Number(l.unit_price_inc_tax);
                      const unitGross = Number(l.unit_price_before_discount || up);
                      const lDiscAmt = Math.max(0, Number(l.line_discount_amount || 0));
                      const lineDiscMoney =
                        l.line_discount_type === 'percentage'
                          ? qty * unitGross * (Math.min(100, lDiscAmt) / 100)
                          : qty * Math.min(unitGross, lDiscAmt);
                      return (
                        <tr key={l.id ?? i} className="border-b border-slate-100">
                          <td className="py-1 pr-1">{i + 1}</td>
                          <td className="py-1 pr-1">
                            <div>
                              {l.product_name}
                              {l.variation_name && l.variation_name !== 'DUMMY' ? ` (${l.variation_name})` : ''}
                            </div>
                            {showSku && (l.sub_sku || l.sku) && (
                              <div className="text-[9px] text-slate-400">SKU: {l.sub_sku || l.sku}</div>
                            )}
                            {lineDiscMoney > 0 && (
                              <div className="text-[9px] text-rose-600">
                                Disc:{' '}
                                {l.line_discount_type === 'percentage'
                                  ? `${lDiscAmt}% (-${formatBDT(lineDiscMoney)})`
                                  : `-${formatBDT(lineDiscMoney)}`}
                              </div>
                            )}
                            {l.sell_line_note && (
                              <div className="text-[10px] text-slate-500">{l.sell_line_note}</div>
                            )}
                          </td>
                          <td className="py-1 text-right">
                            {qty.toFixed(2)} {l.unit_short_name ?? ''}
                          </td>
                          {!isPacking && !isThermal && (
                            <td className="py-1 text-right">{formatBDT(unitGross)}</td>
                          )}
                          {!isPacking && (
                            <td className="py-1 text-right font-medium">{formatBDT(qty * up)}</td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {!isPacking && (
                  <div className="space-y-0.5 text-right">
                    {productDiscTotal > 0 && (
                      <>
                        <div>Item Total: {formatBDT(itemsGross)}</div>
                        <div className="text-rose-700">
                          Product Discount (-): -{formatBDT(productDiscTotal)}
                        </div>
                      </>
                    )}
                    <div>Subtotal: {formatBDT(subAfterProdDisc)}</div>
                    {orderDiscValue > 0 && (
                      <div className="text-rose-700">
                        Order Discount
                        {s.discount_type === 'percentage' ? ` (${orderDiscInput}%)` : ''}: -
                        {formatBDT(orderDiscValue)}
                      </div>
                    )}
                    {orderTax > 0 && <div>Tax (+): {formatBDT(orderTax)}</div>}
                    {shipping > 0 && <div>Shipping (+): {formatBDT(shipping)}</div>}
                    {invDiscAmt > 0 && (
                      <div className="text-emerald-700 font-semibold">
                        Investor Extra Discount ({invDiscPct > 0 ? invDiscPct : 2}%): -
                        {formatBDT(invDiscAmt)}
                      </div>
                    )}
                    <div className="font-bold text-sm border-t border-dashed border-slate-300 pt-1">
                      Total: {formatBDT(total)}
                    </div>
                    {showPayInfo && (
                      <>
                        <div>Paid: {formatBDT(paid)}</div>
                        {due > 0 && <div className="text-rose-700 font-semibold">Due: {formatBDT(due)}</div>}
                      </>
                    )}
                  </div>
                )}

                {!isPacking && showPayInfo && doc.payments && doc.payments.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-dashed border-slate-300 text-[10px]">
                    {doc.payments.map((p, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span>{paymentMethodLabel(p.method)}</span>
                        <span>{formatBDT(Number(p.amount))}</span>
                      </div>
                    ))}
                  </div>
                )}

                {showQr && !isPacking && (
                  <div className="mt-2 pt-2 border-t border-dashed border-slate-300 text-center text-[9px] text-slate-600">
                    <div className="inline-block border border-slate-400 px-2 py-1 font-mono tracking-wider">
                      QR · {s.invoice_no || s.ref_no || s.id} · {total.toFixed(2)}
                    </div>
                  </div>
                )}

                <div className="text-center text-slate-500 mt-3 pt-2 border-t border-dashed border-slate-300 whitespace-pre-line">
                  {layout?.footer_text?.trim()
                    ? `${layout.footer_text}\n(${s.added_by_name ?? 'Admin'})`
                    : `ধন্যবাদ — আবার আসবেন! (${s.added_by_name ?? 'Admin'})`}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
