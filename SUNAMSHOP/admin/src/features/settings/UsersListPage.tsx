import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Plus, Users } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { Can } from '../../lib/permissions';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import {
  getUsersColumns,
  getUsersExportConfig,
  type StaffUser,
} from './users/usersListTypes';
import { UsersListKpiStrip } from './users/UsersListKpiStrip';
import { UsersListTable } from './users/UsersListTable';
import { UserViewModal } from './users/UserViewModal';
import { UserDeleteConfirmModal } from './users/UserDeleteConfirmModal';

export type { StaffUser };

export function UsersListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [viewingUser, setViewingUser] = useState<StaffUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StaffUser | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
    queryKey: ['admin-users', search],
    queryFn: () =>
      apiRequest<{ users: StaffUser[] }>(
        `/settings/users?search=${encodeURIComponent(search)}`
      ),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/settings/users?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setErrorMsg(null);
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete user.');
      setDeleteTarget(null);
    },
  });

  const allUsers = data?.users ?? [];
  const totalUsers = allUsers.length;
  const activeUsers = allUsers.filter((u) => Boolean(u.is_active)).length;
  const inactiveUsers = totalUsers - activeUsers;
  const loginAllowedUsers = allUsers.filter((u) => Boolean(u.allow_login)).length;

  const filteredUsers = useMemo(() => {
    return allUsers.filter((u) => {
      if (statusFilter === 'active' && !u.is_active) return false;
      if (statusFilter === 'inactive' && u.is_active) return false;
      return true;
    });
  }, [allUsers, statusFilter]);

  const paginatedUsers = paginateRows(filteredUsers);
  const columns = getUsersColumns(isBn);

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
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn ? 'ব্যবহারকারী (Manage Users)' : 'Manage Users'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'সব ইউজার, স্টাফ অ্যাকাউন্ট, রোল ও শাখার অনুমতি পরিচালনা করুন'
                : 'Manage staff accounts, assigned roles, login access, and branch permissions'}
            </p>
          </div>
        </div>

        <Can permission="user.create">
          <Link
            to="/users/create"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
          >
            <Plus className="w-4 h-4" />
            {isBn ? 'নতুন ইউজার যোগ করুন' : 'Add User'}
          </Link>
        </Can>
      </div>

      <UsersListKpiStrip
        isBn={isBn}
        totalUsers={totalUsers}
        activeUsers={activeUsers}
        inactiveUsers={inactiveUsers}
        loginAllowedUsers={loginAllowedUsers}
      />

      {errorMsg && (
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-500/12 pb-3">
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-500/8 p-1">
            {[
              { key: 'all' as const, label: isBn ? `সব (${totalUsers})` : `All (${totalUsers})` },
              {
                key: 'active' as const,
                label: isBn ? `সক্রিয় (${activeUsers})` : `Active (${activeUsers})`,
              },
              {
                key: 'inactive' as const,
                label: isBn ? `নিষ্ক্রিয় (${inactiveUsers})` : `Inactive (${inactiveUsers})`,
              },
            ].map((pill) => {
              const active = statusFilter === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(pill.key);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    active ? 'shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--ss-accent)',
                          color: 'var(--ss-sidebar-active-text)',
                        }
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
            isBn ? 'ইউজারনেম, নাম বা ইমেইল খুঁজুন...' : 'Search username, name, or email...'
          }
          exportConfig={getUsersExportConfig(filteredUsers)}
        />

        <UsersListTable
          isBn={isBn}
          isLoading={isLoading}
          paginatedUsers={paginatedUsers}
          currentUserId={currentUser?.id}
          isColVisible={isColVisible}
          onViewUser={setViewingUser}
          onDeleteUser={setDeleteTarget}
        />

        <DataTablePagination
          total={filteredUsers.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      <UserViewModal
        isBn={isBn}
        viewingUser={viewingUser}
        onClose={() => setViewingUser(null)}
      />

      <UserDeleteConfirmModal
        isBn={isBn}
        deleteTarget={deleteTarget}
        pending={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
