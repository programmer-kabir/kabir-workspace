import React from 'react';
import { Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { PAYMENT_METHODS } from '../../../lib/sales-constants';
import { Modal } from '../../../components/ui/Modal';
import { ProductSearchBox, type SearchProductItem } from '../../../components/ui/ProductSearchBox';
import { SelectField } from '../../../components/ui/SelectField';
import { PaymentAccountSelect, type ActivePaymentAccount } from '../../accounts/usePaymentAccounts';
import { type ReturnLineDraft } from './returnShipmentTypes';

interface CreateSellReturnModalProps {
  isBn: boolean;
  open: boolean;
  onClose: () => void;
  parentRcRedeemed?: number;
  parentRcDiscount?: number;
  applyRcOffset?: boolean;
  setApplyRcOffset?: (v: boolean) => void;
  effectiveReturnTotal?: number;
  error: string | null;
  saving: boolean;
  locations: { id: number; name: string }[];
  customers: { id: number; name: string }[];
  retLocId: number;
  setRetLocId: (id: number) => void;
  retCustId: number;
  setRetCustId: (id: number) => void;
  retItems: ReturnLineDraft[];
  setRetItems: React.Dispatch<React.SetStateAction<ReturnLineDraft[]>>;
  onAddSearchProduct: (item: SearchProductItem) => void;
  paidAmount: string;
  setPaidAmount: (v: string) => void;
  payMethod: string;
  setPayMethod: (v: string) => void;
  payAccountId: string;
  setPayAccountId: (v: string) => void;
  paymentAccounts: ActivePaymentAccount[];
  notes: string;
  setNotes: (v: string) => void;
  totalReturnVal: number;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

export function CreateSellReturnModal({
  isBn,
  open,
  onClose,
  parentRcRedeemed = 0,
  parentRcDiscount = 0,
  applyRcOffset = false,
  setApplyRcOffset,
  effectiveReturnTotal,
  error,
  saving,
  locations,
  customers,
  retLocId,
  setRetLocId,
  retCustId,
  setRetCustId,
  retItems,
  setRetItems,
  onAddSearchProduct,
  paidAmount,
  setPaidAmount,
  payMethod,
  setPayMethod,
  payAccountId,
  setPayAccountId,
  paymentAccounts,
  notes,
  setNotes,
  totalReturnVal,
  onSubmit,
}: CreateSellReturnModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isBn ? 'নতুন বিক্রয় ফেরত (Sell Return)' : 'New Sell Return'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={(e) => void onSubmit(e)} className="space-y-4 text-xs">
        {error && (
          <div className="bg-rose-500/10 border border-rose-500/25 text-rose-600 rounded-xl p-2.5 font-medium">
            {error}
          </div>
        )}
        {parentRcDiscount > 0 && (
          <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-xl p-2.5 font-semibold space-y-1.5">
            <div>
              {isBn
                ? `এই ইনভয়েসে কাস্টমার ${parentRcRedeemed} রিওয়ার্ড ক্রেডিট (${formatBDT(parentRcDiscount)}) ব্যবহার করেছিলেন।`
                : `Customer used ${parentRcRedeemed} Reward Credit (${formatBDT(parentRcDiscount)}) on this invoice.`}
            </div>
            {setApplyRcOffset && (
              <label className="inline-flex items-center gap-2 text-[11px] font-bold text-amber-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyRcOffset}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setApplyRcOffset(checked);
                    const nextTotal = checked
                      ? Math.max(0, totalReturnVal - parentRcDiscount)
                      : totalReturnVal;
                    setPaidAmount(nextTotal.toFixed(2));
                  }}
                />
                <span>
                  {isBn
                    ? `${parentRcRedeemed} ক্রেডিট (${formatBDT(parentRcDiscount)}) কাস্টমারের ওয়ালেটে অটো ফেরত দিন ও নগদ ${formatBDT(parentRcDiscount)} কম রিফান্ড দিন (PAID হবে)`
                    : `Restore ${parentRcRedeemed} credit (${formatBDT(parentRcDiscount)}) to customer wallet & reduce cash refund by ${formatBDT(parentRcDiscount)} (marks PAID)`}
                </span>
              </label>
            )}
          </div>
        )}
        {retItems.some((x) => x.is_free_gift) && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-2.5 font-semibold">
            {isBn
              ? 'সতর্কতা: এই ইনভয়েসে Buy X Get Y ফ্রি গিফট পণ্য আছে। মূল পণ্য ফেরত নিলে ফ্রি গিফটটিও যাচাই করে নিন (ফ্রি গিফটের রিফান্ড মূল্য ৳ 0.00 লক করা)।'
              : 'Warning: This invoice contains Buy X Get Y free gift item(s). Check gift return when refunding paid items (free gift price is locked to ৳ 0.00).'}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'ব্যবসার শাখা *' : 'Business Location *'}
            </label>
            <SelectField
              value={String(retLocId)}
              onChange={(val) => setRetLocId(Number(val))}
              searchable={false}
              options={locations.map((l) => ({ value: String(l.id), label: l.name }))}
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'কাস্টমার *' : 'Customer *'}
            </label>
            <SelectField
              value={String(retCustId)}
              onChange={(val) => setRetCustId(Number(val))}
              searchable={true}
              options={customers.map((c) => ({ value: String(c.id), label: c.name }))}
            />
          </div>
        </div>

        <ProductSearchBox locationId={retLocId} onSelect={onAddSearchProduct} />

        <div className="rounded-xl border border-slate-500/15 overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80">
              <tr>
                <th className="py-2 px-3">{isBn ? 'পণ্য' : 'Product'}</th>
                <th className="py-2 px-3 w-24">{isBn ? 'পরিমাণ' : 'Qty'}</th>
                <th className="py-2 px-3 w-28">{isBn ? 'একক মূল্য' : 'Unit Price'}</th>
                <th className="py-2 px-3 text-right">{isBn ? 'মোট' : 'Total'}</th>
                <th className="py-2 px-3 w-8"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {retItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center opacity-50">
                    {isBn
                      ? 'উপরের সার্চ বক্স থেকে ফেরত যোগ্য পণ্য যোগ করুন'
                      : 'Search and select products above to add return items'}
                  </td>
                </tr>
              ) : (
                retItems.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3 font-medium">
                      {it.is_free_gift && (
                        <span className="mr-1.5 inline-flex rounded bg-emerald-600 px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">
                          FREE
                        </span>
                      )}
                      {it.name}
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={it.quantity}
                        onChange={(e) =>
                          setRetItems((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, quantity: Math.max(0.01, Number(e.target.value || 1)) } : x
                            )
                          )
                        }
                        className="w-full px-2 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        disabled={Boolean(it.is_free_gift)}
                        value={it.is_free_gift ? 0 : it.unit_price}
                        onChange={(e) =>
                          setRetItems((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, unit_price: Math.max(0, Number(e.target.value || 0)) } : x
                            )
                          )
                        }
                        className="w-full px-2 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num disabled:opacity-60"
                      />
                    </td>
                    <td className="py-2 px-3 text-right font-bold ss-num">
                      {formatBDT(it.quantity * it.unit_price)}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setRetItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 cursor-pointer"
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'রিফান্ড প্রদান' : 'Refund Amount'}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}
            </label>
            <SelectField
              value={payMethod}
              onChange={setPayMethod}
              searchable={false}
              options={PAYMENT_METHODS.map(([k, l]) => ({ value: k, label: l }))}
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'নোট' : 'Return Note'}
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={isBn ? 'কারণ লিখুন...' : 'Reason for return...'}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          {payMethod !== 'advance' && (
            <PaymentAccountSelect
              isBn={isBn}
              className="sm:col-span-3"
              label={isBn ? 'রিফান্ড অ্যাকাউন্ট (Payment Account)' : 'Refund Account (Payment Account)'}
              value={payAccountId}
              onChange={setPayAccountId}
              accounts={paymentAccounts}
            />
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-500/15">
          <div className="text-sm font-bold ss-num">
            {isBn ? 'মোট রিটার্ন:' : 'Return Total:'}{' '}
            <span style={{ color: 'var(--ss-accent)' }}>
              {formatBDT(effectiveReturnTotal ?? totalReturnVal)}
            </span>
            {applyRcOffset && parentRcDiscount > 0 && (
              <span className="ml-1.5 text-[10px] font-semibold text-amber-700">
                (−{formatBDT(Math.min(totalReturnVal, parentRcDiscount))} credit offset)
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 font-semibold disabled:opacity-60 cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
              <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সাবমিট' : 'Save Return'}</span>
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
