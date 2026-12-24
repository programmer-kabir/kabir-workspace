import { Link } from 'react-router-dom';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import { API_ORIGIN } from '../../../lib/api';
import { formatBDT } from '../../../lib/formatters';
import { Can } from '../../../lib/permissions';
import type { ContactRow } from './contactsListTypes';

interface ContactTableRowProps {
  contact: ContactRow;
  isBn: boolean;
  isSupplier: boolean;
  permPrefix: 'customer' | 'supplier';
  selected: boolean;
  onToggleSelect: (id: number) => void;
  isColVisible: (key: string) => boolean;
  onEdit: (c: ContactRow) => void;
  onDelete: (id: number) => void;
}

function getContactAvatarPath(c: ContactRow): string {
  const rec = c as unknown as Record<string, unknown>;
  let imgPath = typeof rec.image === 'string' ? rec.image : '';
  if (!imgPath) {
    try {
      const rawCf = rec.custom_fields_json;
      const cf = typeof rawCf === 'string' ? JSON.parse(rawCf) : rawCf;
      if (cf && typeof cf === 'object' && typeof (cf as Record<string, unknown>).image === 'string') {
        imgPath = (cf as Record<string, unknown>).image as string;
      }
    } catch {
      imgPath = '';
    }
  }
  return imgPath;
}

