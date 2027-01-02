import { AlertCircle, Building2, CheckCircle2, MapPin, Plus, Tag, XCircle } from 'lucide-react';

interface LocationsHeaderAndKpisProps {
  isBn: boolean;
  totalCount: number;
  activeCount: number;
  inactiveCount: number;
  priceGroupLinkedCount: number;
  actionError: string | null;
  onOpenCreate: () => void;
}

export function LocationsHeaderAndKpis({
  isBn,
  totalCount,
  activeCount,
  inactiveCount,
  priceGroupLinkedCount,
  actionError,
  onOpenCreate,
}: LocationsHeaderAndKpisProps) {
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
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn ? 'ব্যবসার শাখা (Business Locations)' : 'Business Locations'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'ব্যবসার সব শাখা, ইনভয়েস স্কিম, প্রিন্ট লেআউট এবং পেমেন্ট অপশন পরিচালনা করুন'
                : 'Manage business branches, invoice schemes, print layouts, and payment accounts'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition cursor-pointer"
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
        >
          <Plus className="w-4 h-4" />
          {isBn ? 'নতুন শাখা যোগ করুন' : 'Add Business Location'}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'মোট শাখা' : 'Total Locations'}</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{totalCount}</div>
          </div>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Building2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'সক্রিয় শাখা' : 'Active Branches'}</div>
            <div className="text-xl font-bold text-emerald-600 mt-0.5">{activeCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'নিষ্ক্রিয় শাখা' : 'Inactive Branches'}</div>
            <div className="text-xl font-bold text-slate-700 mt-0.5">{inactiveCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-slate-500/10 text-slate-600 flex items-center justify-center shrink-0">
            <XCircle className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'প্রাইস গ্রুপ যুক্ত' : 'Price Groups Linked'}</div>
            <div className="text-xl font-bold text-indigo-600 mt-0.5">{priceGroupLinkedCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <Tag className="w-4 h-4" />
          </div>
        </div>
      </div>

      {actionError && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}
    </>
  );
}
