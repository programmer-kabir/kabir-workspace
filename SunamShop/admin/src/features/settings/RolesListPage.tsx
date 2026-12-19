import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  KeyRound,
  Loader2,
  Lock,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserCog,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Can } from '../../lib/permissions';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';

interface RoleRow {
  id: number;
  name: string;
  display_name: string;
  is_system: number;
  permissions_count: number;
}

export function RolesListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RoleRow | null>(null);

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
    queryKey: ['admin-roles'],
    queryFn: () => apiRequest<{ roles: RoleRow[] }>('/settings/roles'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/settings/roles?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setErrorMsg(null);
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-roles'] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete role.');
      setDeleteTarget(null);
    },
  });

  const allRoles = data?.roles ?? [];
  const totalRoles = allRoles.length;
  const systemRolesCount = allRoles.filter((r) => Boolean(r.is_system)).length;
  const customRolesCount = totalRoles - systemRolesCount;

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allRoles;
    return allRoles.filter((r) =>
      `${r.display_name} ${r.name}`.toLowerCase().includes(q)
    );
  }, [allRoles, search]);

  const paginatedRoles = paginateRows(filteredRoles);

  const columns = [
    { key: 'name', label: isBn ? 'ভূমিকাসমূহ' : 'Role Name' },
    { key: 'slug', label: 'Slug' },
    { key: 'permissions', label: 'Assigned Permissions' },
    { key: 'type', label: isBn ? 'ধরন' : 'Role Type' },
  ];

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
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn ? 'ভূমিকাসমূহ (Manage Roles)' : 'Manage Roles'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? '২৯টি permission group দিয়ে নতুন role (যেমন: Cashier, Manager) তৈরি ও নিয়ন্ত্রণ করুন'
                : 'Create and control staff roles with 29 granular permission groups'}
            </p>
          </div>
        </div>

        <Can permission="role.create">
          <Link
            to="/roles/create"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
          >
            <Plus className="w-4 h-4" />
            {isBn ? 'নতুন রোল যোগ করুন' : 'Add Role'}
          </Link>
        </Can>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'মোট রোল' : 'Total Roles'}
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{totalRoles}</div>
          </div>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <ShieldCheck className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'কাস্টম রোল' : 'Custom Roles'}
            </div>
            <div className="text-xl font-bold text-sky-600 mt-0.5">{customRolesCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <UserCog className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'সিস্টেম রোল' : 'System Roles'}
            </div>
            <div className="text-xl font-bold text-indigo-600 mt-0.5">{systemRolesCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 space-y-4">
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
          searchPlaceholder={isBn ? 'রোল বা স্লাগ খুঁজুন...' : 'Search role name or slug...'}
          exportConfig={{
            filename: 'roles',
            title: 'Manage Roles',
            headers: ['Role Name', 'Slug', 'Assigned Permissions', 'Type'],
            rows: filteredRoles.map((r) => [
              r.display_name,
              r.name,
              `${r.permissions_count} permissions`,
              r.is_system ? 'System Admin' : 'Custom',
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-500/15 bg-slate-500/8 text-slate-600 uppercase tracking-wider text-[10px]">
                {isColVisible('name') && (
                  <th className="py-3 px-3.5 font-semibold">
                    {isBn ? 'ভূমিকাসমূহ' : 'Role Name'}
                  </th>
                )}
                {isColVisible('slug') && <th className="py-3 px-3 font-semibold">Slug</th>}
                {isColVisible('permissions') && (
                  <th className="py-3 px-3 font-semibold">Assigned Permissions</th>
                )}
                {isColVisible('type') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'ধরন' : 'Type'}</th>
                )}
                <th className="py-3 px-3.5 font-semibold text-right no-print">
                  {isBn ? 'অ্যাকশন' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isBn ? 'লোড হচ্ছে...' : 'Loading roles...'}</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedRoles.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500">
                    {isBn ? 'কোনো রোল পাওয়া যায়নি।' : 'No roles found.'}
                  </td>
                </tr>
              ) : (
                paginatedRoles.map((r) => {
                  const initial = (r.display_name || r.name || 'R').trim().charAt(0).toUpperCase();
                  return (
                    <tr key={r.id} className="hover:bg-slate-500/5 transition-colors">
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
                            <span className="font-semibold text-slate-900">{r.display_name}</span>
                          </div>
                        </td>
                      )}

                      {isColVisible('slug') && (
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-700 font-mono text-[11px]">
                            {r.name}
                          </span>
                        </td>
                      )}

                      {isColVisible('permissions') && (
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 font-semibold text-[11px]">
                            <KeyRound className="w-3 h-3" />
                            {r.permissions_count} permissions
                          </span>
                        </td>
                      )}

                      {isColVisible('type') && (
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                              r.is_system
                                ? 'bg-amber-500/12 text-amber-700'
                                : 'bg-emerald-500/12 text-emerald-700'
                            }`}
                          >
                            {r.is_system
                              ? isBn
                                ? 'সিস্টেম ডিফল্ট'
                                : 'System Built-in'
                              : isBn
                                ? 'কাস্টম রোল'
                                : 'Custom Role'}
                          </span>
                        </td>
                      )}

                      <td className="py-3 px-3.5 text-right no-print">
                        {r.is_system ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-500/8 text-slate-500 text-[11px] font-medium">
                            <Lock className="w-3 h-3" />
                            Built-in System Admin
                          </span>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Can permission="role.update">
                              <Link
                                to={`/roles/${r.id}/edit`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-medium transition"
                              >
                                <Pencil className="w-3 h-3" />
                                {isBn ? 'এডিট' : 'Edit'}
                              </Link>
                            </Can>
                            <Can permission="role.delete">
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(r)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 font-medium transition cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                {isBn ? 'ডিলিট' : 'Delete'}
                              </button>
                            </Can>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <DataTablePagination
          total={filteredRoles.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleteMutation.isPending && setDeleteTarget(null)}
        title={isBn ? 'রোল ডিলিট করুন' : 'Delete Role'}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600 leading-relaxed">
            {isBn
              ? `আপনি কি নিশ্চিতভাবে "${deleteTarget?.display_name ?? ''}" রোলটি ডিলিট করতে চান?`
              : `Are you sure you want to delete role "${deleteTarget?.display_name ?? ''}"?`}
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button"
              disabled={deleteMutation.isPending}
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-60 cursor-pointer"
            >
              {deleteMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {deleteMutation.isPending
                ? isBn
                  ? 'ডিলিট হচ্ছে...'
                  : 'Deleting...'
                : isBn
                  ? 'ডিলিট করুন'
                  : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
