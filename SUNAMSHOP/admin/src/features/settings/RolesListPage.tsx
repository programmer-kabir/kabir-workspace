import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Loader2, Lock, Plus, ShieldCheck, UserCog } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Can } from '../../lib/permissions';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import {
  getRolesColumns,
  getRolesExportConfig,
  type RoleRow,
} from './roles/rolesListTypes';
import { RolesListTable } from './roles/RolesListTable';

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
    queryFn: () =>
      apiRequest<{
        roles: RoleRow[];
        permissions?: Array<{ id: number; name: string; group_name: string; label: string }>;
      }>('/settings/roles'),
  });

  const groupCount = useMemo(() => {
    const perms = data?.permissions ?? [];
    return new Set(perms.map((p) => p.group_name)).size;
  }, [data?.permissions]);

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
  const columns = getRolesColumns(isBn);

  return (
    <div className="space-y-4">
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
                ? `${groupCount > 0 ? `${groupCount}টি` : 'সব'} permission group দিয়ে নতুন role (যেমন: Cashier, Manager) তৈরি ও নিয়ন্ত্রণ করুন`
                : `Create and control staff roles with ${groupCount > 0 ? groupCount : 'all'} granular permission groups`}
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
          exportConfig={getRolesExportConfig(filteredRoles)}
        />

        <RolesListTable
          isBn={isBn}
          isLoading={isLoading}
          paginatedRoles={paginatedRoles}
          isColVisible={isColVisible}
          onDeleteRequest={setDeleteTarget}
        />

        <DataTablePagination
          total={filteredRoles.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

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
