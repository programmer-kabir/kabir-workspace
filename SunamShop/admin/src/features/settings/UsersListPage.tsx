import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  KeyRound,
  Loader2,
  Mail,
  Pencil,
  Plus,
  Shield,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { Can } from '../../lib/permissions';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';

export interface StaffUser {
  id: number;
  prefix: string | null;
  first_name: string;
  last_name: string | null;
  username: string;
  email: string | null;
  role_id: number | null;
  role_name: string | null;
  role_display_name: string | null;
  allow_login: number;
  is_active: number;
  cmmsn_percent: string;
  max_sales_discount_percent: string | null;
  selected_contacts?: number;
  location_ids_json: number[];
  more_info_json: Record<string, string>;
  bank_details_json: Record<string, string>;
  hrm_details_json: Record<string, string>;
}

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

  const columns = [
    { key: 'username', label: isBn ? 'ইউজারনেম' : 'Username' },
    { key: 'name', label: isBn ? 'নাম' : 'Name' },
    { key: 'role', label: isBn ? 'ভূমিকা' : 'Role' },
    { key: 'email', label: isBn ? 'ইমেইল' : 'Email' },
    { key: 'login', label: isBn ? 'লগইন' : 'Login Access' },
    { key: 'status', label: isBn ? 'স্ট্যাটাস' : 'Status' },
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'মোট ব্যবহারকারী' : 'Total Users'}
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{totalUsers}</div>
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
              {isBn ? 'সক্রিয় ইউজার' : 'Active Users'}
            </div>
            <div className="text-xl font-bold text-emerald-600 mt-0.5">{activeUsers}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'নিষ্ক্রিয় ইউজার' : 'Inactive Users'}
            </div>
            <div className="text-xl font-bold text-slate-700 mt-0.5">{inactiveUsers}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-slate-500/10 text-slate-600 flex items-center justify-center shrink-0">
            <XCircle className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'লগইন অনুমোদিত' : 'Login Enabled'}
            </div>
            <div className="text-xl font-bold text-indigo-600 mt-0.5">{loginAllowedUsers}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <KeyRound className="w-4 h-4" />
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
        {/* Status Filter Pills */}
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
          exportConfig={{
            filename: 'users',
            title: 'Users List',
            headers: ['Username', 'Name', 'Role', 'Email', 'Login Access', 'Status'],
            rows: filteredUsers.map((u) => [
              u.username,
              [u.prefix, u.first_name, u.last_name].filter(Boolean).join(' '),
              u.role_display_name ?? u.role_name ?? '',
              u.email ?? '',
              u.allow_login ? 'Allowed' : 'Disabled',
              u.is_active ? 'Active' : 'Inactive',
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-500/15 bg-slate-500/8 text-slate-600 uppercase tracking-wider text-[10px]">
                {isColVisible('username') && (
                  <th className="py-3 px-3.5 font-semibold">
                    {isBn ? 'ইউজারনেম' : 'Username'}
                  </th>
                )}
                {isColVisible('name') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'নাম' : 'Name'}</th>
                )}
                {isColVisible('role') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'ভূমিকা' : 'Role'}</th>
                )}
                {isColVisible('email') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'ইমেইল' : 'Email'}</th>
                )}
                {isColVisible('login') && (
                  <th className="py-3 px-3 font-semibold">
                    {isBn ? 'লগইন অ্যাক্সেস' : 'Login Access'}
                  </th>
                )}
                {isColVisible('status') && (
                  <th className="py-3 px-3 font-semibold">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
                )}
                <th className="py-3 px-3.5 font-semibold text-right no-print">
                  {isBn ? 'অ্যাকশন' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isBn ? 'লোড হচ্ছে...' : 'Loading users...'}</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    {isBn ? 'কোনো ব্যবহারকারী পাওয়া যায়নি।' : 'No users found.'}
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((u) => {
                  const fullName = [u.prefix, u.first_name, u.last_name].filter(Boolean).join(' ');
                  const initial = (u.first_name || u.username || 'U').trim().charAt(0).toUpperCase();
                  return (
                    <tr key={u.id} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('username') && (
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
                            <div>
                              <div className="font-semibold text-slate-900">{u.username}</div>
                              {u.id === currentUser?.id && (
                                <span className="text-[10px] font-semibold text-sky-600">
                                  {isBn ? '(বর্তমান অ্যাকাউন্ট)' : '(You)'}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                      )}

                      {isColVisible('name') && (
                        <td className="py-3 px-3 font-medium text-slate-800">{fullName || '—'}</td>
                      )}

                      {isColVisible('role') && (
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-700 font-semibold text-[11px]">
                            <Shield className="w-3 h-3" />
                            {u.role_display_name ?? u.role_name ?? '—'}
                          </span>
                        </td>
                      )}

                      {isColVisible('email') && (
                        <td className="py-3 px-3 text-slate-600">
                          {u.email ? (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="w-3 h-3 text-slate-400" />
                              {u.email}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      )}

                      {isColVisible('login') && (
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium ${
                              u.allow_login
                                ? 'bg-indigo-500/10 text-indigo-700'
                                : 'bg-slate-500/10 text-slate-500'
                            }`}
                          >
                            {u.allow_login
                              ? isBn
                                ? 'অনুমোদিত'
                                : 'Allowed'
                              : isBn
                                ? 'বন্ধ'
                                : 'Disabled'}
                          </span>
                        </td>
                      )}

                      {isColVisible('status') && (
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              u.is_active
                                ? 'bg-emerald-500/12 text-emerald-700'
                                : 'bg-slate-500/12 text-slate-600'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                u.is_active ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                            />
                            {u.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                      )}

                      <td className="py-3 px-3.5 text-right no-print">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Can permission="user.update">
                            <Link
                              to={`/users/${u.id}/edit`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-medium transition"
                            >
                              <Pencil className="w-3 h-3" />
                              {isBn ? 'এডিট' : 'Edit'}
                            </Link>
                          </Can>
                          <button
                            type="button"
                            onClick={() => setViewingUser(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-500/10 text-slate-700 hover:bg-slate-500/20 font-medium transition cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            {isBn ? 'দেখুন' : 'View'}
                          </button>
                          <Can permission="user.delete">
                            {u.id !== currentUser?.id && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(u)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 font-medium transition cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                {isBn ? 'ডিলিট' : 'Delete'}
                              </button>
                            )}
                          </Can>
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
          total={filteredUsers.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* View User Details Modal */}
      <Modal
        open={!!viewingUser}
        title={isBn ? 'ব্যবহারকারীর বিস্তারিত তথ্য' : 'User Profile Details'}
        onClose={() => setViewingUser(null)}
        maxWidth="max-w-lg"
      >
        {viewingUser && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-500/6 border border-slate-500/15">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--ss-accent) 14%, transparent)',
                  color: 'var(--ss-accent)',
                }}
              >
                {(viewingUser.first_name || viewingUser.username || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm text-slate-900 truncate">
                  {[viewingUser.prefix, viewingUser.first_name, viewingUser.last_name]
                    .filter(Boolean)
                    .join(' ') || viewingUser.username}
                </div>
                <div className="text-slate-500 truncate">@{viewingUser.username}</div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                  viewingUser.is_active
                    ? 'bg-emerald-500/12 text-emerald-700'
                    : 'bg-slate-500/12 text-slate-600'
                }`}
              >
                {viewingUser.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Detail
                label={isBn ? 'নাম' : 'Full Name'}
                value={
                  [viewingUser.prefix, viewingUser.first_name, viewingUser.last_name]
                    .filter(Boolean)
                    .join(' ') || '—'
                }
              />
              <Detail label={isBn ? 'ইউজারনেম' : 'Username'} value={viewingUser.username} />
              <Detail label={isBn ? 'ইমেইল' : 'Email'} value={viewingUser.email ?? '—'} />
              <Detail
                label={isBn ? 'ভূমিকা' : 'Role'}
                value={viewingUser.role_display_name ?? viewingUser.role_name ?? '—'}
              />
              <Detail
                label="Sales Commission %"
                value={`${viewingUser.cmmsn_percent ?? '0.00'}%`}
              />
              <Detail
                label="Max Discount %"
                value={viewingUser.max_sales_discount_percent || 'No limit'}
              />
              <Detail
                label="Department"
                value={viewingUser.hrm_details_json?.department || '—'}
              />
              <Detail
                label="Designation"
                value={viewingUser.hrm_details_json?.designation || '—'}
              />
              <Detail
                label="Basic Salary"
                value={viewingUser.hrm_details_json?.basic_salary || '—'}
              />
              <Detail
                label="Bank Name"
                value={viewingUser.bank_details_json?.bank_name || '—'}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
              <Can permission="user.update">
                <Link
                  to={`/users/${viewingUser.id}/edit`}
                  onClick={() => setViewingUser(null)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold text-white"
                  style={{
                    backgroundColor: 'var(--ss-accent)',
                    color: 'var(--ss-sidebar-active-text)',
                  }}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  {isBn ? 'প্রোফাইল এডিট করুন' : 'Edit Profile'}
                </Link>
              </Can>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleteMutation.isPending && setDeleteTarget(null)}
        title={isBn ? 'ব্যবহারকারী ডিলিট করুন' : 'Delete User'}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600 leading-relaxed">
            {isBn
              ? `আপনি কি নিশ্চিতভাবে "${deleteTarget?.username ?? ''}" অ্যাকাউন্টটি ডিলিট করতে চান?`
              : `Are you sure you want to delete user "${deleteTarget?.username ?? ''}"?`}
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

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-2.5 rounded-xl bg-slate-500/5 border border-slate-500/12">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="font-semibold text-slate-800 mt-0.5 break-all">{value}</div>
    </div>
  );
}
