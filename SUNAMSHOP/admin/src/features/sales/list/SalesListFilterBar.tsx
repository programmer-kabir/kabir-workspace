import { DELIVERY_STATUSES } from '../../../lib/sales-constants';
import { SelectField } from '../../../components/ui/SelectField';

interface SalesListFilterBarProps {
  isBn: boolean;
  locations: { id: number; name: string }[];
  locationId: string;
  setLocationId: (val: string) => void;
  paymentStatus: string;
  setPaymentStatus: (val: string) => void;
  shippingStatus: string;
  setShippingStatus: (val: string) => void;
  startDate: string;
  setStartDate: (val: string) => void;
  endDate: string;
  setEndDate: (val: string) => void;
}

export function SalesListFilterBar({
  isBn,
  locations,
  locationId,
  setLocationId,
  paymentStatus,
  setPaymentStatus,
  shippingStatus,
  setShippingStatus,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
}: SalesListFilterBarProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
      <div>
        <label className="block font-semibold opacity-70 mb-1">
          {isBn ? 'ব্যবসার শাখা' : 'Business Location'}
        </label>
        <SelectField
          value={locationId}
          onChange={setLocationId}
          options={[
            { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
            ...locations.map((l) => ({ value: String(l.id), label: l.name })),
          ]}
        />
      </div>
      <div>
        <label className="block font-semibold opacity-70 mb-1">
          {isBn ? 'পরিশোধের অবস্থা' : 'Payment Status'}
        </label>
        <SelectField
          value={paymentStatus}
          onChange={setPaymentStatus}
          options={[
            { value: '', label: isBn ? 'সব' : 'All' },
            { value: 'paid', label: 'Paid' },
            { value: 'partial', label: 'Partial' },
            { value: 'due', label: 'Due' },
          ]}
        />
      </div>
      <div>
        <label className="block font-semibold opacity-70 mb-1">
          {isBn ? 'ডেলিভারির অবস্থা' : 'Shipping Status'}
        </label>
        <SelectField
          value={shippingStatus}
          onChange={setShippingStatus}
          options={[
            { value: '', label: isBn ? 'সব' : 'All' },
            ...DELIVERY_STATUSES.map(([k, label]) => ({ value: k, label })),
          ]}
        />
      </div>
      <div>
        <label className="block font-semibold opacity-70 mb-1">
          {isBn ? 'শুরুর তারিখ' : 'Start Date'}
        </label>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
        />
      </div>
      <div>
        <label className="block font-semibold opacity-70 mb-1">
          {isBn ? 'শেষ তারিখ' : 'End Date'}
        </label>
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
        />
      </div>
    </div>
  );
}
