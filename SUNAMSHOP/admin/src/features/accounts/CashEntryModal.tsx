import React, { useEffect, useState } from 'react';
import { Info, Loader2, Lock } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';
import { apiRequest } from '../../lib/api';

export type CashModalMode = 'in' | 'out' | 'hawlat' | 'transfer';

interface AccountOption {
  id: number;
  name: string;
}

interface CashEntryModalProps {
  open: boolean;
  isBn: boolean;
  mode: CashModalMode;
  accounts: AccountOption[];
  prefillParty?: { name: string; phone?: string; maxAmount?: number; category?: 'hawlat_in' | 'hawlat_repay' } | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

function getLocalDateTimeInput(): string {
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}T${p(now.getHours())}:${p(now.getMinutes())}`;
}

function pickPreferredCashAccountId(accounts: AccountOption[]): string {
  const cashAcc = accounts.find((a) => {
    const n = a.name.toLowerCase();
    if (n.includes('bkash') || n.includes('nagad') || n.includes('rocket')) return false;
    return n.includes('cash') || n.includes('drawer') || n.includes('ক্যাশ');
  });
  return cashAcc ? String(cashAcc.id) : (accounts[0] ? String(accounts[0].id) : '');
}

export function CashEntryModal({
  open,
  isBn,
  mode,
  accounts,
  prefillParty,
  onClose,
  onSaved,
}: CashEntryModalProps) {
  const [category, setCategory] = useState('deposit');
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [accountId, setAccountId] = useState('');
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [feeAmount, setFeeAmount] = useState('');
  const [feeMode, setFeeMode] = useState<'from_source' | 'from_received'>('from_received');
  const [entryDate, setEntryDate] = useState(getLocalDateTimeInput);
  const [dueDate, setDueDate] = useState('');
  const [partyName, setPartyName] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [sourceRef, setSourceRef] = useState('');
  const [note, setNote] = useState('');
  const [receipt, setReceipt] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: lockInfo } = useQuery({
    queryKey: ['admin-cash-locks'],
    queryFn: () => apiRequest<{ locks: Record<string, string>; lock_closed_dates: boolean }>('/account/cash-close.php?view=locks'),
    enabled: open,
  });

  const entryDay = entryDate.slice(0, 10);
  const lockedDateHit = (() => {
    if (!lockInfo?.lock_closed_dates || !entryDay) return null;
    const locks = lockInfo.locks ?? {};
    const checkIds = mode === 'transfer' ? [fromAccountId, toAccountId] : [accountId];
    for (const id of checkIds) {
      const ld = id ? locks[id] : undefined;
      if (ld && entryDay <= ld) {
        const accName = accounts.find((a) => String(a.id) === id)?.name ?? '';
        return { date: ld, accountName: accName };
      }
    }
    return null;
  })();

  useEffect(() => {
    if (!open) return;
    setError(null);
    setReceipt(null);
    setSourceRef('');
    setNote('');
    setDueDate('');
    setFeeAmount('');
    setFeeMode('from_received');
    setEntryDate(getLocalDateTimeInput());
    const preferredId = pickPreferredCashAccountId(accounts);
    const otherAcc = accounts.find((a) => String(a.id) !== preferredId);
    const secondId = otherAcc ? String(otherAcc.id) : preferredId;
    setAccountId(preferredId);
    setFromAccountId(preferredId);
    setToAccountId(secondId);

    if (mode === 'in') {
      setCategory('deposit');
      setDirection('in');
      setPartyName('');
      setPartyPhone('');
      setAmount('');
    } else if (mode === 'out') {
      setCategory('withdrawal');
      setDirection('out');
      setPartyName('');
      setPartyPhone('');
      setAmount('');
    } else if (mode === 'hawlat') {
      const nextCat = prefillParty?.category ?? 'hawlat_in';
      setCategory(nextCat);
      setDirection(nextCat === 'hawlat_repay' ? 'out' : 'in');
      setPartyName(prefillParty?.name ?? '');
      setPartyPhone(prefillParty?.phone ?? '');
      setAmount(prefillParty?.maxAmount && prefillParty.maxAmount > 0 ? String(prefillParty.maxAmount) : '');
    } else {
      setCategory('transfer');
      setPartyName('');
      setPartyPhone('');
      setAmount('');
    }
  }, [open, mode, accounts, prefillParty]);

  const title =
    mode === 'in'
      ? isBn ? 'নতুন ক্যাশ ইন (Cash In) রিকোয়েস্ট' : 'New Cash In Request'
      : mode === 'out'
        ? isBn ? 'নতুন ক্যাশ আউট (Cash Out) রিকোয়েস্ট' : 'New Cash Out Request'
        : mode === 'hawlat'
          ? isBn ? 'হাওলাত গ্রহণ / ফেরত' : 'Hawlat Taken / Repay'
          : isBn ? 'অ্যাকাউন্ট ফান্ড ট্রান্সফার' : 'Account Fund Transfer';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const fd = new FormData();
      if (mode === 'transfer') {
        fd.append('action', 'transfer');
        fd.append('from_account_id', fromAccountId);
        fd.append('to_account_id', toAccountId);
        const fVal = Number(feeAmount || 0);
        if (fVal > 0) {
          fd.append('fee_amount', fVal.toFixed(2));
          fd.append('fee_mode', feeMode);
        }
      } else {
        fd.append('action', 'entry');
        fd.append('category', category);
        fd.append('direction', direction);
        fd.append('account_id', accountId);
        if (partyName.trim()) fd.append('party_name', partyName.trim());
        if (partyPhone.trim()) fd.append('party_phone', partyPhone.trim());
        if (dueDate && category === 'hawlat_in') fd.append('due_date', dueDate);
        if (sourceRef.trim()) fd.append('source_ref', sourceRef.trim());
      }
      fd.append('amount', amount);
      fd.append('entry_date', entryDate.replace('T', ' '));
      fd.append('note', note.trim());
      if (receipt) fd.append('receipt', receipt);

      const res = await apiRequest<{ message: string }>('/account/cash-ledger.php', {
        method: 'POST',
        body: fd,
      });
      onSaved(res.message);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit cash entry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-lg">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5 text-xs">
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
          <span>
            {isBn
              ? 'সকল ম্যানুয়াল ক্যাশ এন্ট্রি প্রথমে Approval Queue-তে জমা হবে — অনুমোদন হলেই কেবল আসল ব্যালেন্সে যোগ/বিয়োগ হবে।'
              : 'All manual cash entries go to the Approval Queue first — real balances update only after approval.'}
          </span>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-medium">
            {error}
          </div>
        )}

        {mode === 'transfer' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'যে অ্যাকাউন্ট থেকে *' : 'From Account *'}</label>
              <SelectField
                size="sm"
                searchable={accounts.length > 5}
                value={fromAccountId}
                onChange={setFromAccountId}
                options={accounts.map((a) => ({ value: String(a.id), label: a.name }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'যে অ্যাকাউন্টে *' : 'To Account *'}</label>
              <SelectField
                size="sm"
                searchable={accounts.length > 5}
                value={toAccountId}
                onChange={setToAccountId}
                options={accounts.map((a) => ({ value: String(a.id), label: a.name }))}
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'ধরন (Category) *' : 'Category *'}</label>
              <SelectField
                size="sm"
                searchable={false}
                value={category}
                onChange={(val) => {
                  setCategory(val);
                  if (val === 'hawlat_in' || val === 'owner_in' || val === 'deposit' || val === 'other_in') setDirection('in');
                  else if (val === 'hawlat_repay' || val === 'owner_out' || val === 'security_deposit' || val === 'withdrawal' || val === 'other_out') setDirection('out');
                }}
                options={
                  mode === 'in'
                    ? [
                        { value: 'deposit', label: isBn ? 'জমা (Deposit)' : 'Deposit' },
                        { value: 'owner_in', label: isBn ? 'মালিকের জমা (Owner In)' : 'Owner Personal Deposit' },
                        { value: 'hawlat_in', label: isBn ? 'হাওলাত গ্রহণ (Hawlat In)' : 'Hawlat Taken (Loan In)' },
                        { value: 'other_in', label: isBn ? 'অন্যান্য আয় (Other In)' : 'Other Cash In' },
                        { value: 'adjustment', label: isBn ? 'সমন্বয় (+)' : 'Adjustment (+)' },
                      ]
                    : mode === 'out'
                      ? [
                          { value: 'withdrawal', label: isBn ? 'উত্তোলন (Withdrawal)' : 'Withdrawal' },
                          { value: 'security_deposit', label: isBn ? 'সিকিউরিটি জামানত (Security Deposit)' : 'Security Deposit (Refundable)' },
                          { value: 'owner_out', label: isBn ? 'মালিক উত্তোলন (Owner Out)' : 'Owner Personal Withdrawal' },
                          { value: 'hawlat_repay', label: isBn ? 'হাওলাত ফেরত (Hawlat Repay)' : 'Hawlat Repayment' },
                          { value: 'other_out', label: isBn ? 'অন্যান্য খরচ (Other Out)' : 'Other Cash Out' },
                          { value: 'adjustment', label: isBn ? 'সমন্বয় (−)' : 'Adjustment (−)' },
                        ]
                      : [
                          { value: 'hawlat_in', label: isBn ? 'হাওলাত গ্রহণ (Cash In)' : 'Hawlat Taken (Cash In)' },
                          { value: 'hawlat_repay', label: isBn ? 'হাওলাত ফেরত (Cash Out)' : 'Hawlat Repay (Cash Out)' },
                        ]
                }
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'অ্যাকাউন্ট *' : 'Account *'}</label>
              <SelectField
                size="sm"
                searchable={accounts.length > 5}
                value={accountId}
                onChange={setAccountId}
                options={accounts.map((a) => ({ value: String(a.id), label: a.name }))}
              />
            </div>
          </div>
        )}

        {(mode === 'hawlat' || category === 'hawlat_in' || category === 'hawlat_repay' || category === 'owner_in' || category === 'owner_out') && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                {category === 'hawlat_in' || category === 'hawlat_repay'
                  ? isBn ? 'ব্যক্তির নাম (কার সাথে হাওলাত) *' : 'Party Name (Hawlat Person) *'
                  : isBn ? 'ব্যক্তির নাম (ঐচ্ছিক)' : 'Name (Optional)'}
              </label>
              <input
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                required={category === 'hawlat_in' || category === 'hawlat_repay'}
                placeholder={isBn ? 'যেমন: রহিম ভাই' : 'e.g. Rahim Bhai'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'মোবাইল নম্বর' : 'Phone (Optional)'}</label>
              <input
                value={partyPhone}
                onChange={(e) => setPartyPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'পরিমাণ (৳) *' : 'Amount (BDT) *'}</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'তারিখ ও সময় *' : 'Date & Time *'}</label>
            <input
              type="datetime-local"
              required
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className={`w-full rounded-xl border px-3 py-2 ${lockedDateHit ? 'border-rose-400 bg-rose-50' : 'border-slate-300'}`}
            />
          </div>
        </div>

        {lockedDateHit && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
            <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>
              {isBn
                ? `${lockedDateHit.accountName} অ্যাকাউন্টটি ${lockedDateHit.date} পর্যন্ত ক্লোজ ও লক করা আছে। আজকের তারিখ দিন অথবা Daily Close থেকে তারিখটি Reopen করুন।`
                : `${lockedDateHit.accountName} is closed & locked through ${lockedDateHit.date}. Use a later date or reopen that closing in Daily Close.`}
            </span>
          </div>
        )}

        {mode === 'transfer' && (() => {
          const amtNum = Math.max(0, Number(amount || 0));
          const feeNum = Math.max(0, Number(feeAmount || 0));
          const fromAccName = accounts.find((a) => String(a.id) === fromAccountId)?.name ?? 'From';
          const toAccName = accounts.find((a) => String(a.id) === toAccountId)?.name ?? 'To';
          const feeInvalid = feeNum > 0 && feeMode === 'from_received' && amtNum > 0 && feeNum >= amtNum;
          const totalCut = feeMode === 'from_source' ? amtNum + feeNum : amtNum;
          const totalRecv = feeMode === 'from_received' ? Math.max(0, amtNum - feeNum) : amtNum;
          const applyPct = (pct: number) => {
            if (amtNum <= 0) return;
            setFeeAmount(pct === 0 ? '' : ((amtNum * pct) / 100).toFixed(2));
          };
          return (
            <div className="rounded-xl border border-orange-200/80 bg-orange-50/50 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-bold text-orange-900">
                  {isBn ? 'bKash / Nagad / ব্যাংক চার্জ (ঐচ্ছিক)' : 'MFS / Bank Transfer Charge (Optional)'}
                </label>
                <div className="flex flex-wrap gap-1">
                  {[
                    { label: isBn ? 'চার্জ নেই' : 'No Fee', pct: 0 },
                    { label: 'bKash 1.85%', pct: 1.85 },
                    { label: 'bKash 1.49%', pct: 1.49 },
                    { label: 'Nagad 1.50%', pct: 1.5 },
                    { label: 'Nagad 1.15%', pct: 1.15 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyPct(preset.pct)}
                      className="rounded-md border border-orange-200 bg-white px-2 py-0.5 text-[10px] font-bold text-orange-800 hover:bg-orange-100 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={feeAmount}
                  onChange={(e) => setFeeAmount(e.target.value)}
                  placeholder={isBn ? 'চার্জ (৳ 0.00)' : 'Charge amount (৳ 0.00)'}
                  className={`w-full rounded-lg border px-3 py-1.5 font-bold ss-num bg-white ${feeInvalid ? 'border-rose-400' : 'border-orange-200'}`}
                />
                <div className="inline-flex rounded-lg border border-orange-200 bg-white p-0.5 text-[10.5px] font-bold">
                  <button
                    type="button"
                    onClick={() => setFeeMode('from_received')}
                    className={`flex-1 rounded-md px-2 py-1 cursor-pointer transition ${
                      feeMode === 'from_received' ? 'bg-orange-600 text-white' : 'text-slate-600'
                    }`}
                  >
                    {isBn ? 'প্রাপ্ত টাকা থেকে' : 'From Received'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeeMode('from_source')}
                    className={`flex-1 rounded-md px-2 py-1 cursor-pointer transition ${
                      feeMode === 'from_source' ? 'bg-orange-600 text-white' : 'text-slate-600'
                    }`}
                  >
                    {isBn ? 'আলাদা কাটবে' : 'From Source'}
                  </button>
                </div>
              </div>
              {feeInvalid && (
                <div className="text-[10.5px] font-bold text-rose-600">
                  {isBn ? 'প্রাপ্ত টাকা থেকে কাটার ক্ষেত্রে চার্জ অবশ্যই ট্রান্সফার টাকার চেয়ে কম হতে হবে।' : 'Charge must be less than the transfer amount when deducted from received.'}
                </div>
              )}
              {amtNum > 0 && feeNum > 0 && !feeInvalid && (
                <div className="grid grid-cols-3 gap-2 rounded-lg bg-white border border-orange-200/70 px-2.5 py-2 text-[10.5px] ss-num">
                  <div>
                    <div className="text-slate-500 truncate">{fromAccName} {isBn ? 'কাটবে' : 'cuts'}</div>
                    <div className="font-extrabold text-rose-700">− ৳{totalCut.toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 truncate">{toAccName} {isBn ? 'পাবে' : 'gets'}</div>
                    <div className="font-extrabold text-emerald-700">+ ৳{totalRecv.toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 truncate">{isBn ? 'চার্জ খরচ (P&L)' : 'Fee (Expense)'}</div>
                    <div className="font-extrabold text-orange-700">৳{feeNum.toFixed(2)}</div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {category === 'hawlat_in' && (
          <div>
            <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'ফেরতের সম্ভাব্য তারিখ (ঐচ্ছিক)' : 'Expected Return Date (Optional)'}</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {mode !== 'transfer' && (
            <div>
              <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'রেফারেন্স নং (ঐচ্ছিক)' : 'Reference No (Optional)'}</label>
              <input
                value={sourceRef}
                onChange={(e) => setSourceRef(e.target.value)}
                placeholder={isBn ? 'যেমন: SLIP-102' : 'e.g. SLIP-102'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          )}
          <div className={mode === 'transfer' ? 'sm:col-span-2' : ''}>
            <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'ভাউচার / স্লিপ (JPG/PNG/PDF)' : 'Voucher / Slip (Optional)'}</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => setReceipt(e.target.files?.[0] ?? null)}
              className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 text-[11px]"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">
            {category === 'adjustment' ? (isBn ? 'কারণ / নোট *' : 'Reason / Note *') : (isBn ? 'নোট / বিবরণ' : 'Note / Details')}
          </label>
          <textarea
            rows={2}
            value={note}
            required={category === 'adjustment'}
            onChange={(e) => setNote(e.target.value)}
            placeholder={isBn ? 'লেনদেনের সংক্ষিপ্ত বিবরণ লিখুন...' : 'Short note about this entry...'}
            className="w-full rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={
              submitting ||
              accounts.length === 0 ||
              Boolean(lockedDateHit) ||
              (mode === 'transfer' &&
                Number(feeAmount || 0) > 0 &&
                feeMode === 'from_received' &&
                Number(amount || 0) > 0 &&
                Number(feeAmount || 0) >= Number(amount || 0))
            }
            className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2 font-bold text-white cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {isBn ? 'অনুমোদনের জন্য জমা দিন' : 'Submit for Approval'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