export function ContactTableRow({
  contact: c,
  isBn,
  isSupplier,
  permPrefix,
  selected,
  onToggleSelect,
  isColVisible,
  onEdit,
  onDelete,
}: ContactTableRowProps) {
  const due = isSupplier ? Number(c.purchase_due || 0) : Number(c.sell_due || 0);
  const hasDue = due > 0.009;
  const adv = Number(c.advance_balance || 0);
  const creditLim = c.credit_limit ? Number(c.credit_limit) : 0;
  const creditPct = creditLim > 0 ? Math.min(100, Math.round((due / creditLim) * 100)) : 0;
  const overLimit = creditLim > 0 && due > creditLim;
  const initial = (c.name || c.first_name || '?').trim().charAt(0).toUpperCase();
  const imgPath = getContactAvatarPath(c);

  return (
    <tr className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
      <td className="py-3 px-3 no-print">
        <input type="checkbox" checked={selected} onChange={() => onToggleSelect(c.id)} />
      </td>

      {isColVisible('contact') && (
        <td className="py-3 px-4 whitespace-nowrap">
          <div className="flex items-center gap-3">
            {imgPath ? (
              <img
                src={imgPath.startsWith('http') ? imgPath : `${API_ORIGIN}/${imgPath.replace(/^\/+/, '')}`}
                alt={c.name}
                className="w-9 h-9 rounded-xl object-cover shrink-0 border border-slate-300"
              />
            ) : (
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border ${
                  isSupplier
                    ? 'bg-amber-500/12 text-amber-700 border-amber-500/20'
                    : 'bg-sky-500/12 text-sky-700 border-sky-500/20'
                }`}
              >
                {initial}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Link
                  to={`/contacts/${isSupplier ? 'suppliers' : 'customers'}?details=${c.id}`}
                  style={{ color: 'var(--ss-accent)' }}
                  className="font-bold hover:underline truncate max-w-[200px]"
                >
                  {c.name}
                </Link>
                <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] font-semibold opacity-75">
                  {c.contact_id}
                </code>
              </div>
              <div className="text-[11px] opacity-55 truncate max-w-[240px]">
                {c.supplier_business_name ||
                  c.city ||
                  (c.is_default
                    ? isBn
                      ? 'ডিফল্ট ওয়াক-ইন'
                      : 'Default Walk-In'
                    : isBn
                      ? 'রেগুলার অ্যাকাউন্ট'
                      : 'Standard Account')}
              </div>
            </div>
          </div>
        </td>
      )}

      {isColVisible('mobile') && (
        <td className="py-3 px-3.5 whitespace-nowrap">
          <div className="font-semibold ss-num">
            {c.mobile || <span className="opacity-40 font-normal">{isBn ? 'নম্বর নেই' : 'No mobile'}</span>}
          </div>
          {c.email && <div className="text-[11px] opacity-55 truncate max-w-[160px]">{c.email}</div>}
        </td>
      )}

      {!isSupplier && isColVisible('group') && (
        <td className="py-3 px-3.5 whitespace-nowrap">
          {c.customer_group_name ? (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 border border-indigo-500/20 text-[11px] font-semibold">
              {c.customer_group_name}
            </span>
          ) : (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-500/8 opacity-65 text-[10px] font-medium">
              {isBn ? 'সাধারণ' : 'General'}
            </span>
          )}
        </td>
      )}

      {!isSupplier && isColVisible('credit_limit') && (
        <td className="py-3 px-3.5 whitespace-nowrap min-w-[140px]">
          {creditLim > 0 ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px] ss-num">
                <span className="font-semibold">{formatBDT(creditLim)}</span>
                <span
                  className={`font-bold text-[10px] ${
                    overLimit ? 'text-rose-600' : creditPct >= 75 ? 'text-amber-600' : 'opacity-60'
                  }`}
                >
                  {creditPct}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-500/12 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    overLimit ? 'bg-rose-500' : creditPct >= 75 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.max(due > 0 ? 4 : 0, creditPct)}%` }}
                />
              </div>
            </div>
          ) : (
            <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-500/8 text-[10px] font-semibold opacity-65">
              No Limit
            </span>
          )}
        </td>
      )}

      {isColVisible('opening') && (
        <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num">
          <div className="opacity-80">{formatBDT(Number(c.opening_balance || 0))}</div>
          {adv > 0 && <div className="text-[10px] font-bold text-emerald-600">Adv: {formatBDT(adv)}</div>}
        </td>
      )}

      {isColVisible('due') && (
        <td className="py-3 px-3.5 text-right whitespace-nowrap">
          <div className="inline-flex items-center gap-2 justify-end">
            <span
              className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
                overLimit
                  ? 'bg-rose-500/15 text-rose-700 border-rose-500/25'
                  : hasDue
                    ? 'bg-amber-500/12 text-amber-700 border-amber-500/20'
                    : 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20'
              }`}
            >
              {overLimit ? (isBn ? 'সীমা অতিক্রম' : 'Over Limit') : hasDue ? (isBn ? 'বাকি' : 'Due') : isBn ? 'পরিশোধিত' : 'Clear'}
            </span>
            <span className={`font-bold ss-num ${hasDue ? 'text-rose-600' : 'opacity-65'}`}>
              {formatBDT(due)}
            </span>
          </div>
        </td>
      )}

      {isColVisible('actions') && (
        <td className="py-3 px-4 text-right no-print whitespace-nowrap">
          <div className="inline-flex items-center gap-1">
            <Link
              to={`/contacts/${isSupplier ? 'suppliers' : 'customers'}?details=${c.id}`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 font-semibold transition-colors"
              title={isBn ? 'খতিয়ান দেখুন' : 'View Ledger'}
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{isBn ? 'খতিয়ান' : 'Ledger'}</span>
            </Link>
            <Can permission={`${permPrefix}.update`}>
              <button
                type="button"
                onClick={() => onEdit(c)}
                className="p-1.5 rounded-lg bg-slate-500/10 hover:bg-slate-500/20 transition-colors cursor-pointer"
                title={isBn ? 'এডিট' : 'Edit'}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </Can>
            <Can permission={`${permPrefix}.delete`}>
              {!c.is_default && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(isBn ? `"${c.name}" ডিলিট করবেন?` : `Delete "${c.name}"?`)) {
                      onDelete(c.id);
                    }
                  }}
                  className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                  title={isBn ? 'ডিলিট' : 'Delete'}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </Can>
          </div>
        </td>
      )}
    </tr>
  );
}
