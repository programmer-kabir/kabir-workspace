import {
  CheckCircle2,
  Edit2,
  Eye,
  FileText,
  MapPin,
  Phone,
  RotateCcw,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { Can } from '../../../lib/permissions';
import { STATUS_BADGE, type InvestorRow } from '../types';
import { InvestorAvatar } from './InvestorMedia';

interface InvestorTableRowProps {
  row: InvestorRow;
  isBn: boolean;
  photoVersion: number;
  actionLoading: boolean;
  isColVisible: (key: string) => boolean;
  onViewDetail: (row: InvestorRow) => void;
  onApprovePending: (row: InvestorRow) => void;
  onEditOrConfirm: (row: InvestorRow, mode: 'edit' | 'confirm_lead') => void;
  onReject: (row: InvestorRow) => void;
  onRevert: (row: InvestorRow) => void;
  onDelete: (row: InvestorRow) => void;
}

export function InvestorTableRow({
  row,
  isBn,
  photoVersion,
  actionLoading,
  isColVisible,
  onViewDetail,
  onApprovePending,
  onEditOrConfirm,
  onReject,
  onRevert,
  onDelete,
}: InvestorTableRowProps) {
  const badge = STATUS_BADGE[row.status];
  const initial = (row.full_name || 'I').trim().charAt(0).toUpperCase();

  return (
    <tr className="hover:bg-slate-500/5 transition-colors">
      {isColVisible('slot') && (
        <td className="py-3 px-3.5 whitespace-nowrap">
          {row.slot_code ? (
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 font-mono text-[11px] font-bold">
              {row.slot_code}
            </span>
          ) : (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-600 font-mono text-[10px] font-semibold">
              #{row.id} · {row.source === 'website' ? 'WEB' : 'ADM'}
            </span>
          )}
        </td>
      )}

      {isColVisible('investor') && (
        <td className="py-3 px-3">
          <div className="flex items-center gap-2.5">
            <InvestorAvatar
              investorId={row.id}
              hasPhoto={row.has_investor_photo}
              initial={initial}
              name={row.full_name}
              version={photoVersion}
            />
            <div className="min-w-0">
              <div className="font-semibold text-slate-900 truncate">{row.full_name}</div>
              {row.guardian_name && (
                <div className="text-[11px] text-slate-500 truncate">{row.guardian_name}</div>
              )}
            </div>
          </div>
        </td>
      )}

      {isColVisible('contact') && (
        <td className="py-3 px-3">
          <div className="flex items-center gap-1 font-medium text-slate-800">
            <Phone className="w-3 h-3 text-slate-400" />
            <span>{row.phone}</span>
          </div>
          <div
            className="flex items-center gap-1 text-[11px] text-slate-500 max-w-[180px] truncate mt-0.5"
            title={row.address}
          >
            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="truncate">{row.address}</span>
          </div>
        </td>
      )}

      {isColVisible('nid') && (
        <td className="py-3 px-3">
          <div className="font-mono text-[11px] text-slate-800">
            {row.nid_number ? (
              row.nid_number
            ) : row.status === 'approved' ? (
              <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 font-sans text-[10px] font-semibold text-amber-800">
                {isBn ? 'KYC বাকি (Pending)' : 'KYC Pending'}
              </span>
            ) : (
              '—'
            )}
          </div>
          {row.nominee_name && (
            <div className="text-[11px] text-slate-500 truncate max-w-[150px]">
              {row.nominee_name} ({row.nominee_relation})
            </div>
          )}
        </td>
      )}

      {isColVisible('payment') && (
        <td className="py-3 px-3 whitespace-nowrap">
          {row.transaction_id ? (
            <div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md font-semibold text-[10px] uppercase ${
                    row.payment_status === 'refunded' || row.payment_status === 'rejected'
                      ? 'bg-slate-200 text-slate-600'
                      : 'bg-indigo-500/10 text-indigo-700'
                  }`}
                >
                  {row.payment_method}
                </span>
                {row.payment_status && (
                  <span
                    className={`inline-flex items-center px-1.5 py-0.5 rounded font-bold text-[9px] uppercase ${
                      row.payment_status === 'verified'
                        ? 'bg-emerald-100 text-emerald-700'
                        : row.payment_status === 'pending_verification'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {row.payment_status === 'refunded'
                      ? 'Refunded'
                      : row.payment_status === 'verified'
                        ? 'Verified'
                        : row.payment_status === 'pending_verification'
                          ? 'Pending'
                          : row.payment_status}
                  </span>
                )}
              </div>
              <div
                className={`font-mono text-[11px] mt-0.5 ${
                  row.payment_status === 'refunded' || row.payment_status === 'rejected'
                    ? 'text-slate-400 line-through'
                    : 'text-slate-700'
                }`}
              >
                {row.transaction_id}
              </div>
            </div>
          ) : (
            <span className="text-slate-400">—</span>
          )}
        </td>
      )}

      {isColVisible('notes') && (
        <td className="py-3 px-3">
          <button
            type="button"
            onClick={() => onViewDetail(row)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-500/8 hover:bg-slate-500/15 text-slate-700 text-[11px] font-medium cursor-pointer"
          >
            <FileText className="w-3 h-3" />
            <span>{row.notes_count}</span>
            {row.is_callback_overdue && <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />}
          </button>
        </td>
      )}

      {isColVisible('status') && (
        <td className="py-3 px-3 whitespace-nowrap">
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${badge.cls}`}>
            {isBn ? badge.bn : badge.en}
          </span>
        </td>
      )}

      <td className="py-3 px-3.5 text-right no-print whitespace-nowrap">
        <div className="inline-flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => onViewDetail(row)}
            title={isBn ? 'বিস্তারিত, ডকুমেন্ট ও নোট' : 'View Details & Docs'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-500/10 text-slate-700 hover:bg-slate-500/20 font-medium transition cursor-pointer"
          >
            <Eye className="w-3 h-3" />
            <span>{isBn ? 'দেখুন' : 'View'}</span>
          </button>

          <Can permission="investor.manage">
            {row.status === 'pending' && (
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => onApprovePending(row)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 font-semibold transition cursor-pointer"
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>{isBn ? 'কনফার্ম' : 'Approve'}</span>
              </button>
            )}

            {(row.status === 'lead' || row.status === 'expired' || row.status === 'rejected') && (
              <button
                type="button"
                onClick={() => onEditOrConfirm(row, 'confirm_lead')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 font-semibold transition cursor-pointer"
              >
                <UserCheck className="w-3 h-3" />
                <span>{isBn ? 'স্লট কনফার্ম' : 'Confirm Slot'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onEditOrConfirm(row, 'edit')}
              title={isBn ? 'এডিট' : 'Edit'}
              className="p-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 transition cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>

            {(row.status === 'lead' || row.status === 'pending') && (
              <button
                type="button"
                onClick={() => onReject(row)}
                title={isBn ? 'বাতিল করুন' : 'Reject'}
                className="p-1.5 rounded-lg bg-amber-500/12 text-amber-700 hover:bg-amber-500/22 transition cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
              </button>
            )}

            {row.status === 'approved' && (
              <button
                type="button"
                onClick={() => onRevert(row)}
                title={isBn ? 'ওয়েটলিস্টে ফেরত পাঠান (স্লট খালি করুন)' : 'Revert to Waitlist (Unconfirm Slot)'}
                className="p-1.5 rounded-lg bg-amber-500/12 text-amber-700 hover:bg-amber-500/22 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}

            {row.status !== 'approved' && (
              <button
                type="button"
                onClick={() => onDelete(row)}
                title={isBn ? 'ডিলিট' : 'Delete'}
                className="p-1.5 rounded-lg bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </Can>
        </div>
      </td>
    </tr>
  );
}
