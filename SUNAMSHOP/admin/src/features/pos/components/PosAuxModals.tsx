import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { Modal } from '../../../components/ui/Modal';
import type { CartLine, SuspendedSaleRow } from './usePosTerminalData';

export interface ResumedSaleMeta {
  discount_type: 'fixed' | 'percentage';
  discount_amount: string;
  tax_id: string;
  shipping_charges: string;
  shipping_status: string;
  additional_notes: string;
}

interface PosAuxModalsProps {
  custModal: boolean;
  onCloseCustModal: () => void;
  onCustomerCreated: (id: number) => void;
  onToastSuccess: (msg: string) => void;
  onError: (msg: string) => void;
  suspModal: boolean;
  onCloseSuspModal: () => void;
  suspendedSales: SuspendedSaleRow[];
  taxRates: { id: number; name: string; amount: string }[];
  onResumeSuspended: (
    suspendedId: number,
    locationId: number,
    contactId: number,
    lines: CartLine[],
    meta: ResumedSaleMeta
  ) => void;
  historyModal: boolean;
  onCloseHistoryModal: () => void;
  onPrintSale: (saleId: number) => void;
}

export function PosAuxModals({
  custModal,
  onCloseCustModal,
  onCustomerCreated,
  onToastSuccess,
  onError,
  suspModal,
  onCloseSuspModal,
  suspendedSales,
  taxRates,
  onResumeSuspended,
  historyModal,
  onCloseHistoryModal,
  onPrintSale,
}: PosAuxModalsProps) {
  const qc = useQueryClient();
  const [newCustName, setNewCustName] = useState('');
  const [newCustMobile, setNewCustMobile] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');

  const { data: historyRes, isLoading: historyLoading } = useQuery({
    queryKey: ['admin-pos-recent-history'],
    queryFn: () =>
      apiRequest<{
        sales: {
          id: number;
          invoice_no: string;
          customer_name: string;
          transaction_date: string;
          final_total: string;
          payment_status: string;
        }[];
      }>('/pos/list'),
    enabled: historyModal,
  });

  const handleQuickCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustMobile.trim()) return;
    try {
      const created = await apiRequest<{ id: number }>('/contacts/create', {
        method: 'POST',
        body: JSON.stringify({
          type: 'customer',
          first_name: newCustName.trim(),
          mobile: newCustMobile.trim(),
          email: newCustEmail.trim(),
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-pos-customers'] });
      onCustomerCreated(created.id);
      setNewCustName('');
      setNewCustMobile('');
      setNewCustEmail('');
      onCloseCustModal();
      onToastSuccess('নতুন কাস্টমার যোগ হয়েছে!');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'কাস্টমার যোগ করা যায়নি।');
    }
  };

  return (
    <>
      <Modal open={custModal} onClose={onCloseCustModal} title="নতুন কাস্টমার Add" maxWidth="max-w-sm">
        <form onSubmit={(e) => void handleQuickCustomer(e)} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">নাম</label>
            <input
              value={newCustName}
              onChange={(e) => setNewCustName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">মোবাইল *</label>
            <input
              required
              value={newCustMobile}
              onChange={(e) => setNewCustMobile(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">ইমেইল (Optional)</label>
            <input
              type="email"
              value={newCustEmail}
              onChange={(e) => setNewCustEmail(e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onCloseCustModal} className="px-3 py-1.5 rounded border">
              বন্ধ করুন
            </button>
            <button type="submit" className="px-3 py-1.5 rounded bg-[#123b57] text-white font-semibold">
              সেভ
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={suspModal} onClose={onCloseSuspModal} title="Suspended Sales" maxWidth="max-w-lg">
        <div className="space-y-2 text-xs">
          {suspendedSales.length === 0 ? (
            <div className="py-6 text-center text-slate-500">কোনো Suspended বিল নেই।</div>
          ) : (
            suspendedSales.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between border border-slate-200 rounded-lg p-2.5"
              >
                <div>
                  <div className="font-semibold">{s.invoice_no}</div>
                  <div className="text-slate-500">{s.customer_name}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold">{formatBDT(Number(s.final_total))}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const detail = await apiRequest<{
                          sale: {
                            location_id: number;
                            contact_id: number;
                            discount_type?: 'fixed' | 'percentage';
                            discount_amount?: string | number;
                            tax_id?: number | null;
                            shipping_charges?: string | number;
                            shipping_status?: string | null;
                            additional_notes?: string | null;
                          };
                          lines: {
                            product_id: number;
                            variation_id: number;
                            product_name: string;
                            variation_name: string;
                            sub_sku: string;
                            unit_short_name: string;
                            quantity: string;
                            unit_price_before_discount: string;
                            line_discount_type: 'fixed' | 'percentage';
                            line_discount_amount: string;
                            tax_id: number | null;
                            sell_line_note: string | null;
                            available_qty?: string | number;
                            enable_stock?: string | number | boolean;
                          }[];
                        }>(`/sales/show?id=${s.id}`);
                        const resumedLines: CartLine[] = detail.lines.map((l) => {
                          const matchedTax = l.tax_id
                            ? taxRates.find((tr) => Number(tr.id) === Number(l.tax_id))
                            : undefined;
                          const enableStock = l.enable_stock !== undefined ? Boolean(Number(l.enable_stock)) : true;
                          return {
                            product_id: l.product_id,
                            variation_id: l.variation_id,
                            name: l.product_name,
                            sku: l.sub_sku,
                            unit_short_name: l.unit_short_name ?? 'Pc',
                            available_qty: l.available_qty !== undefined ? Number(l.available_qty) : 0,
                            enable_stock: enableStock,
                            quantity: Number(l.quantity),
                            unit_price: Number(l.unit_price_before_discount),
                            line_discount_type: l.line_discount_type ?? 'fixed',
                            line_discount_amount: Number(l.line_discount_amount || 0),
                            tax_id: l.tax_id,
                            tax_rate: matchedTax ? Number(matchedTax.amount) : 0,
                            sell_line_note: l.sell_line_note ?? '',
                          };
                        });
                        onResumeSuspended(s.id, detail.sale.location_id, detail.sale.contact_id, resumedLines, {
                          discount_type: detail.sale.discount_type === 'percentage' ? 'percentage' : 'fixed',
                          discount_amount: String(detail.sale.discount_amount ?? '0'),
                          tax_id: detail.sale.tax_id ? String(detail.sale.tax_id) : '',
                          shipping_charges: String(detail.sale.shipping_charges ?? '0'),
                          shipping_status: String(detail.sale.shipping_status ?? ''),
                          additional_notes: String(detail.sale.additional_notes ?? ''),
                        });
                        onCloseSuspModal();
                      } catch (err) {
                        onError(err instanceof Error ? err.message : 'Suspended বিল লোড করা যায়নি।');
                      }
                    }}
                    className="px-2.5 py-1 rounded bg-sky-600 text-white font-medium cursor-pointer"
                  >
                    Resume
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>

      <Modal open={historyModal} onClose={onCloseHistoryModal} title="Recent POS Sales" maxWidth="max-w-lg">
        <div className="space-y-2 text-xs max-h-96 overflow-y-auto ss-thin-scroll">
          {historyLoading ? (
            <div className="text-center py-6 opacity-60">Loading recent sales...</div>
          ) : !(historyRes?.sales ?? []).length ? (
            <div className="text-center py-6 opacity-50">No recent POS sales found.</div>
          ) : (
            (historyRes?.sales ?? []).slice(0, 20).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 p-2.5 border border-slate-200 rounded-xl hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <div className="font-bold truncate">
                    {s.invoice_no} — {s.customer_name}
                  </div>
                  <div className="text-[11px] opacity-60 ss-num">
                    {formatBDDateTime(s.transaction_date).full} · {s.payment_status}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold ss-num">{formatBDT(Number(s.final_total))}</span>
                  <button
                    type="button"
                    onClick={() => onPrintSale(s.id)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer hover:bg-emerald-700"
                  >
                    Print
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>
    </>
  );
}
