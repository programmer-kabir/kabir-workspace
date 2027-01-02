import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, CheckCircle2, ChevronDown, ChevronUp, Loader2, Printer, RotateCcw, XCircle } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDT } from '../../lib/formatters';
import { usePermission } from '../../lib/permissions';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';
import { printDailyClosingSlip } from './cashPrintHelpers';
import type { CashClosingRow } from './cashbookTypes';

interface DailyCashCloseTabProps {
  isBn: boolean;
  accounts: { id: number; name: string }[];
  onChanged: (msg: string) => void;
}

const BDT_DENOMS = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1] as const;

function isPaperCashAccount(name: string): boolean {
  const n = name.toLowerCase();
  if (n.includes('bkash') || n.includes('nagad') || n.includes('rocket') || n.includes('bank')) return false;
  return n.includes('cash') || n.includes('drawer') || n.includes('ক্যাশ');
}

function getLocalDateInput(): string {
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

function pickPreferredCashId(accounts: { id: number; name: string }[]): string {
  const hit = accounts.find((a) => {
    const n = a.name.toLowerCase();
    if (n.includes('bkash') || n.includes('nagad') || n.includes('rocket')) return false;
    return n.includes('cash') || n.includes('drawer') || n.includes('ক্যাশ');
  });
  return hit ? String(hit.id) : (accounts[0] ? String(accounts[0].id) : '');
}

export function DailyCashCloseTab({ isBn, accounts, onChanged }: DailyCashCloseTabProps) {
  const qc = useQueryClient();
  const { business } = useAuth();
  const canApprove = usePermission('account.approve');
  const preferredId = pickPreferredCashId(accounts);
  const [accountId, setAccountId] = useState(preferredId);
  const [closingDate, setClosingDate] = useState(getLocalDateInput);
  const [physicalBalance, setPhysicalBalance] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [reopenTarget, setReopenTarget] = useState<CashClosingRow | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const [notesTarget, setNotesTarget] = useState<CashClosingRow | null>(null);
  const [denoms, setDenoms] = useState<Record<string, number>>({});
  const [showDenoms, setShowDenoms] = useState<boolean>(() => {
    const acc = accounts.find((a) => String(a.id) === preferredId);
    return acc ? isPaperCashAccount(acc.name) : true;
  });

  const denomCountTotal = BDT_DENOMS.reduce((acc, d) => acc + d * (denoms[String(d)] ?? 0), 0);
  const usingDenoms = BDT_DENOMS.some((d) => (denoms[String(d)] ?? 0) > 0);
  const effectivePhysical = usingDenoms ? denomCountTotal : Number(physicalBalance || 0);

  const effectiveAccountId = accountId || preferredId;

  const { data: fullAccounts } = useQuery({
    queryKey: ['admin-accounts-balances-lite'],
    queryFn: () => apiRequest<{ accounts: { id: number; name: string; balance: number }[] }>('/account/accounts'),
  });
  const selectedBalance = (fullAccounts?.accounts ?? []).find((a) => String(a.id) === effectiveAccountId)?.balance;

  const { data, isLoading } = useQuery({
    queryKey: ['admin-cash-closings'],
    queryFn: () => apiRequest<{ rows: CashClosingRow[] }>('/account/cash-close.php'),
  });

  const submitMut = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest<{ message: string }>('/account/cash-close.php', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setErr(null);
      setPhysicalBalance('');
      setDenoms({});
      setNote('');
      setReopenTarget(null);
      setReopenReason('');
      onChanged(res.message);
      void qc.invalidateQueries({ queryKey: ['admin-cash-closings'] });
      void qc.invalidateQueries({ queryKey: ['admin-cash-locks'] });
    },
    onError: (e) => setErr(e instanceof Error ? e.message : 'Failed.'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const aid = effectiveAccountId;
    if (!aid) return;
    const cleanDenoms: Record<string, number> = {};
    for (const d of BDT_DENOMS) {
      const c = denoms[String(d)] ?? 0;
      if (c > 0) cleanDenoms[String(d)] = c;
    }
    submitMut.mutate({
      action: 'submit',
      account_id: Number(aid),
      closing_date: closingDate,
      physical_balance: usingDenoms ? denomCountTotal : Number(physicalBalance || 0),
      denominations: Object.keys(cleanDenoms).length > 0 ? cleanDenoms : undefined,
      note: note.trim(),
    });
  };

  const liveVariance = typeof selectedBalance === 'number' ? effectivePhysical - selectedBalance : null;

  return (
    <div className="space-y-4 text-xs">
      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="font-bold text-slate-800">
          {isBn ? 'দৈনিক ক্যাশ ক্লোজিং (হাতের আসল ক্যাশ বনাম সিস্টেম)' : 'Daily Cash Close (Physical Count vs System)'}
        </div>
        {err && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-semibold">{err}</div>}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'অ্যাকাউন্ট' : 'Account'}</label>
            <SelectField
              size="sm"
              searchable={accounts.length > 5}
              value={effectiveAccountId}
              onChange={setAccountId}
              options={accounts.map((a) => ({ value: String(a.id), label: a.name }))}
            />
            {typeof selectedBalance === 'number' && (
              <div className="mt-1 text-[10.5px] text-slate-500 ss-num">
                {isBn ? 'সিস্টেম ব্যালেন্স:' : 'System balance:'} <strong className="text-slate-800">{formatBDT(selectedBalance)}</strong>
              </div>
            )}
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'তারিখ' : 'Date'}</label>
            <input
              type="date"
              value={closingDate}
              onChange={(e) => setClosingDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'হাতে গোনা আসল টাকা (৳)' : 'Physical Cash Count (৳)'}</label>
            <input
              type="number"
              step="0.01"
              required
              readOnly={usingDenoms}
              value={usingDenoms ? denomCountTotal.toFixed(2) : physicalBalance}
              onChange={(e) => setPhysicalBalance(e.target.value)}
              placeholder="0.00"
              className={`w-full rounded-xl border border-slate-300 px-3 py-2 font-bold ss-num ${usingDenoms ? 'bg-emerald-50/70 text-emerald-900 border-emerald-300' : ''}`}
            />
          </div>
          <button
            type="submit"
            disabled={submitMut.isPending || accounts.length === 0}
            className="rounded-xl px-4 py-2 font-bold text-white cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
          >
            {submitMut.isPending ? '...' : isBn ? 'ক্লোজিং জমা দিন' : 'Submit Close'}
          </button>
        </div>

        {/* Collapsible BDT Note / Denomination Counter */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2">
            <button
              type="button"
              onClick={() => setShowDenoms((v) => !v)}
              className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer"
            >
              <Banknote className="h-3.5 w-3.5 text-emerald-600" />
              {isBn ? 'নোট কাউন্টার (Denomination Counter)' : 'BDT Note Counter'}
              {usingDenoms && (
                <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-800 ss-num">
                  {formatBDT(denomCountTotal)}
                </span>
              )}
              {showDenoms ? <ChevronUp className="h-3.5 w-3.5 text-slate-400" /> : <ChevronDown className="h-3.5 w-3.5 text-slate-400" />}
            </button>
            {usingDenoms && (
              <button
                type="button"
                onClick={() => setDenoms({})}
                className="text-[10.5px] font-bold text-rose-600 hover:underline cursor-pointer"
              >
                {isBn ? 'নোট রিসেট' : 'Clear Notes'}
              </button>
            )}
          </div>
          {showDenoms && (
            <div className="px-3 pb-3 pt-1 space-y-2 border-t border-slate-200/80">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {BDT_DENOMS.map((d) => {
                  const cnt = denoms[String(d)] ?? 0;
                  const sub = d * cnt;
                  return (
                    <div key={d} className="rounded-lg border border-slate-200 bg-white p-2 flex flex-col gap-1">
                      <div className="flex items-center justify-between text-[10.5px]">
                        <span className="font-extrabold text-slate-700">৳{d}</span>
                        <span className="text-slate-400 ss-num">{sub > 0 ? formatBDT(sub) : '—'}</span>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        step={1}
                        value={cnt > 0 ? cnt : ''}
                        placeholder="0"
                        onChange={(e) => {
                          const v = Math.max(0, Math.min(100000, Math.floor(Number(e.target.value) || 0)));
                          setDenoms((prev) => ({ ...prev, [String(d)]: v }));
                        }}
                        className="w-full rounded-md border border-slate-200 px-2 py-1 text-center font-bold ss-num focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400"
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white border border-slate-200 px-3 py-2 text-[11px]">
                <span className="text-slate-600">
                  {isBn ? 'মোট গোনা:' : 'Counted:'}{' '}
                  <strong className="text-slate-900 ss-num">{formatBDT(effectivePhysical)}</strong>
                </span>
                {typeof selectedBalance === 'number' && liveVariance !== null && (
                  <span className={`font-extrabold ss-num ${Math.abs(liveVariance) < 0.01 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {isBn ? 'পার্থক্য (Variance):' : 'Variance:'}{' '}
                    {Math.abs(liveVariance) < 0.01
                      ? isBn ? '✓ ৳ 0.00 (হুবহু মিল)' : '✓ ৳ 0.00 (Exact)'
                      : `${liveVariance > 0 ? '+' : ''}${formatBDT(liveVariance)}`}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={isBn ? 'কম/বেশি হলে কারণ লিখুন (ঐচ্ছিক)' : 'Reason for variance (optional)'}
          className="w-full rounded-xl border border-slate-300 px-3 py-2"
        />
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-3.5 py-2.5">{isBn ? 'তারিখ' : 'Date'}</th>
              <th className="px-3.5 py-2.5">{isBn ? 'অ্যাকাউন্ট' : 'Account'}</th>
              <th className="px-3.5 py-2.5 text-right">{isBn ? 'সিস্টেম' : 'System'}</th>
              <th className="px-3.5 py-2.5 text-right">{isBn ? 'আসল গোনা' : 'Physical'}</th>
              <th className="px-3.5 py-2.5 text-right">{isBn ? 'কম/বেশি' : 'Variance'}</th>
              <th className="px-3.5 py-2.5">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
              <th className="px-3.5 py-2.5 text-right">{isBn ? 'অ্যাকশন' : 'Action'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
                  {isBn ? 'লোড হচ্ছে...' : 'Loading...'}
                </td>
              </tr>
            ) : (data?.rows ?? []).length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                  {isBn ? 'এখনো কোনো দৈনিক ক্লোজিং নেই।' : 'No daily cash closings yet.'}
                </td>
              </tr>
            ) : (
              (data?.rows ?? []).map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-3.5 py-2.5 whitespace-nowrap font-semibold">{r.closing_date}</td>
                  <td className="px-3.5 py-2.5">{r.account_name}</td>
                  <td className="px-3.5 py-2.5 text-right ss-num">{formatBDT(r.system_balance)}</td>
                  <td className="px-3.5 py-2.5 text-right ss-num font-bold">
                    <div className="inline-flex items-center gap-1.5">
                      <span>{formatBDT(r.physical_balance)}</span>
                      {r.denominations && Object.keys(r.denominations).length > 0 && (
                        <button
                          type="button"
                          onClick={() => setNotesTarget(r)}
                          className="rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                        >
                          {isBn ? 'নোট' : 'Notes'}
                        </button>
                      )}
                    </div>
                  </td>
                  <td className={`px-3.5 py-2.5 text-right ss-num font-extrabold ${Math.abs(r.variance) < 0.01 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {r.variance > 0 ? '+' : ''}{formatBDT(r.variance)}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                      r.status === 'approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : r.status === 'rejected' ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}>
                      {r.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5 justify-end">
                      <button
                        type="button"
                        title={isBn ? 'ক্লোজিং স্লিপ প্রিন্ট করুন' : 'Print closing slip'}
                        onClick={() => printDailyClosingSlip(r, business?.name ?? 'SunamShop', isBn)}
                        className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        <Printer className="h-3 w-3" />
                      </button>
                      {r.status === 'pending' && canApprove ? (
                        <>
                          <button
                            type="button"
                            onClick={() => submitMut.mutate({ action: 'approve', id: r.id })}
                            className="inline-flex items-center gap-0.5 rounded-lg bg-emerald-600 px-2 py-1 text-[10.5px] font-bold text-white cursor-pointer"
                          >
                            <CheckCircle2 className="h-3 w-3" /> {isBn ? 'ঠিক আছে' : 'Approve'}
                          </button>
                          <button
                            type="button"
                            onClick={() => submitMut.mutate({ action: 'reject', id: r.id })}
                            className="inline-flex items-center gap-0.5 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[10.5px] font-bold text-rose-700 cursor-pointer"
                          >
                            <XCircle className="h-3 w-3" /> {isBn ? 'বাতিল' : 'Reject'}
                          </button>
                        </>
                      ) : r.status === 'approved' && canApprove ? (
                        <>
                          <span className="text-[10px] text-slate-400">{r.approved_by_name ?? '—'}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setReopenTarget(r);
                              setReopenReason('');
                            }}
                            className="inline-flex items-center gap-0.5 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[10.5px] font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" /> {isBn ? 'Reopen' : 'Reopen'}
                          </button>
                        </>
                      ) : (
                        <span className="text-[10px] text-slate-400">{r.approved_by_name ?? '—'}</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(reopenTarget)}
        onClose={() => setReopenTarget(null)}
        title={isBn ? 'ক্লোজ করা তারিখ পুনরায় খুলুন (Reopen)' : 'Reopen Closed Date'}
        maxWidth="max-w-md"
      >
        {reopenTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitMut.mutate({ action: 'reopen', id: reopenTarget.id, reason: reopenReason.trim() });
            }}
            className="space-y-3 text-xs"
          >
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
              {isBn
                ? `${reopenTarget.account_name} — ${reopenTarget.closing_date} ক্লোজিং আনলক হবে। রেকর্ড ডিলিট হবে না; কারণসহ অডিট নোটে সংরক্ষিত থাকবে।`
                : `Unlocks ${reopenTarget.account_name} for ${reopenTarget.closing_date}. The record is never deleted; your reason is saved as an audit note.`}
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {isBn ? 'খোলার কারণ (কমপক্ষে ৫ অক্ষর) *' : 'Reason for reopening (min 5 chars) *'}
              </label>
              <textarea
                rows={2}
                required
                minLength={5}
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder={isBn ? 'যেমন: ভুল করে দিনের মাঝেই ক্লোজ হয়ে গিয়েছিল' : 'e.g. Closed early before final evening sale'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReopenTarget(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitMut.isPending || reopenReason.trim().length < 5}
                className="rounded-xl bg-amber-600 px-4 py-2 font-bold text-white hover:bg-amber-700 cursor-pointer disabled:opacity-50"
              >
                {submitMut.isPending ? '...' : isBn ? 'আনলক করুন' : 'Reopen Closing'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(notesTarget)}
        onClose={() => setNotesTarget(null)}
        title={isBn ? 'নোট ব্রেকডাউন (Denomination Breakdown)' : 'Saved Note Breakdown'}
        maxWidth="max-w-sm"
      >
        {notesTarget && notesTarget.denominations && (
          <div className="space-y-3 text-xs">
            <div className="flex justify-between text-slate-600">
              <span className="font-semibold">{notesTarget.account_name}</span>
              <span className="font-bold">{notesTarget.closing_date}</span>
            </div>
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 text-[10.5px] font-bold text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-1.5">{isBn ? 'নোট' : 'Note'}</th>
                    <th className="px-3 py-1.5 text-center">{isBn ? 'সংখ্যা' : 'Count'}</th>
                    <th className="px-3 py-1.5 text-right">{isBn ? 'মোট' : 'Subtotal'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {BDT_DENOMS.filter((d) => (notesTarget.denominations?.[String(d)] ?? 0) > 0).map((d) => {
                    const cnt = notesTarget.denominations?.[String(d)] ?? 0;
                    return (
                      <tr key={d}>
                        <td className="px-3 py-1.5 font-bold text-slate-800">৳{d}</td>
                        <td className="px-3 py-1.5 text-center ss-num">× {cnt}</td>
                        <td className="px-3 py-1.5 text-right ss-num font-semibold">{formatBDT(d * cnt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-emerald-50 border-t border-emerald-200 font-extrabold text-emerald-900">
                  <tr>
                    <td colSpan={2} className="px-3 py-2">{isBn ? 'সর্বমোট গোনা' : 'Total Counted'}</td>
                    <td className="px-3 py-2 text-right ss-num">{formatBDT(notesTarget.physical_balance)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
