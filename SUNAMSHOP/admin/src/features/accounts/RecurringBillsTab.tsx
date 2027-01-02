import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  CheckCircle2,
  Loader2,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDT } from '../../lib/formatters';
import { usePermission } from '../../lib/permissions';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';
import type { RecurringBillRow, RecurringBillsResponse } from './cashbookTypes';

interface RecurringBillsTabProps {
  isBn: boolean;
  accounts: { id: number; name: string }[];
  onChanged: (msg: string) => void;
}

function getLocalDateInput(): string {
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

function getLocalMonthInput(): string {
  return getLocalDateInput().slice(0, 7);
}

export function RecurringBillsTab({ isBn, accounts, onChanged }: RecurringBillsTabProps) {
  const qc = useQueryClient();
  const { locations } = useAuth();
  const canManage = usePermission('account.manage') || usePermission('account.approve') || usePermission('expense.manage');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-cash-recurring'],
    queryFn: () => apiRequest<RecurringBillsResponse>('/account/cash-recurring.php'),
  });

  const { data: catData } = useQuery({
    queryKey: ['admin-expense-categories'],
    queryFn: () => apiRequest<{ categories: { id: number; name: string }[] }>('/expenses/categories.php'),
  });
  const expCats = catData?.categories ?? [];

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringBillRow | null>(null);
  const [title, setTitle] = useState('');
  const [defaultAmount, setDefaultAmount] = useState('');
  const [dueDay, setDueDay] = useState('1');
  const [accountId, setAccountId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [expCatId, setExpCatId] = useState('');
  const [partyName, setPartyName] = useState('');
  const [note, setNote] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);

  const [payTarget, setPayTarget] = useState<RecurringBillRow | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payAccountId, setPayAccountId] = useState('');
  const [payMonth, setPayMonth] = useState(getLocalMonthInput);
  const [payDate, setPayDate] = useState(getLocalDateInput);
  const [payNote, setPayNote] = useState('');
  const [payErr, setPayErr] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setFormErr(null);
    setTitle('');
    setDefaultAmount('');
    setDueDay('5');
    setAccountId(accounts[0] ? String(accounts[0].id) : '');
    setLocationId(locations[0] ? String(locations[0].id) : '');
    setExpCatId('');
    setPartyName('');
    setNote('');
    setFormOpen(true);
  };

  const openEdit = (r: RecurringBillRow) => {
    setEditing(r);
    setFormErr(null);
    setTitle(r.title);
    setDefaultAmount(String(r.default_amount));
    setDueDay(String(r.due_day));
    setAccountId(String(r.account_id));
    setLocationId(String(r.location_id));
    setExpCatId(r.expense_category_id ? String(r.expense_category_id) : '');
    setPartyName(r.party_name ?? '');
    setNote(r.note ?? '');
    setFormOpen(true);
  };

  const openPay = (r: RecurringBillRow) => {
    setPayTarget(r);
    setPayErr(null);
    setPayAmount(String(r.default_amount));
    setPayAccountId(String(r.account_id));
    setPayMonth(data?.current_month ?? getLocalMonthInput());
    setPayDate(getLocalDateInput());
    setPayNote('');
  };

  const mut = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest<{ message: string }>('/account/cash-recurring.php', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setFormOpen(false);
      setPayTarget(null);
      setFormErr(null);
      setPayErr(null);
      onChanged(res.message);
      void qc.invalidateQueries({ queryKey: ['admin-cash-recurring'] });
      void qc.invalidateQueries({ queryKey: ['admin-cash-ledger'] });
      void qc.invalidateQueries({ queryKey: ['admin-cash-approvals'] });
      void qc.invalidateQueries({ queryKey: ['admin-expenses'] });
    },
    onError: (e) => {
      const msg = e instanceof Error ? e.message : 'Action failed.';
      if (formOpen) setFormErr(msg);
      if (payTarget) setPayErr(msg);
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    mut.mutate({
      action: editing ? 'update' : 'create',
      id: editing?.id,
      title: title.trim(),
      default_amount: Number(defaultAmount || 0),
      due_day: Number(dueDay || 1),
      account_id: Number(accountId),
      location_id: Number(locationId),
      expense_category_id: expCatId ? Number(expCatId) : null,
      party_name: partyName.trim(),
      note: note.trim(),
    });
  };

  const statusBadge = (s: RecurringBillRow['status_this_month']) => {
    switch (s) {
      case 'paid':
        return { label: isBn ? 'পরিশোধিত' : 'Paid', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      case 'overdue':
        return { label: isBn ? 'সময় পার!' : 'Overdue', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
      case 'due_soon':
        return { label: isBn ? 'দ্রুত দিন' : 'Due Soon', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
      case 'paused':
        return { label: isBn ? 'বিরতি' : 'Paused', cls: 'bg-slate-100 text-slate-600 border-slate-200' };
      default:
        return { label: isBn ? 'আসন্ন' : 'Upcoming', cls: 'bg-sky-50 text-sky-700 border-sky-200' };
    }
  };

  const rows = data?.rows ?? [];

  return (
    <div className="space-y-4 text-xs">
      {/* KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-bold text-slate-500">
            {isBn ? `মাসিক ফিক্সড বিল (${data?.current_month ?? ''})` : `Monthly Fixed Bills (${data?.current_month ?? ''})`}
          </div>
          <div className="mt-1 text-lg font-extrabold text-slate-900 ss-num">{formatBDT(data?.monthly_total ?? 0)}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-[11px] font-bold text-emerald-700">{isBn ? 'এই মাসে পরিশোধিত' : 'Paid This Month'}</div>
          <div className="mt-1 text-lg font-extrabold text-emerald-800 ss-num">{data?.paid_count ?? 0}</div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-amber-800">{isBn ? 'বাকি বিল (Pending)' : 'Remaining Due'}</div>
            <div className="mt-1 text-lg font-extrabold text-amber-900 ss-num">{formatBDT(data?.pending_total ?? 0)}</div>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 font-bold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {isBn ? 'নতুন বিল' : 'Add Bill'}
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-3.5 py-2.5">{isBn ? 'বিলের নাম' : 'Bill Title'}</th>
              <th className="px-3.5 py-2.5">{isBn ? 'তারিখ' : 'Due Day'}</th>
              <th className="px-3.5 py-2.5">{isBn ? 'অ্যাকাউন্ট / ক্যাটাগরি' : 'Account / Category'}</th>
              <th className="px-3.5 py-2.5 text-right">{isBn ? 'ডিফল্ট টাকা' : 'Default Amount'}</th>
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
                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                  <CalendarClock className="h-6 w-6 mx-auto mb-1.5 opacity-40" />
                  {isBn
                    ? 'কোনো মাসিক বিল যোগ করা হয়নি — দোকান ভাড়া, স্টাফ বেতন, বিদ্যুৎ বিল ইত্যাদি যোগ করুন।'
                    : 'No recurring bills yet — add Shop Rent, Staff Salary, Electricity, Internet, etc.'}
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const st = statusBadge(r.status_this_month);
                return (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-2.5">
                      <div className="font-bold text-slate-900">{r.title}</div>
                      {r.party_name && <div className="text-[10.5px] text-slate-500">{r.party_name}</div>}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap font-semibold text-slate-700">
                      {isBn ? `প্রতি মাসের ${r.due_day} তারিখ` : `Day ${r.due_day} / month`}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="font-semibold text-slate-700">{r.account_name}</div>
                      <div className="text-[10.5px] text-slate-400">{r.category_name ?? (isBn ? 'ক্যাটাগরি নেই' : 'Uncategorized')}</div>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-extrabold ss-num text-slate-900">
                      {formatBDT(r.default_amount)}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}>
                        {st.label}
                      </span>
                      {r.last_paid_month && (
                        <div className="text-[9.5px] text-slate-400 mt-0.5">
                          {isBn ? 'শেষ পে:' : 'Last:'} {r.last_paid_month}
                        </div>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {canManage && r.is_active && r.status_this_month !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => openPay(r)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {isBn ? 'পে করুন' : 'Pay'}
                          </button>
                        )}
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(r)}
                              title="Edit"
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => mut.mutate({ action: 'toggle', id: r.id })}
                              title={r.is_active ? 'Pause' : 'Activate'}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                            >
                              {r.is_active ? <PauseCircle className="h-3 w-3" /> : <PlayCircle className="h-3 w-3 text-emerald-600" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(isBn ? 'এই মাসিক বিল রিমাইন্ডারটি মুছে ফেলবেন? (আগের খরচ অক্ষত থাকবে)' : 'Delete this recurring bill reminder? Past paid expenses remain intact.')) {
                                  mut.mutate({ action: 'delete', id: r.id });
                                }
                              }}
                              title="Delete"
                              className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? (isBn ? 'মাসিক বিল এডিট করুন' : 'Edit Recurring Bill') : (isBn ? 'নতুন মাসিক বিল যোগ করুন' : 'Add Monthly Recurring Bill')}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          {formErr && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-semibold">{formErr}</div>}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'বিলের নাম *' : 'Bill Title *'}</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isBn ? 'যেমন: দোকান ভাড়া / স্টাফ বেতন / বিদ্যুৎ বিল' : 'e.g. Shop Rent / Staff Salary / Electricity'}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'ডিফল্ট টাকা (৳) *' : 'Default Amount (৳) *'}</label>
              <input
                type="number"
                step="0.01"
                min={1}
                required
                value={defaultAmount}
                onChange={(e) => setDefaultAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold ss-num"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'প্রতি মাসের তারিখ (১–২৮) *' : 'Due Day of Month (1–28) *'}</label>
              <input
                type="number"
                min={1}
                max={28}
                required
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold ss-num"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'ডিফল্ট অ্যাকাউন্ট *' : 'Default Account *'}</label>
              <SelectField
                size="sm"
                searchable={accounts.length > 5}
                value={accountId}
                onChange={setAccountId}
                options={accounts.map((a) => ({ value: String(a.id), label: a.name }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'লোকেশন / শাখা *' : 'Location *'}</label>
              <SelectField
                size="sm"
                searchable={locations.length > 5}
                value={locationId}
                onChange={setLocationId}
                options={locations.map((l) => ({ value: String(l.id), label: l.name }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'খরচ ক্যাটাগরি' : 'Expense Category'}</label>
              <SelectField
                size="sm"
                searchable={expCats.length > 5}
                value={expCatId}
                onChange={setExpCatId}
                placeholder={isBn ? 'ঐচ্ছিক' : 'Optional'}
                options={[
                  { value: '', label: isBn ? 'ক্যাটাগরি নেই' : 'None' },
                  ...expCats.map((c) => ({ value: String(c.id), label: c.name })),
                ]}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'প্রাপকের নাম (ঐচ্ছিক)' : 'Payee Name (Optional)'}</label>
              <input
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder={isBn ? 'যেমন: বাড়িওয়ালা / কর্মচারী' : 'e.g. Landlord / Staff'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'নোট (ঐচ্ছিক)' : 'Note (Optional)'}</label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 cursor-pointer">
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={mut.isPending}
              className="rounded-xl bg-indigo-600 px-5 py-2 font-bold text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-50"
            >
              {mut.isPending ? '...' : editing ? (isBn ? 'আপডেট করুন' : 'Update') : (isBn ? 'বিল যোগ করুন' : 'Save Bill')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Pay Bill Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={isBn ? `বিল পরিশোধ — ${payTarget?.title ?? ''}` : `Pay Bill — ${payTarget?.title ?? ''}`}
        maxWidth="max-w-md"
      >
        {payTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mut.mutate({
                action: 'pay',
                id: payTarget.id,
                amount: Number(payAmount || 0),
                account_id: Number(payAccountId),
                pay_month: payMonth,
                pay_date: payDate,
                note: payNote.trim(),
              });
            }}
            className="space-y-3 text-xs"
          >
            {payErr && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-semibold">{payErr}</div>}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-[11px] text-indigo-900">
              {isBn
                ? 'এটি একটি আসল Expense এন্ট্রি হিসেবে P&L ও Cash Out-এ যুক্ত হবে (Cash Settings অনুযায়ী অনুমোদনের প্রয়োজন হতে পারে)।'
                : 'Creates a real Expense entry synced to P&L and Cash Out (respects your Cash Approval settings).'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'পরিশোধের টাকা (৳) *' : 'Amount (৳) *'}</label>
                <input
                  type="number"
                  step="0.01"
                  min={1}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold ss-num"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'অ্যাকাউন্ট *' : 'Account *'}</label>
                <SelectField
                  size="sm"
                  searchable={accounts.length > 5}
                  value={payAccountId}
                  onChange={setPayAccountId}
                  options={accounts.map((a) => ({ value: String(a.id), label: a.name }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'কোন মাসের বিল *' : 'Bill Month *'}</label>
                <input
                  type="month"
                  required
                  value={payMonth}
                  onChange={(e) => setPayMonth(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'পরিশোধের তারিখ *' : 'Payment Date *'}</label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{isBn ? 'নোট (ঐচ্ছিক)' : 'Note (Optional)'}</label>
              <input
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setPayTarget(null)} className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 cursor-pointer">
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={mut.isPending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 font-bold text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
              >
                {mut.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isBn ? 'নিশ্চিত পরিশোধ' : 'Confirm Pay'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
