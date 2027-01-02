import {
  CheckCircle2,
  Filter,
  Layers,
  Percent,
  Plus,
  PowerOff,
  RotateCcw,
  Tag,
} from 'lucide-react';
import { SelectField } from '../../../components/ui/SelectField';

interface DiscountsFilterAndKpisProps {
  isBn: boolean;
  filteredCount: number;
  selectedCount: number;
  showFilter: boolean;
  setShowFilter: (fn: (prev: boolean) => boolean) => void;
  activeFilterCount: number;
  summary: { total: number; active: number; pct: number; fixed: number };
  filterLocation: string;
  setFilterLocation: (v: string) => void;
  filterStatus: string;
  setFilterStatus: (v: string) => void;
  filterType: string;
  setFilterType: (v: string) => void;
  locations: { id: number; name: string }[];
  onResetPage: () => void;
  onBulkDeactivate: () => Promise<void>;
  onOpenNew: () => void;
}

export function DiscountsFilterAndKpis({
  isBn,
  filteredCount,
  selectedCount,
  showFilter,
  setShowFilter,
  activeFilterCount,
  summary,
  filterLocation,
  setFilterLocation,
  filterStatus,
  setFilterStatus,
  filterType,
  setFilterType,
  locations,
  onResetPage,
  onBulkDeactivate,
  onOpenNew,
}: DiscountsFilterAndKpisProps) {
  return (
    <>
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-600 border border-violet-500/20 flex items-center justify-center shrink-0">
            <Percent className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isBn ? 'ডিসকাউন্ট রুলস (Discounts)' : 'Discounts'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-violet-500/12 text-violet-700 text-[11px] font-semibold ss-num">
                {filteredCount}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'পণ্য, ব্র্যান্ড, ক্যাটাগরি ও শাখাভিত্তিক স্বয়ংক্রিয় ছাড় পরিচালনা করুন'
                : 'Configure automated product, brand, category & branch promotional discounts'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedCount > 0 && (
            <button
              type="button"
              onClick={() => void onBulkDeactivate()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 text-amber-700 border border-amber-500/25 hover:bg-amber-500/25 text-xs font-semibold transition-colors cursor-pointer"
            >
              <PowerOff className="w-3.5 h-3.5" />
              <span>
                {isBn ? `নিষ্ক্রিয় করুন (${selectedCount})` : `Deactivate (${selectedCount})`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowFilter((p) => !p)}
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

          <button
            type="button"
            onClick={onOpenNew}
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? 'নতুন ডিসকাউন্ট' : 'Add Discount'}</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট রুলস' : 'Total Rules'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.total}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-violet-500/12 text-violet-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সক্রিয় অফার' : 'Active Discounts'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">{summary.active}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'শতকরা (%) ছাড়' : 'Percentage Rules'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-sky-600">{summary.pct}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <Percent className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'নির্দিষ্ট (৳) ছাড়' : 'Fixed Amount Rules'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-amber-600">{summary.fixed}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Tag className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Collapsible Filter Panel */}
      {showFilter && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-end">
          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'ব্যবসার শাখা' : 'Business Location'}
            </label>
            <SelectField
              value={filterLocation}
              onChange={(val) => {
                setFilterLocation(val);
                onResetPage();
              }}
              options={[
                { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                ...locations.map((l) => ({ value: String(l.id), label: l.name })),
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'অবস্থা' : 'Status'}
            </label>
            <SelectField
              value={filterStatus}
              onChange={(val) => {
                setFilterStatus(val);
                onResetPage();
              }}
              searchable={false}
              options={[
                { value: '', label: isBn ? 'সব অবস্থা' : 'All Status' },
                { value: 'active', label: isBn ? 'সক্রিয় (Active)' : 'Active' },
                { value: 'inactive', label: isBn ? 'নিষ্ক্রিয় (Inactive)' : 'Inactive' },
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'ছাড়ের ধরন' : 'Discount Type'}
            </label>
            <SelectField
              value={filterType}
              onChange={(val) => {
                setFilterType(val);
                onResetPage();
              }}
              searchable={false}
              options={[
                { value: '', label: isBn ? 'সব ধরন' : 'All Types' },
                { value: 'percentage', label: isBn ? 'শতকরা (%)' : 'Percentage (%)' },
                { value: 'fixed', label: isBn ? 'নির্দিষ্ট (৳)' : 'Fixed (৳)' },
              ]}
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={activeFilterCount === 0}
              onClick={() => {
                setFilterLocation('');
                setFilterStatus('');
                setFilterType('');
                onResetPage();
              }}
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
