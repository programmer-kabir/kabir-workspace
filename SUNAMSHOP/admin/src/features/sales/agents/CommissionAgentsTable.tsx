import { Award, Edit2, Loader2, Mail, MapPin, Phone, Plus, Trash2 } from 'lucide-react';
import type { AgentRow } from './commissionAgentsTypes';

interface CommissionAgentsTableProps {
  isBn: boolean;
  isLoading: boolean;
  paginatedRows: AgentRow[];
  isColVisible: (key: string) => boolean;
  onAddNew: () => void;
  onEdit: (a: AgentRow) => void;
  onDelete: (a: AgentRow) => void;
}

export function CommissionAgentsTable({
  isBn,
  isLoading,
  paginatedRows,
  isColVisible,
  onAddNew,
  onEdit,
  onDelete,
}: CommissionAgentsTableProps) {
  return (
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
                    onClick={onAddNew}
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
                        onClick={() => onEdit(a)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-medium transition cursor-pointer"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>{isBn ? 'এডিট' : 'Edit'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(a)}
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
  );
}
