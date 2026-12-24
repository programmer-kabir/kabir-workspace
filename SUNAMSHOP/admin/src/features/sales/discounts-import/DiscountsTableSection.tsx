import type { Dispatch, SetStateAction } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';
import {
  buildDiscountExportConfig,
  getDiscountColumns,
  type DiscountRow,
} from './discountsImportTypes';

interface DiscountsTableSectionProps {
  isBn: boolean;
  isLoading: boolean;
  filteredRows: DiscountRow[];
  paginatedRows: DiscountRow[];
  selectedIds: number[];
  setSelectedIds: Dispatch<SetStateAction<number[]>>;
  search: string;
  onSearchChange: (val: string) => void;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  hiddenCols: string[];
  toggleColumn: (key: string) => void;
  isColVisible: (key: string) => boolean;
  onEdit: (row: DiscountRow) => void;
  onDelete: (id: number) => Promise<void>;
}

export function DiscountsTableSection({
  isBn,
  isLoading,
  filteredRows,
  paginatedRows,
  selectedIds,
  setSelectedIds,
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
  onDelete,
}: DiscountsTableSectionProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <DataTableToolbar
        search={search}
        onSearchChange={onSearchChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        columns={getDiscountColumns(isBn)}
        hiddenColumns={hiddenCols}
        onToggleColumn={toggleColumn}
        exportConfig={buildDiscountExportConfig(isBn, filteredRows)}
      />

      <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              <th className="py-3 px-3 w-9 no-print">
                <input
                  type="checkbox"
                  checked={filteredRows.length > 0 && selectedIds.length === filteredRows.length}
                  onChange={(e) =>
                    setSelectedIds(e.target.checked ? filteredRows.map((r) => r.id) : [])
                  }
                />
              </th>
              {isColVisible('actions') && <th className="py-3 px-3.5 font-bold no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>}
              {isColVisible('name') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ডিসকাউন্ট নাম' : 'Name'}</th>}
              {isColVisible('starts_at') && <th className="py-3 px-3.5 font-bold">{isBn ? 'শুরুর সময়' : 'Starts At'}</th>}
              {isColVisible('ends_at') && <th className="py-3 px-3.5 font-bold">{isBn ? 'শেষ সময়' : 'Ends At'}</th>}
              {isColVisible('amount') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ছাড়ের পরিমাণ' : 'Discount'}</th>}
              {isColVisible('priority') && <th className="py-3 px-3.5 font-bold text-center">{isBn ? 'অগ্রাধিকার' : 'Priority'}</th>}
              {isColVisible('scope') && <th className="py-3 px-3.5 font-bold">{isBn ? 'প্রযোজ্য ক্ষেত্র' : 'Applies To'}</th>}
              {isColVisible('location') && <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
              {isColVisible('status') && <th className="py-3 px-3.5 font-bold">{isBn ? 'অবস্থা' : 'Status'}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={10} className="py-12 text-center opacity-55">
                  {isBn ? 'লোড হচ্ছে...' : 'Loading discounts...'}
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-12 text-center opacity-55">
                  {isBn ? 'কোনো ডিসকাউন্ট রুল পাওয়া যায়নি।' : 'No discount rules found.'}
                </td>
              </tr>
            ) : (
              paginatedRows.map((d) => {
                const startDt = d.starts_at ? formatBDDateTime(d.starts_at) : null;
                const endDt = d.ends_at ? formatBDDateTime(d.ends_at) : null;
                return (
                  <tr
                    key={d.id}
                    className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                  >
                    <td className="py-3 px-3 no-print">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(d.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(d.id) ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                          )
                        }
                      />
                    </td>

                    {isColVisible('actions') && (
                      <td className="py-3 px-3.5 no-print whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEdit(d)}
                            className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 transition-colors cursor-pointer"
                            title={isBn ? 'এডিট' : 'Edit'}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDelete(d.id)}
                            className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                            title={isBn ? 'ডিলিট' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}

                    {isColVisible('name') && (
                      <td className="py-3 px-3.5">
                        <div className="font-semibold">{d.name}</div>
                        {d.applicable_in_cg ? (
                          <span className="inline-flex mt-0.5 px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 text-[10px] font-medium">
                            {isBn ? 'কাস্টমার গ্রুপ সহ' : 'Incl. Customer Groups'}
                          </span>
                        ) : null}
                      </td>
                    )}

                    {isColVisible('starts_at') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        {startDt ? (
                          <>
                            <div className="font-semibold ss-num">{startDt.date}</div>
                            <div className="text-[11px] opacity-55 ss-num">{startDt.time}</div>
                          </>
                        ) : (
                          <span className="opacity-45">—</span>
                        )}
                      </td>
                    )}

                    {isColVisible('ends_at') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        {endDt ? (
                          <>
                            <div className="font-semibold ss-num">{endDt.date}</div>
                            <div className="text-[11px] opacity-55 ss-num">{endDt.time}</div>
                          </>
                        ) : (
                          <span className="opacity-45">—</span>
                        )}
                      </td>
                    )}

                    {isColVisible('amount') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg border font-bold ss-num ${
                            d.discount_type === 'percentage'
                              ? 'bg-violet-500/12 text-violet-700 border-violet-500/20'
                              : 'bg-amber-500/12 text-amber-700 border-amber-500/20'
                          }`}
                        >
                          {d.discount_type === 'percentage'
                            ? `${Number(d.discount_amount)}%`
                            : formatBDT(Number(d.discount_amount))}
                        </span>
                      </td>
                    )}

                    {isColVisible('priority') && (
                      <td className="py-3 px-3.5 text-center">
                        <span className="inline-flex items-center justify-center min-w-7 px-2 py-0.5 rounded-md bg-slate-500/10 font-bold ss-num">
                          {d.priority}
                        </span>
                      </td>
                    )}

                    {isColVisible('scope') && (
                      <td className="py-3 px-3.5">
                        <div className="flex flex-wrap items-center gap-1 max-w-[260px]">
                          {d.brand_name && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 text-[11px] font-medium">
                              {isBn ? 'ব্র্যান্ড:' : 'Brand:'} {d.brand_name}
                            </span>
                          )}
                          {d.category_name && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-700 text-[11px] font-medium">
                              {d.category_name}
                            </span>
                          )}
                          {d.product_names && d.product_names.length > 0 && (
                            <span
                              className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/10 text-[11px] font-medium truncate max-w-[240px]"
                              title={d.product_names.join(', ')}
                            >
                              {d.product_names.length === 1
                                ? d.product_names[0]
                                : `${d.product_names[0]} (+${d.product_names.length - 1})`}
                            </span>
                          )}
                          {!d.brand_name &&
                            !d.category_name &&
                            (!d.product_names || d.product_names.length === 0) && (
                              <span className="opacity-45">{isBn ? 'সকল পণ্য' : 'All Products'}</span>
                            )}
                        </div>
                      </td>
                    )}

                    {isColVisible('location') && (
                      <td className="py-3 px-3.5 whitespace-nowrap opacity-80">
                        {d.location_name ?? '—'}
                      </td>
                    )}

                    {isColVisible('status') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
                            d.is_active
                              ? 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20'
                              : 'bg-slate-500/10 opacity-65 border-slate-500/20'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              d.is_active ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          <span>
                            {d.is_active
                              ? isBn
                                ? 'সক্রিয়'
                                : 'Active'
                              : isBn
                                ? 'নিষ্ক্রিয়'
                                : 'Inactive'}
                          </span>
                        </span>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <DataTablePagination total={filteredRows.length} page={page} pageSize={pageSize} onPageChange={onPageChange} />
    </div>
  );
}
