import { Link } from 'react-router-dom';
import { KeyRound, Loader2, Lock, Pencil, Trash2 } from 'lucide-react';
import { Can } from '../../../lib/permissions';
import type { RoleRow } from './rolesListTypes';

interface RolesListTableProps {
  isBn: boolean;
  isLoading: boolean;
  paginatedRoles: RoleRow[];
  isColVisible: (key: string) => boolean;
  onDeleteRequest: (r: RoleRow) => void;
}

export function RolesListTable({
  isBn,
  isLoading,
  paginatedRoles,
  isColVisible,
  onDeleteRequest,
}: RolesListTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-500/15">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-500/15 bg-slate-500/8 text-slate-600 uppercase tracking-wider text-[10px]">
            {isColVisible('name') && (
              <th className="py-3 px-3.5 font-semibold">{isBn ? 'ভূমিকাসমূহ' : 'Role Name'}</th>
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
                            onClick={() => onDeleteRequest(r)}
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
  );
}
