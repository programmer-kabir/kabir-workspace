import type { Dispatch, SetStateAction } from 'react';
import { Link } from 'react-router-dom';
import { Boxes, DollarSign, Filter, Plus, RotateCcw, SlidersHorizontal, TrendingDown } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { SelectField } from '../../../components/ui/SelectField';

interface StockAdjustmentsFilterAndKpisProps {
  isBn: boolean;
  showFilter: boolean;
  setShowFilter: Dispatch<SetStateAction<boolean>>;
  activeFilterCount: number;
  summary: { count: number; totalQty: number; totalVal: number; totalRecovered: number };
  locationFilter: string;
  setLocationFilter: (v: string) => void;
  directionFilter: string;
  setDirectionFilter: (v: string) => void;
  categoryFilter: string;
  setCategoryFilter: (v: string) => void;
  locations: { id: number; name: string }[];
  onResetPage: () => void;
}

export function StockAdjustmentsFilterAndKpis({
  isBn,
  showFilter,
  setShowFilter,
  activeFilterCount,
  summary,
  locationFilter,
  setLocationFilter,
  directionFilter,
  setDirectionFilter,
  categoryFilter,
  setCategoryFilter,
  locations,
  onResetPage,
}: StockAdjustmentsFilterAndKpisProps) {
  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 border border-amber-500/20 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isBn ? 'স্টক অ্যাডজাস্টমেন্ট (Stock Adjustments +/-)' : 'Stock Adjustments (+/-)'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-700 text-[11px] font-semibold ss-num">
                {summary.count}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'ড্যামেজ, মেয়াদোত্তীর্ণ ও ম্যানুয়াল স্টক সমন্বয় তালিকা'
                : 'Manage damaged goods, stock count corrections & manual inventory adjustments'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          <Link
            to="/stock-adjustments/create"
            style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? 'নতুন অ্যাডজাস্টমেন্ট' : 'Add Stock Adjustment'}</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট এন্ট্রি' : 'Total Adjustments'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট সমন্বিত পরিমাণ' : 'Total Quantity'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.totalQty.toFixed(2)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট সমন্বয় মূল্য' : 'Adjustment Value'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-rose-600">{formatBDT(summary.totalVal)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-600 flex items-center justify-center shrink-0">
            <TrendingDown className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ফেরত পাওয়া টাকা' : 'Total Recovered'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">{formatBDT(summary.totalRecovered)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </div>

      {showFilter && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-end">
          <div>
            <label className="block font-semibold opacity-70 mb-1">{isBn ? 'ব্যবসার শাখা' : 'Business Location'}</label>
            <SelectField
              value={locationFilter}
              onChange={(val) => { setLocationFilter(val); onResetPage(); }}
              options={[
                { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                ...locations.map((l) => ({ value: String(l.id), label: l.name })),
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">{isBn ? 'দিকনির্দেশ (Direction)' : 'Direction'}</label>
            <SelectField
              value={directionFilter}
              onChange={(val) => { setDirectionFilter(val); onResetPage(); }}
              searchable={false}
              options={[
                { value: '', label: isBn ? 'সব ধরন' : 'All Directions' },
                { value: 'decrease', label: 'Product (-)' },
                { value: 'increase', label: 'Product (+)' },
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-70 mb-1">{isBn ? 'ক্যাটাগরি' : 'Category'}</label>
            <SelectField
              value={categoryFilter}
              onChange={(val) => { setCategoryFilter(val); onResetPage(); }}
              searchable={false}
              options={[
                { value: '', label: isBn ? 'সব ক্যাটাগরি' : 'All Categories' },
                { value: 'normal', label: 'Normal' },
                { value: 'abnormal', label: 'Abnormal' },
              ]}
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={activeFilterCount === 0}
              onClick={() => {
                setLocationFilter('');
                setDirectionFilter('');
                setCategoryFilter('');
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
