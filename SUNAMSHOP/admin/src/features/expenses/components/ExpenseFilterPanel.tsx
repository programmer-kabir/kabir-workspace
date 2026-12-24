import { RotateCcw } from 'lucide-react';
import type { BusinessLocation } from '../../../lib/auth-context';
import { SelectField } from '../../../components/ui/SelectField';
import type { ExpenseCategoryRow } from '../types';

interface ExpenseFilterPanelProps {
  isBn: boolean;
  activeFiltersCount: number;
  onReset: () => void;
  locations: BusinessLocation[];
  parents: ExpenseCategoryRow[];
  locationId: string;
  onLocationChange: (val: string) => void;
  categoryId: string;
  onCategoryChange: (val: string) => void;
  paymentStatus: string;
  onPaymentStatusChange: (val: string) => void;
  startDate: string;
  onStartDateChange: (val: string) => void;
  endDate: string;
  onEndDateChange: (val: string) => void;
}

export function ExpenseFilterPanel({
  isBn,
  activeFiltersCount,
  onReset,
  locations,
  parents,
  locationId,
  onLocationChange,
  categoryId,
  onCategoryChange,
  paymentStatus,
  onPaymentStatusChange,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
}: ExpenseFilterPanelProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold opacity-80">
          {isBn ? 'খরচ ফিল্টার করুন' : 'Filter Expenses'}
        </span>
        {activeFiltersCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            {isBn ? 'রিসেট করুন' : 'Reset'}
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <SelectField
          size="sm"
          value={locationId}
          onChange={onLocationChange}
          placeholder={isBn ? 'সব শাখা' : 'All Locations'}
          options={[
            { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
            ...locations.map((l) => ({ value: String(l.id), label: l.name })),
          ]}
        />
        <SelectField
          size="sm"
          value={categoryId}
          onChange={onCategoryChange}
          placeholder={isBn ? 'সব খরচের ক্যাটাগরি' : 'All Categories'}
          options={[
            { value: '', label: isBn ? 'সব খরচের ক্যাটাগরি' : 'All Categories' },
            ...parents.map((c) => ({ value: String(c.id), label: c.name })),
          ]}
        />
        <SelectField
          size="sm"
          value={paymentStatus}
          onChange={onPaymentStatusChange}
          searchable={false}
          placeholder={isBn ? 'সব পরিশোধের অবস্থা' : 'All Status'}
          options={[
            { value: '', label: isBn ? 'সব পরিশোধের অবস্থা' : 'All Payment Status' },
            { value: 'paid', label: 'Paid' },
            { value: 'partial', label: 'Partial' },
            { value: 'due', label: 'Due' },
          ]}
        />
        <input
          type="date"
          value={startDate}
          onChange={(e) => onStartDateChange(e.target.value)}
          className="px-3 py-2 border border-slate-500/20 rounded-xl text-xs"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => onEndDateChange(e.target.value)}
          className="px-3 py-2 border border-slate-500/20 rounded-xl text-xs"
        />
      </div>
    </div>
  );
}
