import { Truck } from 'lucide-react';
import { DELIVERY_STATUSES } from '../../../lib/sales-constants';
import { SelectField } from '../../../components/ui/SelectField';
import type { SaleTaxRate } from './saleFormTypes';

interface SaleDeliverySectionProps {
  isBn: boolean;
  discType: 'fixed' | 'percentage';
  setDiscType: (v: 'fixed' | 'percentage') => void;
  discAmount: string;
  setDiscAmount: (v: string) => void;
  orderTaxId: string;
  setOrderTaxId: (v: string) => void;
  taxRates: SaleTaxRate[];
  shippingCharges: string;
  setShippingCharges: (v: string) => void;
  shippingStatus: string;
  setShippingStatus: (v: string) => void;
  deliveredTo: string;
  setDeliveredTo: (v: string) => void;
  shippingDetails: string;
  setShippingDetails: (v: string) => void;
  saleNote: string;
  setSaleNote: (v: string) => void;
  staffNote: string;
  setStaffNote: (v: string) => void;
}

export function SaleDeliverySection({
  isBn,
  discType,
  setDiscType,
  discAmount,
  setDiscAmount,
  orderTaxId,
  setOrderTaxId,
  taxRates,
  shippingCharges,
  setShippingCharges,
  shippingStatus,
  setShippingStatus,
  deliveredTo,
  setDeliveredTo,
  shippingDetails,
  setShippingDetails,
  saleNote,
  setSaleNote,
  staffNote,
  setStaffNote,
}: SaleDeliverySectionProps) {
  return (
    <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <h2 className="text-sm font-bold flex items-center gap-2">
        <Truck className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
        <span>{isBn ? 'ডিসকাউন্ট, ট্যাক্স ও ডেলিভারি' : 'Discount, Tax, Shipping & Notes'}</span>
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ছাড়ের ধরন ও পরিমাণ' : 'Discount Type & Amount'}
          </label>
          <div className="flex gap-2">
            <select
              value={discType}
              onChange={(e) => setDiscType(e.target.value as 'fixed' | 'percentage')}
              className="px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            >
              <option value="fixed" className="text-slate-800">{isBn ? 'নির্দিষ্ট (৳)' : 'Fixed (৳)'}</option>
              <option value="percentage" className="text-slate-800">{isBn ? 'শতকরা (%)' : 'Percent (%)'}</option>
            </select>
            <input
              type="number"
              min="0"
              step="0.01"
              value={discAmount}
              onChange={(e) => setDiscAmount(e.target.value)}
              className="flex-1 px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'অর্ডার ট্যাক্স' : 'Order Tax'}
          </label>
          <SelectField
            value={orderTaxId}
            onChange={setOrderTaxId}
            options={[
              { value: '', label: isBn ? 'কোনোটিই নয়' : 'None' },
              ...taxRates.map((tr) => ({
                value: String(tr.id),
                label: `${tr.name} (${Number(tr.amount)}%)`,
              })),
            ]}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ডেলিভারি চার্জ' : 'Shipping Charge'}
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={shippingCharges}
            onChange={(e) => setShippingCharges(e.target.value)}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ডেলিভারির অবস্থা' : 'Shipping Status'}
          </label>
          <SelectField
            value={shippingStatus}
            onChange={setShippingStatus}
            options={[
              { value: '', label: isBn ? 'বাছাই করুন' : 'Select Status' },
              ...DELIVERY_STATUSES.map(([k, label]) => ({ value: k, label })),
            ]}
          />
        </div>

        <input
          placeholder={isBn ? 'ডেলিভারি প্রাপকের নাম/ঠিকানা...' : 'Delivered To...'}
          value={deliveredTo}
          onChange={(e) => setDeliveredTo(e.target.value)}
          className="px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
        />
        <input
          placeholder={isBn ? 'ডেলিভারির বিস্তারিত...' : 'Shipping Details...'}
          value={shippingDetails}
          onChange={(e) => setShippingDetails(e.target.value)}
          className="px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <textarea
          rows={2}
          placeholder={isBn ? 'বিক্রয়ের নোট লিখুন...' : 'Write sale note here...'}
          value={saleNote}
          onChange={(e) => setSaleNote(e.target.value)}
          className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
        />
        <textarea
          rows={2}
          placeholder={isBn ? 'স্টাফ নোট লিখুন...' : 'Staff note...'}
          value={staffNote}
          onChange={(e) => setStaffNote(e.target.value)}
          className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
        />
      </div>
    </div>
  );
}
