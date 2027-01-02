import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileText, Loader2, ShieldAlert, XCircle } from 'lucide-react';
import { API_BASE, apiRequest, getStoredToken } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import { usePermission } from '../../lib/permissions';
import { Modal } from '../../components/ui/Modal';
import { getCategoryMeta, getStatusBadge, type CashLedgerRow } from './cashbookTypes';

interface ApprovalsResponse {
  rows: CashLedgerRow[];
  active_approvers: number;
  settings: { maker_checker: boolean };
}

export function CashApprovalsTab({
  isBn,
  onChanged,
}: {
  isBn: boolean;
  onChanged: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const canApprove = usePermission('account.approve');
  const [statusFilter, setStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [rejectTarget, setRejectTarget] = useState<CashLedgerRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-cash-approvals', statusFilter],
    queryFn: () => apiRequest<ApprovalsResponse>(`/account/cash-approvals.php?status=${statusFilter}`),
  });

  const actionMut = useMutation({
    mutationFn: (payload: { action: 'approve' | 'reject' | 'cancel'; ledger_id: number; reason?: string }) =>
      apiRequest<{ message: string }>('/account/cash-approvals.php', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setRejectTarget(null);
      setRejectReason('');
      setErrMsg(null);
      onChanged(res.message);
      void qc.invalidateQueries({ queryKey: ['admin-cash-approvals'] });
      void qc.invalidateQueries({ queryKey: ['admin-cash-ledger'] });
      void qc.invalidateQueries({ queryKey: ['admin-accounts'] });
    },
    onError: (err) => setErrMsg(err instanceof Error ? err.message : 'Action failed.'),
  });

  const openAuthBlob = async (url: string, downloadName?: string) => {
    try {
      const token = getStoredToken();
      const resp = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      if (downloadName) {
        const a = document.createElement('a');
        a.href = objUrl;
        a.download = downloadName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
      } else {
        window.open(objUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : 'Failed to load receipt.');
    }
  };

  const rows = data?.rows ?? [];
  const soloMode = (data?.active_approvers ?? 1) <= 1;

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-100 p-1 font-semibold">
          {(
            [
              ['pending', isBn ? 'অপেক্ষমাণ (Pending)' : 'Pending'],
              ['approved', isBn ? 'অনুমোদিত' : 'Approved'],
              ['rejected', isBn ? 'বাতিলকৃত' : 'Rejected'],
              ['all', isBn ? 'সব রিকোয়েস্ট' : 'All Requests'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setStatusFilter(k)}
              className={`rounded-lg px-3 py-1.5 transition cursor-pointer ${
                statusFilter === k ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {soloMode && (
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[11px] font-semibold text-indigo-800">
            <ShieldAlert className="h-3.5 w-3.5" />
            {isBn ? 'সোলো অ্যাডমিন মোড (নিজেই অ্যাপ্রুভ করতে পারবেন)' : 'Solo Admin Mode (self-approval allowed)'}
          </div>
        )}
      </div>

      {errMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-rose-700 font-semibold">
          {errMsg}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-3.5 py-2.5">{isBn ? 'তারিখ' : 'Date'}</th>
              <th className="px-3.5 py-2.5">{isBn ? 'ধরন / বিবরণ' : 'Category / Details'}</th>
              <th className="px-3.5 py-2.5">{isBn ? 'অ্যাকাউন্ট' : 'Account'}</th>
              <th className="px-3.5 py-2.5 text-right">{isBn ? 'পরিমাণ' : 'Amount'}</th>
              <th className="px-3.5 py-2.5">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
              <th className="px-3.5 py-2.5 text-right">{isBn ? 'অ্যাকশন' : 'Action'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
                  {isBn ? 'লোড হচ্ছে...' : 'Loading...'}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  {isBn ? 'এই তালিকায় কোনো এন্ট্রি নেই।' : 'No entries found in this queue.'}
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const cat = getCategoryMeta(r.category, isBn);
                const st = getStatusBadge(r.approval_status, isBn);
                return (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-600">
                      <div>{r.entry_date.slice(0, 10)}</div>
                      <div className="text-[10px] text-slate-400">{r.created_by_name ?? 'Admin'}</div>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${cat.cls}`}>
                          {cat.label}
                        </span>
                        {(r.fee_amount ?? 0) > 0 && (
                          <span className="inline-flex rounded-md border border-orange-200 bg-orange-50 px-1.5 py-0.5 text-[10px] font-bold text-orange-700 ss-num">
                            {isBn ? 'চার্জ' : 'Fee'} {formatBDT(r.fee_amount ?? 0)}
                          </span>
                        )}
                        {r.party_name && <span className="font-bold text-slate-800">{r.party_name}</span>}
                        {r.source_ref && <span className="text-[10px] text-slate-400">#{r.source_ref}</span>}
                        {r.has_receipt && (
                          <button
                            type="button"
                            onClick={() => void openAuthBlob(`${API_BASE}/account/cash-ledger.php?receipt_id=${r.id}`)}
                            className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                          >
                            <FileText className="h-3 w-3" /> {isBn ? 'স্লিপ' : 'Slip'}
                          </button>
                        )}
                      </div>
                      {r.note && <div className="mt-0.5 text-[11px] text-slate-500">{r.note}</div>}
                      {r.reject_reason && (
                        <div className="mt-0.5 text-[10.5px] text-rose-600 font-medium">
                          {isBn ? 'কারণ:' : 'Reason:'} {r.reject_reason}
                        </div>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap font-semibold text-slate-700">{r.account_name}</td>
                    <td
                      className={`px-3.5 py-2.5 whitespace-nowrap text-right font-extrabold ss-num ${
                        r.direction === 'in' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {r.direction === 'in' ? '+ ' : '− '}
                      {formatBDT(r.amount)}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap text-right">
                      {r.approval_status === 'pending' && canApprove ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={actionMut.isPending}
                            onClick={() => actionMut.mutate({ action: 'approve', ledger_id: r.id })}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3 w-3" /> {isBn ? 'অনুমোদন' : 'Approve'}
                          </button>
                          <button
                            type="button"
                            disabled={actionMut.isPending}
                            onClick={() => {
                              setRejectTarget(r);
                              setRejectReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="h-3 w-3" /> {isBn ? 'বাতিল' : 'Reject'}
                          </button>
                        </div>
                      ) : r.approval_status === 'approved' ? (
                        <span className="text-[10px] text-slate-400">{r.approved_by_name ?? '—'}</span>
                      ) : (
                        <span className="text-[10px] text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={isBn ? 'রিকোয়েস্ট বাতিল করুন' : 'Reject Cash Entry'}
        maxWidth="max-w-md"
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-600">
            {isBn
              ? `এন্ট্রি #${rejectTarget?.id} (${formatBDT(rejectTarget?.amount ?? 0)}) বাতিল করলে অ্যাকাউন্ট ব্যালেন্সে কোনো প্রভাব পড়বে না।`
              : `Rejecting entry #${rejectTarget?.id} (${formatBDT(rejectTarget?.amount ?? 0)}) will not change any account balance.`}
          </p>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {isBn ? 'বাতিলের কারণ *' : 'Rejection Reason *'}
            </label>
            <textarea
              rows={2}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={isBn ? 'কমপক্ষে ৩ অক্ষরে কারণ লিখুন...' : 'Write reason (min 3 characters)...'}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="rounded-lg border border-slate-300 px-3.5 py-2 font-semibold text-slate-700 cursor-pointer"
            >
              {isBn ? 'ফিরে যান' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={rejectReason.trim().length < 3 || actionMut.isPending}
              onClick={() =>
                rejectTarget && actionMut.mutate({ action: 'reject', ledger_id: rejectTarget.id, reason: rejectReason.trim() })
              }
              className="rounded-lg bg-rose-600 px-4 py-2 font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
            >
              {isBn ? 'বাতিল নিশ্চিত করুন' : 'Confirm Reject'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
