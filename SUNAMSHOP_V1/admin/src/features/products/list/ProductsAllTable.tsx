import React from 'react';
import { Link } from 'react-router-dom';
import { Package, Pencil, Trash2 } from 'lucide-react';
import { API_ORIGIN } from '../../../lib/api';
import { formatBDT } from '../../../lib/formatters';
import { Can } from '../../../lib/permissions';
import { SelectField } from '../../../components/ui/SelectField';
import {
  parseCf,
  renderLotChips,
  type CatalogMeta,
  type ProductRow,
} from './productsListTypes';

interface ProductsAllTableProps {
  isBn: boolean;
  isLoading: boolean;
  products: ProductRow[];
  pagedProducts: ProductRow[];
  page: number;
  pageSize: number;
  isColVisible: (key: string) => boolean;
  selectedIds: number[];
  setSelectedIds: React.Dispatch<React.SetStateAction<number[]>>;
  onDeleteSingle: (p: ProductRow) => void;
  bulkLocId: string;
  setBulkLocId: (v: string) => void;
  onRunBulk: (action: string) => Promise<void>;
  meta: CatalogMeta | undefined;
}

export function ProductsAllTable({
  isBn,
  isLoading,
  products,
  pagedProducts,
  page,
  pageSize,
  isColVisible,
  selectedIds,
  setSelectedIds,
  onDeleteSingle,
  bulkLocId,
  setBulkLocId,
  onRunBulk,
  meta,
}: ProductsAllTableProps) {
  return (
    <>
      <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              <th className="py-3 px-3 w-9 no-print">
                <input
                  type="checkbox"
                  checked={products.length > 0 && selectedIds.length === products.length}
                  onChange={(e) => setSelectedIds(e.target.checked ? products.map((p) => p.id) : [])}
                />
              </th>
              {isColVisible('actions') && <th className="py-3 px-3.5 font-bold no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>}
              {isColVisible('id') && <th className="py-3 px-3 font-bold">SL</th>}
              {isColVisible('image') && <th className="py-3 px-3 font-bold">{isBn ? 'ছবি' : 'Image'}</th>}
              {isColVisible('name') && <th className="py-3 px-3.5 font-bold">{isBn ? 'পণ্য' : 'Product'}</th>}
              {isColVisible('sku') && <th className="py-3 px-3.5 font-bold">SKU</th>}
              {isColVisible('location') && <th className="py-3 px-3.5 font-bold">{isBn ? 'শাখা' : 'Location'}</th>}
              {isColVisible('purchase_price') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'ক্রয়মূল্য' : 'Cost'}</th>}
              {isColVisible('sell_price') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বিক্রয়মূল্য' : 'Sell Price'}</th>}
              {isColVisible('stock') && <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'বর্তমান স্টক' : 'Stock'}</th>}
              {isColVisible('lot') && <th className="py-3 px-3.5 font-bold">Lot / IMEI</th>}
              {isColVisible('type') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ধরন' : 'Type'}</th>}
              {isColVisible('category') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ক্যাটাগরি' : 'Category'}</th>}
              {isColVisible('brand') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ব্র্যান্ড' : 'Brand'}</th>}
              {isColVisible('tax') && <th className="py-3 px-3.5 font-bold">{isBn ? 'ট্যাক্স' : 'Tax'}</th>}
              {isColVisible('cf1') && <th className="py-3 px-3.5 font-bold">CF1</th>}
              {isColVisible('cf2') && <th className="py-3 px-3.5 font-bold">CF2</th>}
              {isColVisible('cf3') && <th className="py-3 px-3.5 font-bold">CF3</th>}
              {isColVisible('cf4') && <th className="py-3 px-3.5 font-bold">CF4</th>}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={19} className="py-12 text-center opacity-55">
                  {isBn ? 'পণ্য তালিকা লোড হচ্ছে...' : 'Loading products...'}
                </td>
              </tr>
            ) : pagedProducts.length === 0 ? (
              <tr>
                <td colSpan={19} className="py-12 text-center opacity-55">
                  {isBn ? 'কোনো পণ্য পাওয়া যায়নি।' : 'No products found.'}
                </td>
              </tr>
            ) : (
              pagedProducts.map((p, idx) => {
                const qtyNum = Number(p.current_stock || 0);
                return (
                  <tr key={p.id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                    <td className="py-3 px-3 no-print">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                          )
                        }
                      />
                    </td>

                    {isColVisible('actions') && (
                      <td className="py-3 px-3.5 no-print whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <Can permission="product.update">
                            <Link
                              to={`/products/${p.id}/edit`}
                              className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 transition-colors"
                              title={isBn ? 'এডিট করুন' : 'Edit Product'}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Link>
                          </Can>
                          <Can permission="product.delete">
                            <button
                              type="button"
                              onClick={() => onDeleteSingle(p)}
                              className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                              title={isBn ? 'ডিলিট' : 'Delete'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </Can>
                        </div>
                      </td>
                    )}

                    {isColVisible('id') && (
                      <td className="py-3 px-3 opacity-55 ss-num">
                        #{(pageSize === -1 ? 0 : (page - 1) * pageSize) + idx + 1}
                      </td>
                    )}

                    {isColVisible('image') && (
                      <td className="py-2.5 px-3">
                        {p.image ? (
                          <img
                            src={
                              p.image.startsWith('http')
                                ? p.image
                                : `${API_ORIGIN}${p.image.startsWith('/') ? '' : '/'}${p.image}`
                            }
                            alt={p.name}
                            className="w-9 h-9 rounded-xl object-cover border border-slate-500/15"
                          />
                        ) : (
                          <span className="inline-flex w-9 h-9 rounded-xl bg-slate-500/8 border border-slate-500/12 items-center justify-center opacity-45">
                            <Package className="w-4 h-4" />
                          </span>
                        )}
                      </td>
                    )}

                    {isColVisible('name') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold">{!isBn && p.name_en ? p.name_en : p.name}</span>
                          {p.is_inactive === 1 && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-500/15 text-[10px] font-semibold opacity-70">
                              Inactive
                            </span>
                          )}
                        </div>
                      </td>
                    )}

                    {isColVisible('sku') && (
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <code className="px-2 py-0.5 rounded-md bg-slate-500/8 font-mono text-[11px] font-semibold">
                          {p.sku}
                        </code>
                      </td>
                    )}

                    {isColVisible('location') && <td className="py-3 px-3.5 whitespace-nowrap opacity-80">{p.location_names || '—'}</td>}
                    {isColVisible('purchase_price') && (
                      <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num opacity-85">
                        {formatBDT(Number(p.default_purchase_price || 0))}
                      </td>
                    )}
                    {isColVisible('sell_price') && (
                      <td className="py-3 px-3.5 text-right whitespace-nowrap font-bold ss-num">
                        {formatBDT(Number(p.default_sell_price || 0))}
                      </td>
                    )}
                    {isColVisible('stock') && (
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold ss-num ${
                            qtyNum <= 0
                              ? 'bg-rose-500/12 text-rose-600'
                              : qtyNum <= 10
                                ? 'bg-amber-500/12 text-amber-700'
                                : 'bg-emerald-500/12 text-emerald-700'
                          }`}
                        >
                          {qtyNum.toFixed(2)} {p.unit_short_name}
                        </span>
                      </td>
                    )}
                    {isColVisible('lot') && <td className="py-3 px-3.5">{renderLotChips(p.lot_numbers)}</td>}
                    {isColVisible('type') && <td className="py-3 px-3.5 capitalize whitespace-nowrap opacity-80">{p.type || 'single'}</td>}
                    {isColVisible('category') && <td className="py-3 px-3.5 whitespace-nowrap opacity-85">{p.category_name || '—'}</td>}
                    {isColVisible('brand') && <td className="py-3 px-3.5 whitespace-nowrap opacity-85">{p.brand_name || '—'}</td>}
                    {isColVisible('tax') && (
                      <td className="py-3 px-3.5 whitespace-nowrap opacity-80">
                        {p.tax_name ? (
                          <span className="px-2 py-0.5 rounded-md bg-slate-500/10 text-[11px] font-medium">
                            {p.tax_name}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    )}
                    {isColVisible('cf1') && <td className="py-3 px-3.5 whitespace-nowrap">{parseCf(p.custom_fields_json, 1)}</td>}
                    {isColVisible('cf2') && <td className="py-3 px-3.5 whitespace-nowrap">{parseCf(p.custom_fields_json, 2)}</td>}
                    {isColVisible('cf3') && <td className="py-3 px-3.5 whitespace-nowrap">{parseCf(p.custom_fields_json, 3)}</td>}
                    {isColVisible('cf4') && <td className="py-3 px-3.5 whitespace-nowrap">{parseCf(p.custom_fields_json, 4)}</td>}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-500/5 border border-slate-500/12 text-xs no-print">
        {selectedIds.length > 0 && (
          <span
            style={{ color: 'var(--ss-accent)' }}
            className="px-2.5 py-1 rounded-lg bg-slate-500/10 font-bold ss-num"
          >
            {selectedIds.length} {isBn ? 'টি সিলেক্টেড' : 'selected'}
          </span>
        )}
        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={() => void onRunBulk('delete')}
          className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-40 transition-colors cursor-pointer"
        >
          Delete Selected
        </button>
        <button
          type="button"
          disabled={!bulkLocId || selectedIds.length === 0}
          onClick={() => void onRunBulk('add_to_location')}
          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-40 transition-colors cursor-pointer"
        >
          Add to location
        </button>
        <button
          type="button"
          disabled={!bulkLocId || selectedIds.length === 0}
          onClick={() => void onRunBulk('remove_from_location')}
          className="px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-800 text-white font-semibold disabled:opacity-40 transition-colors cursor-pointer"
        >
          Remove from location
        </button>
        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={() => void onRunBulk('deactivate')}
          className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold disabled:opacity-40 transition-colors cursor-pointer"
        >
          Deactivate Selected
        </button>
        <div className="w-44">
          <SelectField
            ariaLabel="Bulk location selector"
            size="sm"
            searchable={false}
            value={bulkLocId}
            onChange={setBulkLocId}
            options={[
              { value: '', label: isBn ? 'শাখা বাছাই করুন...' : 'Select location...' },
              ...(meta?.locations ?? []).map((l) => ({
                value: String(l.id),
                label: l.name,
              })),
            ]}
          />
        </div>
      </div>
    </>
  );
}
