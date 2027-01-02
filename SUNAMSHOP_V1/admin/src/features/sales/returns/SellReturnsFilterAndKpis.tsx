import { CheckCircle2, Clock, DollarSign, Filter, RotateCcw } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { SelectField } from '../../../components/ui/SelectField';

interface SellReturnsFilterAndKpisProps {
  isBn: boolean;
  summary: {
    count: number;
    totalReturned: number;
    totalRefunded: number;
    totalDue: number;
  };
  showFilter: boolean;
  onToggleFilter: () => void;
  onAddReturn?: () => void;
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
  activeFilterCount: number;
  onResetFilters: () => void;
  locations: { id: number; name: string }[];
}

export function SellReturnsFilterAndKpis({
  isBn,
  summary,
  showFilter,
  onToggleFilter,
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
  activeFilterCount,
  onResetFilters,
  locations,
}: SellReturnsFilterAndKpisProps) {
  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-600 border border-rose-500/20 flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isBn ? 'বিক্রয় ফেরতের তালিকা (Sell Returns)' : 'Sell Returns'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-rose-500/12 text-rose-700 text-[11px] font-semibold ss-num">
                {summary.count}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'কাস্টমার রিটার্ন, ক্রেডিট নোট, রিফান্ড এবং স্টক পুনরুদ্ধার রেকর্ড'
                : 'Track customer returns, credit notes, refunds & restored stock'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleFilter}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              showFilter || activeFilterCount > 0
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

          {/* Add Sell Return disabled here; returns should be created from All Sales */}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট রিটার্ন' : 'Total Returns'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'ক্রেডিট নোট ইস্যুকৃত' : 'Issued credit notes'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-600 flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ফেরত মূল্য' : 'Total Return Value'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(summary.totalReturned)}</p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'ফিল্টারকৃত রিটার্ন যোগফল' : 'Across listed returns'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'পরিশোধিত রিফান্ড' : 'Refunded Amount'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">
              {formatBDT(summary.totalRefunded)}
            </p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'কাস্টমারকে ফেরত দেওয়া' : 'Settled to customers'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'বাকি রিফান্ড' : 'Refund Due'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-rose-600">
              {formatBDT(summary.totalDue)}
            </p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'অপরিশোধিত রিটার্ন ব্যালেন্স' : 'Pending settlement'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {showFilter && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs items-end">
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
