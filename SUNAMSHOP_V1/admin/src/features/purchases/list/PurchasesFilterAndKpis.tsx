import type { Dispatch, SetStateAction } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, DollarSign, Filter, Plus, RotateCcw, ShoppingBag } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { Can } from '../../../lib/permissions';
import { SelectField } from '../../../components/ui/SelectField';
import type { PurchaseFilters } from './purchasesListTypes';

interface PurchasesFilterAndKpisProps {
  isBn: boolean;
  showFilters: boolean;
  setShowFilters: Dispatch<SetStateAction<boolean>>;
  activeFilterCount: number;
  filters: PurchaseFilters;
  setFilters: Dispatch<SetStateAction<PurchaseFilters>>;
  onResetPage: () => void;
  summary: {
    count: number;
    receivedCount: number;
    pendingCount: number;
    totalBill: number;
    totalPaid: number;
    totalDue: number;
  };
  totalPurchaseReturn: number;
  meta?: {
    locations: { id: number; name: string }[];
    suppliers: { id: number; name: string; supplier_business_name: string | null }[];
  };
  errMsg: string | null;
}

export function PurchasesFilterAndKpis({
  isBn,
  showFilters,
  setShowFilters,
  activeFilterCount,
  filters,
  setFilters,
  onResetPage,
  summary,
  totalPurchaseReturn,
  meta,
  errMsg,
}: PurchasesFilterAndKpisProps) {
  return (
    <>
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 border border-amber-500/20 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isBn ? 'সকল ক্রয় তালিকা (List Purchases)' : 'List Purchases'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-700 text-[11px] font-semibold ss-num">
                {summary.count}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'সাপ্লায়ার ক্রয় অর্ডার, স্টক গ্রহণ ও বকেয়া পেমেন্ট ব্যবস্থাপনা'
                : 'Manage supplier purchase orders, received stock & supplier due payments'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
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

          <Can permission="purchase.create">
            <Link
              to="/purchases/create"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'নতুন ক্রয়' : 'Add Purchase'}</span>
            </Link>
          </Can>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ক্রয় অর্ডার' : 'Total Purchases'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
            <p className="text-[11px] opacity-55 mt-0.5 ss-num">
              {isBn
                ? `${summary.receivedCount} গৃহীত / ${summary.pendingCount} অপেক্ষমান`
                : `${summary.receivedCount} received / ${summary.pendingCount} open`}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সর্বমোট ক্রয়মূল্য' : 'Total Purchase Value'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(summary.totalBill)}</p>
            <p className="text-[11px] opacity-55 mt-0.5 ss-num">
              {isBn ? 'ক্রয় ফেরত:' : 'Purchase Return:'} {formatBDT(totalPurchaseReturn)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'পরিশোধিত টাকা' : 'Total Paid'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">
              {formatBDT(summary.totalPaid)}
            </p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'সাপ্লায়ারকে পরিশোধিত' : 'Settled to suppliers'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'বাকি পেমেন্ট (Due)' : 'Purchase Due'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-rose-600">
              {formatBDT(summary.totalDue)}
            </p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'সাপ্লায়ার পাওনা' : 'Outstanding payable'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Collapsible Filter Panel */}
      {showFilters && meta && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label className="block font-semibold opacity-70 mb-1">{isBn ? 'শাখা' : 'Location'}</label>
              <SelectField
                value={filters.location_id}
                onChange={(val) => { setFilters((p) => ({ ...p, location_id: val })); onResetPage(); }}
                options={[
                  { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                  ...meta.locations.map((l) => ({ value: String(l.id), label: l.name })),
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">{isBn ? 'সাপ্লায়ার' : 'Supplier'}</label>
              <SelectField
                value={filters.supplier_id}
                onChange={(val) => { setFilters((p) => ({ ...p, supplier_id: val })); onResetPage(); }}
                searchable={true}
                options={[
                  { value: '', label: isBn ? 'সব সাপ্লায়ার' : 'All Suppliers' },
                  ...meta.suppliers.map((s) => ({
                    value: String(s.id),
                    label: s.supplier_business_name || s.name,
                  })),
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">{isBn ? 'ক্রয়ের অবস্থা' : 'Purchase Status'}</label>
              <SelectField
                value={filters.status}
                onChange={(val) => { setFilters((p) => ({ ...p, status: val })); onResetPage(); }}
                searchable={false}
                options={[
                  { value: '', label: isBn ? 'সব' : 'All Status' },
                  { value: 'received', label: 'Received' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'ordered', label: 'Ordered' },
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">{isBn ? 'পরিশোধের অবস্থা' : 'Payment Status'}</label>
              <SelectField
                value={filters.payment_status}
                onChange={(val) => { setFilters((p) => ({ ...p, payment_status: val })); onResetPage(); }}
                searchable={false}
                options={[
                  { value: '', label: isBn ? 'সব' : 'All Payment' },
                  { value: 'paid', label: 'Paid' },
                  { value: 'partial', label: 'Partial' },
                  { value: 'due', label: 'Due' },
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">{isBn ? 'শুরুর তারিখ' : 'Start Date'}</label>
              <input
                type="date"
                value={filters.start_date}
                onChange={(e) => { setFilters((p) => ({ ...p, start_date: e.target.value })); onResetPage(); }}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">{isBn ? 'শেষ তারিখ' : 'End Date'}</label>
              <input
                type="date"
                value={filters.end_date}
                onChange={(e) => { setFilters((p) => ({ ...p, end_date: e.target.value })); onResetPage(); }}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>
          </div>

          {activeFilterCount > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setFilters({
                    location_id: '', supplier_id: '', status: '',
                    payment_status: '', start_date: '', end_date: '',
                  });
                  onResetPage();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isBn ? 'ফিল্টার রিসেট' : 'Reset Filters'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {errMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium">
          {errMsg}
        </div>
      )}
    </>
  );
}
