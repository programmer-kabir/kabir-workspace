import { Link } from 'react-router-dom';
import { Loader2, Mail, Pencil, Phone, Power, Settings } from 'lucide-react';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';
import {
  buildLocationsExportConfig,
  getLocationColumns,
  type LocationRow,
} from './locationsTypes';

interface LocationsTableSectionProps {
  isBn: boolean;
  isLoading: boolean;
  totalCount: number;
  activeCount: number;
  inactiveCount: number;
  statusFilter: 'all' | 'active' | 'inactive';
  onStatusFilterChange: (s: 'all' | 'active' | 'inactive') => void;
  filteredLocations: LocationRow[];
  paginatedLocations: LocationRow[];
  search: string;
  onSearchChange: (val: string) => void;
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (n: number) => void;
  hiddenCols: string[];
  toggleColumn: (k: string) => void;
  isColVisible: (k: string) => boolean;
  onEdit: (loc: LocationRow) => void;
  togglePending: boolean;
  onToggleActive: (id: number) => void;
}

export function LocationsTableSection({
  isBn,
  isLoading,
  totalCount,
  activeCount,
  inactiveCount,
  statusFilter,
  onStatusFilterChange,
  filteredLocations,
  paginatedLocations,
  search,
  onSearchChange,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  hiddenCols,
  toggleColumn,
  isColVisible,
  onEdit,
  togglePending,
  onToggleActive,
}: LocationsTableSectionProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-500/12 pb-3">
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-500/8 p-1">
          {[
            { key: 'all' as const, label: isBn ? `সব (${totalCount})` : `All (${totalCount})` },
            { key: 'active' as const, label: isBn ? `সক্রিয় (${activeCount})` : `Active (${activeCount})` },
            { key: 'inactive' as const, label: isBn ? `নিষ্ক্রিয় (${inactiveCount})` : `Inactive (${inactiveCount})` },
          ].map((pill) => {
            const active = statusFilter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => onStatusFilterChange(pill.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  active ? 'shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
                style={
                  active
                    ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }
                    : undefined
                }
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      <DataTableToolbar
        search={search}
        onSearchChange={onSearchChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        columns={getLocationColumns(isBn)}
        hiddenColumns={hiddenCols}
        onToggleColumn={toggleColumn}
        searchPlaceholder={isBn ? 'শাখার নাম, Location ID বা শহর খুঁজুন...' : 'Search name, ID, landmark or city...'}
        exportConfig={buildLocationsExportConfig(filteredLocations)}
      />

      <div className="overflow-x-auto rounded-xl border border-slate-500/15">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-500/15 bg-slate-500/8 text-slate-600 uppercase tracking-wider text-[10px]">
              {isColVisible('name') && <th className="py-3 px-3.5 font-semibold">{isBn ? 'নাম' : 'Name'}</th>}
              {isColVisible('location_id') && <th className="py-3 px-3 font-semibold">Location ID</th>}
              {isColVisible('landmark') && <th className="py-3 px-3 font-semibold">{isBn ? 'এলাকার পরিচিত স্থান' : 'Landmark'}</th>}
              {isColVisible('city_state') && <th className="py-3 px-3 font-semibold">{isBn ? 'শহর / জেলা' : 'City / State'}</th>}
              {isColVisible('country') && <th className="py-3 px-3 font-semibold">{isBn ? 'দেশ' : 'Country'}</th>}
              {isColVisible('scheme') && <th className="py-3 px-3 font-semibold">Invoice Scheme</th>}
              {isColVisible('pos_layout') && <th className="py-3 px-3 font-semibold">POS Layout</th>}
              {isColVisible('sale_layout') && <th className="py-3 px-3 font-semibold">Sale Layout</th>}
              {isColVisible('status') && <th className="py-3 px-3 font-semibold">{isBn ? 'অবস্থা' : 'Status'}</th>}
              <th className="py-3 px-3.5 font-semibold text-right no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-slate-500">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isBn ? 'লোড হচ্ছে...' : 'Loading business locations...'}</span>
                  </div>
                </td>
              </tr>
            ) : paginatedLocations.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-slate-500">
                  {isBn ? 'কোনো শাখা পাওয়া যায়নি।' : 'No business locations found.'}
                </td>
              </tr>
            ) : (
              paginatedLocations.map((loc) => {
                const initial = (loc.name || 'L').trim().charAt(0).toUpperCase();
                return (
                  <tr key={loc.id} className="hover:bg-slate-500/5 transition-colors">
                    {isColVisible('name') && (
                      <td className="py-3 px-3.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
                            style={{
                              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
                              color: 'var(--ss-accent)',
                            }}
                          >
                            {initial}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">{loc.name}</div>
                            {(loc.mobile || loc.email) && (
                              <div className="text-[11px] text-slate-500 flex items-center gap-2 truncate">
                                {loc.mobile && (
                                  <span className="inline-flex items-center gap-0.5">
                                    <Phone className="w-2.5 h-2.5" />
                                    {loc.mobile}
                                  </span>
                                )}
                                {loc.email && (
                                  <span className="inline-flex items-center gap-0.5">
                                    <Mail className="w-2.5 h-2.5" />
                                    {loc.email}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    )}

                    {isColVisible('location_id') && (
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-700 font-mono text-[11px] font-semibold">
                          {loc.location_id}
                        </span>
                      </td>
                    )}

                    {isColVisible('landmark') && (
                      <td className="py-3 px-3 max-w-[200px] truncate text-slate-600" title={loc.landmark ?? ''}>
                        {loc.landmark || '—'}
                      </td>
                    )}

                    {isColVisible('city_state') && (
                      <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                        <span>{loc.city || '—'} / {loc.state || '—'}</span>
                        {loc.zip_code && <span className="ml-1.5 text-[10px] text-slate-400">({loc.zip_code})</span>}
                      </td>
                    )}

                    {isColVisible('country') && (
                      <td className="py-3 px-3 text-slate-600">{loc.country}</td>
                    )}

                    {isColVisible('scheme') && (
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-700 text-[11px] font-medium">
                          {loc.invoice_scheme_name ?? 'Default'}
                        </span>
                      </td>
                    )}

                    {isColVisible('pos_layout') && (
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 text-[11px] font-medium">
                          {loc.invoice_layout_pos_name ?? 'Default'}
                        </span>
                      </td>
                    )}

                    {isColVisible('sale_layout') && (
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-violet-500/10 text-violet-700 text-[11px] font-medium">
                          {loc.invoice_layout_sale_name ?? 'Default'}
                        </span>
                      </td>
                    )}

                    {isColVisible('status') && (
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            loc.is_active ? 'bg-emerald-500/12 text-emerald-700' : 'bg-slate-500/12 text-slate-600'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${loc.is_active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                          {loc.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    )}

                    <td className="py-3 px-3.5 text-right no-print">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEdit(loc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-medium transition cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          {isBn ? 'এডিট' : 'Edit'}
                        </button>
                        <Link
                          to={`/business-location/${loc.id}/settings`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-500/10 text-slate-700 hover:bg-slate-500/20 font-medium transition"
                        >
                          <Settings className="w-3 h-3" />
                          {isBn ? 'সেটিংস' : 'Settings'}
                        </Link>
                        <button
                          type="button"
                          disabled={togglePending}
                          onClick={() => onToggleActive(loc.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium transition cursor-pointer disabled:opacity-50 ${
                            loc.is_active
                              ? 'bg-amber-500/12 text-amber-700 hover:bg-amber-500/20'
                              : 'bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20'
                          }`}
                        >
                          <Power className="w-3 h-3" />
                          {loc.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <DataTablePagination total={filteredLocations.length} page={page} pageSize={pageSize} onPageChange={onPageChange} />
    </div>
  );
}
