import {
  Building2,
  Clock,
  DollarSign,
  Filter,
  MessageSquare,
  Plus,
  RotateCcw,
  Users,
  Wallet,
} from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { Can } from '../../../lib/permissions';
import { SelectField } from '../../../components/ui/SelectField';

interface ContactsFilterAndKpisProps {
  isBn: boolean;
  isSupplier: boolean;
  permPrefix: 'customer' | 'supplier';
  summary: {
    count: number;
    dueCount: number;
    totalDue: number;
    totalAdvance: number;
    totalOpening: number;
  };
  showFilters: boolean;
  onToggleFilters: () => void;
  activeFilterCount: number;
  selectedCount: number;
  onOpenSms: () => void;
  onOpenCreate: () => void;
  groupFilter: string;
  onGroupFilterChange: (v: string) => void;
  dueFilter: string;
  onDueFilterChange: (v: string) => void;
  statusFilter: string;
  onStatusFilterChange: (v: string) => void;
  assignedFilter: string;
  onAssignedFilterChange: (v: string) => void;
  customerGroups: { id: number; name: string }[];
  staffUsers: { id: number; name: string }[];
  onResetFilters: () => void;
}

export function ContactsFilterAndKpis({
  isBn,
  isSupplier,
  permPrefix,
  summary,
  showFilters,
  onToggleFilters,
  activeFilterCount,
  selectedCount,
  onOpenSms,
  onOpenCreate,
  groupFilter,
  onGroupFilterChange,
  dueFilter,
  onDueFilterChange,
  statusFilter,
  onStatusFilterChange,
  assignedFilter,
  onAssignedFilterChange,
  customerGroups,
  staffUsers,
  onResetFilters,
}: ContactsFilterAndKpisProps) {
  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              isSupplier
                ? 'bg-amber-500/15 text-amber-600 border-amber-500/20'
                : 'bg-sky-500/15 text-sky-600 border-sky-500/20'
            }`}
          >
            {isSupplier ? <Building2 className="w-5 h-5" /> : <Users className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isSupplier
                  ? isBn
                    ? 'সাপ্লায়ার তালিকা (Suppliers)'
                    : 'Suppliers'
                  : isBn
                    ? 'কাস্টমার তালিকা (Customers)'
                    : 'Customers'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-slate-500/10 text-[11px] font-semibold ss-num">
                {summary.count}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isSupplier
                ? isBn
                  ? 'সাপ্লায়ারের প্রোফাইল, ক্রেডিট ও ক্রয় বকেয়া খতিয়ান পরিচালনা করুন'
                  : 'Manage supplier profiles, ledger history & payable balances'
                : isBn
                  ? 'কাস্টমারের তথ্য, গ্রুপ, ক্রেডিট লিমিট ও বাকি হিসাব পরিচালনা করুন'
                  : 'Manage customer profiles, loyalty groups, credit limits & due ledgers'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleFilters}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              showFilters || activeFilterCount > 0
                ? 'border-blue-500/40 bg-blue-500/10 text-blue-600'
                : 'border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{isBn ? 'ফিল্টার' : 'Filters'}</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] ss-num">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={onOpenSms}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-500/25 bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 disabled:opacity-45 text-xs font-semibold transition-colors cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Send SMS ({selectedCount})</span>
          </button>

          <Can permission={`${permPrefix}.create`}>
            <button
              type="button"
              onClick={onOpenCreate}
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'নতুন যোগ করুন' : 'Add New'}</span>
            </button>
          </Can>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isSupplier
                ? isBn
                  ? 'মোট সাপ্লায়ার'
                  : 'Total Suppliers'
                : isBn
                  ? 'মোট কাস্টমার'
                  : 'Total Customers'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            {isSupplier ? <Building2 className="w-5 h-5" /> : <Users className="w-5 h-5" />}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'বকেয়া যুক্ত' : 'With Open Due'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-amber-600">{summary.dueCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isSupplier
                ? isBn
                  ? 'মোট ক্রয় বাকি'
                  : 'Total Payable Due'
                : isBn
                  ? 'মোট বিক্রয় বাকি'
                  : 'Total Receivable Due'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-rose-600">
              {formatBDT(summary.totalDue)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'অ্যাডভান্স ব্যালেন্স' : 'Advance Balance'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">
              {formatBDT(summary.totalAdvance)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>
      </div>

      {showFilters && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end">
          {!isSupplier && (
            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'ক্রেতার গ্রুপ' : 'Customer Group'}
              </label>
              <SelectField
                value={groupFilter}
                onChange={onGroupFilterChange}
                options={[
                  { value: '', label: isBn ? 'সব গ্রুপ' : 'All Groups' },
                  ...customerGroups.map((g) => ({
                    value: String(g.id),
                    label: g.name,
                  })),
                ]}
              />
            </div>
          )}

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'ব্যালেন্স / বকেয়া ফিল্টার' : 'Balance / Due Filter'}
            </label>
            <SelectField
              value={dueFilter}
              onChange={onDueFilterChange}
              searchable={false}
              options={[
                { value: '', label: isBn ? 'সব কন্টাক্ট' : 'All Contacts' },
                { value: 'has_due', label: isBn ? 'বকেয়া আছে (> 0)' : 'Has Due (> 0)' },
                { value: 'no_due', label: isBn ? 'বকেয়া নেই (0)' : 'No Due (0)' },
                { value: 'return_due', label: isBn ? 'রিটার্ন বাকি (> 0)' : 'Return Due (> 0)' },
                { value: 'advance', label: isBn ? 'অ্যাডভান্স ব্যালেন্স (> 0)' : 'Advance Balance (> 0)' },
                { value: 'opening', label: isBn ? 'ওপেনিং ব্যালেন্স (> 0)' : 'Opening Balance (> 0)' },
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'অবস্থা (Status)' : 'Status'}
            </label>
            <SelectField
              value={statusFilter}
              onChange={onStatusFilterChange}
              searchable={false}
              options={[
                { value: '', label: isBn ? 'সব অবস্থা' : 'All Statuses' },
                { value: 'active', label: isBn ? 'সক্রিয় (Active)' : 'Active' },
                { value: 'inactive', label: isBn ? 'নিষ্ক্রিয় (Inactive)' : 'Inactive' },
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'দায়িত্বপ্রাপ্ত স্টাফ' : 'Assigned To'}
            </label>
            <SelectField
              value={assignedFilter}
              onChange={onAssignedFilterChange}
              searchable={true}
              options={[
                { value: '', label: isBn ? 'সব স্টাফ' : 'All Staff' },
                ...staffUsers.map((u) => ({
                  value: String(u.id),
                  label: u.name || `User #${u.id}`,
                })),
              ]}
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
