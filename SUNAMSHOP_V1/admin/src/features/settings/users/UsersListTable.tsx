import { Link } from 'react-router-dom';
import { Eye, Loader2, Mail, Pencil, Shield, Trash2 } from 'lucide-react';
import { Can } from '../../../lib/permissions';
import type { StaffUser } from './usersListTypes';

interface UsersListTableProps {
  isBn: boolean;
  isLoading: boolean;
  paginatedUsers: StaffUser[];
  currentUserId?: number;
  isColVisible: (key: string) => boolean;
  onViewUser: (u: StaffUser) => void;
  onDeleteUser: (u: StaffUser) => void;
}

export function UsersListTable({
  isBn,
  isLoading,
  paginatedUsers,
  currentUserId,
  isColVisible,
  onViewUser,
  onDeleteUser,
}: UsersListTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-500/15">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-500/15 bg-slate-500/8 text-slate-600 uppercase tracking-wider text-[10px]">
            {isColVisible('username') && (
              <th className="py-3 px-3.5 font-semibold">{isBn ? 'ইউজারনেম' : 'Username'}</th>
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
                          {u.id === currentUserId && (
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
                        onClick={() => onViewUser(u)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-500/10 text-slate-700 hover:bg-slate-500/20 font-medium transition cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        {isBn ? 'দেখুন' : 'View'}
                      </button>
                      <Can permission="user.delete">
                        {u.id !== currentUserId && (
                          <button
                            type="button"
                            onClick={() => onDeleteUser(u)}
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
  );
}
