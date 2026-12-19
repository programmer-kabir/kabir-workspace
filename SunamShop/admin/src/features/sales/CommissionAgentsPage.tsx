import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Award,
  BadgePercent,
  Edit2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';

interface AgentRow {
  id: number;
  prefix: string | null;
  first_name: string;
  last_name: string | null;
  name: string;
  email: string | null;
  contact_no: string;
  address: string;
  cmmsn_percent: number;
}

export function CommissionAgentsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [prefix, setPrefix] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [contactNo, setContactNo] = useState('');
  const [address, setAddress] = useState('');
  const [cmmsnPercent, setCmmsnPercent] = useState('0');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AgentRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const {
    pageSize,
    setPageSize,
    page,
    setPage,
    hiddenCols,
    toggleColumn,
    isColVisible,
    paginateRows,
  } = useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-commission-agents'],
    queryFn: () => apiRequest<{ agents: AgentRow[] }>('/settings/commission-agents'),
  });

  const rows = data?.agents ?? [];

  const avgCommission = rows.length
    ? (rows.reduce((sum, a) => sum + Number(a.cmmsn_percent || 0), 0) / rows.length).toFixed(2)
    : '0.00';
  const maxCommission = rows.length
    ? Math.max(...rows.map((a) => Number(a.cmmsn_percent || 0))).toFixed(2)
    : '0.00';

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((a) =>
      `${a.name} ${a.email ?? ''} ${a.contact_no ?? ''} ${a.address ?? ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [rows, search]);

  const paginatedRows = paginateRows(filteredRows);

  const columns = [
    { key: 'name', label: isBn ? 'নাম' : 'Agent Name' },
    { key: 'email', label: isBn ? 'ইমেইল' : 'Email' },
    { key: 'contact', label: isBn ? 'যোগাযোগ নম্বর' : 'Contact Number' },
    { key: 'address', label: isBn ? 'ঠিকানা' : 'Address' },
    { key: 'commission', label: isBn ? 'বিক্রয় কমিশন (%)' : 'Commission (%)' },
  ];

  const openNew = () => {
    setEditId(null);
    setModalError(null);
    setPrefix('');
    setFirstName('');
    setLastName('');
    setEmail('');
    setContactNo('');
    setAddress('');
    setCmmsnPercent('0');
    setModalOpen(true);
  };

  const openEdit = (a: AgentRow) => {
    setEditId(a.id);
    setModalError(null);
    setPrefix(a.prefix ?? '');
    setFirstName(a.first_name);
    setLastName(a.last_name ?? '');
    setEmail(a.email ?? '');
    setContactNo(a.contact_no ?? '');
    setAddress(a.address ?? '');
    setCmmsnPercent(String(a.cmmsn_percent ?? 0));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSaving(true);
    try {
      const body = {
        prefix,
        first_name: firstName,
        last_name: lastName,
        email,
        contact_no: contactNo,
        address,
        cmmsn_percent: Number(cmmsnPercent || 0),
      };
      if (editId) {
        await apiRequest(`/settings/commission-agents?id=${editId}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
      } else {
        await apiRequest('/settings/commission-agents', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      }
      setModalOpen(false);
      await qc.invalidateQueries({ queryKey: ['admin-commission-agents'] });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save commission agent.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setPageError(null);
    try {
      await apiRequest(`/settings/commission-agents?id=${deleteTarget.id}`, { method: 'DELETE' });
      await qc.invalidateQueries({ queryKey: ['admin-commission-agents'] });
      setDeleteTarget(null);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to delete commission agent.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn
                ? 'সেলস কমিশন এজেন্ট (Sales Commission Agents)'
                : 'Sales Commission Agents'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'বিক্রয় প্রতিনিধির কমিশন হার (%) ও প্রোফাইল ব্যবস্থাপনা করুন'
                : 'Manage sales representatives and their commission percentage rates'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition cursor-pointer"
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
        >
          <Plus className="w-4 h-4" />
          {isBn ? 'নতুন এজেন্ট যোগ করুন' : 'Add Commission Agent'}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'মোট কমিশন এজেন্ট' : 'Total Agents'}
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{rows.length}</div>
          </div>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'গড় কমিশন হার' : 'Average Commission'}
            </div>
            <div className="text-xl font-bold text-emerald-600 mt-0.5">{avgCommission}%</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <BadgePercent className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'সর্বোচ্চ কমিশন হার' : 'Highest Commission'}
            </div>
            <div className="text-xl font-bold text-indigo-600 mt-0.5">{maxCommission}%</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
      </div>

      {pageError && (
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4">
        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          pageSize={pageSize}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
          columns={columns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          searchPlaceholder={
            isBn
              ? 'এজেন্টের নাম, মোবাইল বা ইমেইল খুঁজুন...'
              : 'Search agent name, email, or phone...'
          }
          exportConfig={{
            filename: 'sales-commission-agents',
            title: 'Sales Commission Agents',
            headers: ['Name', 'Email', 'Contact Number', 'Address', 'Commission (%)'],
            rows: filteredRows.map((a) => [
              a.name,
              a.email ?? '-',
              a.contact_no || '-',
              a.address || '-',
              `${a.cmmsn_percent}%`,
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-500/8 text-slate-600 border-b border-slate-500/15 uppercase tracking-wider text-[10px]">
                {isColVisible('name') && (
                  <th className="py-3 px-3.5 font-semibold">{isBn ? 'নাম' : 'Name'}</th>
                )}
                {isColVisible('email') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'ইমেইল' : 'Email'}</th>
                )}
                {isColVisible('contact') && (
                  <th className="py-3 px-3 font-semibold">
                    {isBn ? 'যোগাযোগ নম্বর' : 'Contact Number'}
                  </th>
                )}
                {isColVisible('address') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'ঠিকানা' : 'Address'}</th>
                )}
                {isColVisible('commission') && (
                  <th className="py-3 px-3 font-semibold">
                    {isBn ? 'বিক্রয় কমিশন (%)' : 'Sales Commission (%)'}
                  </th>
                )}
                <th className="py-3 px-3.5 font-semibold text-right no-print">
                  {isBn ? 'অ্যাকশন' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isBn ? 'লোড হচ্ছে...' : 'Loading agents...'}</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2.5">
                      <div className="w-11 h-11 rounded-2xl bg-slate-500/8 text-slate-400 flex items-center justify-center">
                        <Award className="w-5 h-5" />
                      </div>
                      <div className="text-slate-600 font-medium">
                        {isBn
                          ? 'কোনো কমিশন এজেন্ট যুক্ত করা হয়নি।'
                          : 'No sales commission agents found.'}
                      </div>
                      <button
                        type="button"
                        onClick={openNew}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-2xs hover:opacity-95 transition cursor-pointer"
                        style={{
                          backgroundColor: 'var(--ss-accent)',
                          color: 'var(--ss-sidebar-active-text)',
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {isBn ? 'প্রথম এজেন্ট যোগ করুন' : 'Add First Agent'}
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRows.map((a) => {
                  const initial = (a.name || a.first_name || 'A').trim().charAt(0).toUpperCase();
                  return (
                    <tr key={a.id} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('name') && (
                        <td className="py-3 px-3.5">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
                              style={{
                                backgroundColor:
                                  'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
                                color: 'var(--ss-accent)',
                              }}
                            >
                              {initial}
                            </span>
                            <span className="font-semibold text-slate-900">{a.name}</span>
                          </div>
                        </td>
                      )}

                      {isColVisible('email') && (
                        <td className="py-3 px-3 text-slate-600">
                          {a.email ? (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="w-3 h-3 text-slate-400" />
                              {a.email}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      )}

                      {isColVisible('contact') && (
                        <td className="py-3 px-3 text-slate-700">
                          {a.contact_no ? (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3 text-slate-400" />
                              {a.contact_no}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      )}

                      {isColVisible('address') && (
                        <td className="py-3 px-3 text-slate-600 max-w-xs truncate">
                          {a.address ? (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate">{a.address}</span>
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      )}

                      {isColVisible('commission') && (
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 font-semibold text-[11px]">
                            {a.cmmsn_percent}%
                          </span>
                        </td>
                      )}

                      <td className="py-3 px-3.5 text-right no-print">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(a)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-medium transition cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>{isBn ? 'এডিট' : 'Edit'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(a)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 font-medium transition cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>{isBn ? 'ডিলিট' : 'Delete'}</span>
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

        <DataTablePagination
          total={filteredRows.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Add / Edit Agent Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editId
            ? isBn
              ? 'কমিশন এজেন্ট এডিট করুন'
              : 'Edit Sales Commission Agent'
            : isBn
              ? 'নতুন কমিশন এজেন্ট যোগ করুন'
              : 'Add Sales Commission Agent'
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {modalError && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Prefix</label>
              <input
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                placeholder="Mr / Ms"
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isBn ? 'প্রথম নাম *' : 'First Name *'}
              </label>
              <input
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isBn ? 'শেষ নাম' : 'Last Name'}
              </label>
              <input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isBn ? 'ইমেইল' : 'Email'}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isBn ? 'যোগাযোগ নম্বর' : 'Contact Number'}
              </label>
              <input
                value={contactNo}
                onChange={(e) => setContactNo(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isBn ? 'ঠিকানা' : 'Address'}
              </label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Sales Commission Percentage (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={cmmsnPercent}
                onChange={(e) => setCmmsnPercent(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Close'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={isBn ? 'এজেন্ট ডিলিট করুন' : 'Delete Commission Agent'}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600 leading-relaxed">
            {isBn
              ? `আপনি কি নিশ্চিতভাবে "${deleteTarget?.name ?? ''}" এজেন্টটি ডিলিট করতে চান?`
              : `Are you sure you want to delete "${deleteTarget?.name ?? ''}"?`}
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void confirmDelete()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-60 cursor-pointer"
            >
              {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {deleting ? (isBn ? 'ডিলিট হচ্ছে...' : 'Deleting...') : isBn ? 'ডিলিট করুন' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
