import { RotateCcw } from 'lucide-react';
import { SelectField } from '../../../components/ui/SelectField';

interface DraftQuotationFilterBarProps {
  isBn: boolean;
  locations: { id: number; name: string }[];
  locationId: string;
  setLocationId: (val: string) => void;
  customers: { id: number; name: string }[];
  contactId: string;
  setContactId: (val: string) => void;
  users: { id: number; name: string }[];
  createdBy: string;
  setCreatedBy: (val: string) => void;
  products: { id: number; name: string; sku?: string }[];
  productId: string;
  setProductId: (val: string) => void;
  startDate: string;
  setStartDate: (val: string) => void;
  endDate: string;
  setEndDate: (val: string) => void;
  activeFilterCount: number;
  setPage: (p: number) => void;
}

export function DraftQuotationFilterBar({
  isBn,
  locations,
  locationId,
  setLocationId,
  customers,
  contactId,
  setContactId,
  users,
  createdBy,
  setCreatedBy,
  products,
  productId,
  setProductId,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  activeFilterCount,
  setPage,
}: DraftQuotationFilterBarProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-end">
      <div>
        <label className="block font-semibold opacity-70 mb-1">
          {isBn ? 'ব্যবসার শাখা' : 'Business Location'}
        </label>
        <SelectField
          value={locationId}
          onChange={(val) => {
            setLocationId(val);
            setPage(1);
          }}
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
          onChange={(val) => {
            setContactId(val);
            setPage(1);
          }}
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
          onChange={(val) => {
            setCreatedBy(val);
            setPage(1);
          }}
          options={[
            { value: '', label: isBn ? 'সব ইউজার' : 'All Users' },
            ...users.map((u) => ({ value: String(u.id), label: u.name })),
          ]}
        />
      </div>

      <div>
        <label className="block font-semibold opacity-70 mb-1">
          {isBn ? 'পণ্য' : 'Product'}
        </label>
        <SelectField
          value={productId}
          searchable={true}
          onChange={(val) => {
            setProductId(val);
            setPage(1);
          }}
          options={[
            { value: '', label: isBn ? 'সব পণ্য' : 'All Products' },
            ...products.map((p) => ({
              value: String(p.id),
              label: p.sku ? `${p.name} (${p.sku})` : p.name,
            })),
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
          onChange={(e) => {
            setStartDate(e.target.value);
            setPage(1);
          }}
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
          onChange={(e) => {
            setEndDate(e.target.value);
            setPage(1);
          }}
          className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
        />
      </div>

      <div className="sm:col-span-2 flex items-center justify-end">
        <button
          type="button"
          disabled={activeFilterCount === 0}
          onClick={() => {
            setLocationId('');
            setContactId('');
            setCreatedBy('');
            setProductId('');
            setStartDate('');
            setEndDate('');
            setPage(1);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 disabled:opacity-40 font-semibold transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{isBn ? 'ফিল্টার রিসেট' : 'Reset Filters'}</span>
        </button>
      </div>
    </div>
  );
}
