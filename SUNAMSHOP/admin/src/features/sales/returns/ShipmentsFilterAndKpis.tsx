import { CheckCircle2, Clock, Package, RotateCcw, Truck } from 'lucide-react';
import { DELIVERY_STATUSES } from '../../../lib/sales-constants';
import { SelectField } from '../../../components/ui/SelectField';

interface ShipmentsFilterAndKpisProps {
  isBn: boolean;
  summary: {
    total: number;
    pending: number;
    inTransit: number;
    delivered: number;
  };
  showFilter: boolean;
  locationId: string;
  onLocationChange: (val: string) => void;
  customers: { id: number; name: string }[];
  contactId: string;
  onContactChange: (val: string) => void;
  users: { id: number; name: string }[];
  createdBy: string;
  onCreatedByChange: (val: string) => void;
  startDate: string;
  onStartDateChange: (val: string) => void;
  endDate: string;
  onEndDateChange: (val: string) => void;
  shipStatus: string;
  onShipStatusChange: (val: string) => void;
  payStatus: string;
  onPayStatusChange: (val: string) => void;
  activeFilterCount: number;
  onResetFilters: () => void;
  locations: { id: number; name: string }[];
}

export function ShipmentsFilterAndKpis({
  isBn,
  summary,
  showFilter,
  locationId,
  onLocationChange,
  customers,
  contactId,
  onContactChange,
  users,
  createdBy,
  onCreatedByChange,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  shipStatus,
  onShipStatusChange,
  payStatus,
  onPayStatusChange,
  activeFilterCount,
  onResetFilters,
  locations,
}: ShipmentsFilterAndKpisProps) {
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট শিপমেন্ট' : 'Total Shipments'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.total}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'অর্ডার / পেন্ডিং' : 'Ordered / Pending'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-amber-600">{summary.pending}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'প্যাকড / পথে আছে' : 'Packed / Shipped'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-indigo-600">{summary.inTransit}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-500/12 text-indigo-600 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'ডেলিভারি সম্পন্ন' : 'Delivered'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">{summary.delivered}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {showFilter && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-end">
          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'ব্যবসার শাখা' : 'Business Location'}
            </label>
            <SelectField
              value={locationId}
              onChange={onLocationChange}
              options={[
                { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                ...locations.map((l) => ({ value: String(l.id), label: l.name })),
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'কাস্টমার' : 'Customer'}
            </label>
            <SelectField
              value={contactId}
              searchable={true}
              onChange={onContactChange}
              options={[
                { value: '', label: isBn ? 'সব কাস্টমার' : 'All Customers' },
                ...customers.map((c) => ({ value: String(c.id), label: c.name })),
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'ইউজার / স্টাফ' : 'User'}
            </label>
            <SelectField
              value={createdBy}
              searchable={true}
              onChange={onCreatedByChange}
              options={[
                { value: '', label: isBn ? 'সব ইউজার' : 'All Users' },
                ...users.map((u) => ({ value: String(u.id), label: u.name })),
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'ডেলিভারির অবস্থা' : 'Shipping Status'}
            </label>
            <SelectField
              value={shipStatus}
              onChange={onShipStatusChange}
              options={[
                { value: '', label: isBn ? 'সব অবস্থা' : 'All Shipping Status' },
                ...DELIVERY_STATUSES.map(([k, l]) => ({ value: k, label: l })),
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'পরিশোধের অবস্থা' : 'Payment Status'}
            </label>
            <SelectField
              value={payStatus}
              onChange={onPayStatusChange}
              options={[
                { value: '', label: isBn ? 'সব' : 'All Payment Status' },
                { value: 'paid', label: 'Paid' },
                { value: 'partial', label: 'Partial' },
                { value: 'due', label: 'Due' },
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
              onChange={(e) => onStartDateChange(e.target.value)}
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
              onChange={(e) => onEndDateChange(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={activeFilterCount === 0}
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 disabled:opacity-40 font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isBn ? 'ফিল্টার রিসেট' : 'Reset Filters'}</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
