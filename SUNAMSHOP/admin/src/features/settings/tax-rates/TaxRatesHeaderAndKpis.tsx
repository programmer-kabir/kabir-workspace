import { AlertCircle, Calculator, Layers, Percent, Plus, ShieldCheck } from 'lucide-react';

interface TaxRatesHeaderAndKpisProps {
  isBn: boolean;
  ratesCount: number;
  groupsCount: number;
  avgRate: string;
  groupOnlyCount: number;
  pageError: string | null;
  onAddRate: () => void;
  onAddGroup: () => void;
}

export function TaxRatesHeaderAndKpis({
  isBn,
  ratesCount,
  groupsCount,
  avgRate,
  groupOnlyCount,
  pageError,
  onAddRate,
  onAddGroup,
}: TaxRatesHeaderAndKpisProps) {
  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Percent className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn ? 'করের হারসমূহ (Manage Tax Rates)' : 'Manage Tax Rates'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'একক ভ্যাট/ট্যাক্স হার এবং সমন্বিত ট্যাক্স গ্রুপ পরিচালনা করুন'
                : 'Configure single VAT/tax rates and combined multi-tax groups'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAddRate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition cursor-pointer"
            style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
          >
            <Plus className="w-4 h-4" />
            {isBn ? 'নতুন ট্যাক্স যোগ করুন' : 'Add Tax Rate'}
          </button>
          <button
            type="button"
            onClick={onAddGroup}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-500/20 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-500/8 transition cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            {isBn ? 'ট্যাক্স গ্রুপ যোগ করুন' : 'Add Tax Group'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'মোট ট্যাক্স হার' : 'Tax Rates'}</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{ratesCount}</div>
          </div>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Percent className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'ট্যাক্স গ্রুপ' : 'Tax Groups'}</div>
            <div className="text-xl font-bold text-indigo-600 mt-0.5">{groupsCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'গড় ট্যাক্স হার' : 'Average Rate'}</div>
            <div className="text-xl font-bold text-emerald-600 mt-0.5">{avgRate}%</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <Calculator className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'গ্রুপ-নির্দিষ্ট হার' : 'Group-Only Rates'}</div>
            <div className="text-xl font-bold text-sky-600 mt-0.5">{groupOnlyCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
        </div>
      </div>

      {pageError && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{pageError}</span>
        </div>
      )}
    </>
  );
}
