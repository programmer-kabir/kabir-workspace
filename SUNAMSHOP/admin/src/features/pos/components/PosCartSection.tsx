import React from 'react';
import { useTranslation } from 'react-i18next';
import { Search, Trash2, UserPlus } from 'lucide-react';
import { Can } from '../../../lib/permissions';
import { formatBDT } from '../../../lib/formatters';
import { SelectField } from '../../../components/ui/SelectField';
import { lineNetTotal } from './posCartHelpers';
import type { CartLine, PosCustomerItem } from './usePosTerminalData';

interface PosCartSectionProps {
  contactId: number;
  setContactId: (id: number) => void;
  customers: PosCustomerItem[];
  onOpenNewCustomer: () => void;
  barcodeRef: React.RefObject<HTMLInputElement | null>;
  barcodeQuery: string;
  setBarcodeQuery: (val: string) => void;
  onBarcodeEnter: (e: React.KeyboardEvent<HTMLInputElement>) => Promise<void>;
  cart: CartLine[];
  setCart: React.Dispatch<React.SetStateAction<CartLine[]>>;
}

export function PosCartSection({
  contactId,
  setContactId,
  customers,
  onOpenNewCustomer,
  barcodeRef,
  barcodeQuery,
  setBarcodeQuery,
  onBarcodeEnter,
  cart,
  setCart,
}: PosCartSectionProps) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-5 flex gap-1.5 items-center">
          <div className="flex-1 min-w-0">
            <SelectField
              ariaLabel={isBn ? 'কাস্টমার নির্বাচন' : 'Select Customer'}
              placeholder={isBn ? 'কাস্টমার নির্বাচন করুন' : 'Select Customer'}
              value={contactId > 0 ? String(contactId) : ''}
              onChange={(val) => setContactId(Number(val || 0))}
              searchable={true}
              options={customers.map((c) => ({
                value: String(c.id),
                label: c.is_approved_investor ? `${c.name} ★ (Investor)` : c.name,
                hint: c.mobile ?? undefined,
              }))}
            />
          </div>
          <Can permission="customer.create">
            <button
              type="button"
              onClick={onOpenNewCustomer}
              className="px-2.5 py-2 rounded-xl bg-sky-500/15 text-sky-700 border border-sky-500/25 hover:bg-sky-500/25 transition-colors cursor-pointer"
              title="New Customer"
            >
              <UserPlus className="w-4 h-4" />
            </button>
          </Can>
        </div>

        <div className="sm:col-span-7 relative">
          <Search className="w-4 h-4 opacity-45 absolute left-3.5 top-2.5 pointer-events-none" />
          <input
            ref={barcodeRef}
            type="text"
            value={barcodeQuery}
            onChange={(e) => setBarcodeQuery(e.target.value)}
            onKeyDown={(e) => void onBarcodeEnter(e)}
            placeholder="Enter Product name / SKU / Scan barcode (Press Enter)"
            className="w-full pl-10 pr-3.5 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl focus:bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/35"
          />
        </div>
      </div>

      <div className="border border-slate-500/15 rounded-xl overflow-x-auto max-h-[345px] overflow-y-auto ss-thin-scroll">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 sticky top-0 backdrop-blur-xs">
            <tr>
              <th className="py-2.5 px-3 font-semibold">{isBn ? 'পণ্য' : 'Product'}</th>
              <th className="py-2.5 px-2 w-28 font-semibold">{isBn ? 'পরিমাণ' : 'Qty'}</th>
              <th className="py-2.5 px-2 w-24 font-semibold">{isBn ? 'একক মূল্য' : 'Unit Price'}</th>
              <th className="py-2.5 px-2 w-24 font-semibold">{isBn ? 'ডিসকাউন্ট' : 'Discount'}</th>
              <th className="py-2.5 px-3 text-right font-semibold">{isBn ? 'সাবটোটাল' : 'Subtotal'}</th>
              <th className="py-2.5 px-2 w-8"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {cart.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center opacity-50">
                  {isBn
                    ? 'ডান পাশের তালিকা থেকে বা বারকোড স্ক্যান করে পণ্য যোগ করুন'
                    : 'Select a product from the right panel or scan a barcode'}
                </td>
              </tr>
            ) : (
              cart.map((l, idx) => (
                <tr key={l.variation_id} className="hover:bg-slate-500/5 transition-colors">
                  <td className="py-2.5 px-3">
                    <div className="font-semibold leading-snug">{l.name}</div>
                    <div className="text-[10.5px] opacity-60 mt-0.5 ss-num">
                      {l.sku} · Stock: {l.available_qty.toFixed(2)} {l.unit_short_name}
                    </div>
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, quantity: Math.max(0.01, x.quantity - 1) } : x
                            )
                          )
                        }
                        className="w-6 h-6 rounded-lg border border-slate-500/20 bg-slate-500/10 hover:bg-slate-500/20 font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        data-pos-qty={idx === cart.length - 1 ? 'last' : undefined}
                        value={l.quantity}
                        onChange={(e) => {
                          const q = Math.max(0.01, Number(e.target.value || 1));
                          setCart((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, quantity: q } : x))
                          );
                        }}
                        className="w-12 text-center px-1 py-1 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, quantity: x.quantity + 1 } : x))
                          )
                        }
                        className="w-6 h-6 rounded-lg border border-slate-500/20 bg-slate-500/10 hover:bg-slate-500/20 font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td className="py-2.5 px-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={l.unit_price}
                      onChange={(e) => {
                        const up = Math.max(0, Number(e.target.value || 0));
                        setCart((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, unit_price: up } : x))
                        );
                      }}
                      className="w-20 px-2 py-1 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num font-medium"
                    />
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="flex items-center gap-1">
                      <select
                        value={l.line_discount_type}
                        onChange={(e) => {
                          const dt = e.target.value === 'percentage' ? 'percentage' : 'fixed';
                          setCart((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, line_discount_type: dt } : x
                            )
                          );
                        }}
                        className="px-1 py-1 border border-slate-500/20 rounded-lg bg-slate-500/5 text-[11px]"
                      >
                        <option value="fixed" className="text-slate-800">৳</option>
                        <option value="percentage" className="text-slate-800">%</option>
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={l.line_discount_amount}
                        onChange={(e) => {
                          const d = Math.max(0, Number(e.target.value || 0));
                          setCart((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, line_discount_amount: d } : x
                            )
                          );
                        }}
                        className="w-14 px-1.5 py-1 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                      />
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold ss-num">
                    {formatBDT(lineNetTotal(l))}
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    <button
                      type="button"
                      onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove item"
                      className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
