import { formatBDT } from '../../lib/formatters';
import { paymentMethodLabel } from '../../lib/sales-constants';
import { resolveUploadUrl, type PrintableSaleDetail } from './receiptTypes';

interface ReceiptDocumentCardProps {
  doc: PrintableSaleDetail;
  containerClass: string;
  isThermal: boolean;
  isPacking: boolean;
}

export function ReceiptDocumentCard({
  doc,
  containerClass,
  isThermal,
  isPacking,
}: ReceiptDocumentCardProps) {
  const s = doc.sale;
  const layout = doc.layout ?? null;
  const ls = (layout?.settings ?? {}) as Record<string, unknown>;
  const logoUrl = layout?.show_logo ? resolveUploadUrl(layout.logo ?? s.business_logo) : null;
  const letterheadUrl = ls.letterhead_path ? resolveUploadUrl(String(ls.letterhead_path)) : null;
  const watermarkUrl = ls.watermark_path ? resolveUploadUrl(String(ls.watermark_path)) : null;
  const showBizName = layout ? Boolean(layout.show_business_name ?? 1) : true;
  const showLocName = layout ? layout.show_location_name !== 0 : true;
  const showLandmark = ls.show_landmark !== false;
  const showCity = ls.show_city !== false;
  const showCust = layout ? layout.show_customer !== 0 : true;
  const showPayInfo = layout ? layout.show_payment_info !== 0 : true;
  const showMobile = ls.show_mobile !== false;
  const showSku = ls.show_sku !== false;
  const showQr = Boolean(layout?.show_qr_code || ls.zatca_qr);
  const dateFmt = String(ls.date_format ?? 'YYYY-MM-DD');
  const formatReceiptDate = (raw: string): string => {
    const m = /^(\d{4})-(\d{2})-(\d{2})(.*)$/.exec(raw.trim());
    if (!m) return raw;
    const [, y, mo, d, rest] = m;
    if (dateFmt === 'DD/MM/YYYY') return `${d}/${mo}/${y}${rest}`;
    if (dateFmt === 'MM/DD/YYYY') return `${mo}/${d}/${y}${rest}`;
    return raw;
  };
  const qrFields = Array.isArray(ls.qr_fields) ? (ls.qr_fields as string[]) : ['business_name', 'invoice_no', 'date', 'total'];
  const tblProdLabel = String(ls.table_product_label ?? 'Product');
  const tblQtyLabel = String(ls.table_qty_label ?? 'Qty');
  const tblPriceLabel = String(ls.table_price_label ?? 'Unit');
  const tblSubLabel = String(ls.table_subtotal_label ?? 'Total');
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
    <div className={`${containerClass} break-after-page relative overflow-hidden`}>
      {watermarkUrl && (
        <img
          src={watermarkUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 m-auto max-h-48 opacity-10 object-contain"
        />
      )}
      <div className="relative z-10 text-center border-b border-dashed border-slate-300 pb-2 mb-2">
        {letterheadUrl && (
          <img
            src={letterheadUrl}
            alt="Letterhead"
            className="w-full max-h-24 object-contain mb-1.5"
          />
        )}
        {logoUrl && !letterheadUrl && (
          <img
            src={logoUrl}
            alt={s.business_name ?? 'Logo'}
            className="h-10 mx-auto mb-1 object-contain"
          />
        )}
        {showBizName && <div className="font-bold text-sm">{s.business_name ?? 'সুনামশপ'}</div>}
        {showLocName && <div className="text-slate-600">{s.location_name ?? 'সুনামশপ'}</div>}
        {showLandmark && s.location_landmark && <div className="text-slate-500">{s.location_landmark}</div>}
        {showCity && s.location_city && <div className="text-slate-500">{s.location_city}</div>}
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
              : s.status === 'proforma'
                ? String(ls.proforma_heading ?? 'PROFORMA INVOICE')
                : s.status === 'sales_order'
                  ? String(ls.sales_order_heading ?? 'SALES ORDER')
                  : s.status === 'credit_note'
                    ? String(ls.credit_note_heading ?? 'CREDIT NOTE')
                    : String(ls.invoice_heading ?? 'INVOICE')}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1 mb-2 text-[11px]">
        <div>
          <span className="text-slate-500">No:</span>{' '}
          <strong>{s.invoice_no || s.ref_no || `#${s.id}`}</strong>
        </div>
        <div className="text-right">{formatReceiptDate(s.transaction_date)}</div>
        {showCust && (
          <>
            <div>
              <span className="text-slate-500">Customer:</span>{' '}
              {s.customer_name ?? 'Walk-In Customer'}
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
            <th className="py-1">{tblProdLabel}</th>
            <th className="py-1 text-right">{tblQtyLabel}</th>
            {!isPacking && !isThermal && <th className="py-1 text-right">{tblPriceLabel}</th>}
            {!isPacking && <th className="py-1 text-right">{tblSubLabel}</th>}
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
                    {l.variation_name && l.variation_name !== 'DUMMY'
                      ? ` (${l.variation_name})`
                      : ''}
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
              Investor Extra Discount{invDiscPct > 0 ? ` (${invDiscPct}%)` : ''}: -
              {formatBDT(invDiscAmt)}
            </div>
          )}
          <div className="font-bold text-sm border-t border-dashed border-slate-300 pt-1">
            Total: {formatBDT(total)}
          </div>
          {showPayInfo && (
            <>
              <div>Paid: {formatBDT(paid)}</div>
              {due > 0 && (
                <div className="text-rose-700 font-semibold">Due: {formatBDT(due)}</div>
              )}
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
            {[
              'QR',
              qrFields.includes('business_name') ? (s.business_name ?? 'SunamShop') : null,
              qrFields.includes('invoice_no') ? (s.invoice_no || s.ref_no || s.id) : null,
              qrFields.includes('date') ? s.transaction_date : null,
              qrFields.includes('total') ? total.toFixed(2) : null,
              qrFields.includes('tax') && orderTax > 0 ? `Tax:${orderTax.toFixed(2)}` : null,
            ].filter(Boolean).join(' · ')}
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
}
