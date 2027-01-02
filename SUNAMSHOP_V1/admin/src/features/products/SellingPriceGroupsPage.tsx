import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, FileUp, Tags, Upload } from 'lucide-react';
import { API_BASE, apiRequest, getStoredToken } from '../../lib/api';
import { useDataTableState } from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { ActionButtons, MetaShell, ModalActions, ModalInput } from './meta/CatalogMetaShared';

export function SellingPriceGroupsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [ioMsg, setIoMsg] = useState<string | null>(null);

  const { pageSize, setPageSize, page, setPage, paginateRows } = useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-price-groups'],
    queryFn: () =>
      apiRequest<{ price_groups: Record<string, unknown>[] }>('/products/price-groups'),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => apiRequest(`/products/price-groups?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-price-groups'] }),
  });

  const openModal = (row?: Record<string, unknown>) => {
    setEditing(row ?? null);
    setName(String(row?.name ?? ''));
    setDescription(String(row?.description ?? ''));
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest(editing ? `/products/price-groups?id=${editing.id}` : '/products/price-groups', {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify({ name, description, is_active: 1 }),
    });
    setOpen(false);
    void qc.invalidateQueries({ queryKey: ['admin-price-groups'] });
  };

  const exportGroupPrices = async () => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/products/price-group-io?export=1`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      setIoMsg(isBn ? 'CSV এক্সপোর্ট ব্যর্থ হয়েছে।' : `Export failed (${res.status}).`);
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'selling_price_group_prices.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importGroupPrices = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest<{ updated: number }>('/products/price-group-io', {
        method: 'POST',
        body: fd,
      });
      setIoMsg(
        isBn
          ? `${res.updated}টি গ্রুপ প্রাইস এন্ট্রি আপডেট হয়েছে।`
          : `Updated ${res.updated} group price entries.`
      );
      setFile(null);
    } catch (err) {
      setIoMsg(
        err instanceof Error
          ? err.message
          : isBn
            ? 'গ্রুপ প্রাইস ইমপোর্ট ব্যর্থ হয়েছে।'
            : 'Group price import failed.'
      );
    }
  };

  const rows = (data?.price_groups ?? []).filter((g) =>
    String(g.name).toLowerCase().includes(search.toLowerCase())
  );
  const pagedRows = paginateRows(rows);

  return (
    <div className="space-y-4">
      <MetaShell
        title={isBn ? 'বিক্রয় মূল্যের গ্রুপ (Selling Price Groups)' : 'Selling Price Groups'}
        subtitle={
          isBn
            ? 'হোলসেল ও কাস্টমার টিয়ার অনুযায়ী আলাদা বিক্রয়মূল্য'
            : 'Manage tiered selling price groups & bulk pricing sheets'
        }
        icon={<Tags className="w-5 h-5" />}
        iconClass="bg-rose-500/15 text-rose-600 border-rose-500/20"
        count={rows.length}
        search={search}
        onSearch={(val) => {
          setSearch(val);
          setPage(1);
        }}
        onAdd={() => openModal()}
        addLabel={isBn ? 'নতুন গ্রুপ' : 'Add Price Group'}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        page={page}
        onPageChange={setPage}
        exportConfig={{
          filename: 'selling-price-groups',
          title: isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Groups',
          headers: [isBn ? 'নাম' : 'Name', isBn ? 'বিবরণ' : 'Description'],
          rows: rows.map((r) => [String(r.name), String(r.description || '')]),
        }}
      >
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              <th className="py-3 px-4 font-bold">{isBn ? 'নাম' : 'Group Name'}</th>
              <th className="py-3 px-4 font-bold">{isBn ? 'বিবরণ' : 'Description'}</th>
              <th className="py-3 px-4 font-bold text-right no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={3} className="py-10 text-center opacity-55">
                  {isBn ? 'লোড হচ্ছে...' : 'Loading price groups...'}
                </td>
              </tr>
            ) : pagedRows.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-10 text-center opacity-55">
                  {isBn ? 'কোনো গ্রুপ পাওয়া যায়নি।' : 'No price groups found.'}
                </td>
              </tr>
            ) : (
              pagedRows.map((r) => (
                <tr key={String(r.id)} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                  <td className="py-3 px-4 font-semibold">{String(r.name)}</td>
                  <td className="py-3 px-4 opacity-80">{String(r.description || '—')}</td>
                  <ActionButtons
                    isBn={isBn}
                    onEdit={() => openModal(r)}
                    onDelete={() => {
                      if (window.confirm(isBn ? 'গ্রুপটি ডিলিট করবেন?' : 'Delete this price group?')) {
                        delMut.mutate(Number(r.id));
                      }
                    }}
                  />
                </tr>
              ))
            )}
          </tbody>
        </table>
      </MetaShell>

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-3.5 text-xs">
        <div>
          <h2 className="text-sm font-bold">
            {isBn
              ? 'বাল্ক প্রাইস এক্সপোর্ট / ইমপোর্ট (Import/Export Group Prices)'
              : 'Import / Export Selling Price Group Prices'}
          </h2>
          <p className="text-[11px] opacity-55">
            {isBn
              ? 'CSV এক্সপোর্ট করে গ্রুপ রেট এডিট করুন এবং আবার আপলোড করুন'
              : 'Export product prices as CSV, adjust group rates & re-import'}
          </p>
        </div>

        {ioMsg && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{ioMsg}</span>
          </div>
        )}

        <form onSubmit={(e) => void importGroupPrices(e)} className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void exportGroupPrices()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isBn ? 'গ্রুপ প্রাইস CSV ডাউনলোড' : 'Export Group Prices CSV'}</span>
          </button>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-slate-500/30 bg-slate-500/5 hover:bg-slate-500/10 cursor-pointer transition-colors">
            <FileUp className="w-3.5 h-3.5 opacity-60" />
            <span className="max-w-[200px] truncate opacity-80">
              {file ? file.name : isBn ? 'CSV ফাইল বাছাই করুন...' : 'Choose CSV file...'}
            </span>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
          </label>

          <button
            type="submit"
            disabled={!file}
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 disabled:opacity-45 font-bold transition-all cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{isBn ? 'আপলোড করুন' : 'Import CSV'}</span>
          </button>
        </form>

        <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-600 bg-slate-50/70 rounded-xl border border-slate-200 p-3">
          <li>
            {isBn
              ? 'উপরের "গ্রুপ প্রাইস CSV ডাউনলোড" বাটনে ক্লিক করে বর্তমান পণ্যের ফাইল নামান।'
              : 'Export the selling price group prices CSV using the button above.'}
          </li>
          <li>
            {isBn
              ? 'প্রতিটি পণ্যের পাশে সংশ্লিষ্ট প্রাইস গ্রুপের নতুন বিক্রয়মূল্য আপডেট করুন।'
              : 'Update the selling price for each group column without changing SKU headers.'}
          </li>
          <li>
            {isBn
              ? 'আপডেট করা CSV ফাইলটি সিলেক্ট করে "আপলোড করুন" বাটনে ক্লিক করুন।'
              : 'Choose the edited CSV file and click Import CSV to apply prices.'}
          </li>
        </ol>
      </div>

      <Modal
        open={open}
        title={
          editing
            ? isBn
              ? 'প্রাইস গ্রুপ এডিট'
              : 'Edit Price Group'
            : isBn
              ? 'নতুন বিক্রয় মূল্যের গ্রুপ'
              : 'Add Selling Price Group'
        }
        onClose={() => setOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void save(e)} className="space-y-3.5 text-xs">
          <ModalInput label={isBn ? 'নাম *' : 'Group Name *'} value={name} onChange={setName} required />
          <ModalInput label={isBn ? 'বিবরণ' : 'Description'} value={description} onChange={setDescription} />
          <ModalActions isBn={isBn} onClose={() => setOpen(false)} />
        </form>
      </Modal>
    </div>
  );
}
