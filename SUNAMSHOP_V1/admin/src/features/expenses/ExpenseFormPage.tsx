import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, Receipt } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { toLocalDateTimeInput } from '../../lib/formatters';
import { useAuth } from '../../lib/auth-context';
import { SelectField } from '../../components/ui/SelectField';
import type { ExpenseCategoryRow, ExpenseDetailLine } from './types';
import { ExpenseLinesSection } from './components/ExpenseLinesSection';
import {
  ExpenseRecurringNotes,
  ExpenseSummaryPayment,
} from './components/ExpensePaymentRecurringSection';

export function ExpenseFormPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [locationId, setLocationId] = useState<number>(() => locations[0]?.id ?? 1);
  const [refNo, setRefNo] = useState('');
  const [txDate, setTxDate] = useState(() => toLocalDateTimeInput());
  const [contactId, setContactId] = useState('');
  const [expenseFor, setExpenseFor] = useState('');
  const [taxId, setTaxId] = useState('');
  const [notes, setNotes] = useState('');

  const [isRecurring, setIsRecurring] = useState(false);
  const [recurInterval, setRecurInterval] = useState('1');
  const [recurType, setRecurType] = useState('months');
  const [recurRep, setRecurRep] = useState('');

  const [lines, setLines] = useState<ExpenseDetailLine[]>([
    { expense_category_id: '', sub_category_id: '', note: '', amount: '0' },
  ]);

  const [paidAmount, setPaidAmount] = useState('0');
  const [paidOn, setPaidOn] = useState(() => toLocalDateTimeInput());
  const [payMethod, setPayMethod] = useState('cash');
  const [accountId, setAccountId] = useState('');
  const [payNote, setPayNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: catRes } = useQuery({
    queryKey: ['admin-expense-categories'],
    queryFn: () =>
      apiRequest<{ parents: ExpenseCategoryRow[]; sub_categories: ExpenseCategoryRow[] }>(
        '/expenses/categories'
      ),
  });
  const { data: conRes } = useQuery({
    queryKey: ['admin-exp-contacts'],
    queryFn: () =>
      apiRequest<{
        contacts: { id: number; name: string }[];
        staff_users?: { id: number; name: string }[];
      }>('/contacts/list'),
  });
  const { data: taxRes } = useQuery({
    queryKey: ['admin-tax-rates'],
    queryFn: () =>
      apiRequest<{ tax_rates: { id: number; name: string; amount: string }[] }>('/settings/tax-rates'),
  });

  const parents = catRes?.parents ?? [];
  const subs = catRes?.sub_categories ?? [];
  const taxRates = taxRes?.tax_rates ?? [];

  const subtotal = useMemo(
    () => lines.reduce((s, l) => s + Math.max(0, Number(l.amount || 0)), 0),
    [lines]
  );
  const taxPct = useMemo(() => {
    const t = taxRates.find((tr) => String(tr.id) === taxId);
    return t ? Number(t.amount) : 0;
  }, [taxRates, taxId]);
  const taxAmount = subtotal * (taxPct / 100);
  const totalExpense = subtotal + taxAmount;
  const dueAmount = Math.max(0, totalExpense - Number(paidAmount || 0));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subtotal <= 0) {
      setError(
        isBn
          ? 'কমপক্ষে একটি খরচের সারিতে টাকার পরিমাণ দিন।'
          : 'Please enter an amount on at least one expense line.'
      );
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/expenses/create', {
        method: 'POST',
        body: JSON.stringify({
          location_id: locationId,
          ref_no: refNo || undefined,
          transaction_date: txDate,
          contact_id: contactId ? Number(contactId) : null,
          expense_for: expenseFor ? Number(expenseFor) : null,
          tax_id: taxId ? Number(taxId) : null,
          additional_notes: notes,
          is_recurring: isRecurring,
          recur_interval: isRecurring ? Number(recurInterval || 1) : null,
          recur_interval_type: isRecurring ? recurType : null,
          recur_repetitions: isRecurring && recurRep ? Number(recurRep) : null,
          lines: lines.map((l) => ({
            expense_category_id: l.expense_category_id ? Number(l.expense_category_id) : null,
            sub_category_id: l.sub_category_id ? Number(l.sub_category_id) : null,
            note: l.note,
            amount: Number(l.amount || 0),
          })),
          paid_amount: Number(paidAmount || 0),
          paid_on: paidOn,
          payment_method: payMethod,
          account_id: accountId ? Number(accountId) : null,
          payment_note: payNote,
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-expenses-list'] });
      navigate('/expenses');
    } catch (err) {
      setError(err instanceof Error ? err.message : isBn ? 'খরচ সেভ করতে ব্যর্থ হয়েছে।' : 'Failed to save expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
          >
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'খরচ যোগ করুন (Add Expense)' : 'Add Expense'}
            </h1>
            <p className="text-xs opacity-65 mt-0.5">
              {isBn
                ? 'ক্যাটাগরি অনুযায়ী একাধিক খরচের সারি, ট্যাক্স ও পেমেন্ট এন্ট্রি করুন'
                : 'Record multi-line expenses, applicable tax, recurring schedules and payment'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/expenses')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isBn ? 'খরচের তালিকায় ফিরুন' : 'Back to Expenses'}</span>
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 sm:p-5 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div>
          <label className="block font-semibold opacity-80 mb-1.5">
            {isBn ? 'ব্যবসার শাখা *' : 'Business Location *'}
          </label>
          <SelectField
            value={String(locationId)}
            onChange={(val) => setLocationId(Number(val))}
            searchable={false}
            options={locations.map((l) => ({
              value: String(l.id),
              label: `${l.name} (${l.location_id})`,
            }))}
          />
        </div>
        <div>
          <label className="block font-semibold opacity-80 mb-1.5">{isBn ? 'রেফারেন্স নং' : 'Ref. No'}</label>
          <input
            value={refNo}
            onChange={(e) => setRefNo(e.target.value)}
            placeholder={isBn ? 'অটো জেনারেট (Auto)' : 'Auto-generated'}
            className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl text-xs"
          />
        </div>
        <div>
          <label className="block font-semibold opacity-80 mb-1.5">{isBn ? 'তারিখ *' : 'Date *'}</label>
          <input
            type="datetime-local"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl text-xs"
          />
        </div>
        <div>
          <label className="block font-semibold opacity-80 mb-1.5">
            {isBn ? 'খরচ কার জন্য (স্টাফ)' : 'Expense For (User)'}
          </label>
          <SelectField
            value={expenseFor}
            searchable={true}
            onChange={setExpenseFor}
            placeholder={isBn ? 'বাছাই করুন' : 'Select user (optional)'}
            options={[
              { value: '', label: isBn ? '— কেউ নয় —' : '— None —' },
              ...(conRes?.staff_users ?? []).map((u) => ({ value: String(u.id), label: u.name })),
            ]}
          />
        </div>
        <div>
          <label className="block font-semibold opacity-80 mb-1.5">
            {isBn ? 'কন্টাক্ট' : 'Contact'}
          </label>
          <SelectField
            value={contactId}
            onChange={setContactId}
            placeholder={isBn ? 'বাছাই করুন' : 'Select contact (optional)'}
            options={[
              { value: '', label: isBn ? '— কেউ নয় —' : '— None —' },
              ...(conRes?.contacts ?? []).map((c) => ({ value: String(c.id), label: c.name })),
            ]}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 space-y-4">
          <ExpenseLinesSection
            isBn={isBn}
            lines={lines}
            setLines={setLines}
            parents={parents}
            subs={subs}
          />
          <ExpenseRecurringNotes
            isBn={isBn}
            isRecurring={isRecurring}
            setIsRecurring={setIsRecurring}
            recurInterval={recurInterval}
            setRecurInterval={setRecurInterval}
            recurType={recurType}
            setRecurType={setRecurType}
            recurRep={recurRep}
            setRecurRep={setRecurRep}
            notes={notes}
            setNotes={setNotes}
          />
        </div>

        <ExpenseSummaryPayment
          isBn={isBn}
          taxId={taxId}
          setTaxId={setTaxId}
          taxRates={taxRates}
          subtotal={subtotal}
          taxPct={taxPct}
          taxAmount={taxAmount}
          totalExpense={totalExpense}
          dueAmount={dueAmount}
          paidAmount={paidAmount}
          setPaidAmount={setPaidAmount}
          paidOn={paidOn}
          setPaidOn={setPaidOn}
          payMethod={payMethod}
          setPayMethod={setPayMethod}
          accountId={accountId}
          setAccountId={setAccountId}
          payNote={payNote}
          setPayNote={setPayNote}
          saving={saving}
        />
      </div>
    </form>
  );
}
