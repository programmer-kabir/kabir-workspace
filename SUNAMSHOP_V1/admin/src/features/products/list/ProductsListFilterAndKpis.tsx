import React from 'react';
import { Link } from 'react-router-dom';
import {
  Boxes,
  DollarSign,
  Filter,
  Layers,
  Package,
  Plus,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { Can } from '../../../lib/permissions';
import { SelectField } from '../../../components/ui/SelectField';
import type { CatalogMeta, ProductListSummary } from './productsListTypes';

interface ProductsListFilterAndKpisProps {
  isBn: boolean;
  summary: ProductListSummary;
  showFilters: boolean;
  onToggleFilters: () => void;
  activeFilterCount: number;
  meta: CatalogMeta | undefined;
  filters: {
    location_id: string;
    category_id: string;
    brand_id: string;
    unit_id: string;
    type: string;
    tax_id: string;
    active_state: string;
    not_for_selling: string;
  };
  setFilters: React.Dispatch<
    React.SetStateAction<{
      location_id: string;
      category_id: string;
      brand_id: string;
      unit_id: string;
      type: string;
      tax_id: string;
      active_state: string;
      not_for_selling: string;
    }>
  >;
  onResetPage: () => void;
}

export function ProductsListFilterAndKpis({
  isBn,
  summary,
  showFilters,
  onToggleFilters,
  activeFilterCount,
  meta,
  filters,
  setFilters,
  onResetPage,
}: ProductsListFilterAndKpisProps) {
  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 border border-indigo-500/20 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isBn ? 'পণ্য ও স্টক (Manage Products)' : 'Manage Products'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-indigo-500/12 text-indigo-700 text-[11px] font-semibold ss-num">
                {summary.count}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'পণ্যের ক্যাটালগ, মূল্য তালিকা, লট ও লাইভ স্টক ভ্যালুয়েশন'
                : 'Manage product catalog, pricing, lot numbers & live stock valuation'}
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

          <Can permission="product.create">
            <Link
              to="/products/create"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'নতুন পণ্য' : 'Add New Product'}</span>
            </Link>
          </Can>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট পণ্য' : 'Total Products'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
            <p className="text-[11px] opacity-55 mt-0.5 ss-num">
              {summary.activeCount} {isBn ? 'সক্রিয় পণ্য' : 'active SKUs'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-500/12 text-indigo-600 flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'স্টক মূল্য (ক্রয়)' : 'Stock Value (Cost)'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{formatBDT(summary.valPurchase)}</p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'ক্রয়মূল্যে বর্তমান ইনভেন্টরি' : 'At purchase valuation'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'স্টক মূল্য (বিক্রয়)' : 'Stock Value (Sale)'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-sky-600">
              {formatBDT(summary.valSale)}
            </p>
            <p className="text-[11px] opacity-55 mt-0.5">
              {isBn ? 'সম্ভাব্য বিক্রয় মূল্য' : 'At retail valuation'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সম্ভাব্য মুনাফা' : 'Potential Profit'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">
              {formatBDT(summary.profit)}
            </p>
            <p className="text-[11px] opacity-55 mt-0.5 ss-num">
              {isBn ? 'বিক্রিত ইউনিট:' : 'Sold units:'} {summary.sold.toFixed(0)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {showFilters && meta && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'ব্যবসার শাখা' : 'Business Location'}
              </label>
              <SelectField
                value={filters.location_id}
                onChange={(v) => {
                  setFilters((p) => ({ ...p, location_id: v }));
                  onResetPage();
                }}
                options={[
                  { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                  ...meta.locations.map((l) => ({ value: String(l.id), label: l.name })),
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'ক্যাটাগরি' : 'Category'}
              </label>
              <SelectField
                value={filters.category_id}
                onChange={(v) => {
                  setFilters((p) => ({ ...p, category_id: v }));
                  onResetPage();
                }}
                searchable={true}
                options={[
                  { value: '', label: isBn ? 'সব ক্যাটাগরি' : 'All Categories' },
                  ...meta.categories.map((c) => ({ value: String(c.id), label: c.name })),
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'ব্র্যান্ড' : 'Brand'}
              </label>
              <SelectField
                value={filters.brand_id}
                onChange={(v) => {
                  setFilters((p) => ({ ...p, brand_id: v }));
                  onResetPage();
                }}
                searchable={true}
                options={[
                  { value: '', label: isBn ? 'সব ব্র্যান্ড' : 'All Brands' },
                  ...meta.brands.map((b) => ({ value: String(b.id), label: b.name })),
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'ইউনিট' : 'Unit'}
              </label>
              <SelectField
                value={filters.unit_id}
                onChange={(v) => {
                  setFilters((p) => ({ ...p, unit_id: v }));
                  onResetPage();
                }}
                searchable={false}
                options={[
                  { value: '', label: isBn ? 'সব ইউনিট' : 'All Units' },
                  ...meta.units.map((u) => ({ value: String(u.id), label: u.short_name })),
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'পণ্যের ধরন' : 'Product Type'}
              </label>
              <SelectField
                value={filters.type}
                onChange={(v) => {
                  setFilters((p) => ({ ...p, type: v }));
                  onResetPage();
                }}
                searchable={false}
                options={[
                  { value: '', label: isBn ? 'সব ধরন' : 'All Types' },
                  { value: 'single', label: isBn ? 'Single (একক)' : 'Single' },
                  { value: 'variable', label: 'Variable' },
                  { value: 'combo', label: 'Combo' },
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'ট্যাক্স (Tax)' : 'Tax'}
              </label>
              <SelectField
                value={filters.tax_id}
                onChange={(v) => {
                  setFilters((p) => ({ ...p, tax_id: v }));
                  onResetPage();
                }}
                searchable={false}
                options={[
                  { value: '', label: isBn ? 'সব ট্যাক্স' : 'All Taxes' },
                  ...(meta.tax_rates ?? []).map((t) => ({
                    value: String(t.id),
                    label: `${t.name} (${t.amount}%)`,
                  })),
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'অবস্থা (Active State)' : 'Active State'}
              </label>
              <SelectField
                value={filters.active_state}
                onChange={(v) => {
                  setFilters((p) => ({ ...p, active_state: v }));
                  onResetPage();
                }}
                searchable={false}
                options={[
                  { value: '', label: isBn ? 'সব' : 'All' },
                  { value: 'active', label: isBn ? 'সক্রিয় (Active)' : 'Active' },
                  { value: 'inactive', label: isBn ? 'নিষ্ক্রিয় (Inactive)' : 'Inactive' },
                ]}
              />
            </div>

            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.not_for_selling === '1'}
                  onChange={(e) => {
                    setFilters((p) => ({ ...p, not_for_selling: e.target.checked ? '1' : '' }));
                    onResetPage();
                  }}
                />
                <span>{isBn ? 'বিক্রয়ের জন্য নয়' : 'Not for selling'}</span>
              </label>
            </div>
          </div>

          {activeFilterCount > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setFilters({
                    location_id: '',
                    category_id: '',
                    brand_id: '',
                    unit_id: '',
                    type: '',
                    tax_id: '',
                    active_state: '',
                    not_for_selling: '',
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
    </>
  );
}
