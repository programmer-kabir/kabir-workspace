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
  subCategories: ExpenseCategoryRow[];
  contacts: { id: number; name: string }[];
  staffUsers: { id: number; name: string }[];
  locationId: string;
  onLocationChange: (val: string) => void;
  categoryId: string;
  onCategoryChange: (val: string) => void;
  subCategoryId: string;
  onSubCategoryChange: (val: string) => void;
  contactId: string;
  onContactChange: (val: string) => void;
  expenseFor: string;
  onExpenseForChange: (val: string) => void;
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
  subCategories,
  contacts,
  staffUsers,
  locationId,
  onLocationChange,
  categoryId,
  onCategoryChange,
  subCategoryId,
  onSubCategoryChange,
  contactId,
  onContactChange,
  expenseFor,
  onExpenseForChange,
  paymentStatus,
  onPaymentStatusChange,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
}: ExpenseFilterPanelProps) {
  const filteredSubs = categoryId
    ? subCategories.filter((s) => String(s.parent_id ?? '') === categoryId)
    : subCategories;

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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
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
          value={subCategoryId}
          onChange={onSubCategoryChange}
          placeholder={isBn ? 'সব সাব-ক্যাটাগরি' : 'All Sub-categories'}
          options={[
            { value: '', label: isBn ? 'সব সাব-ক্যাটাগরি' : 'All Sub-categories' },
            ...filteredSubs.map((c) => ({ value: String(c.id), label: c.name })),
          ]}
        />
        <SelectField
          size="sm"
          value={expenseFor}
          searchable={true}
          onChange={onExpenseForChange}
          placeholder={isBn ? 'খরচ কার জন্য (স্টাফ)' : 'Expense For (User)'}
          options={[
            { value: '', label: isBn ? 'সব স্টাফ' : 'All Users' },
            ...staffUsers.map((u) => ({ value: String(u.id), label: u.name })),
          ]}
        />
        <SelectField
          size="sm"
          value={contactId}
          searchable={true}
          onChange={onContactChange}
          placeholder={isBn ? 'সব কন্টাক্ট' : 'All Contacts'}
          options={[
            { value: '', label: isBn ? 'সব কন্টাক্ট' : 'All Contacts' },
            ...contacts.map((c) => ({ value: String(c.id), label: c.name })),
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
